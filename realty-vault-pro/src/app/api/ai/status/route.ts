import { aiConfig } from "@/lib/server/ai";
export const dynamic = "force-dynamic";
/** 키 값은 절대 돌려주지 않고 연결 여부만 알립니다. */
export function GET() {
  const ai = aiConfig();
  const code = !!process.env.APP_ACCESS_CODE;
  const isProtected = code || process.env.NODE_ENV !== "production" || process.env.AI_ALLOW_PUBLIC === "true";
  return Response.json({
    ai: ai ? { connected: isProtected, provider: ai.provider, model: ai.model, blocked: !isProtected } : { connected: false },
    needsCode: code,
    vworld: !!process.env.VWORLD_API_KEY, dataGoKr: !!process.env.DATA_GO_KR_API_KEY, kakao: !!process.env.KAKAO_REST_API_KEY,
  }, { headers: { "cache-control": "no-store" } });
}
