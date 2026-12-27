// 사용법: npm run build && npm run e2e   (API 키 없이 핵심 기능을 데스크톱·모바일에서 실제로 조작합니다)
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
const require = createRequire(import.meta.url);
let chromium, devices;
try { ({ chromium, devices } = require("playwright")); } catch { console.error("playwright가 필요합니다: npm i -D playwright && npx playwright install chromium"); process.exit(1); }

const PORT = process.env.PORT ?? "3210", BASE = `http://localhost:${PORT}`, OUT = "e2e-output";
mkdirSync(OUT, { recursive: true });
const env = { ...process.env, PORT };
for (const k of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "VWORLD_API_KEY", "DATA_GO_KR_API_KEY", "KAKAO_REST_API_KEY", "APP_ACCESS_CODE"]) delete env[k];
env.APP_ACCESS_CODE = "e2e-code";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", PORT], { env, stdio: "ignore" });
let failed = 0;
const step = async (name, fn) => { try { await fn(); console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${String(e.message).split("\n").slice(0, 4).join("\n    ")}`); } };
const until = async (f, m) => { for (let i = 0; i < 100; i++) { if (await f()) return; await wait(80); } throw new Error(m); };
const must = (c, m) => { if (!c) throw new Error(m); };

async function run(browser, label, opts) {
  console.log(`\n[${label}]`);
  const ctx = await browser.newContext({ ...opts, acceptDownloads: true, locale: "ko-KR" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  let offline = false;
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e.message}`));
  p.on("console", (m) => !offline && m.type() === "error" && !/status of (401|503)/.test(m.text()) && errors.push(`${p.url()} ${m.text()}`));
  const go = async (u) => { await p.goto(BASE + u); await p.locator("h1").first().waitFor(); };
  const shot = (n) => p.screenshot({ path: `${OUT}/${label}-${n}.png`, fullPage: true });
  const mobile = !!opts.isMobile;
  // 화면 갱신을 기다리며 입력칸 값을 확인합니다.
  const value = async (label, ok, msg) => { for (let k = 0; k < 20; k++) { if (ok(await p.getByLabel(label, { exact: true }).inputValue())) return; await wait(50); } throw new Error(`${msg}: ${await p.getByLabel(label, { exact: true }).inputValue()}`); };
  const result = async () => { if (mobile) await p.getByRole("button", { name: "분석 결과", exact: true }).click(); };
  const overflow = async (u) => { const w = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); must(w <= 0, `${u} 가로 넘침 ${w}px`); };

  await step("모든 화면 표시, 가로 넘침 없음", async () => {
    for (const u of ["/", "/learn", "/learn/terms", "/exam", "/review", "/calc", "/invest", "/develop", "/land", "/assistant", "/monitor", "/portfolio", "/portfolio/edit?type=site", "/portfolio/edit?type=am", "/settings"]) {
      await go(u); await overflow(u); await shot(u.replace(/\W+/g, "_") || "home");
    }
  });
  const over = () => overflow(p.url());
  await step("뒤로 버튼: 이전 화면, 첫 화면이면 대시보드, 시험 중 확인", async () => {
    const back = p.getByRole("button", { name: "뒤로 가기" }), at = async (t) => p.locator("h1", { hasText: t }).first().waitFor();
    await go("/"); must(!(await back.count()), "대시보드에 뒤로 버튼이 보임");
    await go("/learn"); await at("실무 학습"); await p.locator('main a[href*="lesson"]').first().click(); await p.getByRole("button", { name: "뒤로 가기" }).waitFor(); await until(async () => !(await p.locator("h1", { hasText: "실무 학습" }).count()), "강의가 열리지 않음"); await back.click(); await at("실무 학습");
    await go("/exam"); await p.getByRole("button", { name: "시험 시작" }).click(); await back.click(); await p.getByRole("dialog").getByText("시험을 보는 중입니다").waitFor(); await p.getByRole("button", { name: "계속하기" }).click(); must(!(await p.getByRole("button", { name: "시험 시작" }).count()), "시험이 닫힘");
    await back.click(); await p.getByRole("button", { name: "나가기" }).click(); await until(async () => !(await p.locator("h1", { hasText: "모의시험" }).count()), "시험에서 나가지 못함");
  });
  await step("검색: 용어, 강의, 계산기, 프로젝트", async () => {
    await go("/"); await p.getByRole("button", { name: "검색 열기" }).click(); const d = p.getByRole("dialog"); await d.getByLabel("전체 검색").fill("dscr"); await d.getByRole("heading", { name: "용어" }).waitFor(); await shot(`search`);
    await d.getByRole("link", { name: /DSCR/ }).first().click(); await p.locator("h1", { hasText: "계산기" }).waitFor(); must(await p.getByRole("button", { name: /DSCR/, pressed: true }).count(), "DSCR 계산기가 선택되지 않음");
    await p.getByRole("button", { name: "검색 열기" }).click(); await d.getByLabel("전체 검색").fill("없는말없는말"); await d.getByText("결과가 없습니다").waitFor(); await d.getByRole("button", { name: "닫기" }).click();
  });
  await step("오늘의 학습: 강의 완료 → 당일 시험 → 오답 원인 → 새 용어", async () => {
    await go("/"); await p.getByText("신규 학습일").or(p.getByText("복습일")).first().waitFor(); await go("/settings"); for (const d of ["일", "월", "화", "수", "목", "금", "토"]) { const b = p.getByRole("group", { name: "신규 학습 요일" }).getByRole("button", { name: d, exact: true }); if ((await b.getAttribute("aria-pressed")) === "false") await b.click(); }
    await go("/"); await p.getByRole("link", { name: /신규 학습 0\/1|신규 학습.*0\/1개/ }).first().click(); await p.getByRole("heading", { name: "쉽게 말하면" }).waitFor(); await p.getByText("답변 방향 보기").first().click(); await p.getByText("숫자 바꿔 풀기").count(); await over(); await p.getByRole("button", { name: "학습 완료로 표시" }).click();
    await go("/"); await p.getByRole("link", { name: /당일 학습시험.*0\/3문제/ }).click(); await p.locator("h1", { hasText: "당일 학습시험" }).waitFor(); await p.getByRole("button", { name: "제출" }).click(); await p.getByRole("button", { name: "그래도 제출" }).click(); await p.locator("h1", { hasText: "시험 결과" }).waitFor();
    await p.getByRole("group", { name: "오답 원인" }).first().getByRole("button", { name: "단위 착오" }).click(); await over(); await shot(`exam-result`);
    await go("/"); await p.getByRole("link", { name: /당일 학습시험.*3\/3문제/ }).waitFor(); await p.getByRole("link", { name: /신규 용어.*0\/3개/ }).click(); await p.locator("h1", { hasText: "오늘의 용어" }).waitFor(); for (let i = 0; i < 3; i++) { await p.getByRole("button", { name: "뜻 보기" }).click(); await p.getByRole("button", { name: "외웠어요" }).click(); } await p.getByText("오늘의 새 용어를 모두 봤습니다.").waitFor();
    await go("/"); await p.getByRole("link", { name: /신규 용어.*3\/3개/ }).waitFor(); await over(); await shot(`home-plan`); await go("/review"); await p.getByText("틀린 원인").waitFor(); await p.getByText("단위 착오").first().waitFor(); await over(); await shot(`review`);
  });
  await step("저장하지 않은 입력 이어쓰기", async () => {
    const cur = () => p.getByLabel("매입가격", { exact: true }).inputValue().catch(() => "");
    await go("/invest"); await p.getByLabel("매입가격", { exact: true }).fill("777"); await wait(300); await go("/portfolio"); await p.getByText("저장하지 않은 입력이 있습니다").waitFor();
    await go("/invest"); await until(async () => (await cur()) === "777", "입력이 사라짐"); await p.getByRole("button", { name: "지우고 처음 값으로" }).click(); await until(async () => !["777", ""].includes(await cur()), "처음 값으로 돌아가지 않음");
    await go("/portfolio"); await wait(200); must(!(await p.getByText("저장하지 않은 입력이 있습니다").count()), "지운 초안이 남음");
  });
  await step("임대차 현황: 계산, 오류, 저장, 대시보드 만기 알림", async () => {
    await go("/rent"); await p.getByText("WALE (임대료 기준)").waitFor(); await over(); await shot(`rent`);
    await p.getByRole("button", { name: "임차인 추가" }).click(); const li = p.getByRole("listitem", { name: "임차인 4" }); await li.getByLabel("임차인", { exact: true }).fill("시험 임차인"); await li.getByLabel("임대면적", { exact: true }).fill("0"); await p.getByText("시험 임차인: 임대면적은 0보다").waitFor(); await li.getByLabel("임대면적", { exact: true }).fill("50"); await p.getByText("WALE (임대료 기준)").waitFor();
    await p.getByLabel("프로젝트 이름").fill("시험 렌트롤"); const ex = p.getByLabel(/예시/).first(); if (await ex.count() && await ex.isChecked().catch(() => false)) await ex.uncheck();
    await p.getByRole("button", { name: "프로젝트 저장" }).click(); await p.getByText("저장했습니다.").waitFor(); await go("/"); await p.getByText("180일 안에 만기인 임대차 계약이").waitFor(); await over();
  });
  await step("프로젝트 복사와 비교", async () => {
    await go("/invest"); await p.getByLabel("프로젝트 이름").fill("비교 원본"); await p.getByRole("button", { name: "프로젝트 저장" }).click(); await p.getByText("저장했습니다.").waitFor();
    await go("/portfolio"); await p.getByRole("button", { name: "비교 원본 복사", exact: true }).click(); await p.getByRole("link", { name: /비교 원본 사본/ }).click(); await p.getByLabel("매입가격", { exact: true }).fill("900"); await p.getByRole("button", { name: /저장$/ }).click(); await p.getByText("저장했습니다.").waitFor();
    await go("/portfolio"); await p.getByRole("link", { name: "비교하기" }).click(); await p.locator("h1", { hasText: "프로젝트 비교" }).waitFor(); await p.getByRole("row", { name: /자기자본 IRR/ }).getByText("유리").waitFor(); await over(); await shot(`compare`);
    await go("/portfolio"); for (const n of ["비교 원본 사본", "비교 원본", "시험 렌트롤"]) { await p.getByRole("button", { name: `${n} 삭제`, exact: true }).click(); await p.getByRole("dialog").getByRole("button", { name: "삭제", exact: true }).click(); }
  });
  await step("강의 → 확인문제 오답 → 오답노트 저장", async () => {
    await go("/learn"); await p.locator('main a[href*="/learn/lesson"]').first().click(); await p.waitForURL(/lesson/); await p.locator("h1").first().waitFor(); await overflow("lesson"); await shot("lesson");
    for (let k = 0; k < 6; k++) {
      const st = await p.evaluate(() => JSON.parse(localStorage.getItem("realty-vault-pro") ?? "{}").state);
      if (st && Object.keys(st.wrong).length) break;
      const radios = p.locator('main [role=radio]:not([disabled]), main button[data-choice]:not([disabled])');
      must(await radios.count(), "선택지를 찾지 못함"); await radios.nth(k % 4).click();
      const ok = p.getByRole("button", { name: /정답 확인|제출|채점/ }).first(); if (await ok.count() && await ok.isEnabled()) await ok.click();
    }
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem("realty-vault-pro")).state);
    must(Object.keys(st.wrong).length > 0, "오답이 저장되지 않음"); await shot("lesson-answered");
  });
  await step("계산기: 오류 입력 처리", async () => { await go("/calc"); const i = p.locator("main input[inputmode=decimal]").first(); await i.fill("abc"); await p.locator("main [role=alert]").first().waitFor(); });
  await step("투자분석: 값 변경 → 결과 반영 → 저장 → 다시 열기", async () => {
    await go("/invest"); await p.getByLabel("매입가격", { exact: true }).fill("600"); await p.getByLabel("프로젝트 이름").fill(`E2E 투자 ${label}`); await result();
    await p.getByText("4.51%").first().waitFor(); // 27.08억 ÷ 600억
    for (const t of ["매각·손익분기", "대출 상환", "민감도", "계산 근거", "위험 요소"]) { await p.getByRole("tab", { name: t }).click(); await wait(250); await overflow(t); await shot(`invest-${t.replace(/\W/g, "") || t}-${t.length}`); }
    await p.getByRole("button", { name: "프로젝트 저장" }).click(); await p.getByText("저장했습니다.").waitFor();
    await go("/portfolio"); await p.getByRole("link", { name: new RegExp(`E2E 투자 ${label}`) }).click(); await p.waitForURL(/invest\?p=/);
    must((await p.getByLabel("매입가격", { exact: true }).inputValue()) === "600", "저장값이 다름");
  });
  await step("투자분석: 잘못된 값이면 저장·내보내기 차단", async () => {
    await p.getByLabel("공실률", { exact: true }).fill("150"); await p.getByText("0~100% 범위로 입력하세요.").waitFor(); must(await p.getByRole("button", { name: "PDF" }).isDisabled(), "PDF 버튼이 활성 상태");
    await p.getByLabel("공실률", { exact: true }).fill("5"); await p.getByLabel("매입가격 단위").selectOption("만원"); await value("매입가격", (v) => v === "6,000,000", "만원 단위 환산 오류"); await p.getByLabel("매입가격 단위").selectOption("억원");
    await p.getByRole("button", { name: "㎡" }).click(); await value("임대면적", (v) => v.startsWith("9,917.35"), "㎡ 환산 오류"); await p.getByRole("button", { name: "평", exact: true }).click();
  });
  await step("기초/전문가 모드: 세부 가정 접기, 새 항목 저장, 보고서 글", async () => {
    const adv = p.getByLabel("관리비", { exact: true }); must(!(await adv.isVisible()), "기초 모드인데 세부 가정이 펼쳐짐");
    await p.getByRole("button", { name: "전문가", exact: true }).click(); await adv.uncheck(); await p.getByLabel("대출 만기").fill("3"); await p.getByLabel("재대출 금리(연)").fill("6"); await shot("invest-pro");
    await p.getByText("보고서에 넣을 글 작성").click(); await p.getByLabel("입지·시장분석").fill("역세권 오피스 권역"); await p.getByRole("button", { name: "저장", exact: true }).click(); await p.getByText("저장했습니다.").waitFor(); await p.reload(); await until(() => p.getByLabel("대출 만기").isVisible(), "전문가 모드가 유지되지 않음"); must(!(await adv.isChecked()), "공실 적용 설정이 저장되지 않음");
    must((await p.getByLabel("대출 만기").inputValue()) === "3", "대출 만기가 저장되지 않음"); await result(); await p.getByRole("tab", { name: "위험 요소" }).click(); await p.getByText("보유 중 대출 만기").waitFor();
    await p.getByRole("tab", { name: "민감도" }).click(); await p.getByLabel("세로 변수").selectOption("rate"); await p.getByText("세로: 대출금리(%)").waitFor(); await p.getByText("시나리오 가정 바꾸기").click(); await p.getByRole("group", { name: "비관" }).getByLabel("공실률").fill("20"); await p.getByRole("cell", { name: "25%", exact: true }).waitFor(); await overflow("scenario"); await shot("invest-scenario");
    if (mobile) await p.getByRole("button", { name: "입력값", exact: true }).click(); await p.getByRole("button", { name: "기초", exact: true }).click(); await until(async () => !(await adv.isVisible()), "기초 모드로 접히지 않음");
  });
  await step("PDF·Excel 내려받기", async () => {
    for (const [n, magic] of [["PDF", "%PDF"], ["Excel", "PK"]]) {
      const [d] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), p.getByRole("button", { name: n, exact: true }).click()]);
      const f = `${OUT}/${label}.${n === "PDF" ? "pdf" : "xlsx"}`; await d.saveAs(f); must(readFileSync(f).subarray(0, magic.length).toString() === magic && statSync(f).size > 10000, `${n} 파일 오류`);
    }
  });
  await step("수지분석: 6개 유형과 손익분기", async () => {
    await go("/develop");
    for (const t of ["오피스텔", "주상복합", "오피스", "상업시설", "물류센터", "공동주택"]) await p.getByRole("button", { name: t, exact: true }).click();
    await result(); await p.getByText("손익분기 분양가").first().waitFor();
    for (const t of ["자금조달", "현금흐름", "민감도", "위험 시뮬레이션", "계산 근거"]) { await p.getByRole("tab", { name: t }).click(); await wait(250); await overflow(t); await shot(`dev-${t}`); }
    if (mobile) await p.getByRole("button", { name: "입력값", exact: true }).click(); await p.getByText("브릿지론·중후순위 없음").click(); await p.getByLabel("브릿지론 한도", { exact: true }).fill("250"); await p.getByLabel("후순위 한도", { exact: true }).fill("40"); await p.getByLabel("후순위 금리(연)").waitFor(); await result(); await p.getByRole("tab", { name: "자금조달" }).click(); await p.getByRole("cell", { name: "본PF 후순위" }).waitFor(); await overflow("dev-stack"); await shot("dev-stack");
    await p.getByRole("button", { name: "프로젝트 저장" }).click(); await p.getByText("저장했습니다.").waitFor();
  });
  await step("토지: 키가 없으면 안내, 데모 표시, 확률 미산출", async () => {
    await go("/land"); await p.getByLabel("주소 또는 지번").fill("가상시 예시동 1-1"); await p.getByRole("button", { name: "공공데이터 조회" }).click(); await p.getByText("VWorld API가 연결되지 않았습니다.").first().waitFor();
    await p.getByRole("button", { name: "외곽 개발제한구역" }).click(); await p.getByText("데모 데이터입니다.").waitFor(); await p.getByText("실제 개발 확률: 산출하지 않음").waitFor(); await overflow("land"); await shot("land-demo"); await p.getByRole("button", { name: "역세권 상업지" }).click(); await p.getByText("행정적 추진 신호", { exact: true }).first().waitFor(); await p.getByRole("combobox", { name: /^용역·예산/ }).selectOption("budget"); await p.getByText("예산에 반영됨 — 출처가 없어 점수에서 제외").first().waitFor(); await p.getByLabel("용역·예산 출처").fill("2026년 예산서 12쪽"); await until(async () => !(await p.getByText("출처가 없어 점수에서 제외").count()), "출처를 적어도 점수에 반영되지 않음"); await overflow("land2"); await shot("land-groups");
    await p.getByRole("button", { name: "프로젝트 저장" }).click(); await p.getByText("저장했습니다.").waitFor();
  });
  await step("모니터링: 신규 → 변경 감지, 직접 등록", async () => {
    await go("/monitor"); await p.getByRole("button", { name: "데모 정보로 기능 보기" }).click(); await p.getByText("신규 2건, 변경 0건").waitFor(); await p.getByRole("button", { name: "데모 다시 수집" }).click(); await p.getByText("신규 1건, 변경 1건, 기존 1건").waitFor(); await p.getByText("행정 단계: 주민공람 → 위원회 심의 외 2개 항목").waitFor(); await overflow("monitor"); await shot("monitor-demo");
    await p.getByRole("button", { name: "직접 등록" }).click(); const d = p.getByRole("dialog"); await d.getByLabel("제목").fill("예시 고시"); await d.getByLabel("지역").fill("예시시"); await d.getByLabel("발표 기관").fill("예시시청"); await d.getByLabel("발표일").fill("2026-01-02"); await d.getByLabel("원문 주소").fill("https://example.com/1"); await d.getByRole("button", { name: "등록" }).click(); await p.getByText("예시 고시").waitFor();
    await p.getByRole("listitem").filter({ hasText: "예시 고시" }).getByRole("button", { name: "단계·내용 갱신" }).click(); await d.getByLabel("행정 단계").selectOption("착공"); await d.getByRole("button", { name: "확인했음으로 저장" }).click(); await p.getByText("행정 단계: 없음 → 착공").waitFor();
  });
  await step("임장보고서·개선 전략 저장", async () => {
    await go("/portfolio/edit?type=site"); await p.getByLabel("주소", { exact: true }).fill("가상시 예시동"); await p.getByRole("group", { name: "가시성" }).getByRole("button", { name: "양호" }).click(); await p.getByRole("button", { name: "프로젝트 저장" }).click(); await p.getByText("저장했습니다.").waitFor();
    await go("/portfolio/edit?type=am"); await p.getByLabel("자산 이름").fill("예시빌딩"); await p.getByLabel("CAPEX", { exact: true }).fill("10,000"); await p.getByLabel("연 NOI 증가액", { exact: true }).fill("2,000"); await p.getByText("가치 상승분 4억원, 순가치 3억원").waitFor(); await p.getByRole("button", { name: "프로젝트 저장" }).click(); await p.getByText("저장했습니다.").waitFor(); await shot("am");
    await go("/portfolio"); must((await p.locator("main li").count()) === 5, "프로젝트가 5개가 아님"); await shot("portfolio-filled");
  });
  await step("모의시험 응시 → 점수 저장", async () => {
    const n0 = (await p.evaluate(() => JSON.parse(localStorage.getItem("realty-vault-pro")).state)).exams.length; await go("/exam"); await p.getByRole("button", { name: /시작/ }).first().click(); await shot("exam-run");
    for (let k = 0; k < 60; k++) {
      const r = p.locator("main [role=radio]:not([disabled]), main button[data-choice]:not([disabled])"); if (!(await r.count())) { const t = p.locator("main form input, main input[inputmode=decimal]"); if (!(await t.count())) break; await t.first().fill("1"); } else await r.first().click();
      const next = p.getByRole("button", { name: /^다음/ }); if (await next.count() && await next.first().isEnabled()) await next.first().click(); else break;
    }
    await p.getByRole("button", { name: /제출|채점/ }).first().click(); const again = p.getByRole("button", { name: "그래도 제출" }); await wait(200); if (await again.count()) await again.click(); await p.getByText("시험 결과").waitFor();
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem("realty-vault-pro")).state); must(st.exams.length === n0 + 1, "시험 기록 없음"); await shot("exam-result");
  });
  await step("백업 → 초기화 → 복원", async () => {
    await go("/settings"); const [d] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "백업 내려받기" }).click()]); const f = `${OUT}/${label}-backup.json`; await d.saveAs(f);
    await p.getByRole("button", { name: "모든 데이터 삭제" }).click(); await p.getByRole("dialog").getByRole("button", { name: "삭제", exact: true }).click(); await go("/portfolio"); await p.getByText("저장한 프로젝트가 없습니다.").waitFor();
    await go("/settings"); await p.getByLabel("백업 파일").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") }); await p.getByText("백업 파일이 아니거나").waitFor();
    await p.getByLabel("백업 파일").setInputFiles(f); await p.getByRole("dialog").getByRole("button", { name: "바꾸기" }).click(); await go("/portfolio"); must((await p.locator("main li").count()) === 5, "복원 실패");
  });
  await step("기록이 쌓인 대시보드", async () => { await go("/"); await wait(400); await overflow("/"); await shot("home-filled"); });
  await step("오프라인에서 새로 고침, 계산, PDF", async () => {
    await p.evaluate(() => navigator.serviceWorker.ready); await wait(2500); await p.goto(BASE + "/"); offline = true; await ctx.setOffline(true);
    for (const u of ["/calc", "/learn/lesson?id=basic-area", "/develop", "/invest", "/portfolio/edit?type=am"]) await go(u);
    await go("/invest"); await result(); await p.getByText("자기자본 IRR").first().waitFor(); await p.getByRole("tab", { name: "민감도" }).click();
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), p.getByRole("button", { name: "PDF", exact: true }).click()]); must(await d.path(), "오프라인 PDF 실패"); await p.locator(mobile ? 'nav[aria-label="하단 메뉴"] a[href="/learn"]' : 'aside a[href="/calc"]').click(); await p.waitForURL(mobile ? /learn/ : /calc/); await p.locator("h1").first().waitFor(); await ctx.setOffline(false);
  });
  await step("브라우저 오류 없음", async () => must(!errors.length, errors.slice(0, 5).join("\n")));
  await ctx.close();
}
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* 준비 중 */ } await wait(200); }
  if (!(await fetch(BASE).catch(() => null))?.ok) throw new Error("서버가 시작되지 않았습니다. 먼저 npm run build를 실행하세요.");
  const browser = await chromium.launch();
  const only = process.argv[2];
  await Promise.all([only !== "mobile" && run(browser, "desktop", { viewport: { width: 1440, height: 900 } }), only !== "desktop" && run(browser, "mobile", devices["Pixel 7"])].filter(Boolean));
  await browser.close();
} finally { server.kill(); }
console.log(failed ? `\n실패 ${failed}건` : "\n모두 통과");
process.exit(failed ? 1 : 0);
