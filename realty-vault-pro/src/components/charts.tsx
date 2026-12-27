"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Grid, TornadoRow } from "@/lib/engine/cre";
import { cn } from "@/lib/cn";

const axis = { tick: { fill: "#8a97b0", fontSize: 12 }, tickLine: false, axisLine: false } as const;
const tip = { contentStyle: { background: "#14213a", border: "1px solid #34486d", borderRadius: 6, fontSize: 13, color: "#eaeef6" }, labelStyle: { color: "#b3bdd0" }, itemStyle: { color: "#eaeef6" }, cursor: { fill: "#ffffff0a", stroke: "#34486d" }, isAnimationActive: false } as const;
const legend = { iconType: "square" as const, iconSize: 10, wrapperStyle: { fontSize: 13 }, formatter: (v: unknown) => <span style={{ color: "#b3bdd0" }}>{String(v)}</span> };
export interface Series { key: string; name: string; color: string }

export function BarsChart({ data, x, series, format, height = 260, stacked, zero }: { data: object[]; x: string; series: Series[]; format: (v: number) => string; height?: number; stacked?: boolean; zero?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} stackOffset={stacked ? "sign" : undefined}>
        <CartesianGrid vertical={false} stroke="#21304c" />
        <XAxis dataKey={x} {...axis} minTickGap={12} />
        <YAxis {...axis} width={56} tickFormatter={format} />
        <Tooltip {...tip} formatter={(v) => format(Number(v))} />
        {series.length > 1 && <Legend {...legend} />}
        {zero && <ReferenceLine y={0} stroke="#8a97b0" />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} maxBarSize={26} stackId={stacked ? "a" : undefined} radius={stacked ? (i === series.length - 1 ? [3, 3, 0, 0] : 0) : [3, 3, 0, 0]} stroke="#0d1626" strokeWidth={stacked ? 1 : 0} isAnimationActive={false} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}
export function LinesChart({ data, x, series, format, height = 240, domain }: { data: object[]; x: string; series: Series[]; format: (v: number) => string; height?: number; domain?: [number, number] }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#21304c" />
        <XAxis dataKey={x} {...axis} minTickGap={20} />
        <YAxis {...axis} width={56} tickFormatter={format} domain={domain} />
        <Tooltip {...tip} formatter={(v) => format(Number(v))} />
        {series.length > 1 && <Legend {...legend} />}
        {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={data.length <= 20 ? { r: 4, fill: s.color, stroke: "#0d1626", strokeWidth: 2 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

/** 항목별 비교용 가로 막대(HTML) */
export function HBars({ rows, max }: { rows: { label: string; value: number | null; display: string; color?: string }[]; max?: number }) {
  const m = max ?? Math.max(...rows.map((r) => r.value ?? 0), 1e-9);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-[13.5px] sm:grid-cols-[8rem_1fr_auto]" title={`${r.label}: ${r.display}`}>
          <span className="truncate text-ink-2">{r.label}</span>
          <span className="block h-3 rounded-sm bg-raised"><span className="block h-full rounded-r-[3px]" style={{ width: `${Math.max(0, Math.min(100, ((r.value ?? 0) / m) * 100))}%`, background: r.color ?? "var(--c1)" }} /></span>
          <span className="num col-start-2 text-right text-ink sm:col-start-auto sm:min-w-20">{r.display}</span>
        </li>
      ))}
    </ul>
  );
}

/** 토네이도: 기준값에서 불리(파랑)·유리(금색)로 벌어지는 폭 */
export function Tornado({ rows, base, format }: { rows: TornadoRow[]; base: number; format: (v: number) => string }) {
  const data = rows.map((r) => ({ name: `${r.name} ${r.change}`, low: r.low == null ? 0 : r.low - base, high: r.high == null ? 0 : r.high - base }));
  return (
    <ResponsiveContainer width="100%" height={rows.length * 46 + 60}>
      <BarChart data={data} layout="vertical" stackOffset="sign" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="#21304c" />
        <XAxis type="number" {...axis} tickFormatter={(v) => format(v + base)} minTickGap={24} />
        <YAxis type="category" dataKey="name" {...axis} tick={{ fill: "#b3bdd0", fontSize: 12.5 }} width={130} />
        <Tooltip {...tip} formatter={(v) => format(Number(v) + base)} />
        <Legend {...legend} />
        <ReferenceLine x={0} stroke="#eaeef6" />
        <Bar dataKey="low" name="불리할 때" stackId="a" fill="var(--c2)" barSize={18} radius={[0, 3, 3, 0]} isAnimationActive={false} />
        <Bar dataKey="high" name="유리할 때" stackId="a" fill="var(--c1)" barSize={18} radius={[0, 3, 3, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** 민감도 표. 색은 기준 대비 방향(금색=유리, 파랑=불리), 숫자는 항상 표시합니다. */
export function Heatmap({ grid, format, threshold }: { grid: Grid; format: (v: number | null) => string; threshold: number }) {
  const all = grid.values.flat().filter((v): v is number => v != null);
  const span = Math.max(...all.map((v) => Math.abs(v - threshold)), 1e-9);
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="민감도 표">
      <table className="num w-full border-separate border-spacing-0.5 text-[13px]">
        <caption className="mb-2 text-left text-[12.5px] text-ink-3">세로: {grid.rowLabel} · 가로: {grid.colLabel}</caption>
        <thead><tr><td />{grid.cols.map((c) => <th key={c} scope="col" className="px-2 py-1 font-medium text-ink-2">{c}</th>)}</tr></thead>
        <tbody>{grid.rows.map((r, i) => (
          <tr key={r}><th scope="row" className="whitespace-nowrap px-2 text-right font-medium text-ink-2">{r}</th>
            {grid.values[i].map((v, j) => {
              const t = v == null ? 0 : (v - threshold) / span;
              const mid = i === grid.rows.length - 3 && j === grid.cols.length - 3;
              return <td key={j} className={cn("h-10 min-w-16 rounded-sm px-2 text-center text-ink", mid && "font-bold ring-1 ring-ink-2")} style={{ background: v == null ? "#14213a" : `rgb(${t >= 0 ? "192 145 47" : "74 143 230"} / ${(0.06 + Math.abs(t) * 0.5).toFixed(2)})` }}>{format(v)}</td>;
            })}
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}
