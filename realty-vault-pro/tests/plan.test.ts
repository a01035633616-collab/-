import { beforeEach, describe, expect, it, vi } from "vitest";
import { LESSONS, PATH, PRACTICES, TERMS } from "@/lib/curriculum";
import { makePaper, newTerms, nextLesson, todayPlan, trackLevel } from "@/lib/plan";
import { findQuestion, guessCause, lessonQuestions, vary } from "@/lib/questions";
import { normalizeSettings, parseBackup, pickData, useVault } from "@/lib/store";
import { addDays, dayKey } from "@/lib/study";

const v = () => useVault.getState();
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
beforeEach(() => v().reset());

describe("맞춤 학습 계획", () => {
  it("학습일에는 신규 1강·용어 3개·당일 3문제·누적 10문제, 쉬는 날에는 복습만", () => {
    const wed = todayPlan(v(), at(2026, 12, 23)), sat = todayPlan(v(), at(2026, 12, 26));
    expect(wed.study).toBe(true); expect(wed.tasks.map((t) => [t.id, t.goal])).toEqual([["lesson", 1], ["terms", 3], ["daily", 3], ["review", 10]]);
    expect(sat.study).toBe(false); expect(sat.tasks.map((t) => t.id)).toEqual(["review", "weak"]); expect(sat.done).toBe(false);
  });
  it("강의를 마치면 당일 시험은 그 강의에서 객관식과 계산문제를 섞어 낸다", () => {
    expect(makePaper(v(), "daily", 1)).toHaveLength(0);
    const l = nextLesson(v())!; v().completeLesson(l.id);
    const p = makePaper(v(), "daily", 5);
    expect(p).toHaveLength(3); expect(p.every((q) => q.lessonId === l.id)).toBe(true); expect(new Set(p.map((q) => q.id)).size).toBe(3); expect(p.some((q) => q.kind === "practice")).toBe(true);
    expect(nextLesson(v())!.id).not.toBe(l.id);
  });
  it("오늘 계획은 실제 기록으로만 완료된다", () => {
    v().setSettings({ studyDays: [new Date().getDay()] });
    v().completeLesson(PATH[0].id); newTerms(v(), 3).forEach((t) => v().markTerm(t.id, "known"));
    const ex = (kind: "daily" | "review", total: number) => v().addExam({ id: kind, at: new Date().toISOString(), title: kind, total, correct: 0, score: 0, seconds: 1, byTrack: {}, kind });
    ex("daily", 3); expect(todayPlan(v()).done).toBe(false); ex("review", 4); expect(todayPlan(v()).done).toBe(true);
    expect(newTerms(v(), 3).some((t) => v().terms[t.id])).toBe(false);
  });
  it("예전에 본 용어를 다시 표시해도 신규 용어로 세지 않는다", () => {
    v().setSettings({ studyDays: [new Date().getDay()] });
    useVault.setState({ terms: { [TERMS[0].id]: { status: "learning", at: "2026-01-01T00:00:00Z" } } }); v().markTerm(TERMS[0].id, "known");
    expect(todayPlan(v()).tasks.find((t) => t.id === "terms")!.now).toBe(0);
  });
  it("누적 복습은 복습일이 된 오답을 먼저, 배우지 않은 문제는 내지 않는다", () => {
    PATH.slice(0, 4).forEach((l) => v().completeLesson(l.id));
    const w = lessonQuestions(PATH[2].id)[1]; v().answer(w.id, w.track, false);
    useVault.setState((s) => ({ wrong: { [w.id]: { ...s.wrong[w.id], due: addDays(dayKey(), -1) } } }));
    for (let i = 1; i < 6; i++) { const p = makePaper(v(), "review", i); expect(p).toHaveLength(10); expect(p.map((q) => q.id)).toContain(w.id); expect(p.every((q) => v().lessonsDone[q.lessonId])).toBe(true); }
  });
  it("맞춤시험은 원인에 따라 같은 강의의 문제 종류를 바꾼다", () => {
    const l = PATH[0]; v().completeLesson(l.id); v().setSettings({ goalQuestions: 2 });
    const quiz = lessonQuestions(l.id)[0]; v().answer(quiz.id, quiz.track, false); v().setCause(quiz.id, "formula");
    expect(makePaper(v(), "weak", 3).map((q) => q.id).sort()).toEqual([quiz.id, l.practice.id].sort());
    v().setCause(quiz.id, "concept"); expect(makePaper(v(), "weak", 3).every((q) => q.kind === "quiz")).toBe(true);
  });
  it("정답률에 따라 단계가 오르고, 기초가 흔들리면 그 분야의 다음 단계를 미룬다", () => {
    const base = LESSONS.filter((l) => l.track === "basic" && l.level === "기초"), qs = base.flatMap((l) => lessonQuestions(l.id)).filter((q) => q.level === "기초");
    expect(trackLevel([], "basic")).toBe("기초");
    qs.forEach((q) => v().answer(q.id, q.track, true)); expect(trackLevel(v().attempts, "basic")).toBe("중급");
    v().reset(); PATH.filter((l) => l.level === "기초").forEach((l) => v().completeLesson(l.id)); expect(nextLesson(v())!.track).toBe("basic");
    qs.forEach((q) => v().answer(q.id, q.track, false)); expect(nextLesson(v())!.track).not.toBe("basic");
  });
});

describe("오답 원인", () => {
  const q = vary(findQuestion("fin-pf-p")!, 0);
  it("답의 크기로 추정", () => {
    expect(guessCause(q, 7.65)).toBe("unit"); expect(guessCause(q, 127.5)).toBe("formula"); expect(guessCause(q, 78)).toBe("calc"); expect(guessCause(q, NaN)).toBe("concept");
  });
  it("저장, 변경, 복습 뒤 유지, 백업 왕복", () => {
    v().answer("fin-pf-p", "finance", false, "calc"); expect(v().wrong["fin-pf-p"].cause).toBe("calc"); v().setCause("fin-pf-p", "unit");
    v().addExam({ id: "1", at: "2026-01-01T00:00:00Z", title: "t", total: 1, correct: 0, score: 0, seconds: 1, byTrack: {}, kind: "weak" }); v().setSettings({ studyDays: [2], mode: "pro", lastLesson: "fin-pf" }); v().markTerm(TERMS[0].id, "known");
    expect(parseBackup(JSON.parse(JSON.stringify(pickData(v()))))).toEqual(pickData(v()));
  });
});

it("예전 데이터: 설정에 새 항목을 채우고 직접 바꾼 값은 유지", () => {
  const old = { areaUnit: "㎡" as const, goalLessons: 2, goalQuestions: 20, goalTerms: 10 };
  expect(normalizeSettings(old)).toMatchObject({ areaUnit: "㎡", goalLessons: 2, goalQuestions: 20, goalTerms: 3, goalDaily: 3, studyDays: [1, 2, 3, 4, 5], mode: "basic" });
  expect(normalizeSettings({ ...old, goalTerms: 7 }).goalTerms).toBe(7); expect(normalizeSettings({ ...old, studyDays: [1] }).goalTerms).toBe(10);
  expect(PRACTICES).toHaveLength(LESSONS.length);
});
