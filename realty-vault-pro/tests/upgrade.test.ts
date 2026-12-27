import { describe, expect, it } from "vitest";
import { PRESETS, presetsFor } from "@/lib/ai-presets";
import { CRE_DEFAULT } from "@/lib/engine/cre";
import { DEV_PRESETS } from "@/lib/engine/dev";
import { changeSummary, mergeNotices, type NoticeInput } from "@/lib/notices";
import type { Project, ProjectBody } from "@/lib/projects";
import { buildReport, reportToText } from "@/lib/report";
import { LAND_DEMOS } from "@/lib/land-demo";
import { SYSTEM_PROMPT } from "@/lib/server/ai-tools";
import { parseBackup, pickData, useVault } from "@/lib/store";

const n = (p: Partial<NoticeInput> = {}): NoticeInput => ({ key: "k1", region: "가상시", category: "plan", title: "가상 지구단위계획 결정(안)", agency: "가상시청", summary: "공람 14일", publishedAt: "2026-01-05", url: "https://a.example/1", certainty: "in_progress", stage: "주민공람", origin: "manual", ...p });
describe("정책 모니터링", () => {
  it("행정 단계 변경을 추적하고 핵심 변경으로 요약한다", () => {
    const a = mergeNotices([], [n()], "2026-01-06T00:00:00Z").notices, b = mergeNotices(a, [n({ stage: "결정·고시", summary: "고시 제1호" })], "2026-03-01T00:00:00Z");
    expect(b.count).toEqual({ added: 0, changed: 1, same: 0 }); expect(changeSummary(b.notices[0])).toBe("행정 단계: 주민공람 → 결정·고시 외 1개 항목");
    expect(b.notices[0].lastSeen).toBe("2026-03-01T00:00:00Z"); expect(changeSummary(a[0])).toBeNull();
  });
  it("주소가 달라도 제목과 발표일이 같으면 중복으로 본다", () => {
    const r = mergeNotices([], [n(), n({ key: "k2", url: "https://b.example/9", title: "가상 지구단위계획 결정 (안)" }), n({ key: "k3", publishedAt: "2026-02-05" })], "2026-01-06T00:00:00Z");
    expect(r.notices).toHaveLength(2); expect(r.count).toEqual({ added: 2, changed: 0, same: 1 });
  });
  it("단계 정보가 없는 자동 수집은 직접 적은 단계를 지우지 않는다", () => {
    const a = mergeNotices([], [n({ origin: "live" })], "2026-01-06T00:00:00Z").notices, { stage: _, ...rest } = n({ origin: "live" });
    const b = mergeNotices(a, [rest], "2026-01-07T00:00:00Z"); expect(b.count.same).toBe(1); expect(b.notices[0].stage).toBe("주민공람");
  });
});
describe("보고서와 AI 전달 자료", () => {
  const mk = (b: ProjectBody): Project => ({ ...b, id: "x", name: "가", memo: "내 의견", notes: { overview: "내 개요", market: "내 시장분석", sources: "실거래가 공개시스템" }, createdAt: "2026-01-01", updatedAt: "2026-01-01" });
  const all = [mk({ type: "cre", data: { ...CRE_DEFAULT, holdYears: 30 } }), mk({ type: "dev", data: { ...DEV_PRESETS.mixed, buildMonths: 84, bridgeLimit: 1e10, mezzLimit: 1e10, juniorLimit: 1e10 } }), mk({ type: "land", data: LAND_DEMOS[0].facts })];
  it("개요 → 지표 → 근거 → 시장분석 → 위험 → 의견 → 출처 순서이고 직접 쓴 글이 들어간다", () => {
    for (const p of all) { const t = reportToText(buildReport(p, "평")), at = ["내 개요", p.type === "land" ? "평가 결과" : "핵심 지표", "내 시장분석", "위험", "내 의견", "실거래가 공개시스템"].map((x) => t.lastIndexOf(x)); expect(at.every((x) => x >= 0)).toBe(true); expect([...at].sort((a, b) => a - b), p.type).toEqual(at); }
  });
  it("가장 긴 보고서도 AI 전달 한도(4만 자) 안에 들어간다", () => all.forEach((p) => expect(reportToText(buildReport(p, "평")).length).toBeLessThan(38_000)));
  it("시장분석을 쓰지 않으면 한계에 밝힌다", () => expect(reportToText(buildReport({ ...all[0], notes: undefined }, "평"))).toContain("입지·시장분석은 작성하지 않았습니다."));
  it("직접 쓴 글은 백업·복원 뒤에도 남는다", () => { const d = parseBackup(JSON.parse(JSON.stringify({ ...pickData(useVault.getState()), projects: all }))); expect(d.projects[0].notes?.market).toBe("내 시장분석"); });
  it("역할별 요청이 유형에 맞게 나오고 지침에 네 구분이 있다", () => {
    expect(presetsFor("cre").map((p) => p.id)).toEqual(["interpret", "risk", "lender", "investor", "am", "draft"]); expect(presetsFor("land").map((p) => p.id)).not.toContain("lender");
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length); for (const k of ["확인된 사실", "사용자 입력값", "AI의 해석", "불확실한 가정"]) expect(SYSTEM_PROMPT).toContain(k);
  });
});
