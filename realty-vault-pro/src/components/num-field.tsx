"use client";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useVault } from "@/lib/store";
import { MONEY_FACTOR, parseNum, SQM_PER_PYEONG, type MoneyUnit } from "@/lib/units";

export type NumKind = "money" | "pct" | "area" | "rate" | "number" | "months" | "years";
interface Props { label: string; kind: NumKind; value: number; onChange: (v: number) => void; error?: string; hint?: string; unit?: MoneyUnit; suffix?: string; className?: string }

const show = (v: number) => (Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v).toLocaleString("ko-KR", { maximumFractionDigits: 4 }) : "");

/**
 * 숫자 입력. 저장 값의 단위는 항상 원·㎡·원/평이고, 화면에서만 억원/만원/원, 평/㎡로 바꿔 보여줍니다.
 */
export function NumField({ label, kind, value, onChange, error, hint, unit, suffix, className }: Props) {
  const id = useId();
  const areaUnit = useVault((s) => s.settings.areaUnit);
  const [mu, setMu] = useState<MoneyUnit>(unit ?? (kind === "rate" ? "원" : "억원"));
  const factor = kind === "money" ? MONEY_FACTOR[mu] : kind === "rate" ? MONEY_FACTOR[mu] * (areaUnit === "㎡" ? SQM_PER_PYEONG : 1) : kind === "area" && areaUnit === "평" ? SQM_PER_PYEONG : 1;
  const [text, setText] = useState(() => show(value / factor));
  const mine = useRef(value);
  const prevFactor = useRef(factor);
  useEffect(() => {
    // 내가 입력해서 바뀐 값이면 그대로 두고, 밖에서 바뀌었거나 단위가 바뀌면 다시 표시합니다.
    if (!Object.is(mine.current, value) || prevFactor.current !== factor) {
      mine.current = value;
      prevFactor.current = factor;
      setText(show(value / factor));
    }
  }, [value, factor]);
  const edit = (t: string) => {
    setText(t);
    const v = parseNum(t) * factor;
    mine.current = v;
    onChange(v);
  };
  const tail = suffix ?? (kind === "pct" ? "%" : kind === "area" ? areaUnit : kind === "months" ? "개월" : kind === "years" ? "년" : null);
  const hasUnit = kind === "money" || kind === "rate";
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1 block text-[13px] text-ink-2">{label}</label>
      <div className={cn("flex h-10 items-stretch overflow-hidden rounded-md border border-line-strong bg-bg focus-within:border-gold", error && "border-bad")}>
        <input id={id} value={text} inputMode="decimal" autoComplete="off" aria-invalid={!!error} aria-describedby={error || hint ? `${id}-d` : undefined}
          onChange={(e) => edit(e.target.value)} onBlur={() => { const v = parseNum(text); if (Number.isFinite(v)) setText(show(v)); }}
          className="num w-full min-w-0 bg-transparent px-3 text-right text-sm outline-none" />
        {hasUnit ? (
          <select aria-label={`${label} 단위`} value={mu} onChange={(e) => setMu(e.target.value as MoneyUnit)} className="shrink-0 border-l bg-surface px-1 text-[13px] text-ink-2">
            {(kind === "rate" ? (["원", "만원"] as const) : (["억원", "만원", "원"] as const)).map((u) => <option key={u} value={u}>{kind === "rate" ? `${u}/${areaUnit}` : u}</option>)}
          </select>
        ) : tail && <span className="grid min-w-9 shrink-0 place-items-center border-l bg-surface px-2 text-[13px] text-ink-3">{tail}</span>}
      </div>
      {(error || hint) && <p id={`${id}-d`} role={error ? "alert" : undefined} className={cn("mt-1 text-xs", error ? "text-bad" : "text-ink-3")}>{error ?? hint}</p>}
    </div>
  );
}
