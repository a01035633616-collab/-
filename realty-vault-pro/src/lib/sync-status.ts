import { create } from "zustand";
/** 아티팩트 버전의 자동 저장 상태. saved = Claude 계정에 저장됨, local = 이 브라우저에만 저장됨 */
export type SyncState = "loading" | "saving" | "saved" | "local" | "error" | "full";
export const useSync = create<{ state: SyncState; at?: string }>(() => ({ state: "loading" }));
