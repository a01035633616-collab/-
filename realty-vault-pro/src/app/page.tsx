"use client";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { HBars, LinesChart } from "@/components/charts";
import { Badge, Button, Card, Empty, PageHead, Progress, StatStrip } from "@/components/ui";
import { LESSONS, QUIZZES, TERMS } from "@/lib/curriculum";
import { daysBetween, leaseState } from "@/lib/engine/rent";
import { PROJECT_LABEL, projectHref } from "@/lib/projects";
import { dueReviews, useVault } from "@/lib/store";
import { dayKey, overallProgress, trackStats, weakest } from "@/lib/study";
import { fmtPct } from "@/lib/units";

export default function Dashboard() {
  const s = useVault();
  const today = dayKey();
  const isToday = (t: string) => dayKey(t) === today;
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
  const nextLesson = LESSONS.find((l) => l.track === weak[0]?.id && !s.lessonsDone[l.id]) ?? LESSONS.find((l) => !s.lessonsDone[l.id]);
  const goals = [
    { label: "학습", unit: "개", now: Object.values(s.lessonsDone).filter(isToday).length, goal: s.settings.goalLessons, href: nextLesson ? `/learn/lesson?id=${nextLesson.id}` : "/learn" },
    { label: "문제 풀이", unit: "문제", now: s.attempts.filter((a) => isToday(a.at)).length, goal: s.settings.goalQuestions, href: "/exam" },
    { label: "용어", unit: "개", now: Object.values(s.terms).filter((t) => isToday(t.at)).length, goal: s.settings.goalTerms, href: "/learn/terms" },
  ];
  return (
    <>
      <PageHead title="대시보드" desc={new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}>
        <Button asChild variant="primary"><Link href={nextLesson ? `/learn/lesson?id=${nextLesson.id}` : "/exam"}>{nextLesson ? (done ? "이어서 학습하기" : "첫 학습 시작하기") : "모의시험 보기"}<ArrowRight /></Link></Button>
      </PageHead>
      {due > 0 && <Link href="/review" className="mb-4 flex items-center justify-between rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 text-sm hover:bg-gold/15"><span>오늘 복습할 오답이 <b className="num text-gold">{due}개</b> 있습니다.</span><span className="flex items-center gap-1 font-medium text-gold">복습하기<ArrowRight className="size-4" /></span></Link>}
      {expiring.length > 0 && <Link href={projectHref(expiring[0].p)} className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-sm hover:bg-warn/15"><span>180일 안에 만기인 임대차 계약이 <b className="num text-warn">{expiring.length}건</b> 있습니다. 가장 빠른 계약: {expiring[0].l.tenant || expiring[0].p.name} ({expiring[0].left}일 남음)</span><ArrowRight className="size-4 shrink-0 text-warn" /></Link>}
      <StatStrip items={[
        { label: "전체 학습 진도", value: fmtPct(overallProgress({ lessons: done, terms: known, quizzes: solvedQuiz }), 0), sub: `학습 ${done}/${LESSONS.length}`, tone: "gold" },
        { label: "실무용어", value: `${known}/${TERMS.length}`, sub: `학습 중 ${learning}개` },
        { label: "최근 모의시험", value: last ? `${last.score}점` : "—", sub: last && prev ? `직전 대비 ${last.score - prev.score >= 0 ? "+" : ""}${last.score - prev.score}점` : last ? last.title : "응시 기록 없음" },
        { label: "오답노트", value: `${Object.keys(s.wrong).length}개`, sub: due ? `오늘 복습 ${due}개` : "오늘 복습 없음" },
      ]} />
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="오늘의 학습 목표" action={<Link href="/settings" className="text-[13px] text-ink-2 hover:text-gold">목표 변경</Link>}>
          <ul className="space-y-4">{goals.map((g) => (
            <li key={g.label}><Link href={g.href} className="group block"><span className="mb-1.5 flex justify-between text-sm"><span className="group-hover:text-gold">{g.label}</span><span className="num text-ink-2">{g.now} / {g.goal}{g.unit}{g.now >= g.goal && <span className="ml-1.5 text-good">달성</span>}</span></span><Progress label={g.label} value={g.goal ? g.now / g.goal : 1} /></Link></li>))}
          </ul>
        </Card>
        <Card title="모의시험 점수 추이" className="lg:col-span-2">
          {s.exams.length ? <LinesChart data={s.exams.slice(-12).map((e, i) => ({ n: `${i + 1}회 (${e.at.slice(5, 10)})`, score: e.score }))} x="n" series={[{ key: "score", name: "점수", color: "var(--c1)" }]} format={(v) => `${v}점`} domain={[0, 100]} height={210} />
            : <Empty action={<Button asChild size="sm"><Link href="/exam">모의시험 보기</Link></Button>}>모의시험을 보면 점수 변화가 여기에 표시됩니다.</Empty>}
        </Card>
        <Card title="취약 분야 분석" className="lg:col-span-2">
          {stats.some((x) => x.total) ? <>
            <HBars max={1} rows={stats.map((x) => ({ label: x.short, value: x.accuracy, display: x.total ? `${fmtPct(x.accuracy, 0)} (${x.correct}/${x.total})` : "기록 없음", color: weak.includes(x) ? "var(--c2)" : "var(--c1)" }))} />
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
