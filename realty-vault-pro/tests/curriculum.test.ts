import { describe, expect, it } from "vitest";
import { LESSONS, PRACTICES, QUIZZES, TERMS, TRACKS, type Step } from "@/lib/curriculum";

function evalExpr(e: string): number {
  const s = e.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\^/g, "**").replace(/,/g, "");
  if (!/^[\d+\-*/().\s]+$/.test(s)) throw new Error(`허용되지 않은 식: ${e}`);
  return Function(`return (${s})`)() as number;
}
const check = (s: Step) => {
  const v = evalExpr(s.expr);
  expect(Math.abs(v - s.result), `${s.label}: ${s.expr} = ${v}, 표기 ${s.result}`).toBeLessThanOrEqual(Math.max(Math.abs(s.result) * 1e-4, 1e-3));
};

describe("학습 콘텐츠", () => {
  it("모든 분야에 2개 이상 학습", () => TRACKS.forEach((t) => expect(LESSONS.filter((l) => l.track === t.id).length).toBeGreaterThanOrEqual(2)));
  it("ID 중복 없음", () => {
    for (const ids of [LESSONS.map((l) => l.id), [...QUIZZES, ...PRACTICES].map((q) => q.id), TERMS.map((t) => t.id), TERMS.map((t) => t.term)]) expect(new Set(ids).size).toBe(ids.length);
  });
  it.each(LESSONS.map((l) => [l.id, l] as const))("%s: 계산 과정 재검산", (_, l) => {
    l.example.steps.forEach(check);
    l.practice.steps.forEach(check);
    l.example.steps.forEach((s) => expect(s.source).toBeTruthy());
    expect(Math.abs(l.practice.steps.at(-1)!.result - l.practice.answer)).toBeLessThanOrEqual(l.practice.tolerance);
  });
  it("객관식 구조", () => QUIZZES.forEach((q) => { expect(new Set(q.choices).size).toBe(4); expect(q.answer).toBeGreaterThanOrEqual(0); expect(q.answer).toBeLessThan(4); expect(q.explain.length).toBeGreaterThan(10); }));
});
