"use client";
import { Check, X } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { PRACTICES, QUIZZES, type Practice, type Quiz, type Step, type TrackId } from "@/lib/curriculum";
import { useVault } from "@/lib/store";
import { seededShuffle } from "@/lib/study";
import { fmtNum, parseNum } from "@/lib/units";
import { Badge, Button, Input } from "./ui";

type Q = Quiz & { track: TrackId };
type P = Practice & { track: TrackId };
export type AnyQuestion = ({ kind: "quiz" } & Q) | ({ kind: "practice" } & P);
export const QUESTIONS: AnyQuestion[] = [...QUIZZES.map((q) => ({ kind: "quiz" as const, ...q })), ...PRACTICES.map((q) => ({ kind: "practice" as const, ...q }))];
export const findQuestion = (id: string) => QUESTIONS.find((q) => q.id === id);
export const levelTone = { 기초: "good", 중급: "warn", 고급: "bad" } as const;
export const isPracticeCorrect = (p: Practice, v: number) => Number.isFinite(v) && Math.abs(v - p.answer) <= p.tolerance;

export function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="divide-y rounded-md border">
      {steps.map((s, i) => (
        <li key={i} className="grid gap-x-4 gap-y-0.5 px-3.5 py-3 sm:grid-cols-[1fr_auto]">
          <span className="text-sm font-medium">{i + 1}. {s.label}</span>
          <span className="num font-semibold text-gold sm:row-span-2 sm:self-center sm:text-right">{fmtNum(s.result, 4)}{s.unit === "%" || s.unit === "%p" ? s.unit : ` ${s.unit}`}</span>
          <span className="num text-[13.5px] text-ink-2">{s.expr}{s.source && <span className="ml-2 text-ink-3">← {s.source}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

export function Choices({ q, seed, value, onPick, reveal }: { q: Quiz; seed: number; value: number | null; onPick: (i: number) => void; reveal: boolean }) {
  const order = useMemo(() => seededShuffle([0, 1, 2, 3], seed), [seed]);
  return (
    <div role="radiogroup" aria-label="보기" className="grid gap-2">
      {order.map((i, n) => {
        const right = reveal && i === q.answer;
        const wrong = reveal && i === value && i !== q.answer;
        return (
          <button key={i} type="button" role="radio" aria-checked={value === i} disabled={reveal} onClick={() => onPick(i)}
            className={cn("flex min-h-11 items-center gap-3 rounded-md border border-line-strong px-3.5 py-2 text-left text-sm disabled:cursor-default", !reveal && "hover:bg-raised", value === i && "border-gold bg-gold/10", right && "border-good bg-good/10", wrong && "border-bad bg-bad/10")}>
            <span className="num text-ink-3">{n + 1}</span><span className="flex-1">{q.choices[i]}</span>
            {right && <Check className="size-4 text-good" aria-label="정답" />}{wrong && <X className="size-4 text-bad" aria-label="오답" />}
          </button>
        );
      })}
    </div>
  );
}

/** 바로 채점하고 결과를 저장하는 문제 카드 */
export function QuestionCard({ q, index, onDone }: { q: AnyQuestion; index?: number; onDone?: (ok: boolean) => void }) {
  const answer = useVault((s) => s.answer);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [pick, setPick] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<"open" | "right" | "wrong">("open");
  const done = state !== "open";
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (done) return;
    const ok = q.kind === "quiz" ? pick === q.answer : isPracticeCorrect(q, parseNum(text));
    setState(ok ? "right" : "wrong");
    answer(q.id, q.track, ok);
    onDone?.(ok);
  };
  const can = q.kind === "quiz" ? pick != null : Number.isFinite(parseNum(text));
  return (
    <form onSubmit={submit} className="rounded-lg border bg-surface p-4 sm:p-5">
      <div className="mb-2 flex items-center gap-2"><Badge tone={levelTone[q.level]}>{q.level}</Badge><span className="text-[13px] text-ink-3">{index != null && `문제 ${index} · `}{q.kind === "quiz" ? "객관식" : "실무형 계산"}</span></div>
      <p className="mb-4 font-medium">{q.q}</p>
      {q.kind === "quiz" ? <Choices q={q} seed={seed} value={pick} onPick={setPick} reveal={done} /> : (
        <div className="flex max-w-xs items-center gap-2"><Input value={text} onChange={(e) => setText(e.target.value)} disabled={done} inputMode="decimal" aria-label={`답 (${q.unit})`} className="num text-right" /><span className="shrink-0 text-sm text-ink-2">{q.unit}</span></div>
      )}
      {!done ? <Button type="submit" variant="primary" className="mt-4" disabled={!can}>정답 확인</Button> : (
        <div className="mt-4 space-y-3 border-t pt-4">
          <p role="status" className={cn("font-semibold", state === "right" ? "text-good" : "text-bad")}>{state === "right" ? "정답입니다." : `오답입니다.${q.kind === "practice" ? ` 정답은 ${fmtNum(q.answer, 3)}${q.unit}입니다.` : ""} 오답노트에 저장했습니다.`}</p>
          {q.kind === "practice" && <StepList steps={q.steps} />}
          <p className="text-sm text-ink-2">{q.explain}</p>
          <Button size="sm" onClick={() => { setState("open"); setPick(null); setText(""); setSeed(Math.floor(Math.random() * 1e9)); }}>다시 풀기</Button>
        </div>
      )}
    </form>
  );
}
