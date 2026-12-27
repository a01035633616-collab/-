import { z } from "zod";
import type { ChatEvent, ChatRequest } from "../src/lib/chat";
import { redact } from "@/lib/redact";
import { CALC_TOOLS, SYSTEM_PROMPT } from "@/lib/server/ai-tools";
import { errCode, sampleError, use, type SampleTool } from "./claude";

const bytes = (s: string) => new TextEncoder().encode(s).length;
const MAX_INPUT = 230_000; // 한 번에 보낼 수 있는 256KiB보다 조금 작게 잡습니다.

/** 도구 설명은 1KB, 입력 형식은 4KB까지만 허용되어 자세한 설명은 지침에 넣고 형식은 줄여서 보냅니다. */
export const tools = (onUse: (label: string) => void): SampleTool[] => CALC_TOOLS.map((t) => {
  const { $schema: _, additionalProperties: __, ...schema } = z.toJSONSchema(t.schema) as Record<string, unknown>;
  return {
    name: t.name, description: `${t.label}. 자세한 단위와 입력 항목은 대화 첫머리의 도구 안내를 따릅니다. 계산 결과를 JSON으로 돌려줍니다.`, inputSchema: schema,
    execute: (input) => { onUse(t.label); return t.run(input); },
  };
});
export const RULES = `${SYSTEM_PROMPT}\n\n도구 안내\n${CALC_TOOLS.map((t) => `- ${t.name}: ${t.description}`).join("\n")}`;
const NO_TOOLS = "\n\n지금은 계산 도구를 쓸 수 없습니다. <project_context>의 값을 인용하고, 새 계산은 식을 보여주며 앱의 계산기로 확인하라고 안내하세요.";

export function buildTurns(q: ChatRequest, pdfText: string, hasTools: boolean) {
  const turns = q.messages.map((m) => ({ role: m.role, content: redact(m.content).text }));
  const last = turns.pop()!;
  const extra = [q.context && `<project_context>\n${redact(q.context).text}\n</project_context>`, pdfText && `<document name="${redact(q.pdf!.name).text.replace(/["<>]/g, "")}">\n${redact(pdfText).text}\n</document>`].filter(Boolean).join("\n\n");
  last.content = extra ? `${extra}\n\n${last.content}` : last.content;
  const head = { role: "user" as const, content: hasTools ? RULES : SYSTEM_PROMPT + NO_TOOLS };
  let left = MAX_INPUT - bytes(head.content) - bytes(last.content);
  const kept: typeof turns = [];
  for (const t of turns.reverse()) { left -= bytes(t.content); if (left < 0) break; kept.unshift(t); }
  return [head, ...kept, last];
}

export async function askAi(q: ChatRequest, signal: AbortSignal, onEvent: (e: ChatEvent) => void) {
  const sample = await use("sample");
  if (!sample) throw new Error("이 화면에서는 Claude를 쓸 수 없습니다. claude.ai에 로그인한 상태로 여세요.");
  let doc = { text: "", cut: 0, pages: 0 };
  if (q.pdf) doc = await (await import("./pdf-text")).pdfText(q.pdf);
  const canTool = !!(await sample.limits().catch(() => null))?.tools;
  try {
    const r = await sample(buildTurns(q, doc.text, canTool), {
      signal, cache: false, onText: ({ delta }) => onEvent({ type: "text", text: delta }),
      ...(canTool ? { tools: tools((label) => onEvent({ type: "tool", label })) } : {}),
    });
    if (doc.cut) onEvent({ type: "error", message: `문서가 길어 전체 ${doc.pages}쪽 중 ${doc.cut}쪽까지만 읽었습니다.` });
    if (r.truncated) onEvent({ type: "error", message: "답변이 길이 제한에 걸려 중간에 끝났습니다. 질문을 나눠서 요청하세요." });
  } catch (e) {
    if (errCode(e) === "refused") onEvent({ type: "replace", text: "" });
    throw new Error(sampleError(e));
  }
}
