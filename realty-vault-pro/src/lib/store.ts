"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";
import type { TrackId } from "./curriculum";
import { mergeNotices, type Notice, type NoticeInput } from "./notices";
import type { Project, ProjectBody, ReportNotes } from "./projects";
import type { Cause } from "./questions";
import { dayKey, nextWrong, type Attempt, type ExamRecord, type WrongItem } from "./study";
import type { AreaUnit } from "./units";

export interface ChatMessage { role: "user" | "assistant"; content: string; at: string; tools?: string[]; error?: boolean; attachment?: string }
export interface VaultSettings {
  areaUnit: AreaUnit;
  /** 하루 신규 강의·용어, 당일 학습시험, 누적 복습시험 분량 */
  goalLessons: number; goalTerms: number; goalDaily: number; goalQuestions: number;
  /** 신규 학습을 하는 요일(0=일). 나머지 요일은 복습합니다. */
  studyDays: number[];
  /** 분석 화면 입력 수준 */
  mode: "basic" | "pro";
  lastLesson?: string;
}
export interface VaultData {
  settings: VaultSettings;
  lessonsDone: Record<string, string>;
  /** first: 처음 본 때 (신규 용어 집계용) */
  terms: Record<string, { status: "known" | "learning"; at: string; first?: string }>;
  attempts: Attempt[];
  exams: ExamRecord[];
  wrong: Record<string, WrongItem>;
  projects: Project[];
  regions: string[];
  notices: Notice[];
  chat: ChatMessage[];
}
const SETTINGS: VaultSettings = { areaUnit: "평", goalLessons: 1, goalTerms: 3, goalDaily: 3, goalQuestions: 10, studyDays: [1, 2, 3, 4, 5], mode: "basic" };
/** 예전 버전의 설정에 새 항목을 채웁니다. 예전 기본값(용어 10개)을 바꾸지 않은 사용자는 새 기본값으로 옮깁니다. */
export function normalizeSettings(s: Partial<VaultSettings> | undefined): VaultSettings {
  return { ...SETTINGS, ...s, ...(s && !s.studyDays && s.goalTerms === 10 ? { goalTerms: SETTINGS.goalTerms } : {}) };
}
const initial: VaultData = {
  settings: SETTINGS,
  lessonsDone: {}, terms: {}, attempts: [], exams: [], wrong: {}, projects: [], regions: [], notices: [], chat: [],
};
interface Actions {
  setSettings: (p: Partial<VaultData["settings"]>) => void;
  completeLesson: (id: string) => void;
  markTerm: (id: string, status: "known" | "learning") => void;
  answer: (qid: string, track: TrackId, correct: boolean, cause?: Cause) => void;
  setCause: (qid: string, cause: Cause) => void;
  addExam: (e: ExamRecord) => void;
  removeWrong: (qid: string) => void;
  saveProject: (p: ProjectBody & { id?: string; name: string; memo?: string; isSample?: boolean; notes?: ReportNotes }) => string;
  deleteProject: (id: string) => void;
  addRegion: (r: string) => void;
  removeRegion: (r: string) => void;
  ingest: (items: NoticeInput[]) => { added: number; changed: number; same: number };
  acknowledge: (id?: string) => void;
  removeNotice: (id: string) => void;
  setChat: (f: (c: ChatMessage[]) => ChatMessage[]) => void;
  replaceAll: (d: VaultData) => void;
  reset: () => void;
}
export type Vault = VaultData & Actions;

/** 저장 공간이 꽉 찼을 때 조용히 유실되지 않도록 이벤트로 알립니다. */
const storage = createJSONStorage<VaultData>(() => ({
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  removeItem: (k) => localStorage.removeItem(k),
  setItem: (k, v) => {
    try { localStorage.setItem(k, v); } catch { window.dispatchEvent(new CustomEvent("vault:storage-error")); }
  },
}));

export const useVault = create<Vault>()(
  persist(
    (set, get) => ({
      ...initial,
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      completeLesson: (id) => set((s) => ({ lessonsDone: { ...s.lessonsDone, [id]: s.lessonsDone[id] ?? new Date().toISOString() } })),
      markTerm: (id, status) => set((s) => ({ terms: { ...s.terms, [id]: { status, at: new Date().toISOString(), first: s.terms[id] ? (s.terms[id].first ?? s.terms[id].at) : new Date().toISOString() } } })),
      setCause: (qid, cause) => set((s) => (s.wrong[qid] ? { wrong: { ...s.wrong, [qid]: { ...s.wrong[qid], cause } } } : {})),
      answer: (qid, track, correct, cause) => set((s) => {
        const wrong = { ...s.wrong };
        const n = nextWrong(wrong[qid], qid, correct, dayKey(), cause);
        if (n) wrong[qid] = n; else delete wrong[qid];
        return { wrong, attempts: [...s.attempts, { qid, track, correct, at: new Date().toISOString() }].slice(-3000) };
      }),
      addExam: (e) => set((s) => ({ exams: [...s.exams, e].slice(-200) })),
      removeWrong: (qid) => set((s) => { const wrong = { ...s.wrong }; delete wrong[qid]; return { wrong }; }),
      saveProject: (p) => {
        const now = new Date().toISOString();
        const old = p.id ? get().projects.find((x) => x.id === p.id) : undefined;
        const id = old?.id ?? crypto.randomUUID();
        const next = { ...p, id, memo: p.memo ?? old?.memo ?? "", createdAt: old?.createdAt ?? now, updatedAt: now } as Project;
        set((s) => ({ projects: [next, ...s.projects.filter((x) => x.id !== id)] }));
        return id;
      },
      deleteProject: (id) => set((s) => ({ projects: s.projects.filter((x) => x.id !== id) })),
      addRegion: (r) => set((s) => (s.regions.includes(r) ? s : { regions: [...s.regions, r] })),
      removeRegion: (r) => set((s) => ({ regions: s.regions.filter((x) => x !== r) })),
      ingest: (items) => { const r = mergeNotices(get().notices, items, new Date().toISOString()); set({ notices: r.notices }); return r.count; },
      acknowledge: (id) => set((s) => ({ notices: s.notices.map((n) => (!id || n.id === id ? { ...n, state: "existing" as const } : n)) })),
      removeNotice: (id) => set((s) => ({ notices: s.notices.filter((n) => n.id !== id) })),
      setChat: (f) => set((s) => ({ chat: f(s.chat).slice(-60) })),
      replaceAll: (d) => set({ ...initial, ...d, settings: normalizeSettings(d.settings) }),
      reset: () => set(initial),
    }),
    { name: "realty-vault-pro", version: 1, storage, skipHydration: true, partialize: (s) => pickData(s),
      merge: (saved, now) => ({ ...now, ...(saved as Partial<VaultData>), settings: normalizeSettings((saved as Partial<VaultData> | undefined)?.settings) }) },
  ),
);

export function pickData(s: Vault): VaultData {
  const { settings, lessonsDone, terms, attempts, exams, wrong, projects, regions, notices, chat } = s;
  return { settings, lessonsDone, terms, attempts, exams, wrong, projects, regions, notices, chat };
}

const track = z.enum(["basic", "finance", "invest", "dev", "ampm", "reit", "account", "market", "ai"]);
const backup = z.object({
  settings: z.object({ areaUnit: z.enum(["평", "㎡"]), goalLessons: z.number(), goalQuestions: z.number(), goalTerms: z.number(), goalDaily: z.number().optional(), studyDays: z.array(z.number().int().min(0).max(6)).optional(), mode: z.enum(["basic", "pro"]).optional(), lastLesson: z.string().optional() }),
  lessonsDone: z.record(z.string(), z.string()),
  terms: z.record(z.string(), z.object({ status: z.enum(["known", "learning"]), at: z.string(), first: z.string().optional() })),
  attempts: z.array(z.object({ qid: z.string(), track, correct: z.boolean(), at: z.string() })),
  exams: z.array(z.object({ id: z.string(), at: z.string(), title: z.string(), total: z.number(), correct: z.number(), score: z.number(), seconds: z.number(), byTrack: z.record(z.string(), z.object({ total: z.number(), correct: z.number() })), kind: z.enum(["daily", "review", "weak"]).optional() })),
  wrong: z.record(z.string(), z.object({ qid: z.string(), count: z.number(), stage: z.number(), due: z.string(), lastAt: z.string(), cause: z.enum(["concept", "formula", "calc", "unit", "reading"]).optional() })),
  projects: z.array(z.looseObject({ id: z.string(), type: z.enum(["cre", "dev", "land", "site", "am", "rent"]), name: z.string(), createdAt: z.string(), updatedAt: z.string(), data: z.looseObject({}) })),
  regions: z.array(z.string()),
  notices: z.array(z.looseObject({ id: z.string(), key: z.string(), title: z.string(), url: z.string(), publishedAt: z.string(), state: z.enum(["new", "existing", "changed"]), changes: z.array(z.looseObject({ field: z.string() })) })),
  chat: z.array(z.looseObject({ role: z.enum(["user", "assistant"]), content: z.string(), at: z.string() })),
});
/** 외부 파일·클라우드에서 온 데이터를 검증합니다. 형식이 다르면 예외를 던집니다. */
export const parseBackup = (raw: unknown): VaultData => { const d = backup.parse(raw) as unknown as VaultData; return { ...d, settings: normalizeSettings(d.settings) }; };

export const dueReviews = (s: VaultData, today = dayKey()) => Object.values(s.wrong).filter((w) => w.due <= today);
