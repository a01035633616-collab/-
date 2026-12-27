"use client";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { HBars, LinesChart } from "@/components/charts";
import { Badge, Button, Card, Empty, PageHead, StatStrip } from "@/components/ui";
import { cn } from "@/lib/cn";
import { newDrafts } from "@/lib/drafts";
import { nextLesson, resumeLesson, todayPlan } from "@/lib/plan";
import { LESSONS, QUIZZES, TERMS } from "@/lib/curriculum";
import { daysBetween, leaseState } from "@/lib/engine/rent";
import { newHref, PROJECT_LABEL, projectHref } from "@/lib/projects";
import { dueReviews, useVault } from "@/lib/store";
import { dayKey, overallProgress, trackStats, weakest } from "@/lib/study";
import { fmtPct } from "@/lib/units";

export default function Dashboard() {
  const s = useVault();
  const today = dayKey();
  const done = LESSONS.filter((l) => s.lessonsDone[l.id]).length;
  const known = TERMS.filter((t) => s.terms[t.id]?.status === "known").length;
  const learning = TERMS.filter((t) => s.terms[t.id]?.status === "learning").length;
  const solved = new Set(s.attempts.map((a) => a.qid));
  const solvedQuiz = QUIZZES.filter((q) => solved.has(q.id)).length;
  const stats = trackStats(s.attempts);
  const weak = weakest(stats);
  const due = dueReviews(s, today).length;
  // 예시로 표시한 자료는 알리지 않습니다.
  const expiring = s.projects.flatMap((p) => (p.type === "rent" && !p.isSample ? p.data.leases.filter((l) => leaseState(l, today) === "active" && daysBetween(today, l.end) <= 180).map((l) => ({ p, l, left: daysBetween(today, l.end) })) : [])).sort((a, b) => a.left - b.left);
  const last = s.exams.at(-1);
  const prev = s.exams.at(-2);
  const next = nextLesson(s);
  const plan = todayPlan(s);
  const first = plan.tasks.find((t) => t.now < t.goal && !t.blocked);
  const [drafts] = useState(newDrafts);
  const lesson = resumeLesson(s);
  const recent = s.projects[0];
  const resume = [
    ...(lesson ? [{ href: `/learn/lesson?id=${lesson.id}`, kind: "읽던 강의", name: lesson.title }] : []),
    ...drafts.slice(-1).map((p) => ({ href: newHref(p.type), kind: "저장하지 않은 입력", name: p.name || PROJECT_LABEL[p.type] })),
    ...(recent ? [{ href: projectHref(recent), kind: "최근 프로젝트", name: recent.name }] : []),
  ];
  return (
    <>
      <PageHead title="대시보드" desc={new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}>
        <Button asChild variant="primary"><Link href={first?.href ?? (next ? `/learn/lesson?id=${next.id}` : "/exam")}>{first ? `${first.label} 시작하기` : next ? "학습 더 하기" : "모의시험 보기"}<ArrowRight /></Link></Button>
      </PageHead>
      {due > 0 && <Link href="/review" className="mb-4 flex items-center justify-between rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 text-sm hover:bg-gold/15"><span>오늘 복습할 오답이 <b className="num text-gold">{due}개</b> 있습니다.</span><span className="flex items-center gap-1 font-medium text-gold">복습하기<ArrowRight className="size-4" /></span></Link>}
      {expiring.length > 0 && <Link href={projectHref(expiring[0].p)} className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-sm hover:bg-warn/15"><span>180일 안에 만기인 임대차 계약이 <b className="num text-warn">{expiring.length}건</b> 있습니다. 가장 빠른 계약: {expiring[0].l.tenant || expiring[0].p.name} ({expiring[0].left}일 남음)</span><ArrowRight className="size-4 shrink-0 text-warn" /></Link>}
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card title={`오늘의 학습 (${plan.study ? "신규 학습일" : "복습일"})`} className={resume.length ? "lg:col-span-2" : "lg:col-span-3"} action={<Link href="/settings" className="text-[13px] text-ink-2 hover:text-gold">일정 변경</Link>} bodyClass="py-1 sm:py-1">
          {plan.done && <p role="status" className="border-b py-3 text-sm font-medium text-good">오늘 계획을 모두 마쳤습니다.</p>}
          {plan.tasks.length ? <ul className="divide-y">{plan.tasks.map((t) => { const ok = t.now >= t.goal; const row = <><span className={cn("grid size-5 shrink-0 place-items-center rounded-full border border-line-strong", ok && "border-good bg-good/15 text-good")}>{ok && <Check className="size-3.5" aria-label="완료" />}</span><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{t.label}</span><span className="block truncate text-[13px] text-ink-3">{t.blocked ?? t.desc}</span></span><span className="num shrink-0 text-sm text-ink-2">{t.now}/{t.goal}{t.unit}</span></>; return <li key={t.id}>{t.blocked ? <div className="flex min-h-14 items-center gap-3 py-2 opacity-60">{row}</div> : <Link href={t.href} className="flex min-h-14 items-center gap-3 py-2 hover:text-gold">{row}<ArrowRight className="size-4 shrink-0 text-ink-3" /></Link>}</li>; })}</ul> : <p className="py-4 text-sm text-ink-2">오늘 배정된 학습이 없습니다. 일정에서 분량을 정하세요.</p>}
        </Card>
        {resume.length > 0 && <Card title="이어하기" bodyClass="py-1 sm:py-1"><ul className="divide-y">{resume.map((r) => <li key={r.kind}><Link href={r.href} className="flex min-h-14 items-center gap-3 py-2 hover:text-gold"><span className="min-w-0 flex-1"><span className="block text-[13px] text-ink-3">{r.kind}</span><span className="block truncate text-sm font-medium">{r.name}</span></span><ArrowRight className="size-4 shrink-0 text-ink-3" /></Link></li>)}</ul></Card>}
      </div>
      <StatStrip items={[
        { label: "전체 학습 진도", value: fmtPct(overallProgress({ lessons: done, terms: known, quizzes: solvedQuiz }), 0), sub: `학습 ${done}/${LESSONS.length}`, tone: "gold" },
        { label: "실무용어", value: `${known}/${TERMS.length}`, sub: `학습 중 ${learning}개` },
        { label: "최근 모의시험", value: last ? `${last.score}점` : "—", sub: last && prev ? `직전 대비 ${last.score - prev.score >= 0 ? "+" : ""}${last.score - prev.score}점` : last ? last.title : "응시 기록 없음" },
        { label: "오답노트", value: `${Object.keys(s.wrong).length}개`, sub: due ? `오늘 복습 ${due}개` : "오늘 복습 없음" },
      ]} />
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="모의시험 점수 추이" className="lg:col-span-3">
          {s.exams.length > 1 ? <LinesChart data={s.exams.slice(-12).map((e, i) => ({ n: `${i + 1}회 (${e.at.slice(5, 10)})`, score: e.score }))} x="n" series={[{ key: "score", name: "점수", color: "var(--c1)" }]} format={(v) => `${v}점`} domain={[0, 100]} height={210} />
            : <Empty action={<Button asChild size="sm"><Link href="/exam">모의시험 보기</Link></Button>}>시험을 두 번 이상 보면 점수 변화가 여기에 표시됩니다.</Empty>}
        </Card>
        <Card title="취약 분야 분석" className="lg:col-span-2">
          {stats.some((x) => x.total) ? <>
            <HBars max={1} rows={stats.filter((x) => x.total).map((x) => ({ label: x.short, value: x.accuracy, display: x.total ? `${fmtPct(x.accuracy, 0)} (${x.correct}/${x.total})` : "기록 없음", color: weak.includes(x) ? "var(--c2)" : "var(--c1)" }))} />
            <p className="mt-4 text-sm text-ink-2">{weak.length ? `보완이 필요한 분야(파란 막대): ${weak.map((w) => w.name).join(", ")}` : "3문제 이상 푼 분야 중 정답률 80% 미만인 곳이 없습니다."}</p>
          </> : <Empty action={<Button asChild size="sm"><Link href="/learn">학습 시작하기</Link></Button>}>문제를 풀면 분야별 정답률과 취약 분야를 분석합니다.</Empty>}
        </Card>
        <Card title="최근 프로젝트" action={<Link href="/portfolio" className="text-[13px] text-ink-2 hover:text-gold">전체 보기</Link>} bodyClass="py-2 sm:py-2">
          {s.projects.length ? <ul className="divide-y">{s.projects.slice(0, 5).map((p) => <li key={p.id}><Link href={projectHref(p)} className="block py-3 hover:text-gold"><span className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{p.name}</span>{p.isSample && <Badge>예시</Badge>}</span><span className="text-[13px] text-ink-3">{PROJECT_LABEL[p.type]} · {dayKey(p.updatedAt)}</span></Link></li>)}</ul>
            : <div className="py-3"><Empty action={<Button asChild size="sm"><Link href="/invest">투자분석 시작하기</Link></Button>}>저장한 분석 프로젝트가 없습니다.</Empty></div>}
        </Card>
      </div>
    </>
  );
}
