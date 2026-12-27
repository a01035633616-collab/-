"use client";
import { Paperclip, Send, Square, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Badge, Button, Card, Labeled, Notice, PageHead, Select, Textarea } from "@/components/ui";
import { apiHeaders, fetchStatus, type ApiStatus } from "@/lib/api";
import { cn } from "@/lib/cn";
import { PROJECT_LABEL } from "@/lib/projects";
import { redact } from "@/lib/redact";
import { buildReport, reportToText } from "@/lib/report";
import { useVault, type ChatMessage } from "@/lib/store";
import { trackStats, weakest } from "@/lib/study";
import { fmtPct } from "@/lib/units";

const MAX_PDF = 10 * 1024 * 1024;
const b64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => no(r.error); r.readAsDataURL(f); });

export default function Assistant() {
  const s = useVault();
  const param = useSearchParams().get("p");
  const [pid, setPid] = useState(param && s.projects.some((p) => p.id === param) ? param : "");
  const [text, setText] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [agree, setAgree] = useState(false);
  const [status, setStatus] = useState<ApiStatus | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const abort = useRef<AbortController | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { void fetchStatus().then(setStatus); return () => abort.current?.abort(); }, []);
  useEffect(() => { if (s.chat.length) end.current?.scrollIntoView({ block: "end" }); }, [s.chat]);
  const project = s.projects.find((p) => p.id === pid);
  const stats = trackStats(s.attempts);
  const weak = weakest(stats);
  const found = redact(text).found;
  const connected = !!status?.ai.connected;

  const send = async (q = text) => {
    q = q.trim();
    if (!q || busy || !connected) return;
    if (pdf && !agree) return setNote("PDF를 AI 제공사로 보내는 데 동의해야 첨부할 수 있습니다.");
    setNote(""); setBusy(true);
    const clean = redact(q).text;
    const history = [...s.chat.filter((m) => !m.error && m.content), { role: "user" as const, content: clean }];
    const now = new Date().toISOString();
    s.setChat((c) => [...c, { role: "user", content: clean, at: now, attachment: pdf?.name }, { role: "assistant", content: "", at: now }]);
    setText("");
    const patch = (f: (m: ChatMessage) => ChatMessage) => s.setChat((c) => [...c.slice(0, -1), f(c[c.length - 1])]);
    const ac = (abort.current = new AbortController());
    // 글자마다 저장하지 않도록 모아서 반영합니다.
    let buf = "";
    const flush = () => { if (buf) { const t = buf; buf = ""; patch((m) => ({ ...m, content: m.content + t })); } };
    const timer = setInterval(flush, 120);
    let finished = false;
    try {
      const res = await fetch("/api/ai/chat", { method: "POST", headers: apiHeaders(), signal: ac.signal, body: JSON.stringify({ messages: history.slice(-20).map(({ role, content }) => ({ role, content: content.slice(0, 30000) })), context: project ? reportToText(buildReport(project, s.settings.areaUnit)).slice(0, 40000) : undefined, pdf: pdf ? { name: pdf.name, base64: await b64(pdf) } : undefined }) });
      if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error ?? `요청에 실패했습니다. (${res.status})`); }
      setPdf(null); setAgree(false);
      const rd = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        const lines = (rest + value).split("\n");
        rest = lines.pop()!;
        for (const l of lines) {
          if (!l) continue;
          const e = JSON.parse(l);
          if (e.type === "text") buf += e.text;
          else if (e.type === "tool") { flush(); patch((m) => ({ ...m, tools: [...new Set([...(m.tools ?? []), e.label])] })); }
          else if (e.type === "error") { buf += `\n\n**${e.message}**`; finished = true; }
          else if (e.type === "done") finished = true;
        }
      }
      if (!finished) throw new Error("응답이 중간에 끊겼습니다. 다시 시도하세요.");
    } catch (e) {
      flush();
      const m = ac.signal.aborted ? "답변을 중지했습니다." : e instanceof Error && e.name !== "TypeError" ? e.message : "서버에 연결하지 못했습니다. 인터넷 연결을 확인하세요.";
      patch((x) => ({ ...x, content: x.content ? `${x.content}\n\n**${m}**` : m, error: !x.content }));
    } finally { clearInterval(timer); flush(); setBusy(false); }
  };
  const quick: [string, string, boolean?][] = [
    ["선택한 분석 해석", "이 분석 결과를 해석해 주세요. 투자 판단에 중요한 지표, 가장 민감한 가정, 추가로 확인할 사항을 정리해 주세요.", true],
    ["투자검토보고서 초안", "이 프로젝트의 투자검토보고서 초안을 작성해 주세요. 핵심 결론, 가정, 분석 결과, 위험과 대응, 추가 실사 항목으로 나눠 주세요.", true],
    ["개발 위험 분석", "이 사업의 위험을 인허가, 공사비, 분양, 금융으로 나눠 분석하고 각각의 대응방안을 제안해 주세요.", true],
    ["연습문제 만들기", `${weak[0]?.name ?? "상업용 부동산 투자분석"} 분야의 실무형 계산문제를 2개 만들고, 정답과 단계별 해설을 함께 보여주세요.`],
    ["내 취약점 분석", `최근 학습 기록으로 취약점을 분석하고 1주일 학습계획을 세워 주세요.\n${stats.filter((x) => x.total).map((x) => `- ${x.name}: ${x.correct}/${x.total} (${fmtPct(x.accuracy, 0)})`).join("\n") || "- 아직 문제 풀이 기록이 없습니다."}`],
  ];
  return (
    <>
      <PageHead title="AI 부동산 분석 비서" desc="계산은 앱의 검증된 엔진이 하고, AI는 그 결과를 설명합니다. 중요한 판단 전에는 원자료를 확인하세요.">{s.chat.length > 0 && <Button disabled={busy} onClick={() => s.setChat(() => [])}>대화 지우기</Button>}</PageHead>
      {status !== undefined && !connected && <Notice tone="warn" className="mb-4">{status === null ? "서버에 연결할 수 없어 AI 비서를 쓸 수 없습니다." : status.ai.blocked ? "AI 키는 설정되어 있지만 APP_ACCESS_CODE가 없어 차단된 상태입니다." : "AI가 연결되지 않았습니다. 서버 환경변수에 ANTHROPIC_API_KEY 또는 OPENAI_API_KEY를 설정하면 사용할 수 있습니다."} 투자분석과 수지분석의 위험 요소 자동 점검은 AI 없이도 쓸 수 있습니다. <Link href="/settings" className="underline">설정 보기</Link></Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Card title="분석 자료"><Labeled label="프로젝트" hint="선택하면 계산 결과를 질문과 함께 보냅니다."><Select value={pid} onChange={(e) => setPid(e.target.value)}><option value="">선택 안 함</option>{s.projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({PROJECT_LABEL[p.type]})</option>)}</Select></Labeled>
          <p className="mb-2 mt-5 text-[13px] text-ink-2">빠른 요청</p><div className="grid gap-1.5">{quick.map(([l, q, need]) => <Button key={l} size="sm" className="justify-start" disabled={busy || !connected || (need && !project)} onClick={() => void send(q)}>{l}</Button>)}</div>
          {!project && <p className="mt-2 text-xs text-ink-3">위 세 가지는 프로젝트를 선택해야 쓸 수 있습니다.</p>}
        </Card>
        <Card bodyClass="p-0 sm:p-0">
          <div className="max-h-[60dvh] min-h-64 space-y-6 overflow-y-auto p-4 sm:p-5" aria-live="polite" aria-busy={busy}>
            {!s.chat.length && <p className="text-sm text-ink-2">궁금한 실무 내용을 질문하거나 시장보고서 PDF를 첨부해 요약을 요청하세요.</p>}
            {s.chat.map((m, i) => m.role === "user" ? <div key={i} className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap rounded-lg bg-raised px-4 py-2.5 text-[15px]">{m.content}{m.attachment && <span className="mt-1.5 flex items-center gap-1 text-[13px] text-ink-3"><Paperclip className="size-3.5" />{m.attachment}</span>}</div>
              : <div key={i} className="max-w-[75ch]">{m.tools && <p className="mb-2 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3">사용한 계산 엔진{m.tools.map((t) => <Badge key={t} tone="gold">{t}</Badge>)}</p>}
                {m.content ? <div className={cn("prose-ai", m.error && "text-warn")}><Markdown remarkPlugins={[remarkGfm]} components={{ a: (p) => <a href={p.href} target="_blank" rel="noreferrer">{p.children}</a>, img: () => null }}>{m.content}</Markdown></div> : busy && i === s.chat.length - 1 ? <p className="text-sm text-ink-3">답변을 준비하고 있습니다.</p> : <p className="text-sm text-ink-3">답변이 저장되지 않았습니다.</p>}</div>)}
            <div ref={end} />
          </div>
          <form className="border-t p-3 sm:p-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            {pdf && <div className="mb-3 rounded-md bg-raised/60 p-3 text-sm"><p className="flex items-center justify-between gap-2"><span className="truncate">{pdf.name} ({(pdf.size / 1048576).toFixed(1)}MB)</span><button type="button" aria-label="첨부 취소" className="grid size-9 place-items-center" onClick={() => { setPdf(null); setAgree(false); }}><X className="size-4" /></button></p><label className="mt-1 flex items-start gap-2 text-[13px] text-ink-2"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#c0912f]" />PDF 안의 개인정보는 자동으로 가려지지 않습니다. 원본을 AI 제공사로 보내는 데 동의하며, 외부 전송이 허용된 문서임을 확인했습니다.</label></div>}
            {found.length > 0 && <p className="mb-2 text-[13px] text-warn">{found.join(", ")}로 보이는 정보는 가려서 전송합니다.</p>}{note && <p role="alert" className="mb-2 text-[13px] text-bad">{note}</p>}
            <div className="flex items-end gap-2">
              <input ref={file} type="file" accept="application/pdf" className="hidden" aria-label="PDF 파일" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; if (f.type !== "application/pdf") return setNote("PDF 파일만 첨부할 수 있습니다."); if (f.size > MAX_PDF) return setNote("PDF는 10MB 이하만 첨부할 수 있습니다."); setNote(""); setPdf(f); }} />
              <Button size="icon" aria-label="PDF 첨부" disabled={busy || !connected} onClick={() => file.current?.click()}><Paperclip /></Button>
              <Textarea aria-label="질문" className="max-h-40 min-h-10 flex-1" rows={1} maxLength={8000} placeholder="예: NOI 25억, 매입가 520억이면 Cap Rate는?" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
              {busy ? <Button size="icon" aria-label="답변 중지" onClick={() => abort.current?.abort()}><Square /></Button> : <Button type="submit" size="icon" variant="primary" aria-label="보내기" disabled={!text.trim() || !connected}><Send /></Button>}
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
