import { createHash, timingSafeEqual } from "node:crypto";

const hits = new Map<string, number[]>();
/** 프로세스 메모리 기반 간이 제한. 여러 인스턴스로 운영한다면 Redis 등 공유 저장소로 바꾸세요. */
function limited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > windowMs) hits.delete(k);
  const xs = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (xs.length >= max) return true;
  xs.push(now);
  hits.set(key, xs);
  return false;
}
const sha = (s: string) => createHash("sha256").update(s).digest();

export function jsonError(message: string, status: number, code?: string) {
  return Response.json({ error: message, code }, { status, headers: { "cache-control": "no-store" } });
}

/** 같은 출처·호출 횟수·접근코드를 확인합니다. 통과하면 null. */
export function guard(req: Request, opt: { name: string; perMinute: number; requireCode?: boolean }): Response | null {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin) {
    let ok = false;
    try { ok = new URL(origin).host === host; } catch { /* 잘못된 origin */ }
    if (!ok) return jsonError("허용되지 않은 출처의 요청입니다.", 403);
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(`${opt.name}:${ip}`, opt.perMinute, 60_000)) return jsonError("요청이 너무 많습니다. 1분 뒤 다시 시도하세요.", 429);
  if (opt.requireCode) {
    const code = process.env.APP_ACCESS_CODE;
    if (code) {
      const given = req.headers.get("x-access-code") ?? "";
      if (!timingSafeEqual(sha(given), sha(code))) return jsonError("접근코드가 필요합니다. 설정에서 접근코드를 입력하세요.", 401, "access_code");
    } else if (process.env.NODE_ENV === "production" && process.env.AI_ALLOW_PUBLIC !== "true") {
      return jsonError("운영 환경에서는 APP_ACCESS_CODE를 설정해야 외부 API를 쓸 수 있습니다. API 요금 도용을 막기 위한 조치입니다.", 503, "not_protected");
    }
  }
  return null;
}
