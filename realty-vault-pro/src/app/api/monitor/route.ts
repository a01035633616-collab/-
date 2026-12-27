import { z } from "zod";
import { guard, jsonError } from "@/lib/server/guard";
import { fetchServiceBids } from "@/lib/server/public-data";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const blocked = guard(req, { name: "monitor", perMinute: 10, requireCode: !!process.env.DATA_GO_KR_API_KEY });
  if (blocked) return blocked;
  const p = z.object({ regions: z.array(z.string().trim().min(2).max(40)).min(1).max(10) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return jsonError("관심 지역을 1~10개 등록하세요.", 400);
  if (!process.env.DATA_GO_KR_API_KEY) return jsonError("공공데이터포털 API가 연결되지 않아 자동 수집을 할 수 없습니다.", 503, "not_configured");
  const settled = await Promise.allSettled(p.data.regions.map(fetchServiceBids));
  const failed = p.data.regions.filter((_, i) => settled[i].status === "rejected");
  if (failed.length === settled.length) return jsonError("나라장터 API에서 응답을 받지 못했습니다. 인증키와 활용신청 상태를 확인하세요.", 502);
  return Response.json({ items: settled.flatMap((s) => (s.status === "fulfilled" ? s.value : [])), failed });
}
