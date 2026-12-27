import { EXTRAS } from "./extras";
import { LESSONS_1 } from "./lessons1";
import { LESSONS_2 } from "./lessons2";
import { LESSONS_3 } from "./lessons3";
import { LEVELS, TRACKS } from "./types";
export * from "./types";
export { EXTRAS };
export { makeVariant } from "./variants";
export { TERMS, type Term } from "./terms";
/** 분야 순서대로, 분야 안에서는 기초 → 중급 → 고급 */
export const LESSONS = TRACKS.flatMap((t) => LEVELS.flatMap((v) => [...LESSONS_1, ...LESSONS_2, ...LESSONS_3].filter((l) => l.track === t.id && l.level === v)));
/** 추천 학습 순서: 모든 분야의 기초를 먼저 배우고 단계를 올립니다. */
export const PATH = LEVELS.flatMap((v) => LESSONS.filter((l) => l.level === v));
export const QUIZZES = LESSONS.flatMap((l) => l.quiz.map((q) => ({ ...q, track: l.track, lessonId: l.id })));
export const PRACTICES = LESSONS.map((l) => ({ ...l.practice, track: l.track, lessonId: l.id }));
export const findLesson = (id: string) => LESSONS.find((l) => l.id === id);
