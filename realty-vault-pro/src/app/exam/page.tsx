"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HBars } from "@/components/charts";
import { CausePicker, Choices, levelTone, StepList } from "@/components/quiz";
import { Badge, Button, Card, DataTable, Input, Labeled, PageHead, Select, StatStrip } from "@/components/ui";
import { cn } from "@/lib/cn";
import { setLeaveGuard } from "@/lib/leave-guard";
import { isExamKind, makePaper, PAPER_TITLE } from "@/lib/plan";
import { guessCause, isPracticeCorrect, QUESTIONS, vary, type AnyQuestion } from "@/lib/questions";
import { TRACKS, type Level, type TrackId } from "@/lib/curriculum";
import { useVault } from "@/lib/store";
import { dayKey, seededShuffle, trackStats, weakest, type ExamKind, type ExamRecord } from "@/lib/study";
import { fmtNum, fmtPct, parseNum } from "@/lib/units";

type Ans = number | string | undefined;
const isRight = (q: AnyQuestion, a: Ans) => (q.kind === "quiz" ? a === q.answer : typeof a === "string" && isPracticeCorrect(q, parseNum(a)));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

interface Paper { title: string; qs: AnyQuestion[]; seed: number; kind?: ExamKind }
const preset = (kind: ExamKind): Paper | null => { const seed = Math.floor(Math.random() * 1e9), qs = makePaper(useVault.getState(), kind, seed); return qs.length ? { title: PAPER_TITLE[kind], qs, seed, kind } : null; };

export default function Exam() {
  const m = useSearchParams().get("m");
  return <Room key={m} kind={isExamKind(m) ? m : null} />;
}
function Room({ kind }: { kind: ExamKind | null }) {
  const [paper, setPaper] = useState<Paper | null>(() => (kind ? preset(kind) : null));
  const [result, setResult] = useState<{ rec: ExamRecord; answers: Ans[] } | null>(null);
  if (paper && result) return <Result paper={paper} {...result} onClose={() => { setPaper(null); setResult(null); }} />;
  if (paper) return <Run key={paper.seed} paper={paper} onDone={(rec, answers) => setResult({ rec, answers })} />;
  return <Setup onStart={setPaper} />;
}

function Setup({ onStart }: { onStart: (p: Paper) => void }) {
  const [can] = useState(() => (["daily", "review", "weak"] as const).map((k) => ({ k, n: makePaper(useVault.getState(), k, 1).length })));
  const [track, setTrack] = useState("all");
  const [level, setLevel] = useState<"all" | Level>("all");
  const [count, setCount] = useState(10);
  const [calc, setCalc] = useState(true);
  const attempts = useVault((s) => s.attempts);
  const exams = useVault((s) => s.exams);
  const weak = useMemo(() => weakest(trackStats(attempts)), [attempts]);
  const pool = QUESTIONS.filter((q) => (track === "all" || (track === "weak" ? weak.some((w) => w.id === q.track) : q.track === track)) && (level === "all" || q.level === level) && (calc || q.kind === "quiz"));
  const name = track === "all" ? "종합" : track === "weak" ? "취약 분야" : TRACKS.find((t) => t.id === track)!.short;
  const start = () => { const seed = Math.floor(Math.random() * 1e9); onStart({ title: `${name}${level === "all" ? "" : ` ${level}`} 모의시험`, qs: seededShuffle(pool, seed).slice(0, count).map((q, i) => vary(q, seed + i + 1)), seed }); };
  return (
    <>
      <PageHead title="모의시험" desc="분야와 난이도를 골라 시험을 봅니다. 객관식은 문제당 1분, 계산문제는 3분을 주고 시간이 끝나면 자동으로 제출합니다. 계산문제는 볼 때마다 숫자가 바뀝니다." />
      <div className="mb-4 grid gap-2 sm:grid-cols-3">{can.map(({ k, n }) => <button key={k} type="button" disabled={!n} onClick={() => { const p = preset(k); if (p) onStart(p); }} className="rounded-lg border bg-surface px-4 py-3 text-left enabled:hover:border-gold disabled:opacity-60"><span className="block text-sm font-semibold">{PAPER_TITLE[k]} {n > 0 && <span className="num text-gold">{n}문제</span>}</span><span className="mt-0.5 block text-[13px] text-ink-2">{n ? { daily: "오늘 배운 강의에서 출제", review: "복습일이 된 오답과 배운 내용에서 출제", weak: "오답 원인과 취약 분야에 맞춰 출제" }[k] : { daily: "오늘 강의를 완료하면 볼 수 있습니다.", review: "강의를 하나 완료하면 볼 수 있습니다.", weak: "보완이 필요한 문제가 없습니다." }[k]}</span></button>)}</div>
      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <Card title="직접 고르기"><div className="space-y-4">
          <Labeled label="분야"><Select value={track} onChange={(e) => setTrack(e.target.value)}><option value="all">전체 분야</option>{weak.length > 0 && <option value="weak">취약 분야만</option>}{TRACKS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Labeled>
          <Labeled label="난이도"><Select value={level} onChange={(e) => setLevel(e.target.value as Level | "all")}><option value="all">전체</option><option>기초</option><option>중급</option><option>고급</option></Select></Labeled>
          <Labeled label="문항 수"><Select value={count} onChange={(e) => setCount(+e.target.value)}>{[5, 10, 20, 30].map((n) => <option key={n} value={n}>{n}문항</option>)}</Select></Labeled>
          <label className="flex min-h-10 items-center gap-2.5 text-sm"><input type="checkbox" checked={calc} onChange={(e) => setCalc(e.target.checked)} className="size-4 accent-[#c0912f]" />실무형 계산문제 포함</label>
          {pool.length < count && <p className="text-[13px] text-ink-3">{pool.length ? `조건에 맞는 문제가 ${pool.length}개라 ${pool.length}문항으로 출제합니다.` : "조건에 맞는 문제가 없습니다. 조건을 바꿔주세요."}</p>}
          <Button variant="primary" className="w-full" disabled={!pool.length} onClick={start}>시험 시작</Button>
        </div></Card>
        <Card title="응시 기록">{exams.length ? <DataTable head={["시험", "점수", "정답", "소요시간", "응시일"]} rows={[...exams].reverse().slice(0, 15).map((e) => [e.title, `${e.score}점`, `${e.correct}/${e.total}`, clock(e.seconds), dayKey(e.at)])} /> : <p className="text-sm text-ink-2">응시 기록이 없습니다.</p>}</Card>
      </div>
    </>
  );
}

function Run({ paper, onDone }: { paper: Paper; onDone: (r: ExamRecord, a: Ans[]) => void }) {
  const { qs } = paper;
  const limit = useMemo(() => qs.reduce((s, q) => s + (q.kind === "quiz" ? 60 : 180), 0), [qs]);
  const [at, setAt] = useState(0);
  const [ans, setAns] = useState<Ans[]>(() => qs.map(() => undefined));
  const [left, setLeft] = useState(limit);
  const [confirm, setConfirm] = useState(false);
  const t0 = useRef(0);
  useEffect(() => setLeaveGuard("시험을 보는 중입니다. 나가면 지금까지 고른 답이 사라지고 점수도 기록되지 않습니다."), []);
  const sent = useRef(false);
  const ansRef = useRef(ans);
  useEffect(() => { ansRef.current = ans; }, [ans]);
  const submit = useCallback(() => {
    if (sent.current) return;
    sent.current = true;
    const a = ansRef.current;
    const v = useVault.getState();
    const byTrack: ExamRecord["byTrack"] = {};
    let correct = 0;
    qs.forEach((q, i) => {
      const ok = isRight(q, a[i]);
      if (ok) correct++;
      const b = (byTrack[q.track] ??= { total: 0, correct: 0 });
      b.total++; if (ok) b.correct++;
      v.answer(q.id, q.track, ok, ok ? undefined : guessCause(q, typeof a[i] === "string" ? parseNum(a[i]) : NaN));
    });
    const rec: ExamRecord = { id: crypto.randomUUID(), at: new Date().toISOString(), title: paper.title, total: qs.length, correct, score: Math.round((correct / qs.length) * 100), seconds: Math.min(limit, Math.round((Date.now() - t0.current) / 1000)), byTrack, ...(paper.kind && { kind: paper.kind }) };
    v.addExam(rec);
    onDone(rec, a);
  }, [qs, paper.title, paper.kind, limit, onDone]);
  useEffect(() => {
    t0.current = Date.now();
    const id = setInterval(() => { const l = Math.max(0, limit - Math.floor((Date.now() - t0.current) / 1000)); setLeft(l); if (l === 0) submit(); }, 500);
    return () => clearInterval(id);
  }, [limit, submit]);
  const q = qs[at];
  const set = (v: Ans) => { setConfirm(false); setAns((a) => a.map((x, i) => (i === at ? v : x))); };
  const answered = ans.filter((a) => a !== undefined && a !== "").length;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between"><h1 className="text-lg font-bold">{paper.title}</h1><span className={cn("num text-lg font-semibold", left < 60 ? "text-bad" : "text-gold")} aria-label="남은 시간">{clock(left)}</span></div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="문항 이동">{qs.map((x, i) => <button key={x.id} type="button" aria-label={`${i + 1}번${ans[i] !== undefined && ans[i] !== "" ? " 답변함" : ""}`} aria-current={i === at} onClick={() => setAt(i)} className={cn("num size-9 rounded border border-line-strong text-sm text-ink-3", ans[i] !== undefined && ans[i] !== "" && "bg-raised text-ink", i === at && "border-gold text-gold")}>{i + 1}</button>)}</div>
      <Card>
        <div className="mb-2 flex gap-2"><Badge tone={levelTone[q.level]}>{q.level}</Badge><Badge>{TRACKS.find((t) => t.id === q.track)!.short}</Badge></div>
        <p className="mb-5 text-[17px] font-medium leading-relaxed">{at + 1}. {q.q}</p>
        {q.kind === "quiz" ? <Choices q={q} seed={paper.seed + at} value={(ans[at] as number) ?? null} onPick={set} reveal={false} /> : <div className="flex max-w-xs items-center gap-2"><Input key={q.id} inputMode="decimal" className="num text-right" aria-label={`답 (${q.unit})`} value={(ans[at] as string) ?? ""} onChange={(e) => set(e.target.value)} /><span className="shrink-0 text-sm text-ink-2">{q.unit}</span></div>}
      </Card>
      <div className="mt-4 flex justify-between gap-2"><Button disabled={at === 0} onClick={() => setAt(at - 1)}>이전</Button>
        <div className="flex gap-2">{at < qs.length - 1 && <Button onClick={() => setAt(at + 1)}>다음</Button>}<Button variant={answered === qs.length ? "primary" : "outline"} onClick={() => (answered === qs.length || confirm ? submit() : setConfirm(true))}>{confirm ? "그래도 제출" : "제출"}</Button></div></div>
      {confirm && <p role="alert" className="mt-3 text-right text-sm text-warn">답하지 않은 문제가 {qs.length - answered}개 있습니다. 제출하면 오답으로 처리합니다.</p>}
    </div>
  );
}

function Result({ paper, rec, answers, onClose }: { paper: { qs: AnyQuestion[] }; rec: ExamRecord; answers: Ans[]; onClose: () => void }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="시험 결과" desc={rec.title}><Button variant="primary" onClick={onClose}>새 시험 보기</Button></PageHead>
      <StatStrip className="grid-cols-3 md:grid-cols-3" items={[{ label: "점수", value: `${rec.score}점`, tone: rec.score >= 80 ? "good" : rec.score < 60 ? "bad" : "gold" }, { label: "정답", value: `${rec.correct}/${rec.total}` }, { label: "소요시간", value: clock(rec.seconds) }]} />
      <Card title="분야별 결과"><HBars max={1} rows={(Object.entries(rec.byTrack) as [TrackId, { total: number; correct: number }][]).map(([k, v]) => ({ label: TRACKS.find((t) => t.id === k)!.short, value: v.correct / v.total, display: `${fmtPct(v.correct / v.total, 0)} (${v.correct}/${v.total})` }))} /></Card>
      {paper.qs.map((q, i) => { const ok = isRight(q, answers[i]); const a = answers[i]; return (
        <details key={q.id} open={!ok} className="rounded-lg border bg-surface"><summary className="flex min-h-12 items-start gap-3 px-4 py-3 text-sm"><Badge tone={ok ? "good" : "bad"} className="mt-0.5">{ok ? "정답" : "오답"}</Badge><span className="font-medium">{i + 1}. {q.q}</span></summary>
          <div className="space-y-3 border-t px-4 py-4 text-sm">
            <p>내 답: <b>{a === undefined || a === "" ? "답하지 않음" : q.kind === "quiz" ? q.choices[a as number] : `${a}${q.unit}`}</b>{!ok && <> · 정답: <b className="text-good">{q.kind === "quiz" ? q.choices[q.answer] : `${fmtNum(q.answer, 3)}${q.unit}`}</b></>}</p>
            {q.kind === "practice" && <StepList steps={q.steps} />}<p className="text-ink-2">{q.explain}</p>{!ok && <CausePicker qid={q.id} />}
          </div></details>); })}
    </div>
  );
}
