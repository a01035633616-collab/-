import { LESSONS_1 } from "./lessons1";
import { LESSONS_2 } from "./lessons2";
export * from "./types";
export { TERMS, type Term } from "./terms";
export const LESSONS = [...LESSONS_1, ...LESSONS_2];
export const QUIZZES = LESSONS.flatMap((l) => l.quiz.map((q) => ({ ...q, track: l.track, lessonId: l.id })));
export const PRACTICES = LESSONS.map((l) => ({ ...l.practice, track: l.track, lessonId: l.id }));
export const findLesson = (id: string) => LESSONS.find((l) => l.id === id);
