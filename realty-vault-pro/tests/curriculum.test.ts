import { describe, expect, it } from "vitest";
import { EXTRAS, LESSONS, LEVELS, makeVariant, PATH, PRACTICES, QUIZZES, TERMS, TRACKS, type Step } from "@/lib/curriculum";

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
  it("모든 분야가 기초·중급·고급으로 이어지고 용어는 150개 이상", () => {
    TRACKS.forEach((t) => LEVELS.forEach((v) => expect(LESSONS.some((l) => l.track === t.id && l.level === v), `${t.id} ${v}`).toBe(true)));
    expect(TERMS.length).toBeGreaterThanOrEqual(150); expect(PATH).toHaveLength(LESSONS.length);
  });
  it("기존 학습 기록의 용어 ID가 그대로", () => {
    const id = (t: string) => TERMS.find((x) => x.term === t)?.id;
    expect([id("환산보증금"), id("올인코스트"), id("역레버리지"), id("예비비"), id("스태킹플랜"), id("수익증권"), id("우발부채"), id("표준지공시지가"), id("도구 호출")]).toEqual(["basic-9", "finance-11", "invest-11", "dev-8", "ampm-10", "reit-7", "account-6", "market-7", "ai-5"]);
  });
  it("강의마다 쉬운 설명, 공식별 의미, 면접 질문", () => LESSONS.forEach((l) => { const e = EXTRAS[l.id]; expect(e, l.id).toBeTruthy(); expect(e.plain.length).toBeGreaterThan(50); expect(e.meaning, l.id).toHaveLength(l.formulas.length); expect(e.interview.length).toBeGreaterThanOrEqual(2); }));
  it.each(PRACTICES.map((p) => [p.id, p] as const))("%s: 숫자를 바꾼 문제 200개 재검산", (_, p) => {
    const qs = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const v = makeVariant(p, seed); qs.add(v.q); v.steps.forEach(check);
      expect(v.q).not.toMatch(/undefined|NaN|\d\.\d{5,}/); expect(v.answer).toBe(v.steps.at(-1)!.result); expect(v.steps.at(-1)!.unit, p.id).toBe(p.unit); expect(v.id).toBe(p.id);
    }
    expect(qs.size).toBeGreaterThan(50); expect(makeVariant(p, 7)).toEqual(makeVariant(p, 7)); expect(makeVariant(p, 0)).toBe(p);
  });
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
