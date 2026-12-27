import { z } from "zod";
import { redact } from "@/lib/redact";
import { aiConfig, runAi, type AiEvent } from "@/lib/server/ai";
import { guard, jsonError } from "@/lib/server/guard";

export const runtime = "nodejs";
export const maxDuration = 300;
const MAX_PDF_BASE64 = 14_000_000; // 원본 약 10MB

const body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(30_000) })).min(1).max(40),
  context: z.string().max(40_000).optional(),
  pdf: z.object({ name: z.string().max(200), base64: z.string().max(MAX_PDF_BASE64) }).optional(),
});

export async function POST(req: Request) {
  const blocked = guard(req, { name: "ai", perMinute: 15, requireCode: true });
  if (blocked) return blocked;
  const cfg = aiConfig();
  if (!cfg) return jsonError("AI API가 연결되지 않았습니다. 서버에 ANTHROPIC_API_KEY 또는 OPENAI_API_KEY를 설정하세요.", 503, "not_configured");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_PDF_BASE64 + 2_000_000) return jsonError("요청이 너무 큽니다. PDF는 10MB 이하만 첨부할 수 있습니다.", 413);
  let raw: unknown;
  try { raw = await req.json(); } catch { return jsonError("요청 형식이 올바르지 않습니다.", 400); }
  const p = body.safeParse(raw);
  if (!p.success) return jsonError("요청 내용이 너무 길거나 형식이 올바르지 않습니다.", 400);
  const { messages, context, pdf } = p.data;
  if (messages.at(-1)!.role !== "user") return jsonError("마지막 메시지는 사용자 질문이어야 합니다.", 400);
  if (pdf && !pdf.base64.startsWith("JVBER")) return jsonError("PDF 파일만 첨부할 수 있습니다.", 400);

  // 개인정보는 서버에서도 한 번 더 가린 뒤 전송합니다.
  const turns = messages.map((m) => ({ role: m.role, content: redact(m.content).text }));
  while (turns[0].role === "assistant") turns.shift();
  if (context) turns[turns.length - 1].content = `<project_context>\n${redact(context).text}\n</project_context>\n\n${turns[turns.length - 1].content}`;

  const enc = new TextEncoder();
  const abort = new AbortController();
  req.signal.addEventListener("abort", () => abort.abort());
  const stream = new ReadableStream({
    async start(c) {
      const send = (e: AiEvent) => { if (!abort.signal.aborted) c.enqueue(enc.encode(JSON.stringify(e) + "\n")); };
      await runAi(cfg, { turns, pdf: pdf && { ...pdf, name: redact(pdf.name).text }, signal: abort.signal, send });
      try { c.close(); } catch { /* 이미 취소된 연결 */ }
    },
    cancel() { abort.abort(); },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
