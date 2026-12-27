import { LESSONS, QUIZZES, TERMS, TRACKS, type TrackId } from "./curriculum";
import type { Cause } from "./questions";

export interface Attempt { qid: string; track: TrackId; correct: boolean; at: string }
export type ExamKind = "daily" | "review" | "weak";
export interface WrongItem { qid: string; count: number; stage: number; due: string; lastAt: string; cause?: Cause }
export interface ExamRecord { id: string; at: string; title: string; total: number; correct: number; score: number; seconds: number; byTrack: Partial<Record<TrackId, { total: number; correct: number }>>; kind?: ExamKind }

/** 로컬 날짜 키(YYYY-MM-DD) */
export function dayKey(d: Date | string = new Date()): string {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

/** 복습 간격(일). 연속으로 맞히면 다음 단계로 넘어가고 마지막 단계를 통과하면 오답노트에서 졸업합니다. */
export const REVIEW_STEPS = [1, 3, 7, 14];

export function nextWrong(prev: WrongItem | undefined, qid: string, correct: boolean, today = dayKey(), cause?: Cause): WrongItem | null {
  if (!correct) return { ...(cause ?? prev?.cause ? { cause: cause ?? prev?.cause } : {}), qid, count: (prev?.count ?? 0) + 1, stage: 0, due: addDays(today, REVIEW_STEPS[0]), lastAt: today };
  if (!prev) return null;
  // 예정일 전에 다시 맞힌 것은 단계에 반영하지 않습니다.
  if (prev.due > today) return prev;
  const stage = prev.stage + 1;
  return stage >= REVIEW_STEPS.length ? null : { ...prev, stage, due: addDays(today, REVIEW_STEPS[stage]), lastAt: today };
}

export interface TrackStat { id: TrackId; name: string; short: string; total: number; correct: number; accuracy: number | null }
/** 문제별 가장 최근 답안만 사용해 분야별 정답률을 계산합니다. */
export function trackStats(attempts: Attempt[]): TrackStat[] {
  const last = new Map<string, Attempt>();
  attempts.forEach((a) => last.set(a.qid, a));
  return TRACKS.map((t) => {
    const xs = [...last.values()].filter((a) => a.track === t.id);
    const correct = xs.filter((a) => a.correct).length;
    return { id: t.id, name: t.name, short: t.short, total: xs.length, correct, accuracy: xs.length ? correct / xs.length : null };
  });
}
export const weakest = (s: TrackStat[]) => s.filter((x) => x.total >= 3 && x.accuracy! < 0.8).sort((a, b) => a.accuracy! - b.accuracy!);

/** 전체 진도 = 학습 60% + 용어 20% + 문제 20% */
export function overallProgress(p: { lessons: number; terms: number; quizzes: number }) {
  return 0.6 * (p.lessons / LESSONS.length) + 0.2 * (p.terms / TERMS.length) + 0.2 * (p.quizzes / QUIZZES.length);
}

/** 시드 기반 섞기: 같은 시드면 같은 순서라 다시 그려도 보기가 움직이지 않습니다. */
export function seededShuffle<T>(xs: readonly T[], seed: number): T[] {
  const a = [...xs];
  let s = seed >>> 0 || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0;
    const j = Math.floor(((s ^ (s >>> 13)) >>> 0) / 4294967296 * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
