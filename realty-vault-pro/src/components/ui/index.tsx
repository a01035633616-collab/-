"use client";
import * as DialogP from "@radix-ui/react-dialog";
import { Slot } from "@radix-ui/react-slot";
import * as TabsP from "@radix-ui/react-tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/* shadcn/ui 규약(Radix + cva + tailwind-merge)을 따르는 프로젝트용 컴포넌트 */
const button = cva("inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0", {
  variants: {
    variant: {
      primary: "bg-gold text-[#1a1406] hover:bg-[#e8cb93]",
      outline: "border border-line-strong text-ink hover:bg-raised",
      ghost: "text-ink-2 hover:bg-raised hover:text-ink",
      danger: "border border-bad/50 text-bad hover:bg-bad/10",
    },
    size: { md: "h-10 px-4 text-sm", sm: "h-9 px-3 text-[13px]", icon: "size-10" },
  },
  defaultVariants: { variant: "outline", size: "md" },
});
export function Button({ className, variant, size, asChild, ...p }: ComponentProps<"button"> & VariantProps<typeof button> & { asChild?: boolean }) {
  const C = asChild ? Slot : "button";
  return <C {...(asChild ? {} : { type: "button" as const })} className={cn(button({ variant, size }), className)} {...p} />;
}

export function Card({ title, action, children, className, bodyClass }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cn("min-w-0 rounded-lg border bg-surface", className)}>
      {(title || action) && (
        <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 sm:px-5">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className={cn("p-4 sm:p-5", bodyClass)}>{children}</div>
    </section>
  );
}

const badge = cva("inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: { tone: { neutral: "bg-raised text-ink-2", gold: "bg-gold/15 text-gold", good: "bg-good/15 text-good", warn: "bg-warn/15 text-warn", bad: "bg-bad/15 text-bad" } },
  defaultVariants: { tone: "neutral" },
});
export type Tone = NonNullable<VariantProps<typeof badge>["tone"]>;
export const Badge = ({ tone, className, ...p }: ComponentProps<"span"> & VariantProps<typeof badge>) => <span className={cn(badge({ tone }), className)} {...p} />;

const field = "w-full rounded-md border border-line-strong bg-bg px-3 text-ink placeholder:text-ink-3/70 aria-invalid:border-bad";
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(field, "h-10 text-sm", className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea className={cn(field, "min-h-24 py-2 text-sm leading-relaxed", className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(field, "h-10 pr-2 text-sm", className)} {...p} />;
export function Labeled({ label, children, hint, error, className }: { label: string; children: ReactNode; hint?: string; error?: string; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1 block text-[13px] text-ink-2">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-xs text-bad">{error}</span> : hint && <span className="mt-1 block text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

export function Progress({ value, label, className }: { value: number; label: string; className?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} className={cn("h-1.5 overflow-hidden rounded-full bg-raised", className)}>
      <div className="h-full rounded-full bg-gold-deep" style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export const Tabs = TabsP.Root;
export const TabsContent = ({ className, ...p }: ComponentProps<typeof TabsP.Content>) => <TabsP.Content className={cn("mt-4", className)} {...p} />;
export const TabsList = ({ className, ...p }: ComponentProps<typeof TabsP.List>) => <TabsP.List className={cn("flex gap-1 overflow-x-auto border-b", className)} {...p} />;
export const TabsTrigger = ({ className, ...p }: ComponentProps<typeof TabsP.Trigger>) => (
  <TabsP.Trigger className={cn("-mb-px h-11 shrink-0 border-b-2 border-transparent px-3 text-sm text-ink-2 hover:text-ink data-[state=active]:border-gold data-[state=active]:font-semibold data-[state=active]:text-ink", className)} {...p} />
);

export function Dialog({ open, onOpenChange, title, description, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode }) {
  return (
    <DialogP.Root open={open} onOpenChange={onOpenChange}>
      <DialogP.Portal>
        <DialogP.Overlay className="fixed inset-0 z-50 bg-black/65" />
        <DialogP.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto rounded-t-xl border bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg">
          <div className="flex items-start justify-between gap-4">
            <DialogP.Title className="text-base font-semibold">{title}</DialogP.Title>
            <DialogP.Close aria-label="닫기" className="-mr-2 -mt-2 grid size-10 place-items-center rounded-md text-ink-2 hover:bg-raised"><X className="size-4" /></DialogP.Close>
          </div>
          <DialogP.Description className={description ? "mb-4 text-sm text-ink-2" : "sr-only"}>{description ?? title}</DialogP.Description>
          {children}
        </DialogP.Content>
      </DialogP.Portal>
    </DialogP.Root>
  );
}

export function PageHead({ title, desc, children }: { title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="text-[22px] font-bold leading-tight">{title}</h1>{desc && <p className="mt-1 max-w-[68ch] text-sm text-ink-2">{desc}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
export function Notice({ tone = "neutral", children, className }: { tone?: "neutral" | "warn" | "bad"; children: ReactNode; className?: string }) {
  return <div role={tone === "bad" ? "alert" : undefined} className={cn("rounded-md border px-3.5 py-2.5 text-[13.5px] leading-relaxed", tone === "neutral" && "bg-raised/50 text-ink-2", tone === "warn" && "border-warn/40 bg-warn/10 text-ink", tone === "bad" && "border-bad/40 bg-bad/10 text-ink", className)}>{children}</div>;
}
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="flex flex-col items-start gap-3 py-2 text-sm text-ink-2"><p>{children}</p>{action}</div>;
}

export interface Stat { label: string; value: string; sub?: string; tone?: "good" | "bad" | "gold" }
/** 핵심 지표 띠: 터미널처럼 구분선으로만 나눕니다. */
export function StatStrip({ items, className }: { items: Stat[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-line md:grid-cols-4", className)}>
      {items.map((s) => (
        <div key={s.label} className="bg-surface px-4 py-3">
          <dt className="text-[12.5px] text-ink-3">{s.label}</dt>
          <dd className={cn("num mt-0.5 text-[19px] font-semibold leading-snug", s.tone === "good" && "text-good", s.tone === "bad" && "text-bad", s.tone === "gold" && "text-gold")}>{s.value}</dd>
          {s.sub && <dd className="num text-xs text-ink-3">{s.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}
export function DataTable({ head, rows, strongRows = [], className }: { head: ReactNode[]; rows: ReactNode[][]; strongRows?: number[]; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)} tabIndex={0} role="region" aria-label="표">
      <table className="num w-full border-collapse text-[13.5px]">
        <thead><tr className="border-b border-line-strong text-ink-3">{head.map((h, i) => <th key={i} scope="col" className={cn("px-2.5 py-2 font-medium whitespace-nowrap", i ? "text-right" : "sticky left-0 bg-surface text-left")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className={cn("border-b last:border-0", strongRows.includes(i) && "font-semibold text-gold")}>{r.map((c, j) => <td key={j} className={cn("px-2.5 py-2 whitespace-nowrap", j ? "text-right" : "sticky left-0 bg-surface text-left")}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
