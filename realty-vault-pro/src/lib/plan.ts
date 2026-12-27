import { findLesson, LESSONS, LEVELS, PATH, TERMS, type Lesson, type Level, type TrackId } from "./curriculum";
import { findQuestion, lessonQuestions, QUESTIONS, vary, type AnyQuestion } from "./questions";
import type { VaultData } from "./store";
import { dayKey, seededShuffle, trackStats, weakest, type Attempt, type ExamKind } from "./study";

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const rank = (l: Level) => LEVELS.indexOf(l);
const today = (at: string, d: string) => dayKey(at) === d;

/** 문제별 최근 답안으로 정한 분야의 현재 단계. 한 단계에서 3문제 이상 풀고 정답률이 70% 이상이면 다음 단계로 올립니다. */
export function trackLevel(attempts: Attempt[], track: TrackId): Level {
  const last = new Map(attempts.filter((a) => a.track === track).map((a) => [a.qid, a.correct]));
  for (const l of LEVELS) {
    const xs = [...last].filter(([id]) => findQuestion(id)?.level === l).map(([, ok]) => ok);
    if (l === "고급" || xs.length < 3 || xs.filter(Boolean).length / xs.length < 0.7) return l;
  }
  return "고급";
}

/** 앞 단계 정답률이 60% 미만인 분야는 다음 단계 강의를 미루고 다른 분야를 먼저 추천합니다. */
export function nextLesson(s: Pick<VaultData, "lessonsDone" | "attempts">): Lesson | undefined {
  const todo = PATH.filter((l) => !s.lessonsDone[l.id]);
  const last = new Map(s.attempts.map((a) => [a.qid, a]));
  const shaky = (l: Lesson) => {
    const xs = [...last.values()].filter((a) => { const q = findQuestion(a.qid); return q?.track === l.track && rank(q.level) < rank(l.level); });
    return xs.length >= 3 && xs.filter((a) => a.correct).length / xs.length < 0.6;
  };
  return todo.find((l) => !shaky(l)) ?? todo[0];
}

export const learnedToday = (s: VaultData, d = dayKey()) => LESSONS.filter((l) => s.lessonsDone[l.id] && today(s.lessonsDone[l.id], d));
/** 오늘 새로 볼 용어. 오늘 배운(배울) 강의의 분야를 먼저 고릅니다. */
export function newTerms(s: VaultData, n: number, d = dayKey()) {
  const first = (learnedToday(s, d)[0] ?? nextLesson(s))?.track;
  const fresh = TERMS.filter((t) => !s.terms[t.id]);
  return [...fresh.filter((t) => t.track === first), ...fresh.filter((t) => t.track !== first)].slice(0, n);
}

/** 오늘 배운 강의에서 객관식과 숫자를 바꾼 계산문제를 섞어 냅니다. */
function dailyPaper(s: VaultData, n: number, seed: number): AnyQuestion[] {
  const pools = learnedToday(s).map((l, i) => { const qs = lessonQuestions(l.id), quiz = seededShuffle(qs.filter((q) => q.kind === "quiz"), seed + i); return [quiz[0], ...qs.filter((q) => q.kind === "practice"), ...quiz.slice(1)]; });
  const out: AnyQuestion[] = [];
  for (let i = 0; out.length < n && pools.some((p) => p[i]); i++) for (const p of pools) if (p[i] && out.length < n) out.push(p[i]);
  return out;
}

/**
 * 배운 문제 중에서 복습 순서를 정합니다.
 * 복습일이 된 오답 → 다른 오답 → 오답과 같은 강의(원인이 개념이면 객관식, 공식·계산·단위면 계산문제) → 취약 분야 → 오래전에 푼 문제 순입니다.
 */
function reviewPaper(s: VaultData, n: number, seed: number, weakOnly: boolean): AnyQuestion[] {
  const d = dayKey(), last = new Map(s.attempts.map((a) => [a.qid, a.at]));
  const weak = new Set(weakest(trackStats(s.attempts)).map((w) => w.id));
  const near = new Map<string, "quiz" | "practice" | "any">();
  Object.values(s.wrong).forEach((w) => { const q = findQuestion(w.qid); if (q) near.set(q.lessonId, w.cause === "concept" ? "quiz" : w.cause && w.cause !== "reading" ? "practice" : "any"); });
  const level = new Map<TrackId, Level>();
  const score = (q: AnyQuestion) => {
    const w = s.wrong[q.id], kind = near.get(q.lessonId);
    if (!level.has(q.track)) level.set(q.track, trackLevel(s.attempts, q.track));
    const age = last.has(q.id) ? Math.min(30, (Date.now() - Date.parse(last.get(q.id)!)) / 864e5) : 15;
    return (w ? (w.due <= d ? 200 : 120) : 0) + (kind === q.kind ? 60 : kind === "any" ? 40 : 0) + (weak.has(q.track) ? 50 : 0) + (level.get(q.track) === q.level ? 15 : 0) + age;
  };
  const pool = QUESTIONS.filter((q) => (s.lessonsDone[q.lessonId] || last.has(q.id)) && (!weakOnly || s.wrong[q.id] || near.has(q.lessonId) || weak.has(q.track)));
  const scored = new Map(pool.map((q) => [q.id, score(q)]));
  return seededShuffle(seededShuffle(pool, seed).sort((a, b) => scored.get(b.id)! - scored.get(a.id)!).slice(0, n), seed + 1);
}

export const PAPER_TITLE: Record<ExamKind, string> = { daily: "당일 학습시험", review: "누적 복습시험", weak: "취약점 맞춤시험" };
export function makePaper(s: VaultData, kind: ExamKind, seed: number): AnyQuestion[] {
  const qs = kind === "daily" ? dailyPaper(s, s.settings.goalDaily, seed) : reviewPaper(s, s.settings.goalQuestions, seed, kind === "weak");
  return qs.map((q, i) => vary(q, seed + i + 1));
}
export const isExamKind = (x: string | null): x is ExamKind => x === "daily" || x === "review" || x === "weak";

export interface Task { id: string; label: string; desc: string; href: string; now: number; goal: number; unit: string; blocked?: string }
/** 학습일에는 신규 학습과 시험, 쉬는 날에는 누적·취약점 복습으로 하루 계획을 짭니다. */
export function todayPlan(s: VaultData, now = new Date()): { study: boolean; tasks: Task[]; done: boolean } {
  const d = dayKey(now), g = s.settings, study = g.studyDays.includes(now.getDay()), tasks: Task[] = [];
  const next = nextLesson(s), learned = learnedToday(s, d).length;
  const taken = (k: ExamKind) => s.exams.filter((e) => e.kind === k && today(e.at, d)).reduce((n, e) => n + e.total, 0);
  const exam = (k: ExamKind, goal: number, desc: string, blocked: string) => {
    const can = makePaper(s, k, 1).length, n = taken(k), target = Math.min(goal, Math.max(can, n));
    if (goal) tasks.push({ id: k, label: PAPER_TITLE[k], desc, href: `/exam?m=${k}`, now: Math.min(n, target || goal), goal: target || goal, unit: "문제", blocked: can || n ? undefined : blocked });
  };
  if (study) {
    const goal = Math.min(g.goalLessons, learned + LESSONS.filter((l) => !s.lessonsDone[l.id]).length);
    if (goal) tasks.push({ id: "lesson", label: "신규 학습", desc: learned >= goal ? "오늘 분량을 마쳤습니다." : next ? next.title : "", href: next ? `/learn/lesson?id=${next.id}` : "/learn", now: learned, goal, unit: "개" });
    const seen = Object.values(s.terms).filter((t) => today(t.first ?? t.at, d)).length, left = TERMS.filter((t) => !s.terms[t.id]).length, terms = Math.min(g.goalTerms, seen + left);
    if (terms) tasks.push({ id: "terms", label: "신규 용어", desc: newTerms(s, Math.max(0, terms - seen), d).map((t) => t.term).slice(0, 3).join(", ") || "오늘 분량을 마쳤습니다.", href: "/learn/terms?m=today", now: Math.min(seen, terms), goal: terms, unit: "개" });
    exam("daily", g.goalDaily, "오늘 배운 강의에서 출제", "오늘 강의를 완료하면 볼 수 있습니다.");
    exam("review", g.goalQuestions, "복습일이 된 오답과 배운 내용에서 출제", "강의를 하나 완료하면 볼 수 있습니다.");
  } else {
    exam("review", g.goalQuestions, "지금까지 배운 내용에서 출제", "강의를 하나 완료하면 볼 수 있습니다.");
    exam("weak", g.goalQuestions, "오답 원인과 취약 분야에 맞춰 출제", "보완이 필요한 문제가 없습니다.");
  }
  const open = tasks.filter((t) => !(t.blocked && t.id === "weak"));
  return { study, tasks, done: open.length > 0 && open.every((t) => t.now >= t.goal) };
}
export const resumeLesson = (s: VaultData) => { const l = findLesson(s.settings.lastLesson ?? ""); return l && !s.lessonsDone[l.id] ? l : undefined; };
