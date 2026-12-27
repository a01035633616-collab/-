"use client";
import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { levelTone, QuestionCard, StepList } from "@/components/quiz";
import { Badge, Button, Card, Empty } from "@/components/ui";
import { EXTRAS, findLesson, TRACKS, type Lesson } from "@/lib/curriculum";
import { nextLesson } from "@/lib/plan";
import { lessonQuestions } from "@/lib/questions";
import { useVault } from "@/lib/store";

export default function LessonPage() {
  const l = findLesson(useSearchParams().get("id") ?? "");
  return l ? <View key={l.id} l={l} /> : <Empty action={<Button asChild><Link href="/learn">학습 목록 보기</Link></Button>}>학습을 찾을 수 없습니다.</Empty>;
}
function View({ l }: { l: Lesson }) {
  const done = useVault((s) => !!s.lessonsDone[l.id]);
  const complete = useVault((s) => s.completeLesson);
  const setSettings = useVault((s) => s.setSettings);
  const data = useVault();
  const next = nextLesson({ lessonsDone: { ...data.lessonsDone, [l.id]: "x" }, attempts: data.attempts });
  const x = EXTRAS[l.id], qs = lessonQuestions(l.id);
  useEffect(() => { if (useVault.getState().settings.lastLesson !== l.id) setSettings({ lastLesson: l.id }); }, [l.id, setSettings]);
  return (
    <article className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link href="/learn" className="mb-3 inline-flex h-9 items-center gap-1 text-sm text-ink-2 hover:text-gold"><ArrowLeft className="size-4" />{TRACKS.find((t) => t.id === l.track)!.name}</Link>
        <h1 className="text-[23px] font-bold leading-snug">{l.title}</h1>
        <p className="mt-2 flex items-center gap-2 text-sm text-ink-3"><Badge tone={levelTone[l.level]}>{l.level}</Badge>약 {l.minutes}분{done && <Badge tone="good">학습 완료</Badge>}</p>
      </div>
      <Card title="쉽게 말하면"><p className="leading-[1.8]">{x.plain}</p></Card>
      <Card title="핵심 개념"><div className="space-y-3.5 leading-[1.8]">{l.concept.map((c) => <p key={c}>{c}</p>)}{l.basis && <p className="border-t pt-3 text-[13px] text-ink-3">기준: {l.basis}</p>}</div></Card>
      <Card title="공식과 의미"><dl className="space-y-4">{l.formulas.map((f, i) => <div key={f.name}><dt className="text-[13px] text-ink-2">{f.name}</dt><dd className="num mt-0.5 font-medium text-gold">{f.expr}</dd><dd className="mt-1 text-sm leading-relaxed">{x.meaning[i]}</dd>{f.note && <dd className="mt-0.5 text-[13px] text-ink-3">{f.note}</dd>}</div>)}</dl></Card>
      <Card title="실제 업무 활용"><p className="leading-[1.8]">{l.usecase}</p></Card>
      <Card title={`단계별 계산 예제: ${l.example.title}`}>
        <p className="mb-2 text-[13px] text-ink-3">모든 수치는 학습용 가정입니다. 출처는 실무에서 같은 값을 찾는 자료를 뜻합니다.</p>
        <ul className="mb-4 divide-y rounded-md bg-raised/50 px-3.5 text-sm">{l.example.given.map((g) => <li key={g.label} className="grid gap-x-3 py-2.5 sm:grid-cols-[1fr_auto]"><span className="text-ink-2">{g.label}</span><span className="num font-medium sm:text-right">{g.value}</span><span className="text-[13px] text-ink-3 sm:col-span-2">{g.source}</span></li>)}</ul>
        <StepList steps={l.example.steps} />
        <p className="mt-4 leading-[1.8]">{l.example.conclusion}</p>
      </Card>
      <h2 className="pt-3 text-lg font-bold">확인 문제</h2>
      {qs.map((q, i) => <QuestionCard key={q.id} index={i + 1} q={q} />)}
      <Card title="면접 예상 질문"><ul className="-my-3 divide-y">{x.interview.map((v) => <li key={v.q}><details className="group py-3"><summary className="min-h-9 cursor-pointer text-sm font-medium leading-relaxed">{v.q}<span className="ml-2 text-[13px] font-normal text-gold group-open:hidden">답변 방향 보기</span></summary><p className="mt-2 text-sm leading-[1.8] text-ink-2">{v.a}</p></details></li>)}</ul><p className="mt-4 text-[13px] text-ink-3">먼저 소리 내어 답해 본 뒤 확인하세요. 외울 문장이 아니라 답변에 담을 핵심입니다.</p></Card>
      <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
        <Button variant={done ? "outline" : "primary"} disabled={done} onClick={() => complete(l.id)}><Check />{done ? "학습 완료됨" : "학습 완료로 표시"}</Button>
        {done && <Button asChild variant="primary"><Link href="/exam?m=daily">당일 학습시험 보기</Link></Button>}
        {next && <Button asChild variant="ghost" className="h-auto min-h-10 whitespace-normal text-left"><Link href={`/learn/lesson?id=${next.id}`}>다음: {next.title}</Link></Button>}
      </div>
    </article>
  );
}
