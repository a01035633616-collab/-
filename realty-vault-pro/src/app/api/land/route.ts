import { z } from "zod";
import { guard, jsonError } from "@/lib/server/guard";
import { fetchLand } from "@/lib/server/public-data";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const blocked = guard(req, { name: "land", perMinute: 10, requireCode: !!process.env.VWORLD_API_KEY });
  if (blocked) return blocked;
  const p = z.object({ address: z.string().trim().min(4).max(120) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return jsonError("주소나 지번을 4자 이상 입력하세요.", 400);
  if (!process.env.VWORLD_API_KEY) return jsonError("VWorld API가 연결되지 않았습니다. 값을 직접 입력하거나 데모 필지로 확인할 수 있습니다.", 503, "not_configured");
  try {
    const r = await fetchLand(p.data.address);
    if ("notFound" in r) return jsonError("주소를 찾지 못했습니다. 시·군·구부터 지번까지 입력하세요.", 404);
    return Response.json(r);
  } catch (e) {
    console.error("[land]", e instanceof Error ? e.name : "unknown");
    return jsonError("공공데이터 서버에서 응답을 받지 못했습니다. 인증키와 활용신청 상태를 확인하고 다시 시도하세요.", 502);
  }
}
