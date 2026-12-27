"use client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, Button, Card, Input, Labeled, PageHead, Progress, Select, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { TERMS, TRACKS } from "@/lib/curriculum";
import { newTerms } from "@/lib/plan";
import { useVault } from "@/lib/store";
import { dayKey, seededShuffle } from "@/lib/study";

export default function Terms() {
  const m = useSearchParams().get("m");
  return <View key={m} daily={m === "today"} />;
}
function View({ daily }: { daily: boolean }) {
  const [today, setToday] = useState(() => { if (!daily) return null; const s = useVault.getState(), d = dayKey(); return newTerms(s, Math.max(1, s.settings.goalTerms - Object.values(s.terms).filter((t) => dayKey(t.first ?? t.at) === d).length)); });
  const status = useVault((s) => s.terms);
  const mark = useVault((s) => s.markTerm);
  const [track, setTrack] = useState("all");
  const [q, setQ] = useState("");
  const [seed, setSeed] = useState(1);
  const [pos, setPos] = useState(0);
  const [open, setOpen] = useState(false);
  const pool = useMemo(() => TERMS.filter((t) => track === "all" || t.track === track), [track]);
  // 묶음은 시작 시점의 암기 상태로 고정해, 넘기는 도중 순서가 바뀌지 않게 합니다.
  const deck = useMemo(() => today ?? seededShuffle(pool.filter((t) => useVault.getState().terms[t.id]?.status !== "known"), seed), [pool, seed, today]);
  const card = deck[pos];
  const known = pool.filter((t) => status[t.id]?.status === "known").length;
  const restart = () => { setToday(null); if (known === pool.length) pool.forEach((t) => mark(t.id, "learning")); setSeed((s) => s + 1); setPos(0); setOpen(false); };
  const go = (s: "known" | "learning") => { mark(card.id, s); setPos((p) => p + 1); setOpen(false); };
  const found = pool.filter((t) => `${t.term} ${t.en} ${t.def}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/learn" className="mb-3 inline-flex h-9 items-center gap-1 text-sm text-ink-2 hover:text-gold"><ArrowLeft className="size-4" />실무 학습</Link>
      <PageHead title={today ? "오늘의 용어" : "실무용어"} desc={today ? `오늘 처음 볼 용어 ${today.length}개입니다.` : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[16rem_1fr] sm:items-end">
        <Labeled label="분야"><Select value={track} onChange={(e) => { setToday(null); setTrack(e.target.value); setPos(0); setOpen(false); }}><option value="all">전체</option>{TRACKS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Labeled>
        <div><p className="num mb-2 text-sm text-ink-2">암기 {known} / {pool.length}</p><Progress label="용어 암기" value={known / pool.length} /></div>
      </div>
      <Tabs defaultValue="card"><TabsList><TabsTrigger value="card">카드 학습</TabsTrigger><TabsTrigger value="list">용어 사전</TabsTrigger></TabsList>
        <TabsContent value="card">
          {card ? (
            <Card>
              <p className="num text-[13px] text-ink-3">{pos + 1} / {deck.length}</p>
              <div className="flex min-h-52 flex-col items-center justify-center py-6 text-center">
                <p className="text-2xl font-bold">{card.term}</p><p className="mt-1 text-sm text-ink-3">{card.en}</p>
                {open ? <p className="mt-6 max-w-md text-[17px] leading-relaxed">{card.def}</p> : <Button className="mt-6" onClick={() => setOpen(true)}>뜻 보기</Button>}
              </div>
              {open && <div className="grid grid-cols-2 gap-2"><Button onClick={() => go("learning")}>더 볼래요</Button><Button variant="primary" onClick={() => go("known")}>외웠어요</Button></div>}
            </Card>
          ) : <Card><p className="mb-3 text-sm text-ink-2">{today ? "오늘의 새 용어를 모두 봤습니다." : deck.length ? "이번 묶음을 모두 봤습니다." : "이 분야의 용어를 모두 외웠습니다."}</p><Button onClick={restart}>{known === pool.length ? "다시 확인하기" : "남은 용어 이어서 보기"}</Button></Card>}
        </TabsContent>
        <TabsContent value="list">
          <Input type="search" placeholder="용어나 뜻으로 검색" aria-label="용어 검색" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="mt-3 divide-y rounded-lg border bg-surface">{found.map((t) => { const s = status[t.id]?.status; return (
            <li key={t.id} className="flex items-start justify-between gap-3 px-4 py-3"><div><p className="text-sm font-semibold">{t.term} <span className="font-normal text-ink-3">{t.en}</span></p><p className="mt-0.5 text-sm text-ink-2">{t.def}</p></div>
              <button type="button" className="min-h-9 shrink-0" onClick={() => mark(t.id, s === "known" ? "learning" : "known")} aria-label={`${t.term} 암기 상태 바꾸기`}><Badge tone={s === "known" ? "good" : s ? "warn" : "neutral"}>{s === "known" ? "암기" : s ? "학습 중" : "미학습"}</Badge></button></li>); })}
            {!found.length && <li className="px-4 py-6 text-sm text-ink-3">검색 결과가 없습니다.</li>}</ul>
        </TabsContent></Tabs>
    </div>
  );
}
