import { expect, test } from "vitest";
import { parseFound } from "../artifact/api";
import { mergeVault } from "../artifact/merge";
import { buildTurns, RULES } from "../artifact/chat";
import type { VaultData } from "@/lib/store";
const v = (p: Partial<VaultData>): VaultData => ({ settings: { areaUnit: "평", goalLessons: 1, goalQuestions: 1, goalTerms: 1, goalDaily: 3, studyDays: [1], mode: "basic" }, lessonsDone: {}, terms: {}, attempts: [], exams: [], wrong: {}, projects: [], regions: [], notices: [], chat: [], ...p });
test("병합은 나중에 고친 프로젝트를 남기고 양쪽 기록을 합친다", () => {
  const p = (id: string, updatedAt: string) => ({ id, updatedAt }) as VaultData["projects"][number];
  const m = mergeVault(v({ projects: [p("a", "1"), p("b", "5")], regions: ["x"] }), v({ projects: [p("a", "3"), p("c", "2")], regions: ["x", "y"] }));
  expect(m.projects.map((x) => x.id + x.updatedAt)).toEqual(["b5", "a3", "c2"]);
  expect(m.regions).toEqual(["x", "y"]);
});
test("검색 출처에 없는 주소와 잘못된 분류는 버린다", () => {
  const t = (o: object) => ({ region: "r", category: "plan", title: "t", agency: "a", summary: "", publishedAt: "2026-13", url: "https://a.kr/1", ...o });
  const r = parseFound(JSON.stringify([t({}), t({ url: "https://b.kr" }), t({ category: "zz" }), t({ url: "javascript:1" })]), [{ url: "https://www.a.kr/1/" }]);
  expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ certainty: "unverified", publishedAt: "" });
});
test("긴 대화는 오래된 것부터 줄이고 지침과 마지막 질문은 남긴다", () => {
  const turns = buildTurns({ messages: Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: `${i}` + "가".repeat(20000) })) }, "", true);
  expect(new TextEncoder().encode(turns.map((t) => t.content).join("")).length).toBeLessThan(262144);
  expect(turns[0].content).toBe(RULES); expect(turns.at(-1)!.content[0]).toBe("8"); expect(turns.length).toBeLessThan(10);
});
