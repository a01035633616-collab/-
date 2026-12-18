/* REALTY VAULT PRO — 내 돈 맞춤 찾기: "○억 있는데 뭘 하면 좋을까?"
 * 질문 5개(돈이 필요한 시점·손실 감당·관리 의지·집 보유·대출)로 부동산 투자 방법을 "잘 맞음/조건부/안 맞음"으로 나누고,
 * 각 방법마다 내 돈으로 살 수 있는 최대 가격을 계산해 바로 해당 계산기로 연결.
 * 원칙: 시장 수익률·시세는 지어내지 않음(사용자 입력 또는 법정 요율만 사용). 투자 권유가 아닌 교육·참고용. */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, h = App.h;
  const isNum = R.isNum, N = R.N, V = App.views;
  const nf = (v, d) => App.numFmt(v, d);
  const eok = (v) => (isNum(v) ? nf(v / 1e8, Math.abs(v) < 1e9 ? 2 : 1) + '억원' : '—');
  const ms = () => { const m = (S.data.settings.myMoney = S.data.settings.myMoney || {}); m.q = m.q || {}; m.custom = m.custom || []; m.off = m.off || {}; return m; };

  /* 질문 */
  const Q = [
    ['when', '이 돈, 언제 다시 필요해요?', [['y1', '1년 안에'], ['y3', '1~3년 안에'], ['y5', '3년 넘게 안 써도 돼요']]],
    ['loss', '원금이 줄어들 수도 있다면?', [['no', '절대 싫어요'], ['some', '조금은 괜찮아요'], ['high', '크게 벌려면 감수해요']]],
    ['care', '세입자 관리·수리 같은 일은?', [['no', '신경 쓰기 싫어요'], ['yes', '직접 할 수 있어요']]],
    ['house', '지금 집이 있나요?', [['none', '집 없어요'], ['one', '1채 있어요'], ['multi', '2채 이상']]],
    ['loan', '대출도 받을 생각이 있나요?', [['no', '내 돈만 쓸래요'], ['yes', '받을 수 있어요']]],
  ];
  /* 부대비용 (법정 기준, 2026-12 확인) — 오피스텔·상가·건물 취득세 4.6%(취득세 4% + 지방교육세 0.4% + 농특세 0.2%), 중개보수 상한 오피스텔 0.5%(주거용 85㎡ 이하 요건) · 비주택 0.9% */
  const TAX_NONHOME = 4.6, FEE_OFFI = 0.5, FEE_NONHOME = 0.9, HOME_HEAVY_MAX = 12;
  /** 내 돈 C로 살 수 있는 최대 매매가: C = P×(1 + 세금 + 복비) − P×대출비율 − P×보증금비율 */
  const maxPrice = (C, cost, loan, dep) => { const k = 1 + cost / 100 - loan / 100 - dep / 100; return k > 0.0001 ? C / k : null; };
  /** 주택 최대 매매가: 취득세 일반세율이 가격에 따라 바뀌므로 반복 계산 */
  function maxHome(C, loan, dep, rateOverride) {
    let P = maxPrice(C, 1.5, loan, dep);
    if (!isNum(P)) return null;
    for (let i = 0; i < 30; i++) {
      const t = isNum(rateOverride) ? rateOverride : App.homeCalc.acqTax(P, false, false).total / P * 100;
      const f = (App.homeCalc.brokerFee('sale', { price: P }) || { fee: 0 }).fee / P * 100;
      const nP = maxPrice(C, t + f, loan, dep); if (!isNum(nP)) return null;
      if (Math.abs(nP - P) < 1000) { P = nP; break; } P = nP;
    }
    return P;
  }

  /* 방법 목록 — fit(A): [점수 0~2, 이유], need: 직접 사는 자산인지 */
  const WAYS = [
    { id: 'dep', icon: '🏦', name: '예금·적금·파킹통장', risk: 1, liq: '언제든 찾을 수 있어요',
      good: '원금이 줄지 않아요(예금자보호 한도 안). 금액 제한 없음', bad: '물가보다 덜 오를 수 있어요',
      fit: (A) => [2, A.when === 'y1' ? '곧 쓸 돈은 여기가 가장 안전해요' : '비상금·대기 자금으로 좋아요'], go: ['mn-goto', '수익 비교에 넣기', 'cmp'] },
    { id: 'reit', icon: '📈', name: '상장 리츠·부동산 ETF', risk: 2, liq: '주식처럼 매일 사고팔 수 있어요',
      good: '몇천 원~몇만 원부터 가능, 임대료에서 나온 배당, 관리 필요 없음', bad: '주가가 오르내려 원금이 줄 수 있어요',
      fit: (A) => A.loss === 'no' ? [0, '주가 변동으로 원금이 줄 수 있어요'] : A.when === 'y1' ? [1, '언제든 팔 수 있지만, 팔 때 손해일 수 있어요'] : [2, '적은 돈으로 관리 없이 부동산에 투자하는 방법이에요'], go: ['mn-goto', '수익 비교에 넣기', 'cmp'] },
    { id: 'fund', icon: '📦', name: '공모 부동산펀드·비상장 공모리츠', risk: 2, liq: '보통 몇 년 만기까지 묶여요',
      good: '증권사·은행에서 가입, 관리 필요 없음', bad: '만기 전에 빼기 어렵고, 원금 손실 가능',
      fit: (A) => A.when !== 'y5' ? [0, '만기까지 돈이 묶여요'] : A.loss === 'no' ? [0, '원금 보장 상품이 아니에요'] : [1, '만기·수수료·투자 대상을 꼭 확인하세요'], go: ['mn-goto', '수익 비교에 넣기', 'cmp'] },
    { id: 'home', icon: '🏠', name: '내 집 마련 (실거주)', risk: 2, liq: '팔려면 몇 달 걸려요', direct: 'home',
      good: '내가 살면서 집값 변동을 함께 가져가요. 무주택이면 생애최초 감면 가능', bad: '집값이 내리면 손해, 대출 이자 부담',
      fit: (A) => A.house !== 'none' ? [0, '이미 집이 있어요'] : A.when === 'y1' ? [1, '곧 돈이 필요하면 무리하지 마세요'] : [2, '무주택이면 투자보다 먼저 전세·월세·매매를 비교해 보세요'], go: ['fd-home', '전세·월세·매매 비교하기'] },
    { id: 'offi', icon: '🏢', name: '오피스텔·소형 주택 월세 놓기', risk: 2, liq: '팔려면 몇 달 이상 걸려요', direct: 'offi',
      good: '매달 월세가 들어와요', bad: '공실·수리비·세입자 관리, 팔 때 가격 하락 위험',
      fit: (A) => A.when === 'y1' ? [0, '곧 돈이 필요하면 팔기 어려워요'] : A.loss === 'no' ? [0, '건물값이 내리면 원금이 줄어요'] : A.care === 'no' ? [1, '세입자 관리가 필요해요 (관리 위탁 가능, 비용 발생)'] : A.when === 'y3' ? [1, '3년 안에 팔면 세금·비용 때문에 남는 게 적을 수 있어요'] : [2, '월세 수입을 원하면 가장 흔한 방법이에요'], go: ['fd-quick', '월세 수익률 계산하기'] },
    { id: 'gap', icon: '🔑', name: '전세 끼고 주택 사기 (갭투자)', risk: 3, liq: '전세 만기·매매 시기에 묶여요', direct: 'gap',
      good: '적은 돈으로 비싼 집을 살 수 있어요', bad: '집값·전셋값이 내리면 보증금을 돌려줄 돈이 모자랄 수 있어요(역전세). 지역 규제(토지거래허가·실거주 의무 등) 확인 필수',
      fit: (A) => A.when !== 'y5' ? [0, '전세 기간·매매 시기에 돈이 묶여요'] : A.loss !== 'high' ? [0, '집값이 조금만 내려도 손실이 커요'] : A.house === 'none' ? [1, '무주택이면 실거주 집부터 생각해 보세요'] : [1, '집이 늘면 취득세·양도세 중과로 남는 돈이 크게 줄 수 있어요'], go: ['fd-buy', '살 때 드는 돈 계산하기'] },
    { id: 'store', icon: '🏪', name: '상가 사서 임대', risk: 3, liq: '팔기 오래 걸려요', direct: 'store',
      good: '주택보다 세금 규제가 덜하고 임대료가 클 수 있어요', bad: '공실이 길어지기 쉬워요. 상권 변화에 민감',
      fit: (A) => A.when !== 'y5' ? [0, '팔기 오래 걸려요'] : A.loss !== 'high' ? [0, '공실 위험이 커요'] : A.care === 'no' ? [1, '임차인 관리가 필요해요'] : [1, '상권·공실을 꼼꼼히 확인하세요'], go: ['fd-quick', '임대 수익률 계산하기'] },
    { id: 'bldg', icon: '🏬', name: '꼬마빌딩 (건물 통째로)', risk: 3, liq: '팔기 오래 걸려요', direct: 'bldg',
      good: '건물 가치를 직접 올릴 수 있어요(리모델링 등)', bad: '큰돈·큰 대출, 공실·금리 변동 위험',
      fit: (A) => A.when !== 'y5' || A.loss !== 'high' ? [0, '큰돈이 오래 묶이고 위험이 커요'] : A.loan !== 'yes' ? [1, '보통 대출을 함께 써요'] : A.care === 'no' ? [1, '건물 관리가 필요해요 (위탁 가능)'] : [2, '오래 묻어 둘 수 있고 위험을 감수하면 검토해 볼 만해요'], go: ['easy-start', '임대 투자 자세히 계산하기', '투자'] },
    { id: 'dev', icon: '🏗', name: '땅 사서 짓기 (소규모 개발)', risk: 3, liq: '공사·분양 끝날 때까지 묶여요',
      good: '잘되면 이익이 커요', bad: '인허가·공사비·분양이 틀어지면 큰 손실. 전문 지식 필요',
      fit: (A) => A.when !== 'y5' || A.loss !== 'high' ? [0, '돈이 오래 묶이고 위험이 가장 커요'] : A.loan !== 'yes' ? [0, '보통 PF 대출 없이 하기 어려워요'] : [1, '전문가와 함께 사업성을 꼭 검토하세요'], go: ['easy-start', '개발사업 계산하기', '개발'] },
  ];

  /** 직접 사는 자산의 "내 돈으로 살 수 있는 최대 가격" */
  function capacity(w, C, A, M) {
    const loan = A.loan === 'yes' ? (N(M.ltv) || 0) : 0, dep = N(M.depPct) || 0, jr = N(M.jeonse);
    if (w.direct === 'home') return { P: maxHome(C, loan, 0), how: `대출 ${loan}% · 취득세(1주택 일반세율)·복비 포함` };
    if (w.direct === 'offi') return { P: maxPrice(C, TAX_NONHOME + FEE_OFFI, loan, dep), how: `대출 ${loan}% · 보증금 ${dep}% · 취득세 4.6%·복비 0.5% 포함 (주거용 오피스텔도 업무용 세율 기준)` };
    if (w.direct === 'store' || w.direct === 'bldg') return { P: maxPrice(C, TAX_NONHOME + FEE_NONHOME, loan, dep), how: `대출 ${loan}% · 보증금 ${dep}% · 취득세 4.6%·복비 최대 0.9% 포함` };
    if (w.direct === 'gap') {
      if (!isNum(jr)) return { P: null, how: '아래 "전세가율"을 넣으면 계산해요' };
      const lo = A.house === 'none' ? maxHome(C, 0, jr) : maxHome(C, 0, jr, HOME_HEAVY_MAX), hi = maxHome(C, 0, jr);
      return { P: hi, P2: A.house === 'none' ? null : lo, how: `전세가율 ${jr}% · 대출 없음${A.house === 'none' ? ' · 1주택 일반세율' : ` · 취득세 일반세율~중과 최대 ${HOME_HEAVY_MAX}%`}` };
    }
    return null;
  }

  function findBody() {
    const M = ms(), A = M.q;
    const qh = Q.map(([k, t, os]) => `<div class="fd-q"><span class="ez-l">${t}</span><div class="ez-choices row">${os.map(([v, l]) => `<button type="button" class="ez-choice${A[k] === v ? ' on' : ''}" data-act="fd-ans" data-k="${k}" data-v="${v}" aria-pressed="${A[k] === v}">${l}</button>`).join('')}</div></div>`).join('');
    const f = (k, l, u, ph) => `<label class="ez-in"><span class="ez-l">${l}</span><span class="ez-box"><input data-fk="${k}" type="text" inputmode="decimal" value="${esc(M[k] ?? '')}" placeholder="${ph}"><em>${u}</em></span></label>`;
    return `<div class="qk-grid"><section class="ez-card"><h3>1. 가진 돈</h3><div class="qk-in">${f('cash', '넣을 수 있는 돈', '억원', '예: 3억 5천')}</div>
        <h3>2. 질문 5개</h3>${qh}
        <h3>3. 더 정확하게 (선택)</h3><div class="qk-in">
          ${A.loan === 'yes' ? f('ltv', '대출 받을 비율 (매매가 대비)', '%', '은행 상담 후 입력') : ''}
          ${f('depPct', '월세 보증금 (매매가 대비)', '%', '동네 매물 보고 입력')}${f('jeonse', '전세가율 (전셋값 ÷ 매매가)', '%', '갭투자 계산용')}</div>
        <p class="muted xs">대출 비율·보증금·전세가율은 지역·소득·규제에 따라 달라서 앱이 정하지 않아요. 은행 상담이나 동네 매물을 보고 넣으면 "살 수 있는 가격"이 더 정확해져요.</p>
        <div class="row-btns">${h.btn('예시로 채워보기', 'fd-example', '', 'ghost sm')}${h.btn('처음부터', 'fd-clear', '', 'ghost sm')}</div></section>
      <section class="ez-card qk-res" id="fd-out">${findOut()}</section></div>`;
  }

  function findOut() {
    const M = ms(), A = M.q, C = N(M.cash) * 1e8;
    const left = Q.filter(([k]) => !A[k]).length;
    if (!isNum(C) || C <= 0) return '<h3>결과</h3><p class="muted">먼저 "넣을 수 있는 돈"을 넣어 주세요.</p>';
    if (left) return `<h3>결과</h3><p class="muted">질문 ${left}개만 더 답하면 나한테 맞는 방법을 골라 드려요.</p><div class="fd-prog"><i style="width:${((Q.length - left) / Q.length) * 100}%"></i></div>`;
    const rows = WAYS.map((w) => { const [score, why] = w.fit(A); return Object.assign({}, w, { score, why, cap: score > 0 ? capacity(w, C, A, M) : null }); });
    const g = [2, 1, 0].map((s) => rows.filter((r) => r.score === s));
    const card = (r) => `<div class="fd-c s${r.score}"><div class="fd-h"><b>${r.icon} ${esc(r.name)}</b><span class="tag ${['pos', 'warn', 'neg'][r.risk - 1]}">위험 ${['낮음', '중간', '높음'][r.risk - 1]}</span></div>
        <p class="fd-why">${esc(r.why)}</p>
        ${r.cap ? `<div class="fd-cap">${isNum(r.cap.P) ? `내 돈으로 살 수 있는 최대 가격 <b>${r.cap.P2 ? eok(r.cap.P2) + ' ~ ' : ''}${eok(r.cap.P)}</b>` : ''}<small>${esc(r.cap.how)}</small></div>` : ''}
        <ul class="fd-pc"><li><span>👍</span>${esc(r.good)}</li><li><span>⚠</span>${esc(r.bad)}</li><li><span>⏳</span>${esc(r.liq)}</li></ul>
        ${r.go ? `<div class="row-btns">${h.btn(r.go[1] + ' →', r.go[0], `data-id="${r.id}"${r.go[2] ? ` data-kind="${r.go[2]}" data-t="${r.go[2]}"` : ''}${r.cap && isNum(r.cap.P) ? ` data-p="${Math.round(r.cap.P)}"` : ''}`, 'ghost sm')}</div>` : ''}</div>`;
    const prof = { y1: '곧 쓸 돈', y3: '1~3년 묶어도 되는 돈', y5: '오래 묻어둘 수 있는 돈' }[A.when] + ' · ' + { no: '원금 지키기 우선', some: '약간의 위험 감수', high: '높은 위험 감수' }[A.loss];
    return `<h3>결과 (내 돈 ${eok(C)})</h3>
      <div class="ez-verdict mid"><span class="ez-lamp"></span><div><b>나에게 잘 맞는 방법 ${g[0].length}개 · 조건부 ${g[1].length}개</b><p>${esc(prof)}</p></div></div>
      ${A.when !== 'y1' ? '<p class="fd-tip">💡 투자 전에 몇 달 치 생활비는 예금에 따로 두는 게 기본이에요.</p>' : ''}
      ${g[0].length ? `<h4 class="hm-h4">✅ 잘 맞아요</h4><div class="fd-list">${g[0].map(card).join('')}</div>` : ''}
      ${g[1].length ? `<h4 class="hm-h4">🟡 조건을 확인하면 가능해요</h4><div class="fd-list">${g[1].map(card).join('')}</div>` : ''}
      ${g[2].length ? `<details class="fd-no"><summary>❌ 지금 답변과는 안 맞아요 (${g[2].length}개)</summary><ul>${g[2].map((r) => `<li><b>${r.icon} ${esc(r.name)}</b> — ${esc(r.why)}</li>`).join('')}</ul></details>` : ''}
      <p class="muted xs">답변에 따라 방법을 나눈 참고용 안내예요. 수익률이나 시세는 앱이 지어내지 않아요. 실제 수익은 아래 버튼으로 매물 숫자를 넣어 계산해 보세요. 세금: 오피스텔·상가·건물 취득세 4.6%, 주택은 집 수·지역에 따라 일반세율~최대 ${HOME_HEAVY_MAX}%(2026-12 기준). 투자 권유가 아니며, 큰돈을 넣기 전에는 세무사·은행·공인중개사 상담을 권해요.</p>`;
  }

  /* 기존 "내 돈으로 뭐 할까" 화면에 탭 추가: [나한테 맞는 방법 찾기] [수익 비교] */
  const orig = V.money.render;
  V.money.render = function () {
    const M = ms(), tab = M.tab || 'find', s = orig.apply(this, arguments), i = s.indexOf('</div>') + 6;
    const tabs = `<div class="fd-tabs" role="tablist">${[['find', '🧭 나한테 맞는 방법 찾기', '질문 5개로 골라줘요'], ['cmp', '⚖ 수익 비교', '후보끼리 얼마 남는지']].map(([k, t, sub]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="hm-tab${tab === k ? ' on' : ''}" data-act="mn-goto" data-t="${k}"><b>${t}</b><small>${sub}</small></button>`).join('')}</div>`;
    return s.slice(0, i) + tabs + (tab === 'cmp' ? s.slice(i) : findBody());
  };

  const refresh = () => { const o = document.getElementById('fd-out'); if (o) o.innerHTML = findOut(); };
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.fk) return;
    ms()[t.dataset.fk] = t.dataset.fk === 'cash' ? App.parseKo(t.value, '억원') : t.value.trim();
    App.save(); refresh();
  });
  const setQuick = (P, M, A) => {
    const loan = A.loan === 'yes' ? N(M.ltv) || 0 : 0, dep = N(M.depPct) || 0;
    const r = (x) => String(+(x / 1e8).toFixed(2));
    const Qk = (S.data.settings.quick = S.data.settings.quick || { tab: 'rent', rent: {}, dev: {} });
    Qk.tab = 'rent'; Qk.rent = { price: r(P), deposit: dep ? r((P * dep) / 100) : '', loan: loan ? r((P * loan) / 100) : '', rate: '', costPct: String(TAX_NONHOME), rent: '', opex: '' };
  };
  Object.assign(App.acts, {
    'fd-ans': (el) => { ms().q[el.dataset.k] = el.dataset.v; App.save(); App.render(); },
    'fd-clear': () => { const M = ms(); M.q = {}; ['ltv', 'depPct', 'jeonse'].forEach((k) => delete M[k]); App.save(); App.render(); },
    'fd-example': () => { const M = ms(); Object.assign(M, { cash: '3', depPct: '10', jeonse: '60', ltv: '' }); M.q = { when: 'y5', loss: 'some', care: 'yes', house: 'one', loan: 'no' }; App.save(); App.render(); App.toast('예시 답변(가상)으로 채웠어요. 내 상황에 맞게 바꿔 보세요'); },
    'mn-goto': (el) => { ms().tab = el.dataset.t; App.save(); App.render(); },
    'fd-home': () => { const H = (S.data.settings.home = S.data.settings.home || {}); H.tab = 'cmp'; H.cmp = Object.assign(H.cmp || {}, { cash: ms().cash || '' }); App.save(); App.go('home'); },
    'fd-buy': (el) => { const H = (S.data.settings.home = S.data.settings.home || {}); H.tab = 'buy'; H.buy = Object.assign(H.buy || {}, { price: el.dataset.p ? String(+(el.dataset.p / 1e8).toFixed(2)) : '' }); App.save(); App.go('home'); },
    'fd-quick': (el) => { const M = ms(); if (el.dataset.p) setQuick(+el.dataset.p, M, M.q); App.save(); App.go('quick'); App.toast('최대 가격 기준으로 채웠어요. 실제 매물의 가격·월세를 넣어 보세요'); },
  });
  App.findWays = { WAYS, maxPrice, maxHome, capacity };
})();
