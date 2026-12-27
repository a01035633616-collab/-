import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { CRE_DEFAULT, type CreInput } from "@/lib/engine/cre";
import { DEV_PRESETS, type DevInput } from "@/lib/engine/dev";
import { buildPdf } from "@/lib/export/pdf";
import { buildWorkbook } from "@/lib/export/xlsx";
import { LAND_DEMOS } from "@/lib/land-demo";
import { emptyAm, emptySite, sampleRent, type Project, type ProjectBody } from "@/lib/projects";
import { buildReport, reportToText } from "@/lib/report";

const mk = (b: ProjectBody, name = "테스트"): Project => ({ ...b, id: "t", name, memo: "검토 의견 첫 줄\n둘째 줄", isSample: true, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z" });
const cre = (p: Partial<CreInput>) => mk({ type: "cre", data: { ...CRE_DEFAULT, ...p } });
const dev = (d: DevInput, p: Partial<DevInput> = {}) => mk({ type: "dev", data: { ...d, ...p } });
const soffice = existsSync("/usr/bin/soffice");

const CASES: [string, Project][] = [
  ["cre-bullet", cre({})], ["cre-annuity", cre({ repayment: "annuity", graceYears: 1, holdYears: 7 })], ["cre-linear", cre({ repayment: "linear", amortYears: 4, holdYears: 6, exitBasis: "trailing" })],
  ["cre-partial", cre({ repayment: "partial", annualAmortPct: 3, vacMgmt: false, vacOther: false })], ["cre-refi", cre({ repayment: "annuity", graceYears: 1, loanTermYears: 3, refiRatePct: 6.5 })], ["cre-refi-bullet", cre({ loanTermYears: 2, refiRatePct: 7 })],
  ["cre-noloan", cre({ loanAmount: 0, deposit: 0 })], ["cre-zero-rate", cre({ repayment: "annuity", loanRatePct: 0 })],
  ...Object.values(DEV_PRESETS).map((d) => [`dev-${d.type}`, dev(d)] as [string, Project]),
  ["dev-stack", dev(DEV_PRESETS.apartment, { bridgeLimit: 250e8, mezzLimit: 60e8, juniorLimit: 40e8, loanLimit: 350e8, landExtraPct: 1.2, belowPerPy: 1050e4, demolitionCost: 3e8, supervisionCost: 9e8, levyCost: 6e8, trustCost: 5e8, curve: "s", middleCount: 4, closingLag: 2 })], ["dev-tranche", dev(DEV_PRESETS.mixed, { mezzLimit: 80e8, juniorLimit: 50e8, loanLimit: 300e8, sellThroughPct: 50 })], ["dev-exit-bridge", dev(DEV_PRESETS.office, { bridgeLimit: 600e8, closingLag: 6, curve: "s" })],
  ["dev-manual", dev(DEV_PRESETS.apartment, { financeMode: "manual" })], ["dev-nopre", dev(DEV_PRESETS.apartment, { preMonths: 0 })], ["dev-shortfall", dev(DEV_PRESETS.apartment, { loanLimit: 150e8, sellThroughPct: 40 })],
];

describe.skipIf(!soffice)("Excel 수식을 LibreOffice로 재계산", () => {
  it("모든 수식 결과가 계산 엔진 값과 같다", async () => {
    const dir = mkdtempSync(join(tmpdir(), "rvp-"));
    const expected = new Map<string, Map<string, unknown>>();
    for (const [name, p] of CASES) {
      const wb = buildWorkbook(p, "평");
      const m = new Map<string, unknown>();
      wb.eachSheet((ws) => ws.eachRow((r) => r.eachCell((c) => {
        if (c.type !== ExcelJS.ValueType.Formula) return;
        const v = c.value as ExcelJS.CellFormulaValue;
        m.set(`${ws.name}!${c.address}`, v.result ?? 0); // exceljs는 0을 undefined로 돌려줍니다
        c.value = { formula: v.formula } as ExcelJS.CellFormulaValue; // 저장된 값을 지워 강제로 재계산
      })));
      expect(m.size).toBeGreaterThan(50);
      expected.set(name, m);
      await wb.xlsx.writeFile(join(dir, `${name}.xlsx`));
    }
    execFileSync("soffice", ["--headless", `-env:UserInstallation=file://${dir}/profile`, "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", join(dir, "out"), ...CASES.map(([n]) => join(dir, `${n}.xlsx`))], { stdio: "ignore", timeout: 110_000 });
    const bad: string[] = [];
    for (const [name, m] of expected) {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.readFile(join(dir, "out", `${name}.xlsx`));
      for (const [k, want] of m) {
        const [s, a] = k.split("!");
        const raw = wb.getWorksheet(s)!.getCell(a).value as ExcelJS.CellFormulaValue;
        const got = raw?.result ?? 0;
        const dust = s === "월별 자금수지" ? 1e-4 : 0; // 이 시트는 모두 원 단위라 0.0001원까지 허용
        const ok = typeof want === "number" ? typeof got === "number" && Math.abs(got - want) <= Math.max(1, Math.abs(want) * 1e-9) * (Math.abs(want) < 100 ? 1e-6 : 1) + dust : got === want;
        if (!ok) bad.push(`${name} ${k}: 기대 ${want} / 실제 ${JSON.stringify(got)}`);
      }
    }
    expect(bad.slice(0, 15)).toEqual([]);
  }, 120_000);
});

describe("보고서", () => {
  const fonts = { regular: readFileSync("public/fonts/Pretendard-Regular.ttf").toString("base64"), bold: readFileSync("public/fonts/Pretendard-Bold.ttf").toString("base64") };
  const site = { ...emptySite(), address: "가상시 예시동", access: "역에서 도보 5분\n버스 노선 3개", checks: { 가시성: "good" as const } };
  const am = { ...emptyAm(), asset: "예시빌딩", actions: [{ name: "LED 교체", capex: 1e8, noiDelta: 2e7, months: 3, note: "" }], strategy: "공용부 전력비 절감" };
  const all = [cre({}), cre({ holdYears: 10 }), dev(DEV_PRESETS.apartment), mk({ type: "land", data: LAND_DEMOS[0].facts }), mk({ type: "land", data: LAND_DEMOS[1].facts }), mk({ type: "site", data: site }), mk({ type: "am", data: am }), mk({ type: "rent", data: sampleRent("2026-06-01") })];
  it("모든 유형의 PDF·텍스트를 만들고 잘못된 값이 섞이지 않는다", () => {
    all.forEach((p, i) => {
      const t = reportToText(buildReport(p, "㎡"));
      expect(t).not.toMatch(/undefined|NaN|\[object/);
      const pdf = buildPdf(p, "평", fonts).output("arraybuffer");
      expect(pdf.byteLength).toBeGreaterThan(10_000);
      if (process.env.EXPORT_OUT) writeFileSync(join(process.env.EXPORT_OUT, `${i}-${p.type}.pdf`), Buffer.from(pdf));
    });
  }, 60_000);
  it("토지 보고서는 개발 확률을 산출하지 않는다고 밝힌다", () => expect(reportToText(buildReport(all[3], "평"))).toContain("산출하지 않음"));
  it("자산관리 개선 효과: 2천만 ÷ 5% − 1억 = 3억", () => expect(reportToText(buildReport(all[6], "평"))).toContain("순가치 창출: 3억"));
});
