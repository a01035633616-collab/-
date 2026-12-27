import { expect, test } from "vitest";
import { compareProjects } from "@/lib/compare";
import { CRE_DEFAULT } from "@/lib/engine/cre";
import { analyzeRent, daysBetween, validateRent, type Lease } from "@/lib/engine/rent";
import { sampleRent, type Project } from "@/lib/projects";
import { buildReport } from "@/lib/report";
import { fromHash, toHash } from "../artifact/routes";
const L = (p: Partial<Lease>): Lease => ({ tenant: "t", floor: "", area: 100, deposit: 0, rent: 100, mgmt: 0, start: "2025-01-01", end: "2026-12-31", ...p });
test("WALE, 공실률, 만기 집계", () => {
  const r = { asset: "", asOf: "2026-01-01", totalArea: 500, leases: [L({ area: 100, rent: 300, end: "2027-01-01" }), L({ area: 300, rent: 100, end: "2029-01-01" }), L({ end: "2025-12-31" }), L({ start: "2026-02-01" })] };
  expect(validateRent(r)).toEqual([]);
  const a = analyzeRent(r);
  // 임대료 기준 (300×365 + 100×1096) ÷ 400 ÷ 365.25, 면적 기준 (100×365 + 300×1096) ÷ 400 ÷ 365.25
  expect(a.waleRent).toBeCloseTo(219100 / 400 / 365.25, 10); expect(a.waleArea).toBeCloseTo(365300 / 400 / 365.25, 10);
  expect(a.occupancy).toBeCloseTo(0.8); expect(a.rows.map((x) => x.state)).toEqual(["active", "active", "expired", "future"]);
  expect(a.years.map((y) => [y.year, y.rentShare])).toEqual([[2027, 0.75], [2029, 0.25]]);
});
test("만기 당일은 임대 중이고, 잘못된 입력은 막는다", () => {
  expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  expect(analyzeRent({ asset: "", asOf: "2026-12-31", totalArea: 100, leases: [L({})] }).rows[0].state).toBe("active");
  expect(validateRent({ asset: "", asOf: "2026-02-30", totalArea: 0, leases: [L({ area: 0, end: "2024-01-01" })] })).toHaveLength(4);
  expect(validateRent({ asset: "", asOf: "2026-01-01", totalArea: 150, leases: [L({}), L({})] })[0]).toMatch("보다 큽니다");
  for (const d of ["2028-02-29", "2026-12-31", "2026-01-01"]) expect(validateRent(sampleRent(d))).toEqual([]);
});
const P = (o: object) => ({ id: "1", name: "n", memo: "", createdAt: "2026-01-01", updatedAt: "2026-01-01", ...o }) as Project;
test("보고서와 비교", () => {
  expect(buildReport(P({ type: "rent", data: sampleRent("2026-06-01") }), "평").sections.map((s) => s.heading)).toContain("임차인별 계약");
  const rows = compareProjects([P({ type: "cre", data: CRE_DEFAULT }), P({ type: "cre", data: { ...CRE_DEFAULT, purchasePrice: CRE_DEFAULT.purchasePrice * 1.2 } })]);
  expect(rows.find((r) => r.label === "매입 Cap Rate")!.cells.map((c) => c.best)).toEqual([true, false]);
  expect(rows.find((r) => r.label === "매입가격")!.cells.some((c) => c.best)).toBe(false);
});
test("아티팩트 주소 변환은 되돌릴 수 있다", () => {
  for (const [p, s] of [["/", ""], ["/calc", "m=cap"], ["/rent", "p=ab-12"], ["/portfolio/compare", ""], ["/portfolio/edit", "type=am"], ["/invest", "p=1f-2"], ["/learn/lesson", "id=basic-area"], ["/settings", ""]]) {
    const h = toHash(s ? `${p}?${s}` : p); expect(h).toMatch(/^[A-Za-z0-9-]*$/); expect(fromHash(h)).toEqual({ path: p, search: s });
  }
});
