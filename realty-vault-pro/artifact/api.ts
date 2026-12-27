import { CATEGORY_LABEL, safeUrl, type NoticeCategory, type NoticeInput } from "@/lib/notices";
import { redact } from "@/lib/redact";
import { sampleError, use } from "./claude";

export const codeOk = () => true;
export const getCode = () => "";
export const setCode = () => {};
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };
export interface ApiStatus { ai: { connected: boolean; provider?: string; model?: string; blocked?: boolean }; needsCode: boolean; vworld: boolean; dataGoKr: boolean; kakao: boolean; webSearch?: boolean }
export async function fetchStatus(): Promise<ApiStatus | null> {
  const s = await use("sample");
  const l = s ? await s.limits().catch(() => null) : null;
  return { ai: { connected: !!s, provider: "Claude" }, needsCode: false, vworld: false, dataGoKr: false, kakao: false, webSearch: !!l?.webSearch };
}
export async function apiPost<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  if (url !== "/api/monitor") return { ok: false, error: "이 버전에서는 쓸 수 없는 기능입니다.", code: "not_configured" };
  const s = await use("sample");
  if (!s) return { ok: false, error: "이 화면에서는 Claude를 쓸 수 없습니다.", code: "not_configured" };
  try {
    const r = await s(searchPrompt((body as { regions: string[] }).regions.map((x) => redact(x).text)), { webSearch: true, cache: false });
    return { ok: true, data: { items: parseFound(r.text, r.sources ?? []), failed: [] } as T };
  } catch (e) {
    return { ok: false, error: e instanceof SyntaxError ? "검색 결과를 읽지 못했습니다. 다시 시도하세요." : sampleError(e) };
  }
}
const searchPrompt = (regions: string[]) => `다음 지역의 최근 부동산 정책·개발 소식을 웹에서 검색하세요: ${regions.join(", ")}
분류: ${Object.entries(CATEGORY_LABEL).map(([k, v]) => `${k}(${v})`).join(", ")}
정부·지자체·공공기관 원문을 우선하고, 없으면 언론 기사를 쓰세요. 실제로 검색에서 찾은 글만 최대 12개 고르고, 찾지 못했으면 빈 배열을 쓰세요. 추측하지 마세요.
마지막에 JSON 배열 하나만 코드 블록으로 출력하세요. 각 항목:
{"region":"위 지역 중 하나","category":"분류 코드","title":"글 제목","agency":"발표 기관 또는 언론사","summary":"한두 문장 요약","publishedAt":"YYYY-MM-DD, 모르면 빈 문자열","url":"검색 결과에 나온 주소 그대로"}`;

const norm = (u: string) => { try { const x = new URL(u); return (x.host.replace(/^(www|m)\./, "") + x.pathname.replace(/\/+$/, "") + x.search).toLowerCase(); } catch { return ""; } };
/** 답변의 JSON을 검증합니다. 실제 검색 결과에 없는 주소는 지어낸 것일 수 있으므로 버립니다. */
export function parseFound(text: string, sources: { url: string }[]): NoticeInput[] {
  const raw = /```(?:json)?\s*(\[[\s\S]*?\])\s*```/.exec(text)?.[1] ?? text.slice(text.indexOf("["), text.lastIndexOf("]") + 1);
  const list: unknown = JSON.parse(raw);
  if (!Array.isArray(list)) throw new SyntaxError("not an array");
  const real = new Set(sources.map((s) => norm(s.url)).filter(Boolean));
  const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  return list.flatMap((x: Record<string, unknown>) => {
    const url = str(x?.url, 500), title = str(x?.title, 200), category = str(x?.category, 20);
    if (!title || !safeUrl(url) || !real.has(norm(url)) || !(category in CATEGORY_LABEL)) return [];
    const date = str(x.publishedAt, 10);
    return [{ key: `web:${norm(url)}`, region: str(x.region, 40), category: category as NoticeCategory, title, agency: str(x.agency, 60), summary: str(x.summary, 500), publishedAt: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "", url, certainty: "unverified" as const, origin: "web" as const }];
  });
}
