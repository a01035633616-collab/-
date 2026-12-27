import { XMLParser } from "fast-xml-parser";
import type { Deal, Fact, LandFacts } from "../engine/land";
import type { NoticeInput } from "../notices";

export interface SourceReport { name: string; ok: boolean; message: string }
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
const live = <T,>(value: T, source: string, asOf = today()): Fact<T> => ({ value, status: "live", source, asOf });

async function get(url: URL, headers?: HeadersInit): Promise<string> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return text;
}
const parse = (text: string) => { try { return JSON.parse(text); } catch { throw new Error("JSON이 아닌 응답(인증키·활용신청 상태를 확인하세요)"); } };

/* ---------- VWorld ---------- */
type Props = Record<string, string | undefined>;
export function readFeatures(json: unknown): Props[] {
  const r = (json as { response?: { status?: string; error?: { text?: string }; result?: { featureCollection?: { features?: { properties: Props }[] } } } }).response;
  if (r?.status === "NOT_FOUND") return [];
  if (r?.status !== "OK") throw new Error(r?.error?.text ?? "VWorld 응답 오류");
  return r.result?.featureCollection?.features?.map((f) => f.properties) ?? [];
}
function vworld(path: string, params: Record<string, string>) {
  const u = new URL(`https://api.vworld.kr/req/${path}`);
  u.search = new URLSearchParams({ version: "2.0", format: "json", key: process.env.VWORLD_API_KEY!, ...(process.env.VWORLD_DOMAIN ? { domain: process.env.VWORLD_DOMAIN } : {}), ...params }).toString();
  return u;
}
async function geocode(address: string): Promise<{ x: string; y: string } | null> {
  for (const type of ["PARCEL", "ROAD"]) {
    const j = parse(await get(vworld("address", { service: "address", request: "getcoord", crs: "epsg:4326", refine: "true", simple: "false", type, address })));
    if (j.response?.status === "OK" && j.response.result?.point) return j.response.result.point;
    if (j.response?.status === "ERROR") throw new Error(j.response.error?.text ?? "VWorld 주소 검색 오류");
  }
  return null;
}
const layer = async (data: string, pt: { x: string; y: string }) =>
  readFeatures(parse(await get(vworld("data", { service: "data", request: "GetFeature", data, geomFilter: `POINT(${pt.x} ${pt.y})`, geometry: "false", attribute: "true", size: "10", crs: "EPSG:4326" }))));

/* ---------- 공공데이터포털 ---------- */
const xml = new XMLParser({ parseTagValue: false, trimValues: true });
export function readItems(text: string): Record<string, string>[] {
  const j = xml.parse(text);
  const h = j.response?.header;
  if (!h) throw new Error(j.OpenAPI_ServiceResponse?.cmmMsgHeader?.returnAuthMsg ?? "공공데이터포털 응답 오류");
  if (!/^0+$/.test(String(h.resultCode))) throw new Error(h.resultMsg ?? "공공데이터포털 응답 오류");
  const it = j.response.body?.items?.item;
  return it == null || it === "" ? [] : Array.isArray(it) ? it : [it];
}
function dataGo(path: string, params: Record<string, string>) {
  const u = new URL(`https://apis.data.go.kr/${path}`);
  // 포털이 주는 키는 인코딩/디코딩 두 종류라 디코딩된 형태로 통일합니다.
  let key = process.env.DATA_GO_KR_API_KEY!;
  if (key.includes("%")) key = decodeURIComponent(key);
  u.search = new URLSearchParams({ serviceKey: key, ...params }).toString();
  return u;
}
/** 토지 매매 실거래 → 단가(원/㎡). 취소된 거래와 지분 거래는 제외합니다. */
export function toDeals(rows: Record<string, string>[], dong?: string): Deal[] {
  return rows.filter((r) => (!dong || r.umdNm === dong) && !r.cdealType && !r.shareDealingType).flatMap((r) => {
    const area = Number(r.dealArea);
    const amount = Number((r.dealAmount ?? "").replace(/,/g, "")) * 1e4;
    if (!(area > 0) || !(amount > 0)) return [];
    return [{ date: `${r.dealYear}-${r.dealMonth?.padStart(2, "0")}-${r.dealDay?.padStart(2, "0")}`, area, price: amount / area, kind: `${r.umdNm ?? ""} ${r.jimok ?? ""}`.trim() }];
  });
}
const months = (n: number) => Array.from({ length: n }, (_, i) => { const [y, m] = today().split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 - i, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; });

export async function fetchLand(address: string): Promise<{ facts: LandFacts; sources: SourceReport[] } | { notFound: true }> {
  const pt = await geocode(address);
  if (!pt) return { notFound: true };
  const facts: LandFacts = { address };
  const sources: SourceReport[] = [];
  const step = async (name: string, enabled: boolean, off: string, fn: () => Promise<string>) => {
    if (!enabled) return void sources.push({ name, ok: false, message: off });
    try { sources.push({ name, ok: true, message: await fn() }); }
    catch (e) { sources.push({ name, ok: false, message: e instanceof Error && e.name !== "TimeoutError" ? e.message.slice(0, 120) : "응답 시간 초과" }); }
  };
  let dong: string | undefined;
  await step("연속지적도 (VWorld)", true, "", async () => {
    const f = (await layer("LP_PA_CBND_BUBUN", pt))[0];
    if (!f?.pnu) return "해당 위치의 필지를 찾지 못함";
    facts.pnu = f.pnu;
    dong = f.addr?.split(" ").find((x) => /(동|가|리)$/.test(x) && !/시$/.test(x));
    if (f.addr) facts.address = f.addr;
    if (Number(f.jiga) > 0) facts.officialPrice = live(Number(f.jiga), "VWorld 연속지적도(개별공시지가)", f.gosi_year ? `${f.gosi_year}년` : today());
    return "조회 완료";
  });
  await Promise.all([
    step("용도지역 (VWorld)", true, "", async () => {
      for (const id of ["LT_C_UQ111", "LT_C_UQ112", "LT_C_UQ113", "LT_C_UQ114"]) {
        const f = await layer(id, pt);
        const name = f.map((x) => x.uname).filter(Boolean).join(", ");
        if (name) { facts.zone = live(name, "VWorld 용도지역지구도"); return f.length > 1 ? "용도지역이 둘 이상 겹침 — 토지이용계획 확인 필요" : "조회 완료"; }
      }
      return "용도지역 정보 없음";
    }),
    step("개발제한구역 (VWorld)", true, "", async () => { facts.greenbelt = live((await layer("LT_C_UD801", pt)).length > 0, "VWorld 개발제한구역"); return "조회 완료"; }),
    step("지하철역 거리 (카카오)", !!process.env.KAKAO_REST_API_KEY, "KAKAO_REST_API_KEY 미설정", async () => {
      const u = new URL("https://dapi.kakao.com/v2/local/search/category.json");
      u.search = new URLSearchParams({ category_group_code: "SW8", x: pt.x, y: pt.y, radius: "3000", sort: "distance", size: "1" }).toString();
      const d = parse(await get(u, { Authorization: `KakaoAK ${process.env.KAKAO_REST_API_KEY}` })).documents?.[0];
      facts.stationDistance = live(d ? Number(d.distance) : 3000, d ? `카카오 로컬 API: ${d.place_name} (직선거리)` : "카카오 로컬 API: 반경 3km 내 역 없음");
      return "조회 완료";
    }),
    step("토지 실거래가 (국토교통부)", !!process.env.DATA_GO_KR_API_KEY && !!facts.pnu, process.env.DATA_GO_KR_API_KEY ? "필지를 찾지 못해 조회하지 않음" : "DATA_GO_KR_API_KEY 미설정", async () => {
      const lists = await Promise.all(months(6).map(async (ym) => readItems(await get(dataGo("1613000/RTMSDataSvcLandTrade/getRTMSDataSvcLandTrade", { LAWD_CD: facts.pnu!.slice(0, 5), DEAL_YMD: ym, numOfRows: "500", pageNo: "1" })))));
      const deals = toDeals(lists.flat(), dong).sort((a, b) => b.date.localeCompare(a.date));
      if (deals.length) facts.deals = live(deals.slice(0, 50), `국토교통부 토지 매매 실거래가 (최근 6개월${dong ? `, ${dong}` : ""})`);
      return `${deals.length}건`;
    }),
    step("건축물대장 (국토교통부)", !!process.env.DATA_GO_KR_API_KEY && !!facts.pnu, process.env.DATA_GO_KR_API_KEY ? "필지를 찾지 못해 조회하지 않음" : "DATA_GO_KR_API_KEY 미설정", async () => {
      const p = facts.pnu!;
      const rows = readItems(await get(dataGo("1613000/BldRgstHubService/getBrTitleInfo", { sigunguCd: p.slice(0, 5), bjdongCd: p.slice(5, 10), platGbCd: p[10] === "2" ? "1" : "0", bun: p.slice(11, 15), ji: p.slice(15, 19), numOfRows: "50", pageNo: "1" })));
      if (!rows.length) return "등록된 건축물 없음 (나대지 여부는 현장 확인 필요)";
      const main = rows.reduce((a, b) => (Number(b.totArea) > Number(a.totArea) ? b : a));
      const year = Number((main.useAprDay ?? "").slice(0, 4));
      if (year > 1800) facts.buildingAge = live(Number(today().slice(0, 4)) - year, "국토교통부 건축물대장 표제부");
      if (main.mainPurpsCdNm) facts.landUse = live(`${main.mainPurpsCdNm} (동 ${rows.length}개)`, "국토교통부 건축물대장 표제부");
      return "조회 완료";
    }),
  ]);
  return { facts, sources };
}

const KEYWORDS = /도시|개발|정비|지구단위|역세권|택지|산업단지|물류|교통|철도|도로|환지|재생|타당성|기본계획/;
export function toNotices(json: unknown, region: string): NoticeInput[] {
  const r = (json as { response?: { header?: { resultCode?: string; resultMsg?: string }; body?: { items?: unknown } } }).response;
  if (r?.header?.resultCode !== "00") throw new Error(r?.header?.resultMsg ?? "나라장터 응답 오류");
  const items = (Array.isArray(r.body?.items) ? r.body.items : []) as Record<string, string>[];
  return items.filter((x) => KEYWORDS.test(x.bidNtceNm ?? "")).map((x) => ({
    key: `g2b:${x.bidNtceNo}`, region, category: "service", title: x.bidNtceNm, agency: x.dminsttNm || x.ntceInsttNm || "",
    summary: `공고번호 ${x.bidNtceNo}-${x.bidNtceOrd}${x.bidClseDt ? ` · 입찰마감 ${x.bidClseDt}` : ""}${Number(x.asignBdgtAmt) > 0 ? ` · 배정예산 ${Number(x.asignBdgtAmt).toLocaleString("ko-KR")}원` : ""}`,
    publishedAt: (x.bidNtceDt ?? "").slice(0, 10), url: x.bidNtceDtlUrl ?? "", certainty: "in_progress", origin: "live",
  }));
}
export async function fetchServiceBids(region: string): Promise<NoticeInput[]> {
  const fmt = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(d).replace(/-/g, "");
  const now = Date.now();
  const word = region.trim().split(/\s+/).at(-1)!;
  const u = dataGo("1230000/ad/BidPublicInfoService/getBidPblancListInfoServcPPSSrch", { inqryDiv: "1", inqryBgnDt: `${fmt(new Date(now - 28 * 864e5))}0000`, inqryEndDt: `${fmt(new Date(now))}2359`, bidNtceNm: word, numOfRows: "100", pageNo: "1", type: "json" });
  return toNotices(parse(await get(u)), region);
}
