"use client";
import { Download, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NumField } from "@/components/num-field";
import { Badge, Button, Card, Dialog, Input, Labeled, Notice, PageHead } from "@/components/ui";
import { codeOk, fetchStatus, getCode, setCode, type ApiStatus } from "@/lib/api";
import { clearDrafts } from "@/lib/drafts";
import { cloud, cloudEnabled, downloadSnapshot, upload } from "@/lib/cloud";
import { download, DownloadError } from "@/lib/export/download";
import { ARTIFACT } from "@/lib/platform";
import { parseBackup, pickData, useVault, type VaultData } from "@/lib/store";
import { cn } from "@/lib/cn";
import { WEEKDAYS } from "@/lib/plan";
import { dayKey } from "@/lib/study";
import { useSync } from "@/lib/sync-status";

export default function Settings() {
  const s = useVault();
  const [status, setStatus] = useState<ApiStatus | null | undefined>(undefined);
  const [code, setC] = useState(getCode());
  const [msg, setMsg] = useState<{ tone: "neutral" | "bad"; text: string } | null>(null);
  const [incoming, setIncoming] = useState<VaultData | null>(null);
  const [reset, setReset] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { void fetchStatus().then(setStatus); }, []);
  const read = async (f?: File) => {
    if (!f) return;
    try { if (f.size > 20e6) throw 0; setIncoming(parseBackup(JSON.parse(await f.text()))); setMsg(null); } catch { setMsg({ tone: "bad", text: "이 앱에서 만든 백업 파일이 아니거나 내용이 손상되었습니다. 기존 데이터는 바뀌지 않았습니다." }); }
  };
  const row = (name: string, on: boolean | undefined, use: string, env: string) => <li key={name} className="flex items-start justify-between gap-3 py-3 text-sm"><span>{name}<span className="block text-[13px] text-ink-3">{use}</span>{!on && <code className="mt-1 block text-xs text-ink-3">{env}</code>}</span><Badge tone={on ? "good" : "neutral"}>{status === undefined ? "확인 중" : status === null ? "확인 불가" : on ? "키 설정됨" : "미연결"}</Badge></li>;
  const goal = (k: "goalLessons" | "goalQuestions" | "goalTerms" | "goalDaily", l: string) => <NumField label={l} kind="number" suffix="개" value={s.settings[k]} onChange={(v) => { if (Number.isInteger(v) && v >= 0 && v <= 50) s.setSettings({ [k]: v }); }} />;
  return (
    <>
      <PageHead title="설정" desc={ARTIFACT ? "학습 목표, 데이터 저장, 백업을 관리합니다." : "데이터는 이 브라우저에 저장됩니다. 브라우저 데이터를 지우면 함께 삭제되므로 정기적으로 백업하세요."} />
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="학습 일정과 분량">
          <p className="mb-2 text-[13px] text-ink-2">신규 학습을 하는 요일</p>
          <div role="group" aria-label="신규 학습 요일" className="mb-4 flex gap-1.5">{WEEKDAYS.map((w, i) => { const on = s.settings.studyDays.includes(i); return <button key={w} type="button" aria-pressed={on} onClick={() => s.setSettings({ studyDays: on ? s.settings.studyDays.filter((d) => d !== i) : [...s.settings.studyDays, i].sort() })} className={cn("h-10 min-w-0 flex-1 rounded-md border border-line-strong text-sm text-ink-3", on && "border-gold bg-gold/10 font-semibold text-gold")}>{w}</button>; })}</div>
          <div className="grid grid-cols-2 gap-3">{goal("goalLessons", "하루 신규 강의")}{goal("goalTerms", "하루 신규 용어")}{goal("goalDaily", "당일 학습시험 문제")}{goal("goalQuestions", "누적 복습시험 문제")}</div>
          <p className="mt-3 text-[13px] text-ink-3">고르지 않은 요일에는 신규 학습 대신 누적 복습과 취약점 맞춤시험을 배정합니다.</p>
        </Card>
        <Card title="백업과 복원"><p className="mb-3 text-sm text-ink-2">학습 기록, 오답노트, 프로젝트, 모니터링, AI 대화가 파일에 포함됩니다.</p><div className="flex flex-wrap gap-2"><Button onClick={async () => { try { await download(new Blob([JSON.stringify(pickData(useVault.getState()))], { type: "application/json" }), `realty-vault-backup-${dayKey()}.json`); setMsg({ tone: "neutral", text: "백업 파일을 만들었습니다." }); } catch (e) { setMsg({ tone: "bad", text: e instanceof DownloadError ? e.message : "백업 파일을 만들지 못했습니다." }); } }}><Download />백업 내려받기</Button><Button onClick={() => file.current?.click()}><Upload />파일에서 복원</Button><input ref={file} type="file" accept="application/json,.json" aria-label="백업 파일" className="hidden" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} /></div></Card>
        {ARTIFACT && <Card title="데이터 저장"><SyncInfo /></Card>}
        {ARTIFACT && <Card title="이 버전에서 쓸 수 있는 연결"><ul className="-my-3 divide-y">{[["AI 비서", !!status?.ai.connected, "내 Claude 계정의 사용량으로 답합니다."], ["정책 모니터링 웹 검색", !!status?.webSearch, "Claude가 웹에서 찾아 옵니다."], ["토지 공공데이터 자동 조회", false, "이 버전에서는 직접 입력합니다. 서버에 설치한 버전에서만 됩니다."]].map(([n, on, d]) => <li key={String(n)} className="flex items-start justify-between gap-3 py-3 text-sm"><span>{n}<span className="block text-[13px] text-ink-3">{d}</span></span><Badge tone={on ? "good" : "neutral"}>{status === undefined ? "확인 중" : on ? "사용 가능" : "사용 불가"}</Badge></li>)}</ul></Card>}
        {!ARTIFACT && <><Card title="API 연결 상태"><ul className="-my-3 divide-y">{row(`AI 비서${status?.ai.connected ? ` (${status.ai.provider})` : ""}`, status?.ai.connected, status?.ai.model ?? "질문, PDF 분석, 보고서 초안", "ANTHROPIC_API_KEY 또는 OPENAI_API_KEY")}{row("VWorld", status?.vworld, "주소, 용도지역, 개발제한구역, 공시지가", "VWORLD_API_KEY")}{row("공공데이터포털", status?.dataGoKr, "실거래가, 건축물대장, 나라장터 용역", "DATA_GO_KR_API_KEY")}{row("카카오 로컬", status?.kakao, "가장 가까운 지하철역 거리", "KAKAO_REST_API_KEY")}</ul><p className="mt-4 border-t pt-3 text-[13px] text-ink-3">키는 서버 환경변수로만 설정하며 이 화면에서는 입력받지 않습니다. 표시는 키가 있는지를 뜻하며, 제공기관의 승인 여부까지 확인하지는 않습니다.</p></Card>
        <Card title="접근코드"><p className="mb-3 text-sm text-ink-2">{status?.needsCode ? "이 서버의 외부 API를 쓰려면 관리자가 정한 접근코드가 필요합니다." : "서버에 접근코드가 설정된 경우에만 입력하세요."} 탭을 닫으면 지워집니다.</p><form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (code && !codeOk(code)) return setMsg({ tone: "bad", text: "접근코드는 공백 없는 영문, 숫자, 기호만 쓸 수 있습니다." }); setCode(code); setMsg({ tone: "neutral", text: code ? "접근코드를 저장했습니다." : "접근코드를 지웠습니다." }); }}><Labeled label="접근코드" className="flex-1"><Input type="password" autoComplete="off" value={code} onChange={(e) => setC(e.target.value)} /></Labeled><Button type="submit">저장</Button></form></Card>
        <Card title="클라우드 동기화">{cloudEnabled ? <Cloud onLoad={setIncoming} /> : <p className="text-sm text-ink-2">연결되지 않았습니다. Supabase를 설정하면 여러 기기에서 같은 데이터를 쓸 수 있습니다. 설정 방법은 README에 있습니다.</p>}</Card>
        </>}
        <Card title="데이터 초기화"><p className="mb-3 text-sm text-ink-2">{ARTIFACT ? "" : "이 브라우저에 "}저장된 모든 학습 기록과 프로젝트를 삭제합니다.</p><Button variant="danger" onClick={() => setReset(true)}>모든 데이터 삭제</Button></Card>
      </div>
      <Dialog open={reset} onOpenChange={setReset} title="모든 데이터를 삭제할까요?" description="되돌릴 수 없습니다. 필요하면 먼저 백업하세요."><div className="mt-4 flex justify-end gap-2"><Button onClick={() => setReset(false)}>취소</Button><Button variant="danger" onClick={() => { s.reset(); clearDrafts(); setReset(false); setMsg({ tone: "neutral", text: "모든 데이터를 삭제했습니다." }); }}>삭제</Button></div></Dialog>
      <Dialog open={!!incoming} onOpenChange={(o) => !o && setIncoming(null)} title="현재 데이터를 바꿀까요?" description={`불러올 데이터: 프로젝트 ${incoming?.projects.length ?? 0}개, 문제 풀이 ${incoming?.attempts.length ?? 0}건. 현재 데이터(프로젝트 ${s.projects.length}개)는 사라집니다.`}><div className="mt-4 flex justify-end gap-2"><Button onClick={() => setIncoming(null)}>취소</Button><Button variant="primary" onClick={() => { s.replaceAll(incoming!); setIncoming(null); setMsg({ tone: "neutral", text: "데이터를 불러왔습니다." }); }}>바꾸기</Button></div></Dialog>
    </>
  );
}
function SyncInfo() {
  const { state, at } = useSync();
  return <p role="status" className="text-sm text-ink-2">{{
    loading: "저장된 데이터를 확인하고 있습니다.", saving: "내 Claude 계정에 저장하고 있습니다.",
    saved: `내 Claude 계정에 자동으로 저장됩니다. 다른 기기에서 이 링크를 열어도 이어서 쓸 수 있고, 다른 사람에게는 보이지 않습니다.${at ? ` (마지막 저장 ${new Date(at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })})` : ""}`,
    local: "이 화면에서는 계정에 저장할 수 없어 이 브라우저에만 저장됩니다. 중요한 내용은 백업하세요.",
    error: "계정에 저장하지 못했습니다. 변경사항은 이 브라우저에만 있으며, 다음 변경 때 다시 저장합니다.",
    full: "저장 공간이 가득 찼습니다. 백업한 뒤 오래된 프로젝트나 AI 대화를 삭제하세요.",
  }[state]}</p>;
}
function Cloud({ onLoad }: { onLoad: (d: VaultData) => void }) {
  const [user, setUser] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  useEffect(() => {
    let off = () => {};
    void cloud().then((c) => { const { data } = c.auth.onAuthStateChange((_, s) => setUser(s?.user.email ?? null)); off = () => data.subscription.unsubscribe(); });
    return () => off();
  }, []);
  const run = async (f: () => Promise<string>) => { setBusy(true); setMsg(""); try { setMsg(await f()); } catch (e) { setMsg(`처리하지 못했습니다. ${(e as Error)?.message ?? ""}`); } finally { setBusy(false); } };
  const push = (force: boolean) => run(async () => { const r = await upload(pickData(useVault.getState()), force); setConflict(r === "conflict"); return r === "ok" ? "클라우드에 저장했습니다." : "다른 기기에서 저장한 데이터가 있습니다. 먼저 불러오거나 덮어쓰세요."; });
  return (
    <div className="space-y-3 text-sm">
      {user ? <><p className="text-ink-2">{user}로 로그인했습니다. 자동 동기화는 하지 않으므로 버튼을 눌러 저장하거나 불러오세요.</p><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => push(false)}>클라우드에 저장</Button><Button disabled={busy} onClick={() => run(async () => { const d = await downloadSnapshot(); if (!d) return "저장된 데이터가 없습니다."; setConflict(false); onLoad(d); return ""; })}>불러오기</Button>{conflict && <Button variant="danger" disabled={busy} onClick={() => push(true)}>덮어쓰기</Button>}<Button variant="ghost" disabled={busy} onClick={() => run(async () => { await (await cloud()).auth.signOut(); return ""; })}>로그아웃</Button></div></>
        : <form className="grid gap-2.5" onSubmit={(e) => { e.preventDefault(); void run(async () => { const { error } = await (await cloud()).auth.signInWithPassword({ email, password: pw }); if (error) throw error; setPw(""); return ""; }); }}><Labeled label="이메일"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Labeled><Labeled label="비밀번호 (8자 이상)"><Input type="password" required minLength={8} autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Labeled><div className="flex gap-2"><Button type="submit" variant="primary" disabled={busy}>로그인</Button><Button disabled={busy || !email || pw.length < 8} onClick={() => run(async () => { const { data, error } = await (await cloud()).auth.signUp({ email, password: pw }); if (error) throw error; return data.session ? "가입했습니다." : "확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인하세요."; })}>회원가입</Button></div></form>}
      {msg && <p role="status" className="text-ink-2">{msg}</p>}
    </div>
  );
}
