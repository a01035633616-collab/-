"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { findQuestion, levelTone, QuestionCard } from "@/components/quiz";
import { Badge, Button, Card, Empty, PageHead, StatStrip } from "@/components/ui";
import { TRACKS } from "@/lib/curriculum";
import { dueReviews, useVault } from "@/lib/store";
import { dayKey, REVIEW_STEPS } from "@/lib/study";

export default function Review() {
  const wrong = useVault((s) => s.wrong);
  const remove = useVault((s) => s.removeWrong);
  const today = dayKey();
  const items = Object.values(wrong).filter((w) => findQuestion(w.qid)).sort((a, b) => a.due.localeCompare(b.due));
  const due = items.filter((w) => w.due <= today);
  // 복습 도중 목록이 바뀌어도 순서가 흔들리지 않도록 시작할 때 묶음을 고정합니다.
  const [session, setSession] = useState<string[] | null>(null);
  const [pos, setPos] = useState(0);
  const [answered, setAnswered] = useState(false);
  const q = useMemo(() => (session ? findQuestion(session[pos]) : undefined), [session, pos]);
  const start = (ids: string[]) => { setSession(ids); setPos(0); setAnswered(false); };
  if (session) return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="복습" desc={`${Math.min(pos + 1, session.length)} / ${session.length}`}><Button onClick={() => setSession(null)}>목록으로</Button></PageHead>
      {q ? <><QuestionCard key={q.id + pos} q={q} onDone={() => setAnswered(true)} /><div className="mt-4 flex justify-end"><Button variant="primary" disabled={!answered} onClick={() => { setPos(pos + 1); setAnswered(false); }}>{pos + 1 < session.length ? "다음 문제" : "복습 마치기"}</Button></div></>
        : <Card><Empty action={<Button onClick={() => setSession(null)}>오답노트 보기</Button>}>복습을 마쳤습니다. 다음 복습일이 갱신되었습니다.</Empty></Card>}
    </div>
  );
  return (
    <>
      <PageHead title="오답노트" desc={`틀린 문제는 다음 날부터 ${REVIEW_STEPS.join("·")}일 간격으로 복습합니다. ${REVIEW_STEPS.length}번 연속으로 맞히면 목록에서 빠집니다.`}>
        <Button variant="primary" disabled={!due.length} onClick={() => start(dueReviews(useVault.getState()).map((w) => w.qid).filter(findQuestion))}>오늘 복습 {due.length}개 시작</Button>
      </PageHead>
      <StatStrip className="mb-4 md:grid-cols-3" items={[{ label: "전체 오답", value: `${items.length}개` }, { label: "오늘 복습", value: `${due.length}개`, tone: due.length ? "gold" : undefined }, { label: "다음 복습일", value: items.find((w) => w.due > today)?.due ?? "—" }]} />
      {items.length ? <ul className="divide-y rounded-lg border bg-surface">{items.map((w) => { const x = findQuestion(w.qid)!; return (
        <li key={w.qid} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:flex-nowrap"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{x.q}</p><p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-3"><Badge tone={levelTone[x.level]}>{x.level}</Badge>{TRACKS.find((t) => t.id === x.track)!.short} · {w.count}회 틀림 · 복습 {w.stage}/{REVIEW_STEPS.length}단계 · {w.due <= today ? <span className="text-gold">오늘 복습</span> : `${w.due} 예정`}</p></div>
          <div className="flex gap-1.5"><Button size="sm" onClick={() => start([w.qid])}>풀기</Button><Button size="sm" variant="ghost" onClick={() => remove(w.qid)}>삭제</Button></div></li>); })}</ul>
        : <Card><Empty action={<Button asChild><Link href="/exam">모의시험 보기</Link></Button>}>저장된 오답이 없습니다. 시험이나 확인 문제에서 틀리면 자동으로 저장됩니다.</Empty></Card>}
    </>
  );
}
