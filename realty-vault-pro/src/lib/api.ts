"use client";
const KEY = "rvp-access-code";
/** HTTP 헤더에 담을 수 있는 문자인지 확인합니다. */
export const codeOk = (c: string) => /^[\x21-\x7e]+$/.test(c);
export const getCode = () => (typeof sessionStorage === "undefined" ? "" : (sessionStorage.getItem(KEY) ?? ""));
export const setCode = (c: string) => (c ? sessionStorage.setItem(KEY, c) : sessionStorage.removeItem(KEY));
export const apiHeaders = () => { const c = getCode(); return { "content-type": "application/json", ...(codeOk(c) ? { "x-access-code": c } : {}) }; };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };
export async function apiPost<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, { method: "POST", headers: apiHeaders(), body: JSON.stringify(body) });
    const j = await res.json();
    return res.ok ? { ok: true, data: j } : { ok: false, error: j.error ?? "요청을 처리하지 못했습니다.", code: j.code };
  } catch { return { ok: false, error: "서버에 연결하지 못했습니다. 인터넷 연결을 확인하세요." }; }
}
export interface ApiStatus { ai: { connected: boolean; provider?: string; model?: string; blocked?: boolean }; needsCode: boolean; vworld: boolean; dataGoKr: boolean; kakao: boolean; webSearch?: boolean }
export async function fetchStatus(): Promise<ApiStatus | null> {
  try { const r = await fetch("/api/ai/status"); return r.ok ? await r.json() : null; } catch { return null; }
}
