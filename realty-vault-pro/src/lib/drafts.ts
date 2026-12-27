import { create } from "zustand";
import type { Project, ProjectType } from "./projects";
/** 저장 버튼을 누르지 않은 입력. 다른 화면에 다녀오거나 새로 고쳐도 이 브라우저에서 이어서 씁니다. */
export interface Draft { project: Project; base: string }
const KEY = "rvp-drafts", MAX = 12;
const map = new Map<string, Draft>();
let ready = false;
const hasNaN = (v: unknown): boolean => (typeof v === "number" ? !Number.isFinite(v) : !!v && typeof v === "object" && Object.values(v).some(hasNaN));
const init = () => {
  if (ready || typeof window === "undefined") return;
  ready = true;
  try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Draft>)) if (v?.project?.data) map.set(k, v); } catch { /* 저장소를 쓸 수 없으면 화면이 열려 있는 동안만 보관 */ }
};
// 비어 있는 숫자칸은 JSON에 담을 수 없어, 그런 초안은 새로 고치면 사라집니다.
const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...map].filter(([, d]) => !hasNaN(d.project.data))))); } catch { /* 위와 같음 */ } };
export const useDraftRev = create<{ rev: number }>(() => ({ rev: 0 }));
export const draftKey = (type: ProjectType, id?: string | null) => `${type}:${id || "new"}`;
export const getDraft = (k: string) => { init(); return map.get(k); };
export const putDraft = (k: string, d: Draft) => { init(); map.delete(k); map.set(k, d); while (map.size > MAX) map.delete(map.keys().next().value!); flush(); };
export const dropDraft = (k: string) => { init(); if (map.delete(k)) flush(); };
export const discardDraft = (k: string) => { dropDraft(k); useDraftRev.setState((s) => ({ rev: s.rev + 1 })); };
export const clearDrafts = () => { ready = true; map.clear(); flush(); };
export const newDrafts = () => { init(); return [...map].filter(([k]) => k.endsWith(":new")).map(([, d]) => d.project); };
