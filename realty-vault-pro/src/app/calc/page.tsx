"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { NumField } from "@/components/num-field";
import { Button, Card, Notice, PageHead } from "@/components/ui";
import { cn } from "@/lib/cn";
import { METRICS, runMetric, type Metric } from "@/lib/engine/metrics";

const defaults = (m: Metric) => Object.fromEntries(m.fields.map((f) => [f.key, f.def]));
export default function Calc() {
  const want = useSearchParams().get("m");
  const [id, setId] = useState(METRICS.some((m) => m.id === want) ? want! : METRICS[0].id);
  const [vals, setVals] = useState<Record<string, Record<string, number>>>(() => Object.fromEntries(METRICS.map((m) => [m.id, defaults(m)])));
  const m = METRICS.find((x) => x.id === id)!;
  const v = vals[id];
  const r = runMetric(m, v);
  const n = v.n;
  const fields = m.fields.filter((f) => !/^cf\d+$/.test(f.key) || !(Number(f.key.slice(2)) > n));
  return (
    <>
      <PageHead title="투자지표 계산기" desc="값을 바꾸면 결과와 계산 과정이 바로 갱신됩니다. 처음 표시되는 값은 예시입니다." />
      <div role="group" aria-label="지표 선택" className="mb-4 flex flex-wrap gap-1.5">{METRICS.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} className={cn("h-9 rounded-md border px-3 text-sm text-ink-2 hover:bg-raised", x.id === id && "border-gold bg-gold/10 font-semibold text-gold")}>{x.name}</button>)}</div>
      <div className="grid items-start gap-4 lg:grid-cols-[23rem_1fr]">
        <Card title="입력값" action={<Button size="sm" variant="ghost" onClick={() => setVals((s) => ({ ...s, [id]: defaults(m) }))}>예시값으로</Button>}>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">{fields.map((f) => <NumField key={`${id}-${f.key}`} label={f.label} kind={f.kind} value={v[f.key]} hint={f.hint} onChange={(x) => setVals((s) => ({ ...s, [id]: { ...s[id], [f.key]: x } }))} />)}</div>
        </Card>
        <Card title={m.full}>
          <p className="text-sm text-ink-2">{m.desc}</p>
          <p className="num mt-3 rounded-md bg-raised/60 px-3.5 py-2.5 text-sm font-medium text-gold">{m.formula}</p>
          {"error" in r ? <Notice tone="bad" className="mt-4">{r.error}</Notice> : <div aria-live="polite">
            <p className="mt-5 text-[13px] text-ink-3">{m.name}</p><p className="num text-3xl font-bold">{r.out.display}</p>
            {r.out.steps.length > 0 && <><h3 className="mb-2 mt-6 text-sm font-semibold">계산 과정</h3>
              <ol className="divide-y rounded-md border">{r.out.steps.map((s, i) => <li key={i} className="grid gap-x-4 gap-y-0.5 px-3.5 py-2.5 text-sm sm:grid-cols-[9.5rem_1fr_auto]"><span className="text-ink-2">{i + 1}. {s.label}</span><span className="num text-[13.5px] text-ink-3">{s.expr}</span><span className="num font-semibold sm:text-right">{s.result}</span></li>)}</ol></>}
            <h3 className="mb-1.5 mt-6 text-sm font-semibold">결과의 의미</h3><p className="text-sm leading-relaxed text-ink-2">{r.out.meaning}</p></div>}
        </Card>
      </div>
    </>
  );
}
