// 사용법: npm run build:artifact && npm run e2e:artifact
// claude.ai와 비슷한 조건(다른 출처의 샌드박스 프레임, 제한된 CSP)에서 저장소·Claude·파일 저장을 모의로 연결해 조작합니다.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const OUT = "e2e-output/artifact", ROOT = "out-artifact";
mkdirSync(OUT, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".ttf": "font/ttf", ".woff2": "font/woff2", ".txt": "text/plain" };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src data: blob:; connect-src 'self'; worker-src 'self' blob:";
const server = createServer((q, r) => {
  const path = new URL(q.url, "http://x").pathname;
  if (path === "/viewer") { r.setHeader("content-type", MIME[".html"]); return r.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><iframe id="f" sandbox="allow-scripts allow-same-origin allow-forms" src="http://127.0.0.1:${server.address().port}/a/index.html" style="border:0;width:100vw;height:100vh;display:block"></iframe>`); }
  const f = join(ROOT, path.replace(/^\/a\//, ""));
  if (!path.startsWith("/a/") || path.includes("..") || !existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", MIME[extname(f)] ?? "application/octet-stream"); r.setHeader("content-security-policy", CSP); r.end(readFileSync(f));
}).listen(0);
await new Promise((ok) => server.once("listening", ok));
const URL0 = `http://localhost:${server.address().port}/viewer`;

let failed = 0;
const step = async (name, fn) => { try { await fn(); console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${String(e.message).split("\n").slice(0, 5).join("\n    ")}`); } };
const must = (c, m) => { if (!c) throw new Error(m); };
const until = async (f, m) => { for (let i = 0; i < 100; i++) { if (await f()) return; await wait(80); } throw new Error(m); };

/** 계정 저장소 하나를 여러 기기(브라우저 컨텍스트)가 함께 씁니다. */
const newStore = () => ({ docs: new Map(), fail: false });
async function open(browser, opts, store, { caps = true, noStorage = false } = {}) {
  const ctx = await browser.newContext({ ...opts, locale: "ko-KR" });
  const log = { errors: [], files: [], prompts: [] };
  await ctx.exposeFunction("__db", (op, path, data) => {
    if (store.fail) return { err: "unavailable" };
    if (path.split("/").length % 2 || !path.startsWith("data/users/u1/")) return { err: "invalid_argument" };
    if (op === "set") { if (Buffer.byteLength(JSON.stringify(data)) > 262144) return { err: "invalid_argument" }; store.docs.set(path, data); }
    if (op === "delete") store.docs.delete(path);
    return { data: store.docs.get(path) ?? null };
  });
  await ctx.exposeFunction("__file", (name, b64) => { log.files.push({ name, buf: Buffer.from(b64, "base64") }); });
  await ctx.exposeFunction("__prompt", (p) => { log.prompts.push(p); });
  if (noStorage) await ctx.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }); });
  if (caps) await ctx.addInitScript(() => {
    const call = async (...a) => { const r = await window.__db(...a); if (r.err) throw { code: r.err, message: r.err }; return r.data; };
    const sample = async (input, o = {}) => {
      await window.__prompt({ input, tools: o.tools?.map((t) => ({ name: t.name, d: t.description.length, s: JSON.stringify(t.inputSchema).length })), webSearch: !!o.webSearch });
      const last = (input.at?.(-1)?.content ?? input).split("</document>").pop();
      const say = (t) => { let all = ""; for (const w of t.match(/.{1,6}/gs)) { all += w; o.onText?.({ text: all, delta: w }); } return all; };
      if (o.webSearch) return { truncated: false, text: '찾았습니다.\n```json\n[{"region":"성남시","category":"plan","title":"실제 검색된 고시","agency":"성남시","summary":"요약","publishedAt":"2026-12-01","url":"https://www.example.go.kr/a/"},{"region":"성남시","category":"plan","title":"지어낸 글","agency":"x","summary":"","publishedAt":"","url":"https://fake.example/1"}]\n```', sources: [{ url: "https://example.go.kr/a", title: "t" }] };
      if (last.includes("한도")) throw { code: "rate_limited", message: "x" };
      if (last.includes("거절")) { say("일부 답변"); throw { code: "refused", message: "x" }; }
      if (last.includes("오래")) { say("쓰는 중"); await new Promise((_, no) => o.signal.addEventListener("abort", () => no({ code: "cancelled", message: "x" }))); }
      if (last.includes("Cap Rate") && o.tools) { const r = JSON.parse(await o.tools.find((t) => t.name === "calculate_metric").execute({ metric: "cap", values: [{ key: "noi", value: 25e8 }, { key: "price", value: 52e9 }] })); return { truncated: false, text: say(`**Cap Rate**는 ${r.result}입니다.`) }; }
      return { truncated: false, text: say("확인했습니다.") };
    };
    sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 10 }, webSearch: { maxSearches: 5 } });
    const api = {
      db: { doc: (path) => ({ get: async () => { const d = await call("get", path); return { exists: !!d, data: () => d ?? undefined, metadata: { fromCache: false } }; }, set: (d) => call("set", path, d), delete: () => call("delete", path) }) },
      user: { id: async () => "u1" }, sample,
      downloads: { save: async ({ filename, data }) => { const b = new Uint8Array(await data.arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); await window.__file(filename, btoa(s)); return { status: "saved" }; } },
    };
    window.claude = { use: async (n) => api[n] ?? null };
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => log.errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && log.errors.push(m.text()));
  p.on("response", (r) => r.status() >= 400 && r.url().includes("/a/") && log.errors.push(`${r.status()} ${r.url()}`));
  await p.goto(URL0);
  const f = p.frame({ url: /\/a\// }) ?? p.frames()[1];
  await f.locator("h1").first().waitFor();
  const go = async (h) => { await f.evaluate((x) => { location.hash = x; }, h); await f.locator("h1").first().waitFor(); await wait(120); };
  const shot = async (n) => p.screenshot({ path: `${OUT}/${n}.png` });
  return { ctx, p, f, go, shot, log };
}
const vault = (store) => { const m = store.docs.get("data/users/u1/meta"); return m && JSON.parse(Array.from({ length: m.n }, (_, i) => store.docs.get(`data/users/u1/${m.rev}-${i}`).t).join("")); };

async function run(browser, label, opts) {
  console.log(`\n[${label}]`);
  const store = newStore();
  const a = await open(browser, opts, store);
  const { f, go, shot, log } = a, mobile = !!opts.isMobile;
  const result = async () => { if (mobile) await f.getByRole("button", { name: "분석 결과", exact: true }).click(); };
  await step("모든 화면 표시, 가로 넘침 없음", async () => {
    for (const [h, t] of [["learn", "실무 학습"], ["learn-terms", "용어"], ["exam", "모의시험"], ["review", "오답"], ["calc", "계산기"], ["invest", "투자분석"], ["develop", "수지분석"], ["land", "토지"], ["assistant", "비서"], ["monitor", "모니터링"], ["portfolio", "포트폴리오"], ["edit-site", "임장"], ["edit-am", ""], ["setup", "설정"], ["lesson-basic-area", ""], ["", ""]]) {
      await go(h); await f.locator("h1", { hasText: t }).first().waitFor();
      const w = await f.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); must(w <= 0, `${h} 가로 넘침 ${w}px`); await shot(`${label}-${h || "home"}`);
    }
  });
  await step("글꼴 표시", async () => must(await f.evaluate(() => [...document.fonts].some((x) => x.family.includes("Pretendard") && x.status === "loaded")), "Pretendard를 불러오지 못함"));
  await step("메뉴 링크로 이동하고 뒤로 가기", async () => {
    await go(""); await f.locator(mobile ? 'nav[aria-label="하단 메뉴"] a[href="#exam"]' : 'aside a[href="#calc"]').click();
    await until(() => f.evaluate((m) => location.hash === (m ? "#exam" : "#calc"), mobile), "주소가 바뀌지 않음"); await f.evaluate(() => history.back()); await until(() => f.evaluate(() => location.hash === ""), "뒤로 가기 실패"); await f.locator("h1").first().waitFor();
  });
  const over = async () => { const w = await f.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); must(w <= 0, `가로 넘침 ${w}px`); };
  await step("뒤로 버튼: 이전 화면, 첫 화면이면 대시보드, 시험 중 확인", async () => {
    const back = f.getByRole("button", { name: "뒤로 가기" }), at = async (t) => f.locator("h1", { hasText: t }).first().waitFor();
    await go(""); must(!(await back.count()), "대시보드에 뒤로 버튼이 보임");
    await go("learn"); await at("실무 학습"); await f.locator('main a[href*="lesson"]').first().click(); await f.getByRole("button", { name: "뒤로 가기" }).waitFor(); await until(async () => !(await f.locator("h1", { hasText: "실무 학습" }).count()), "강의가 열리지 않음"); await back.click(); await at("실무 학습");
    await go("exam"); await f.getByRole("button", { name: "시험 시작" }).click(); await back.click(); await f.getByRole("dialog").getByText("시험을 보는 중입니다").waitFor(); await f.getByRole("button", { name: "계속하기" }).click(); must(!(await f.getByRole("button", { name: "시험 시작" }).count()), "시험이 닫힘");
    await back.click(); await f.getByRole("button", { name: "나가기" }).click(); await until(async () => !(await f.locator("h1", { hasText: "모의시험" }).count()), "시험에서 나가지 못함");
  });
  await step("검색: 용어, 강의, 계산기, 프로젝트", async () => {
    await go(""); await f.getByRole("button", { name: "검색 열기" }).click(); const d = f.getByRole("dialog"); await d.getByLabel("전체 검색").fill("dscr"); await d.getByRole("heading", { name: "용어" }).waitFor(); await shot(`${label}-search`);
    await d.getByRole("link", { name: /DSCR/ }).first().click(); await f.locator("h1", { hasText: "계산기" }).waitFor(); must(await f.getByRole("button", { name: /DSCR/, pressed: true }).count(), "DSCR 계산기가 선택되지 않음");
    await f.getByRole("button", { name: "검색 열기" }).click(); await d.getByLabel("전체 검색").fill("없는말없는말"); await d.getByText("결과가 없습니다").waitFor(); await d.getByRole("button", { name: "닫기" }).click();
  });
  await step("오늘의 학습: 강의 완료 → 당일 시험 → 오답 원인 → 새 용어", async () => {
    await go(""); await f.getByText("신규 학습일").or(f.getByText("복습일")).first().waitFor(); await go("setup"); for (const d of ["일", "월", "화", "수", "목", "금", "토"]) { const b = f.getByRole("group", { name: "신규 학습 요일" }).getByRole("button", { name: d, exact: true }); if ((await b.getAttribute("aria-pressed")) === "false") await b.click(); }
    await go(""); await f.getByRole("link", { name: /신규 학습 0\/1|신규 학습.*0\/1개/ }).first().click(); await f.getByRole("heading", { name: "쉽게 말하면" }).waitFor(); await f.getByText("답변 방향 보기").first().click(); await f.getByText("숫자 바꿔 풀기").count(); await over(); await f.getByRole("button", { name: "학습 완료로 표시" }).click();
    await go(""); await f.getByRole("link", { name: /당일 학습시험.*0\/3문제/ }).click(); await f.locator("h1", { hasText: "당일 학습시험" }).waitFor(); await f.getByRole("button", { name: "제출" }).click(); await f.getByRole("button", { name: "그래도 제출" }).click(); await f.locator("h1", { hasText: "시험 결과" }).waitFor();
    await f.getByRole("group", { name: "오답 원인" }).first().getByRole("button", { name: "단위 착오" }).click(); await over(); await shot(`${label}-exam-result`);
    await go(""); await f.getByRole("link", { name: /당일 학습시험.*3\/3문제/ }).waitFor(); await f.getByRole("link", { name: /신규 용어.*0\/3개/ }).click(); await f.locator("h1", { hasText: "오늘의 용어" }).waitFor(); for (let i = 0; i < 3; i++) { await f.getByRole("button", { name: "뜻 보기" }).click(); await f.getByRole("button", { name: "외웠어요" }).click(); } await f.getByText("오늘의 새 용어를 모두 봤습니다.").waitFor();
    await go(""); await f.getByRole("link", { name: /신규 용어.*3\/3개/ }).waitFor(); await over(); await shot(`${label}-home-plan`); await go("review"); await f.getByText("틀린 원인").waitFor(); await f.getByText("단위 착오").first().waitFor(); await over(); await shot(`${label}-review`);
  });
  await step("저장하지 않은 입력 이어쓰기", async () => {
    const cur = () => f.getByLabel("매입가격", { exact: true }).inputValue().catch(() => "");
    await go("invest"); await f.getByLabel("매입가격", { exact: true }).fill("777"); await wait(300); await go("portfolio"); await f.getByText("저장하지 않은 입력이 있습니다").waitFor();
    await go("invest"); await until(async () => (await cur()) === "777", "입력이 사라짐"); await f.getByRole("button", { name: "지우고 처음 값으로" }).click(); await until(async () => !["777", ""].includes(await cur()), "처음 값으로 돌아가지 않음");
    await go("portfolio"); await wait(200); must(!(await f.getByText("저장하지 않은 입력이 있습니다").count()), "지운 초안이 남음");
  });
  await step("임대차 현황: 계산, 오류, 저장, 대시보드 만기 알림", async () => {
    await go("rent"); await f.getByText("WALE (임대료 기준)").waitFor(); await over(); await shot(`${label}-rent`);
    await f.getByRole("button", { name: "임차인 추가" }).click(); const li = f.getByRole("listitem", { name: "임차인 4" }); await li.getByLabel("임차인", { exact: true }).fill("시험 임차인"); await li.getByLabel("임대면적", { exact: true }).fill("0"); await f.getByText("시험 임차인: 임대면적은 0보다").waitFor(); await li.getByLabel("임대면적", { exact: true }).fill("50"); await f.getByText("WALE (임대료 기준)").waitFor();
    await f.getByLabel("프로젝트 이름").fill("시험 렌트롤"); const ex = f.getByLabel(/예시/).first(); if (await ex.count() && await ex.isChecked().catch(() => false)) await ex.uncheck();
    await f.getByRole("button", { name: "프로젝트 저장" }).click(); await f.getByText("저장했습니다.").waitFor(); await go(""); await f.getByText("180일 안에 만기인 임대차 계약이").waitFor(); await over();
  });
  await step("프로젝트 복사와 비교", async () => {
    await go("invest"); await f.getByLabel("프로젝트 이름").fill("비교 원본"); await f.getByRole("button", { name: "프로젝트 저장" }).click(); await f.getByText("저장했습니다.").waitFor();
    await go("portfolio"); await f.getByRole("button", { name: "비교 원본 복사", exact: true }).click(); await f.getByRole("link", { name: /비교 원본 사본/ }).click(); await f.getByLabel("매입가격", { exact: true }).fill("900"); await f.getByRole("button", { name: /저장$/ }).click(); await f.getByText("저장했습니다.").waitFor();
    await go("portfolio"); await f.getByRole("link", { name: "비교하기" }).click(); await f.locator("h1", { hasText: "프로젝트 비교" }).waitFor(); await f.getByRole("row", { name: /자기자본 IRR/ }).getByText("유리").waitFor(); await over(); await shot(`${label}-compare`);
    await go("portfolio"); for (const n of ["비교 원본 사본", "비교 원본", "시험 렌트롤"]) { await f.getByRole("button", { name: `${n} 삭제`, exact: true }).click(); await f.getByRole("dialog").getByRole("button", { name: "삭제", exact: true }).click(); }
  });
  await step("뒤로 가면 보던 위치로 돌아감", async () => {
    await go("learn"); const y = await f.evaluate(() => { window.scrollTo(0, 900); return new Promise((r) => setTimeout(() => r(window.scrollY), 200)); }); must(y > 50, `화면이 짧음 ${y}`); await f.evaluate(() => { location.hash = "calc"; }); await f.locator("h1", { hasText: "계산기" }).waitFor();
    must((await f.evaluate(() => window.scrollY)) < 5, "새 화면이 맨 위가 아님"); await f.getByRole("button", { name: "뒤로 가기" }).click(); await until(async () => Math.abs((await f.evaluate(() => window.scrollY)) - y) < 5, "위치가 복원되지 않음");
  });
  await step("투자분석 저장 → 계정 저장소 기록 → 포트폴리오에서 열기", async () => {
    await go("invest"); await f.getByLabel("매입가격", { exact: true }).fill("600"); await f.getByLabel("프로젝트 이름").fill("아티팩트 투자"); await result(); await f.getByText("4.51%").first().waitFor();
    await f.getByRole("button", { name: "프로젝트 저장" }).click(); await f.getByText("저장했습니다.").waitFor(); await until(() => vault(store)?.projects.length === 1, "계정 저장소에 기록되지 않음");
    await go("portfolio"); await f.getByRole("link", { name: /아티팩트 투자/ }).click(); await until(async () => (await f.getByLabel("매입가격", { exact: true }).inputValue().catch(() => "")) === "600", "저장값이 다름"); must(/^#invest-p-/.test(await f.evaluate(() => location.hash)), "프로젝트 주소 오류");
  });
  await step("PDF·Excel 저장", async () => {
    await f.getByRole("button", { name: "PDF", exact: true }).click(); await until(() => log.files.length === 1, "PDF 없음"); await f.getByRole("button", { name: "Excel", exact: true }).click(); await until(() => log.files.length === 2, "Excel 없음");
    must(log.files[0].buf.subarray(0, 4).toString() === "%PDF" && log.files[0].buf.length > 1e4, "PDF 오류"); must(log.files[1].buf.subarray(0, 2).toString() === "PK" && log.files[1].name.endsWith(".xlsx"), "Excel 오류"); writeFileSync(`${OUT}/${label}.pdf`, log.files[0].buf);
  });
  await step("AI 비서: 계산 도구, 개인정보 가림, 오류, 중지", async () => {
    await go("assistant"); const ask = async (t) => { await f.getByLabel("질문", { exact: true }).fill(t); await f.getByRole("button", { name: "보내기" }).click(); };
    await ask("NOI 25억, 매입가 520억이면 Cap Rate는? 연락처 010-1234-5678"); await f.getByText(/는 4\.81%/).waitFor(); await f.getByText("지표 계산기").last().waitFor();
    const q = log.prompts[0]; must(!JSON.stringify(q.input).includes("1234-5678"), "전화번호가 전송됨"); must(q.tools.every((t) => t.d <= 1000 && t.s <= 4096), `도구 크기 초과 ${JSON.stringify(q.tools)}`); await shot(`${label}-ai`);
    await ask("한도"); await f.getByText(/사용 한도에 도달/).waitFor(); await ask("거절"); await f.getByText(/이 요청에 답하지 않았습니다/).waitFor(); must(!(await f.getByText("일부 답변").count()), "거절된 답변이 남음");
    await ask("오래"); await f.getByText("쓰는 중").waitFor(); await f.getByRole("button", { name: "답변 중지" }).click(); await f.getByText("답변을 중지했습니다.").waitFor();
  });
  await step("분석 화면에서 저장 없이 바로 AI 해석", async () => {
    await go("develop"); await f.getByLabel("프로젝트 이름").fill("저장 안 한 사업"); await f.getByRole("button", { name: "AI 해석" }).click(); const n = log.prompts.length; await f.getByRole("button", { name: "금융기관 관점 대출 검토" }).click(); await until(() => log.prompts.length > n, "AI 요청이 가지 않음");
    const t = log.prompts.at(-1).input.at(-1).content; must(t.includes("저장 안 한 사업") && t.includes("위험 시뮬레이션") && t.includes("대출 심사역"), "현재 입력값이 전달되지 않음"); must(log.prompts.at(-1).input[0].content.includes("불확실한 가정"), "정보 구분 지침 없음"); await until(async () => !(await f.getByRole("button", { name: "답변 중지" }).count()), "답변이 끝나지 않음");
    await f.getByRole("button", { name: "면접 답변 피드백" }).click(); must((await f.getByLabel("질문", { exact: true }).inputValue()).includes("내 답변"), "입력칸에 채워지지 않음"); await f.getByLabel("질문", { exact: true }).fill(""); await f.getByRole("button", { name: "시장보고서 분석" }).click(); await f.getByText("먼저 분석할 PDF를 첨부하세요.").waitFor(); await shot(`${label}-ai-roles`);
  });
  await step("AI 비서: PDF 글자 추출", async () => {
    await f.getByLabel("PDF 파일").setInputFiles({ name: "보고서.pdf", mimeType: "application/pdf", buffer: log.files[0].buf }); await f.getByRole("checkbox").check(); await f.getByLabel("질문", { exact: true }).fill("이 문서를 요약해 주세요"); await f.getByRole("button", { name: "보내기" }).click(); await until(() => log.prompts.at(-1).input.at(-1).content.includes("<document"), "PDF 내용이 전송되지 않음");
    const t = log.prompts.at(-1).input.at(-1).content; writeFileSync(`${OUT}/pdf-text.txt`, t); must(t.includes("[1쪽]") && t.includes("아티팩트 투자"), "한글 추출 오류"); await f.getByText("확인했습니다.").last().waitFor();
  });
  await step("모니터링: 웹 검색 결과 중 출처가 있는 것만 등록", async () => {
    await go("monitor"); await f.getByLabel("관심 지역 이름").fill("성남시"); await f.getByRole("button", { name: "추가" }).click(); await f.getByRole("button", { name: "AI로 웹 검색" }).click(); await f.getByText("신규 1건").waitFor(); await f.getByText("실제 검색된 고시").waitFor(); must(!(await f.getByText("지어낸 글").count()), "출처 없는 글이 등록됨"); await shot(`${label}-monitor-web`);
  });
  await step("토지: 자동 조회 불가 안내와 데모", async () => {
    await go("land"); await f.getByLabel("주소 또는 지번").fill("가상시 예시동 1-1"); await f.getByRole("button", { name: "주소 적용" }).click(); await f.getByText("자동으로 조회하지 않으므로").waitFor(); await f.getByRole("button", { name: "외곽 개발제한구역" }).click(); await f.getByText("데모 데이터입니다.").waitFor();
  });
  await step("다른 기기: 이어받기 → 양쪽 변경 병합", async () => {
    const b = await open(browser, opts, store); await b.go("portfolio"); await b.f.getByText("아티팩트 투자").first().waitFor();
    const add = async (x, n) => { await x.go("invest"); await x.f.getByLabel("프로젝트 이름").fill(n); await x.f.getByRole("button", { name: "프로젝트 저장" }).click(); await x.f.getByText("저장했습니다.").waitFor(); };
    await until(() => vault(store).notices.length === 1, "이전 저장 대기 실패");
    await add(b, "기기B 투자"); await until(() => vault(store).projects.length === 2, "B 저장 실패"); await add(a, "기기A 투자"); await until(() => vault(store).projects.length === 3, `병합 실패 ${vault(store).projects.map((x) => x.name)}`);
    await wait(500); must(store.docs.size === store.docs.get("data/users/u1/meta").n + 1, "지난 조각이 남음"); must(!b.log.errors.length, b.log.errors.join("\n")); await b.ctx.close();
  });
  await step("저장 실패 안내 후 복구, 새로 고침 뒤 유지", async () => {
    store.fail = true; await f.getByRole("button", { name: "㎡" }).first().click(); await f.getByText("최근 변경사항을 계정에 저장하지 못했습니다").waitFor(); store.fail = false; await f.getByRole("button", { name: "평", exact: true }).first().click(); await f.getByText("최근 변경사항을 계정에 저장하지 못했습니다").waitFor({ state: "hidden" });
    await go("setup"); await f.getByText("내 Claude 계정에 자동으로 저장됩니다").waitFor(); await shot(`${label}-setup-saved`);
  });
  await step("백업 → 초기화 → 복원", async () => {
    const n = log.files.length; await f.getByRole("button", { name: "백업 내려받기" }).click(); await until(() => log.files.length === n + 1, "백업 없음");
    await f.getByRole("button", { name: "모든 데이터 삭제" }).click(); await f.getByRole("dialog").getByRole("button", { name: "삭제", exact: true }).click(); await until(() => vault(store).projects.length === 0, "초기화가 저장되지 않음");
    await f.getByLabel("백업 파일").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: log.files[n].buf }); await f.getByRole("dialog").getByRole("button", { name: "바꾸기" }).click(); await until(() => vault(store).projects.length === 3, "복원 실패");
  });
  await step("브라우저 오류 없음", async () => must(!log.errors.length, [...new Set(log.errors)].slice(0, 5).join("\n")));
  await a.ctx.close();
  await step("기능이 없는 화면(로그인 안 함·저장소 차단)에서도 계산 가능", async () => {
    const c = await open(browser, opts, newStore(), { caps: false, noStorage: true }); await c.go("invest"); if (mobile) await c.f.getByRole("button", { name: "분석 결과", exact: true }).click(); await c.f.getByText("자기자본 IRR").first().waitFor(); await c.f.getByRole("button", { name: "PDF", exact: true }).click(); await c.f.getByText("이 화면에서는 파일을 저장할 수 없습니다").waitFor(); await c.go("assistant"); await c.f.getByText("이 화면에서는 Claude를 쓸 수 없습니다").waitFor(); await c.go("setup"); await c.f.getByText("이 브라우저에만 저장됩니다").waitFor(); must(!c.log.errors.length, c.log.errors.join("\n")); await c.ctx.close();
  });
}
const browser = await chromium.launch();
const only = process.argv[2];
await Promise.all([only !== "mobile" && run(browser, "desktop", { viewport: { width: 1280, height: 860 } }), only !== "desktop" && run(browser, "mobile", devices["Pixel 7"])].filter(Boolean));
await browser.close(); server.close();
console.log(failed ? `\n실패 ${failed}건` : "\n모두 통과");
process.exit(failed ? 1 : 0);
