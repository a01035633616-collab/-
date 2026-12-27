import { findLesson, makeVariant, PRACTICES, QUIZZES, type Practice, type Quiz, type TrackId } from "./curriculum";

type Q = Quiz & { track: TrackId; lessonId: string };
type P = Practice & { track: TrackId; lessonId: string };
export type AnyQuestion = ({ kind: "quiz" } & Q) | ({ kind: "practice" } & P);
export const QUESTIONS: AnyQuestion[] = [...QUIZZES.map((q) => ({ kind: "quiz" as const, ...q })), ...PRACTICES.map((q) => ({ kind: "practice" as const, ...q }))];
const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
export const findQuestion = (id: string) => byId.get(id);
export const lessonQuestions = (id: string) => (findLesson(id) ? QUESTIONS.filter((q) => q.lessonId === id) : []);
/** 계산문제면 숫자를 바꾼 문제를 만듭니다. 객관식은 그대로입니다. */
export const vary = (q: AnyQuestion, seed: number): AnyQuestion => (q.kind === "practice" ? makeVariant(q, seed) : q);
export const isPracticeCorrect = (p: Practice, v: number) => Number.isFinite(v) && Math.abs(v - p.answer) <= p.tolerance;

export type Cause = "concept" | "formula" | "calc" | "unit" | "reading";
export const CAUSES: { id: Cause; name: string; tip: string }[] = [
  { id: "concept", name: "개념 부족", tip: "강의의 개념 설명을 다시 읽고 같은 강의의 객관식을 풉니다." },
  { id: "formula", name: "공식 오류", tip: "공식과 공식의 의미를 확인하고 숫자를 바꾼 계산문제를 풉니다." },
  { id: "calc", name: "계산 실수", tip: "단계별 풀이를 적으며 숫자를 바꾼 계산문제를 반복합니다." },
  { id: "unit", name: "단위 착오", tip: "만원·억원, 월·연, 평·㎡ 환산을 먼저 적고 계산합니다." },
  { id: "reading", name: "문제 오독", tip: "주어진 값과 구할 값을 표시한 뒤 풉니다." },
];
export const causeOf = (id: Cause | undefined) => CAUSES.find((c) => c.id === id);

const UNIT_RATIOS = [10, 100, 1000, 1e4, 1e8, 12, 3.3058];
/** 틀린 답의 크기로 원인을 추정합니다. 추정일 뿐이므로 화면에서 사용자가 바꿀 수 있습니다. */
export function guessCause(q: AnyQuestion, value: number): Cause {
  if (q.kind === "quiz" || !Number.isFinite(value)) return "concept";
  const near = (a: number, b: number, r: number) => Math.abs(a - b) <= Math.abs(b) * r + 1e-9;
  if (q.answer !== 0 && UNIT_RATIOS.some((r) => near(value, q.answer * r, 0.005) || near(value, q.answer / r, 0.005))) return "unit";
  if (q.steps.slice(0, -1).some((s) => near(value, s.result, 0.002)) || near(value, -q.answer, 0.002)) return "formula";
  if (near(value, q.answer, 0.05)) return "calc";
  return "formula";
}
