import { describe, expect, it } from "vitest";
import { mergeNotices, safeUrl, type NoticeInput } from "@/lib/notices";
import { redact } from "@/lib/redact";
import { CALC_TOOLS } from "@/lib/server/ai-tools";
import { readFeatures, readItems, toDeals, toNotices } from "@/lib/server/public-data";
import { addDays, nextWrong, seededShuffle, trackStats, weakest } from "@/lib/study";

describe("개인정보 가림", () => {
  it.each([["900101-1234567", "주민등록번호"], ["010-1234-5678", "전화번호"], ["01012345678", "전화번호"], ["a.b@example.com", "이메일"], ["123-45-67890", "사업자등록번호"], ["110-123-456789", "계좌번호"], ["1234-5678-9012-3456", "카드번호"], ["sk-abcdefghijklmnop1234", "API 키"]])("%s → %s", (v, name) => {
    const r = redact(`문의 ${v} 입니다`);
    expect(r.found).toEqual([name]); expect(r.text).not.toContain(v);
  });
  it.each(["매입가 50,000,000,000원", "NOI 2500000000", "2026-01-05 고시", "금리 4.5%, DSCR 1.25배", "공고번호 20260112345-00", "면적 3,305.79㎡"])("%s 는 그대로 둔다", (v) => expect(redact(v)).toEqual({ text: v, found: [] }));
});

describe("모니터링 비교", () => {
  const a: NoticeInput = { key: "k", region: "R", category: "plan", title: "제목", agency: "기관", summary: "14일", publishedAt: "2026-01-01", url: "https://a.kr/1", certainty: "in_progress", origin: "manual" };
  it("신규 → 동일 → 변경과 이력", () => {
    const x = mergeNotices([], [a], "t1"); expect(x.count).toEqual({ added: 1, changed: 0, same: 0 }); expect(x.notices[0].state).toBe("new");
    const y = mergeNotices([{ ...x.notices[0], state: "existing" }], [a], "t2"); expect(y.count.same).toBe(1); expect(y.notices[0].state).toBe("existing");
    const z = mergeNotices(y.notices, [{ ...a, summary: "21일" }], "t3"); expect(z.notices[0].state).toBe("changed"); expect(z.notices[0].changes[0]).toMatchObject({ field: "내용", before: "14일", after: "21일" });
  });
  it("위험한 주소는 링크로 만들지 않는다", () => { expect(safeUrl("javascript:alert(1)")).toBeNull(); expect(safeUrl("https://a.kr")).toBe("https://a.kr"); });
});

describe("공공데이터 응답 해석 (예상 형식 기준 예시)", () => {
  it("VWorld", () => {
    expect(readFeatures({ response: { status: "OK", result: { featureCollection: { features: [{ properties: { uname: "일반상업지역" } }] } } } })).toEqual([{ uname: "일반상업지역" }]);
    expect(readFeatures({ response: { status: "NOT_FOUND" } })).toEqual([]);
    expect(() => readFeatures({ response: { status: "ERROR", error: { text: "인증키 오류" } } })).toThrow("인증키 오류");
  });
  it("실거래 XML: 단건·취소·키 오류", () => {
    const one = `<response><header><resultCode>000</resultCode></header><body><items><item><umdNm>예시동</umdNm><dealArea>100</dealArea><dealAmount> 50,000</dealAmount><dealYear>2025</dealYear><dealMonth>3</dealMonth><dealDay>7</dealDay><jimok>대</jimok></item></items></body></response>`;
    expect(toDeals(readItems(one), "예시동")).toEqual([{ date: "2025-03-07", area: 100, price: 5_000_000, kind: "예시동 대" }]);
    expect(toDeals([{ umdNm: "예시동", dealArea: "1", dealAmount: "1", cdealType: "O" }])).toEqual([]);
    expect(readItems(`<response><header><resultCode>00</resultCode></header><body><items/></body></response>`)).toEqual([]);
    expect(() => readItems(`<OpenAPI_ServiceResponse><cmmMsgHeader><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg></cmmMsgHeader></OpenAPI_ServiceResponse>`)).toThrow("NOT_REGISTERED");
  });
  it("나라장터: 개발 관련 용역만 남긴다", () => {
    const r = toNotices({ response: { header: { resultCode: "00" }, body: { items: [{ bidNtceNo: "1", bidNtceOrd: "00", bidNtceNm: "예시역 역세권 개발 기본구상 용역", bidNtceDt: "2026-01-05 10:00:00", bidNtceDtlUrl: "https://www.g2b.go.kr/x" }, { bidNtceNo: "2", bidNtceNm: "청사 청소 용역" }] } } }, "예시시");
    expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ publishedAt: "2026-01-05", certainty: "in_progress", origin: "live" });
  });
});

describe("학습 기록", () => {
  it("오답 복습 간격 1·3·7·14일 뒤 졸업", () => {
    let w = nextWrong(undefined, "q", false, "2026-01-01")!; expect(w.due).toBe("2026-01-02");
    expect(nextWrong(w, "q", true, "2026-01-01")).toBe(w);
    for (const d of [3, 7, 14]) { const day = w.due; w = nextWrong(w, "q", true, day)!; expect(w.due).toBe(addDays(day, d)); }
    expect(nextWrong(w, "q", true, w.due)).toBeNull();
    expect(nextWrong(w, "q", false, w.due)).toMatchObject({ stage: 0, count: 2 });
  });
  it("월말 날짜 계산", () => expect(addDays("2024-02-28", 2)).toBe("2024-03-01"));
  it("최근 답안 기준 취약 분야", () => {
    const at = ""; const s = trackStats([{ qid: "1", track: "basic", correct: false, at }, { qid: "1", track: "basic", correct: true, at }, { qid: "2", track: "basic", correct: false, at }, { qid: "3", track: "basic", correct: false, at }]);
    expect(s[0]).toMatchObject({ total: 3, correct: 1 }); expect(weakest(s)[0].id).toBe("basic");
  });
  it("섞기는 원소를 보존하고 재현된다", () => { const x = [1, 2, 3, 4, 5]; expect(seededShuffle(x, 7)).toEqual(seededShuffle(x, 7)); expect([...seededShuffle(x, 7)].sort()).toEqual(x); });
});

describe("AI 계산 도구", () => {
  const t = (n: string) => CALC_TOOLS.find((x) => x.name === n)!;
  it("Cap Rate 25억/500억 = 5%", () => {
    const m = t("calculate_metric"); expect(m.description).toContain("cap");
    const id = /(\w+)\(Cap Rate\): ([^/]+)/.exec(m.description)!; const keys = [...id[2].matchAll(/(\w+)=/g)].map((x) => x[1]);
    expect(JSON.parse(m.run({ metric: id[1], values: [{ key: keys[0], value: 25e8 }, { key: keys[1], value: 500e8 }] })).raw).toBeCloseTo(0.05);
  });
  it("빠진 가정을 알리고 잘못된 입력은 거부한다", () => {
    expect(JSON.parse(t("analyze_commercial_property").run({ purchasePrice: 400e8 })).assumedDefaults).toContain("vacancyPct=5");
    expect(() => t("analyze_commercial_property").run({ purchasePrice: -1 })).toThrow("입력 오류");
    expect(JSON.parse(t("analyze_development").run({ type: "office" })).assumedDefaults.length).toBeGreaterThan(5);
  });
});
