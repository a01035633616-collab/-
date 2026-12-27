"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";
import type { TrackId } from "./curriculum";
import { mergeNotices, type Notice, type NoticeInput } from "./notices";
import type { Project, ProjectBody } from "./projects";
import { dayKey, nextWrong, type Attempt, type ExamRecord, type WrongItem } from "./study";
import type { AreaUnit } from "./units";

export interface ChatMessage { role: "user" | "assistant"; content: string; at: string; tools?: string[]; error?: boolean; attachment?: string }
export interface VaultData {
  settings: { areaUnit: AreaUnit; goalLessons: number; goalQuestions: number; goalTerms: number };
  lessonsDone: Record<string, string>;
  terms: Record<string, { status: "known" | "learning"; at: string }>;
  attempts: Attempt[];
  exams: ExamRecord[];
  wrong: Record<string, WrongItem>;
  projects: Project[];
  regions: string[];
  notices: Notice[];
  chat: ChatMessage[];
}
const initial: VaultData = {
  settings: { areaUnit: "평", goalLessons: 1, goalQuestions: 10, goalTerms: 10 },
  lessonsDone: {}, terms: {}, attempts: [], exams: [], wrong: {}, projects: [], regions: [], notices: [], chat: [],
};
interface Actions {
  setSettings: (p: Partial<VaultData["settings"]>) => void;
  completeLesson: (id: string) => void;
  markTerm: (id: string, status: "known" | "learning") => void;
  answer: (qid: string, track: TrackId, correct: boolean) => void;
  addExam: (e: ExamRecord) => void;
  removeWrong: (qid: string) => void;
  saveProject: (p: ProjectBody & { id?: string; name: string; memo?: string; isSample?: boolean }) => string;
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
      markTerm: (id, status) => set((s) => ({ terms: { ...s.terms, [id]: { status, at: new Date().toISOString() } } })),
      answer: (qid, track, correct) => set((s) => {
        const wrong = { ...s.wrong };
        const n = nextWrong(wrong[qid], qid, correct);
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
      replaceAll: (d) => set({ ...initial, ...d }),
      reset: () => set(initial),
    }),
    { name: "realty-vault-pro", version: 1, storage, skipHydration: true, partialize: (s) => pickData(s) },
  ),
);

export function pickData(s: Vault): VaultData {
  const { settings, lessonsDone, terms, attempts, exams, wrong, projects, regions, notices, chat } = s;
  return { settings, lessonsDone, terms, attempts, exams, wrong, projects, regions, notices, chat };
}

const track = z.enum(["basic", "finance", "invest", "dev", "ampm", "reit", "account", "market", "ai"]);
const backup = z.object({
  settings: z.object({ areaUnit: z.enum(["평", "㎡"]), goalLessons: z.number(), goalQuestions: z.number(), goalTerms: z.number() }),
  lessonsDone: z.record(z.string(), z.string()),
  terms: z.record(z.string(), z.object({ status: z.enum(["known", "learning"]), at: z.string() })),
  attempts: z.array(z.object({ qid: z.string(), track, correct: z.boolean(), at: z.string() })),
  exams: z.array(z.object({ id: z.string(), at: z.string(), title: z.string(), total: z.number(), correct: z.number(), score: z.number(), seconds: z.number(), byTrack: z.record(z.string(), z.object({ total: z.number(), correct: z.number() })) })),
  wrong: z.record(z.string(), z.object({ qid: z.string(), count: z.number(), stage: z.number(), due: z.string(), lastAt: z.string() })),
  projects: z.array(z.looseObject({ id: z.string(), type: z.enum(["cre", "dev", "land", "site", "am", "rent"]), name: z.string(), createdAt: z.string(), updatedAt: z.string(), data: z.looseObject({}) })),
  regions: z.array(z.string()),
  notices: z.array(z.looseObject({ id: z.string(), key: z.string(), title: z.string(), url: z.string(), publishedAt: z.string(), state: z.enum(["new", "existing", "changed"]), changes: z.array(z.looseObject({ field: z.string() })) })),
  chat: z.array(z.looseObject({ role: z.enum(["user", "assistant"]), content: z.string(), at: z.string() })),
});
/** 외부 파일·클라우드에서 온 데이터를 검증합니다. 형식이 다르면 예외를 던집니다. */
export const parseBackup = (raw: unknown): VaultData => backup.parse(raw) as unknown as VaultData;

export const dueReviews = (s: VaultData, today = dayKey()) => Object.values(s.wrong).filter((w) => w.due <= today);
