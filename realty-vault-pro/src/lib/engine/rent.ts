/** 임대차 현황(렌트롤) 계산. 금액은 원, 면적은 ㎡, 날짜는 YYYY-MM-DD입니다. */
export interface Lease { tenant: string; floor: string; area: number; deposit: number; rent: number; mgmt: number; start: string; end: string }
export interface RentRoll { asset: string; asOf: string; totalArea: number; leases: Lease[] }
export type LeaseState = "active" | "future" | "expired";

const DAY = 86_400_000;
const time = (d: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d); if (!m) return NaN; const t = Date.UTC(+m[1], +m[2] - 1, +m[3]); return new Date(t).toISOString().slice(0, 10) === d ? t : NaN; };
export const daysBetween = (from: string, to: string) => Math.round((time(to) - time(from)) / DAY);
export const leaseState = (l: Pick<Lease, "start" | "end">, asOf: string): LeaseState => (daysBetween(asOf, l.end) < 0 ? "expired" : daysBetween(asOf, l.start) > 0 ? "future" : "active");

export function validateRent(r: RentRoll): string[] {
  const e: string[] = [];
  if (!Number.isFinite(time(r.asOf))) e.push("기준일을 입력하세요.");
  if (!(r.totalArea > 0)) e.push("전체 임대가능면적은 0보다 커야 합니다.");
  if (!r.leases.length) e.push("임차인을 한 곳 이상 입력하세요.");
  r.leases.forEach((l, i) => {
    const n = l.tenant.trim() || `${i + 1}번째 임차인`;
    if (!(l.area > 0)) e.push(`${n}: 임대면적은 0보다 커야 합니다.`);
    if (![l.deposit, l.rent, l.mgmt].every((v) => Number.isFinite(v) && v >= 0)) e.push(`${n}: 보증금, 임대료, 관리비는 0 이상이어야 합니다.`);
    if (!Number.isFinite(time(l.start)) || !Number.isFinite(time(l.end))) e.push(`${n}: 계약 시작일과 만기일을 입력하세요.`);
    else if (time(l.end) <= time(l.start)) e.push(`${n}: 만기일은 시작일보다 뒤여야 합니다.`);
  });
  if (!e.length) {
    const used = r.leases.filter((l) => leaseState(l, r.asOf) === "active").reduce((s, l) => s + l.area, 0);
    if (used > r.totalArea * 1.0001) e.push("임대 중인 면적의 합이 전체 임대가능면적보다 큽니다.");
  }
  return e;
}

/** 입력이 유효할 때만 호출합니다. WALE은 임대 중인 계약의 잔여기간을 면적 또는 월 임대료로 가중평균합니다. */
export function analyzeRent(r: RentRoll) {
  const rows = r.leases.map((l) => ({ ...l, state: leaseState(l, r.asOf), left: daysBetween(r.asOf, l.end) }));
  const on = rows.filter((l) => l.state === "active");
  const sum = (f: (l: (typeof rows)[number]) => number) => on.reduce((s, l) => s + f(l), 0);
  const area = sum((l) => l.area), rent = sum((l) => l.rent), mgmt = sum((l) => l.mgmt), deposit = sum((l) => l.deposit);
  const wale = (f: (l: (typeof rows)[number]) => number, total: number) => (total > 0 ? sum((l) => f(l) * l.left) / total / 365.25 : null);
  const years = [...new Set(on.map((l) => +l.end.slice(0, 4)))].sort((a, b) => a - b).map((year) => {
    const x = on.filter((l) => +l.end.slice(0, 4) === year);
    const a = x.reduce((s, l) => s + l.area, 0), m = x.reduce((s, l) => s + l.rent, 0);
    return { year, count: x.length, area: a, areaShare: a / area, rent: m, rentShare: rent > 0 ? m / rent : 0 };
  });
  const top = [...on].sort((a, b) => b.rent - a.rent)[0];
  const soon = on.filter((l) => l.left <= 365);
  const soonShare = rent > 0 ? soon.reduce((s, l) => s + l.rent, 0) / rent : 0;
  const risks: { level: "high" | "mid" | "low"; title: string; detail: string }[] = [];
  const vacancy = 1 - area / r.totalArea, pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  if (soonShare > 0) risks.push({ level: soonShare >= 0.3 ? "high" : "mid", title: "1년 안에 만기가 오는 임대료", detail: `월 임대료의 ${pct(soonShare)}가 1년 안에 만기입니다. 재계약 의사를 먼저 확인하세요.` });
  if (top && rent > 0 && top.rent / rent >= 0.3) risks.push({ level: top.rent / rent >= 0.5 ? "high" : "mid", title: "임차인 집중", detail: `${top.tenant || "한 임차인"}이 월 임대료의 ${pct(top.rent / rent)}를 냅니다. 퇴거하면 수입이 크게 줄어듭니다.` });
  if (vacancy >= 0.1) risks.push({ level: vacancy >= 0.2 ? "high" : "mid", title: "공실", detail: `임대가능면적의 ${pct(vacancy)}가 비어 있습니다.` });
  const over = rows.filter((l) => l.state === "expired");
  if (over.length) risks.push({ level: "mid", title: "만기가 지난 계약", detail: `${over.map((l) => l.tenant || "이름 없음").join(", ")}: 묵시적 갱신인지 퇴거인지 확인하고 갱신했다면 만기일을 고치세요. 합계에서는 뺐습니다.` });
  return { rows, area, rent, mgmt, deposit, vacancyArea: Math.max(0, r.totalArea - area), occupancy: area / r.totalArea, waleArea: wale((l) => l.area, area), waleRent: wale((l) => l.rent, rent), avgRentPerSqm: area > 0 ? rent / area : null, years, risks };
}
