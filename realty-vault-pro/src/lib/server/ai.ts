import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import OpenAI from "openai";
import type { ResponseInputItem, ResponseInputMessageContentList } from "openai/resources/responses/responses";
import { z } from "zod";
import { CALC_TOOLS, SYSTEM_PROMPT } from "./ai-tools";

export type Provider = "anthropic" | "openai";
export type AiEvent = { type: "text"; text: string } | { type: "tool"; label: string } | { type: "error"; message: string } | { type: "done"; provider: Provider; model: string };
export interface Turn { role: "user" | "assistant"; content: string }
export interface AiRequest { turns: Turn[]; pdf?: { name: string; base64: string }; signal: AbortSignal; send: (e: AiEvent) => void }

const MAX_ROUNDS = 8;

export function aiConfig(): { provider: Provider; model: string } | null {
  const want = process.env.AI_PROVIDER;
  const a = process.env.ANTHROPIC_API_KEY ? { provider: "anthropic" as const, model: process.env.ANTHROPIC_MODEL || "claude-opus-5-6" } : null;
  const o = process.env.OPENAI_API_KEY ? { provider: "openai" as const, model: process.env.OPENAI_MODEL || "gpt-6.2-sol" } : null;
  if (want === "openai") return o;
  if (want === "anthropic") return a;
  return a ?? o;
}

async function runAnthropic(model: string, r: AiRequest) {
  const client = new Anthropic();
  const last = r.turns.length - 1;
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = r.turns.map((t, i) => ({
    role: t.role,
    content: i === last && r.pdf
      ? [{ type: "document", title: r.pdf.name, source: { type: "base64", media_type: "application/pdf", data: r.pdf.base64 } }, { type: "text", text: t.content }]
      : t.content,
  }));
  const tools = CALC_TOOLS.map((t) => betaZodTool({
    name: t.name, description: t.description, inputSchema: t.schema, eager_input_streaming: true,
    run: async (input) => { r.send({ type: "tool", label: t.label }); return t.run(input); },
  }));
  const runner = client.beta.messages.toolRunner({
    model, max_tokens: 32000, max_iterations: MAX_ROUNDS, stream: true,
    thread: false, // 대화를 API 쪽 스레드에 보관하지 않고 매번 전체를 보냅니다.
    system: SYSTEM_PROMPT, cache_control: { type: "ephemeral" }, output_config: { effort: "medium" },
    // 안전 분류기가 요청을 거절하면 서버가 대체 모델로 이어서 답합니다.
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    tools, messages,
  }, { signal: r.signal });
  let stop: string | null = null;
  for await (const stream of runner) {
    for await (const e of stream) if (e.type === "content_block_delta" && e.delta.type === "text_delta") r.send({ type: "text", text: e.delta.text });
    const msg = await stream.finalMessage();
    stop = msg.stop_reason;
    // 도구 입력이 잘렸거나 거절된 차례의 도구는 실행하지 않습니다.
    if (stop !== "tool_use" && stop !== "pause_turn") break;
  }
  if (stop === "refusal") r.send({ type: "error", message: "모델이 안전 정책에 따라 이 요청에 답하지 않았습니다. 질문을 바꿔 다시 시도하세요." });
  else if (stop === "max_tokens") r.send({ type: "error", message: "답변이 길이 제한에 걸려 중간에 끝났습니다. 질문을 나눠서 요청하세요." });
  else if (stop === "tool_use") r.send({ type: "error", message: "계산 횟수 제한에 도달했습니다. 질문을 나눠서 요청하세요." });
  else if (stop !== "end_turn" && stop !== "stop_sequence") r.send({ type: "error", message: `답변이 끝까지 생성되지 않았습니다 (${stop}).` });
}

async function runOpenAi(model: string, r: AiRequest) {
  const client = new OpenAI();
  const last = r.turns.length - 1;
  const input: ResponseInputItem[] = r.turns.map((t, i) => {
    if (i !== last || !r.pdf) return { role: t.role, content: t.content };
    const content: ResponseInputMessageContentList = [{ type: "input_file", filename: r.pdf.name, file_data: `data:application/pdf;base64,${r.pdf.base64}` }, { type: "input_text", text: t.content }];
    return { role: "user", content };
  });
  const tools = CALC_TOOLS.map((t) => ({ type: "function" as const, name: t.name, description: t.description, parameters: z.toJSONSchema(t.schema) as Record<string, unknown>, strict: false }));
  for (let round = 0; round < MAX_ROUNDS; round++) {
    // store: false — 대화 내용을 OpenAI 서버에 저장하지 않습니다.
    const stream = await client.responses.create({ model, instructions: SYSTEM_PROMPT, input, tools, stream: true, store: false, include: ["reasoning.encrypted_content"], max_output_tokens: 32000 }, { signal: r.signal });
    let finished = false;
    const calls: { id: string; name: string; args: string }[] = [];
    for await (const e of stream) {
      if (e.type === "response.output_text.delta") r.send({ type: "text", text: e.delta });
      else if (e.type === "response.completed") {
        finished = true;
        for (const item of e.response.output) {
          input.push(item as ResponseInputItem);
          if (item.type === "function_call") calls.push({ id: item.call_id, name: item.name, args: item.arguments });
        }
      } else if (e.type === "response.incomplete") return r.send({ type: "error", message: "답변이 길이 제한 등으로 중간에 끝났습니다. 질문을 나눠서 요청하세요." });
      else if (e.type === "response.failed") throw Object.assign(new Error("OpenAI 응답 실패"), { code: e.response.error?.code });
      else if (e.type === "error") throw Object.assign(new Error("OpenAI 스트림 오류"), { code: e.code });
    }
    if (!finished) throw new Error("응답 연결이 중간에 끊겼습니다.");
    if (!calls.length) return;
    for (const c of calls) {
      const tool = CALC_TOOLS.find((t) => t.name === c.name);
      let output: string;
      try {
        if (!tool) throw new Error("알 수 없는 도구입니다.");
        r.send({ type: "tool", label: tool.label });
        output = tool.run(JSON.parse(c.args));
      } catch (err) { output = JSON.stringify({ error: err instanceof Error ? err.message : "계산 오류" }); }
      input.push({ type: "function_call_output", call_id: c.id, output });
    }
  }
  r.send({ type: "error", message: "계산 횟수 제한에 도달했습니다. 질문을 나눠서 요청하세요." });
}

/** 사용자에게 보여줄 오류 문구. 키·요청 내용은 포함하지 않습니다. */
function describe(err: unknown): string {
  const code = `${(err as { code?: unknown })?.code ?? ""} ${(err as { type?: unknown })?.type ?? ""}`;
  if (/quota|credit|billing/.test(code)) return "AI 제공사 계정의 크레딧이 부족합니다. 제공사 결제 화면에서 잔액을 확인하세요.";
  if (err instanceof Anthropic.AuthenticationError || err instanceof OpenAI.AuthenticationError) return "AI API 키가 올바르지 않습니다. 서버 환경변수를 확인하세요.";
  if (err instanceof Anthropic.PermissionDeniedError || err instanceof OpenAI.PermissionDeniedError) return "이 API 키로는 선택한 모델을 사용할 수 없습니다.";
  if (err instanceof Anthropic.NotFoundError || err instanceof OpenAI.NotFoundError) return "설정한 AI 모델을 찾을 수 없습니다. 모델 환경변수를 확인하세요.";
  if (err instanceof Anthropic.RateLimitError || err instanceof OpenAI.RateLimitError) return "AI 사용 한도에 도달했습니다. 잠시 뒤 다시 시도하거나 요금제를 확인하세요.";
  if (err instanceof Anthropic.BadRequestError || err instanceof OpenAI.BadRequestError) return "AI가 요청을 처리하지 못했습니다. 첨부파일 크기나 대화 길이를 줄여보세요.";
  if (err instanceof Anthropic.APIConnectionError || err instanceof OpenAI.APIConnectionError) return "AI 서버에 연결하지 못했습니다. 네트워크 상태를 확인하세요.";
  return "AI 응답 중 오류가 발생했습니다. 다시 시도하세요.";
}

export async function runAi(cfg: { provider: Provider; model: string }, r: AiRequest) {
  try {
    await (cfg.provider === "anthropic" ? runAnthropic : runOpenAi)(cfg.model, r);
    r.send({ type: "done", ...cfg });
  } catch (err) {
    if (r.signal.aborted) return;
    // 요청 본문이 로그에 남지 않도록 종류와 상태만 기록합니다.
    console.error("[ai]", cfg.provider, err instanceof Error ? err.name : "unknown", (err as { status?: number })?.status ?? "");
    r.send({ type: "error", message: describe(err) });
  }
}
