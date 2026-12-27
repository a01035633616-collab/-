"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { levelTone } from "@/components/quiz";
import { Badge, Button, Card, PageHead, Progress } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LESSONS, TERMS, TRACKS, type Level } from "@/lib/curriculum";
import { useVault } from "@/lib/store";

export default function Learn() {
  const done = useVault((s) => s.lessonsDone);
  const terms = useVault((s) => s.terms);
  const [level, setLevel] = useState<Level | "전체">("전체");
  return (
    <>
      <PageHead title="부동산 실무 학습" desc="개념, 공식, 단계별 계산 예제, 시험을 분야별로 학습합니다. 틀린 문제는 오답노트에 자동으로 저장됩니다.">
        <Button asChild><Link href="/learn/terms">실무용어 {TERMS.length}개 <span className="num text-gold">{TERMS.filter((t) => terms[t.id]?.status === "known").length} 암기</span></Link></Button>
      </PageHead>
      <div role="group" aria-label="난이도" className="mb-4 flex gap-1.5">{(["전체", "기초", "중급", "고급"] as const).map((l) => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className={cn("h-9 rounded-md border px-3.5 text-sm text-ink-2", level === l && "border-gold bg-gold/10 font-semibold text-gold")}>{l}</button>)}</div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TRACKS.map((t) => {
          const all = LESSONS.filter((l) => l.track === t.id);
          const list = all.filter((l) => level === "전체" || l.level === level);
          const n = all.filter((l) => done[l.id]).length;
          return (
            <Card key={t.id} title={t.name} action={<span className="num text-[13px] text-ink-3">{n}/{all.length}</span>} bodyClass="p-0 sm:p-0">
              <Progress value={n / all.length} label={`${t.name} 진도`} className="h-0.5 rounded-none" />
              {list.length ? <ul className="divide-y">{list.map((l) => (
                <li key={l.id}><Link href={`/learn/lesson?id=${l.id}`} className="flex items-start gap-3 px-4 py-3.5 hover:bg-raised/60 sm:px-5">
                  <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-line-strong", done[l.id] && "border-good bg-good/15 text-good")}>{done[l.id] && <Check className="size-3.5" aria-label="완료" />}</span>
                  <span className="min-w-0"><span className="block text-sm font-medium leading-snug">{l.title}</span><span className="mt-1.5 flex items-center gap-2 text-[13px] text-ink-3"><Badge tone={levelTone[l.level]}>{l.level}</Badge>{l.minutes}분 · {l.quiz.length + 1}문제</span></span></Link></li>))}</ul>
                : <p className="px-5 py-4 text-sm text-ink-3">이 난이도의 학습이 없습니다.</p>}
            </Card>);
        })}
      </div>
    </>
  );
}
