"use client";
import { apiHeaders } from "./api";

export type ChatEvent = { type: "text"; text: string } | { type: "tool"; label: string } | { type: "error"; message: string } | { type: "replace"; text: string };
export interface ChatRequest { messages: { role: "user" | "assistant"; content: string }[]; context?: string; pdf?: File }
const b64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => no(r.error); r.readAsDataURL(f); });

/** 서버의 AI 경로로 질문을 보내고 응답 이벤트를 차례로 전달합니다. (아티팩트 빌드에서는 artifact/chat.ts로 대체) */
export async function askAi(q: ChatRequest, signal: AbortSignal, onEvent: (e: ChatEvent) => void) {
  const res = await fetch("/api/ai/chat", { method: "POST", headers: apiHeaders(), signal, body: JSON.stringify({ ...q, pdf: q.pdf ? { name: q.pdf.name, base64: await b64(q.pdf) } : undefined }) });
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error ?? `요청에 실패했습니다. (${res.status})`); }
  const rd = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "", finished = false;
  for (;;) {
    const { value, done } = await rd.read();
    if (done) break;
    const lines = (rest + value).split("\n");
    rest = lines.pop()!;
    for (const l of lines) {
      if (!l) continue;
      const e = JSON.parse(l);
      if (e.type === "done" || e.type === "error") finished = true;
      if (e.type !== "done") onEvent(e);
    }
  }
  if (!finished) throw new Error("응답이 중간에 끊겼습니다. 다시 시도하세요.");
}
