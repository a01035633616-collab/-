"use client";
import { Paperclip, Send, Square, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Badge, Button, Card, Labeled, Notice, PageHead, Select, Textarea } from "@/components/ui";
import { clearHandOff, peekHandOff, PRESETS, type Preset } from "@/lib/ai-presets";
import { fetchStatus, type ApiStatus } from "@/lib/api";
import { askAi } from "@/lib/chat";
import { cn } from "@/lib/cn";
import { ARTIFACT } from "@/lib/platform";
import { PROJECT_LABEL } from "@/lib/projects";
import { redact } from "@/lib/redact";
import { buildReport, reportToText } from "@/lib/report";
import { useVault, type ChatMessage } from "@/lib/store";
import { trackStats, weakest } from "@/lib/study";
import { fmtPct } from "@/lib/units";

const MAX_PDF = 10 * 1024 * 1024;

export default function Assistant() {
  const s = useVault();
  const param = useSearchParams().get("p");
  // 분석 화면에서 넘어온 자료. 저장하지 않은 입력도 이 화면을 떠나기 전까지 쓸 수 있습니다.
  const [sent] = useState(peekHandOff);
  const [pid, setPid] = useState(sent ? "now" : param && s.projects.some((p) => p.id === param) ? param : "");
  const [text, setText] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [agree, setAgree] = useState(false);
  const [status, setStatus] = useState<ApiStatus | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const abort = useRef<AbortController | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { void fetchStatus().then(setStatus); return () => abort.current?.abort(); }, []);
  useEffect(() => { if (s.chat.length) end.current?.scrollIntoView({ block: "end" }); }, [s.chat]);
  const project = pid === "now" ? sent?.project : s.projects.find((p) => p.id === pid);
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
    try {
      await askAi({ messages: history.slice(-20).map(({ role, content }) => ({ role, content: content.slice(0, 30000) })), context: project ? "‘입력 데이터’와 직접 쓴 글은 사용자 입력값이고, 나머지 수치는 앱의 계산 엔진이 구한 값입니다.\n\n" + reportToText(buildReport(project, s.settings.areaUnit)).slice(0, 40000) : undefined, pdf: pdf ?? undefined }, ac.signal, (e) => {
        if (e.type === "text") buf += e.text;
        else if (e.type === "tool") { flush(); patch((m) => ({ ...m, tools: [...new Set([...(m.tools ?? []), e.label])] })); }
        else if (e.type === "replace") { buf = ""; patch((m) => ({ ...m, content: e.text })); }
        else buf += `\n\n**${e.message}**`;
      });
      setPdf(null); setAgree(false);
    } catch (e) {
      flush();
      const m = ac.signal.aborted ? "답변을 중지했습니다." : e instanceof Error && e.name !== "TypeError" ? e.message : "서버에 연결하지 못했습니다. 인터넷 연결을 확인하세요.";
      patch((x) => ({ ...x, content: x.content ? `${x.content}\n\n**${m}**` : m, error: !x.content }));
    } finally { clearInterval(timer); flush(); setBusy(false); }
  };
  const record = stats.filter((x) => x.total).map((x) => `- ${x.name}: ${x.correct}/${x.total} (${fmtPct(x.accuracy, 0)})`).join("\n");
  const acc = weak[0]?.accuracy, level = acc == null ? "기초" : acc < 0.6 ? "기초" : acc < 0.85 ? "중급" : "고급";
  const promptOf = (p: Preset) => p.id === "problem" ? `${weak[0]?.name ?? "부동산 투자분석 및 재무 모델링"} 분야의 ${level} 수준 실무형 계산문제를 2개 만들어 주세요. 실제 업무 상황을 넣고, 정답은 계산 도구로 검산한 뒤 단계별 해설과 자주 하는 실수를 함께 보여주세요.`
    : p.id === "weak" ? `최근 학습 기록으로 취약점을 분석하고 1주일 학습계획을 세워 주세요.\n${record || "- 아직 문제 풀이 기록이 없습니다."}` : p.prompt;
  const run = (p: Preset) => { if (p.fill) { setText(p.prompt); setNote(""); input.current?.focus(); return; } if (p.group === "doc" && !pdf) return setNote("먼저 분석할 PDF를 첨부하세요."); void send(promptOf(p)); };
  const asked = useRef(false);
  useEffect(() => { clearHandOff(); }, []);
  useEffect(() => {
    if (!sent || asked.current || !connected) return;
    asked.current = true;
    const p = PRESETS.find((x) => x.id === sent.ask); if (p) run(p);
  }, [connected]); // eslint-disable-line react-hooks/exhaustive-deps
  const can = (p: Preset) => connected && !busy && (p.group !== "project" || (!!project && (!p.types || p.types.includes(project.type))));
  return (
    <>
      <PageHead title="AI 부동산 분석 비서" desc="계산은 앱의 검증된 엔진이 하고, AI는 그 결과를 확인된 사실·입력값·해석·가정으로 나눠 설명합니다. 중요한 판단 전에는 원자료를 확인하세요.">{s.chat.length > 0 && <Button disabled={busy} onClick={() => s.setChat(() => [])}>대화 지우기</Button>}</PageHead>
      {status !== undefined && !connected && <Notice tone="warn" className="mb-4">{ARTIFACT ? "이 화면에서는 Claude를 쓸 수 없습니다. claude.ai에 로그인한 상태로 여세요." : status === null ? "서버에 연결할 수 없어 AI 비서를 쓸 수 없습니다." : status.ai.blocked ? "AI 키는 설정되어 있지만 APP_ACCESS_CODE가 없어 차단된 상태입니다." : "AI가 연결되지 않았습니다. 서버 환경변수에 ANTHROPIC_API_KEY 또는 OPENAI_API_KEY를 설정하면 사용할 수 있습니다."} 투자분석과 수지분석의 위험 요소 자동 점검은 AI 없이도 쓸 수 있습니다. <Link href="/settings" className="underline">설정 보기</Link></Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Card title="분석 자료"><Labeled label="프로젝트" hint="선택하면 계산 결과를 질문과 함께 보냅니다."><Select value={pid} onChange={(e) => setPid(e.target.value)}><option value="">선택 안 함</option>{sent && <option value="now">지금 작업 중인 분석: {sent.project.name}</option>}{s.projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({PROJECT_LABEL[p.type]})</option>)}</Select></Labeled>
          {([["project", "프로젝트 분석"], ["study", "학습·면접"], ["doc", "문서 분석 (PDF 첨부)"]] as const).map(([g, l]) => <details key={g} className="mt-4" open={g === "project" ? !!project : true}><summary className="py-1 text-[13px] text-ink-2">{l}</summary><div className="mt-1.5 grid grid-cols-2 gap-1.5 lg:grid-cols-1">{PRESETS.filter((p) => p.group === g).map((p) => <Button key={p.id} size="sm" className="h-auto min-h-9 justify-start whitespace-normal py-1.5 text-left" disabled={!can(p)} onClick={() => run(p)}>{p.label}</Button>)}</div></details>)}
          {!project && <p className="mt-2 text-xs text-ink-3">프로젝트 분석은 위에서 프로젝트를 고르거나 분석 화면의 ‘AI 해석’에서 시작할 수 있습니다.</p>}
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
            {pdf && <div className="mb-3 rounded-md bg-raised/60 p-3 text-sm"><p className="flex items-center justify-between gap-2"><span className="truncate">{pdf.name} ({(pdf.size / 1048576).toFixed(1)}MB)</span><button type="button" aria-label="첨부 취소" className="grid size-9 place-items-center" onClick={() => { setPdf(null); setAgree(false); }}><X className="size-4" /></button></p><label className="mt-1 flex items-start gap-2 text-[13px] text-ink-2"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#c0912f]" />{ARTIFACT ? "PDF에서 글자만 뽑아 Claude로 보내며, 표와 그림은 정확히 전달되지 않을 수 있습니다. 이름처럼 자동으로 가려지지 않는 개인정보가 있을 수 있습니다. 외부 전송이 허용된 문서임을 확인했습니다." : "PDF 안의 개인정보는 자동으로 가려지지 않습니다. 원본을 AI 제공사로 보내는 데 동의하며, 외부 전송이 허용된 문서임을 확인했습니다."}</label></div>}
            {found.length > 0 && <p className="mb-2 text-[13px] text-warn">{found.join(", ")}로 보이는 정보는 가려서 전송합니다.</p>}{note && <p role="alert" className="mb-2 text-[13px] text-bad">{note}</p>}
            <div className="flex items-end gap-2">
              <input ref={file} type="file" accept="application/pdf" className="hidden" aria-label="PDF 파일" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; if (f.type !== "application/pdf") return setNote("PDF 파일만 첨부할 수 있습니다."); if (f.size > MAX_PDF) return setNote("PDF는 10MB 이하만 첨부할 수 있습니다."); setNote(""); setPdf(f); }} />
              <Button size="icon" aria-label="PDF 첨부" disabled={busy || !connected} onClick={() => file.current?.click()}><Paperclip /></Button>
              <Textarea ref={input} aria-label="질문" className="max-h-40 min-h-10 flex-1" rows={1} maxLength={8000} placeholder="예: NOI 25억, 매입가 520억이면 Cap Rate는?" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
              {busy ? <Button size="icon" aria-label="답변 중지" onClick={() => abort.current?.abort()}><Square /></Button> : <Button type="submit" size="icon" variant="primary" aria-label="보내기" disabled={!text.trim() || !connected}><Send /></Button>}
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
