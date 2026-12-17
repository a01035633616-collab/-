/* REALTY VAULT PRO — 내 집 계산기: 전세·월세·매매 비교 · 집 살 때 드는 돈 · 전월세 전환 · 중개보수 · 전세 안전 점검
 * 사는 집(아파트·빌라 등 주택)을 구하는 일반인용. 법정 요율·세율은 아래 HR에 근거·기준일과 함께 모아 둠. */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, h = App.h;
  const isNum = R.isNum, N = R.N, V = App.views;
  const nf = (v, d) => App.numFmt(v, d);
  const eok = (v) => (isNum(v) ? nf(v / 1e8, Math.abs(v) < 1e9 ? 2 : 1) + '억원' : '—');
  const man = (v) => (isNum(v) ? nf(v / 1e4, 0) + '만원' : '—');
  const won = (v) => (isNum(v) ? nf(Math.round(v), 0) + '원' : '—');
  const pct = (v, d) => (isNum(v) ? nf(v, d === undefined ? 1 : d) + '%' : '—');
  const light = (lv, t, s) => `<div class="ez-verdict ${lv}"><span class="ez-lamp"></span><div><b>${t}</b><p>${s}</p></div></div>`;

  /* ---------- 법정 기준 (기준일 2026-12-17 확인) ---------- */
  const HR = {
    asOf: '2026-12-17',
    baseRate: 3.25, baseRateDate: '2026-11-26', // 한국은행 기준금리 (2026.11.26 금통위 3.00%→3.25%)
    convAdd: 2, convCap: 10, // 주택임대차보호법 시행령: 월차임 전환율 상한 = min(연 10%, 기준금리 + 2%p)
    // 공인중개사법 시행규칙 [별표] 주택 중개보수 상한요율 (2021.10.19 시행) — [미만 상한, 요율%, 한도액]
    feeSale: [[5e7, 0.6, 25e4], [2e8, 0.5, 80e4], [9e8, 0.4], [12e8, 0.5], [15e8, 0.6], [Infinity, 0.7]],
    feeLease: [[5e7, 0.5, 20e4], [1e8, 0.4, 30e4], [6e8, 0.3], [12e8, 0.4], [15e8, 0.5], [Infinity, 0.6]],
    firstHomeCap: 200e4, firstHomeMax: 12e8, // 지방세특례제한법 §36의3 생애최초 주택 취득세 감면 (200만원 한도, 12억 이하)
    hugOfficial: 126, hugSenior: 90, hugDepCap: { 수도권: 7e8, 지방: 5e8 }, // HUG 전세보증금반환보증 주요 요건 (공시가 126%, 보증금+선순위 ≤ 주택가격 90%)
  };
  App.HOME_RULES = HR;

  /** 주택 중개보수 상한. kind: sale | jeonse | wolse */
  function brokerFee(kind, a) {
    let base = a.price;
    if (kind === 'jeonse') base = a.dep;
    if (kind === 'wolse') { base = (a.dep || 0) + (a.rent || 0) * 100; if (base < 5e7) base = (a.dep || 0) + (a.rent || 0) * 70; }
    if (!isNum(base) || base <= 0) return null;
    const tb = kind === 'sale' ? HR.feeSale : HR.feeLease, t = tb.find((x) => base < x[0]);
    const raw = (base * t[1]) / 100, fee = t[2] ? Math.min(raw, t[2]) : raw;
    return { base, rate: t[1], cap: t[2] || null, fee: Math.floor(fee), capped: !!t[2] && raw > t[2] };
  }
  /** 주택 유상취득 일반세율(1주택 등 중과 아닌 경우) — 지방세법 §11①8 */
  function acqTax(price, big, first) {
    if (!isNum(price) || price <= 0) return null;
    const rate = price <= 6e8 ? 1 : price <= 9e8 ? Math.round(((price * 2) / 3e8 - 3) * 1e4) / 1e4 : 3;
    let tax = (price * rate) / 100;
    const edu = (price * rate * 0.1) / 100; // 지방교육세: 세율 × 1/10 (0.1~0.3%)
    const farm = big ? price * 0.002 : 0; // 농어촌특별세: 전용 85㎡ 초과 0.2%
    let cut = 0;
    if (first && price <= HR.firstHomeMax) { cut = Math.min(tax, HR.firstHomeCap); tax -= cut; }
    return { rate, tax, edu, farm, cut, total: tax + edu + farm };
  }
  App.homeCalc = { brokerFee, acqTax };

  /* ---------- 화면 ---------- */
  const TABS = {
    cmp: { t: '전세·월세·매매 비교', s: '내 돈 ○억이면 뭐가 나을까', i: '⚖' },
    buy: { t: '집 살 때 드는 돈', s: '취득세·복비·필요한 현금', i: '🔑' },
    conv: { t: '전세↔월세 바꾸기', s: '보증금을 줄이면 월세는 얼마?', i: '⇄' },
    fee: { t: '복비(중개보수)', s: '법정 최대 금액', i: '🧾' },
    safe: { t: '전세 안전 점검', s: '보증금 떼일 위험 체크', i: '🛡' },
  };
  const F = {
    cmp: [
      ['g', '내 돈'], ['cash', '내가 가진 돈 (여윳돈)', '억원'], ['save', '예금하면 받는 이자', '%'], ['years', '살 기간', '년'],
      ['g', '전세'], ['jDep', '전세 보증금', '억원'], ['jRate', '전세대출 금리', '%'], ['jLoan', '전세대출 직접 정하기 (선택)', '억원'],
      ['g', '월세'], ['wDep', '월세 보증금', '억원'], ['wRent', '월세', '만원/월'],
      ['g', '매매'], ['bPrice', '집값', '억원'], ['bRate', '주택담보대출 금리', '%'], ['bLoan', '대출 직접 정하기 (선택)', '억원'], ['bHold', '재산세·수리비 등 (선택)', '만원/년'], ['bGrow', '집값 오를 것 같은 정도 (선택)', '%/년'],
    ],
    buy: [['price', '집값(매매가)', '억원'], ['loan', '대출 (선택)', '억원'], ['etc', '법무사·이사비 등 (선택)', '만원']],
    conv: [['dep', '지금 보증금', '억원'], ['rent', '지금 월세 (없으면 비움)', '만원/월'], ['newDep', '바꿀 보증금', '억원'], ['base', '한국은행 기준금리', '%'], ['mkt', '동네 실제 전환율 (선택)', '%']],
    fee: [['price', '거래 금액 (매매가·전세금·보증금)', '억원'], ['rent', '월세 (월세일 때만)', '만원/월']],
    safe: [['price', '집 시세(매매가)', '억원'], ['dep', '내 전세 보증금', '억원'], ['senior', '집에 걸린 대출(근저당 채권최고액) (선택)', '억원'], ['official', '공시가격 (선택)', '억원']],
  };
  const CH = {
    buy: [['big', '전용면적', [['n', '85㎡ 이하'], ['y', '85㎡ 초과']]], ['first', '생애 첫 집인가요?', [['n', '아니요'], ['y', '네 (무주택·생애최초)']]], ['vat', '중개사가 부가세 받나요?', [['n', '모름/아니요'], ['y', '네 (+10%)']]]],
    fee: [['kind', '거래 종류', [['sale', '매매'], ['jeonse', '전세'], ['wolse', '월세']]], ['vat', '중개사가 부가세 받나요?', [['n', '모름/아니요'], ['y', '네 (+10%)']]]],
    safe: [['region', '지역', [['수도권', '수도권'], ['지방', '그 외 지역']]]],
  };
  const EX = {
    cmp: { cash: '3', save: '3', years: '4', jDep: '4', jRate: '4', wDep: '0.5', wRent: '150', bPrice: '7', bRate: '4.5', bHold: '200', bGrow: '' },
    buy: { price: '7', loan: '3', etc: '200', big: 'n', first: 'n', vat: 'n' },
    conv: { dep: '4', rent: '', newDep: '2', base: '', mkt: '' },
    fee: { kind: 'jeonse', price: '4', rent: '', vat: 'n' },
    safe: { price: '5', dep: '3.5', senior: '0.6', official: '3.5', region: '수도권' },
  };
  const hs = () => { const o = (S.data.settings.home = S.data.settings.home || { tab: 'cmp' }); Object.keys(TABS).forEach((k) => { o[k] = o[k] || {}; }); return o; };
  const UNITV = { 억원: 1e8, 만원: 1e4, '만원/월': 1e4, '만원/년': 1e4 };

  V.home = {
    after() { const on = document.querySelector('.hm-tab.on'); if (on && on.parentElement.scrollWidth > on.parentElement.clientWidth) on.parentElement.scrollLeft = on.offsetLeft - 16; },
    render() {
      const H = hs(), tab = H.tab in TABS ? H.tab : 'cmp', v = H[tab];
      const inp = ([k, l, u]) => k === 'g' ? `<div class="hm-g">${esc(l)}</div>` : `<label class="ez-in"><span class="ez-l">${esc(l)}</span><span class="ez-box"><input data-hk="${k}" type="text" inputmode="decimal" value="${esc(v[k] ?? '')}" placeholder="${k === 'base' ? HR.baseRate : k === 'years' ? '2' : /직접 정하기/.test(l) ? '비우면 자동' : /선택|없으면/.test(l) ? '없으면 비워두세요' : '숫자'}"><em>${esc(u)}</em></span></label>`;
      const ch = (CH[tab] || []).map(([k, l, os]) => `<div class="hm-ch"><span class="ez-l">${esc(l)}</span><div class="ez-choices row">${os.map(([val, t], i) => `<button type="button" class="ez-choice${(v[k] || os[0][0]) === val ? ' on' : ''}" data-act="hm-set" data-k="${k}" data-v="${val}" aria-pressed="${(v[k] || os[0][0]) === val}">${esc(t)}</button>`).join('')}</div></div>`).join('');
      return `<div class="page-h"><h1>🏠 내 집 계산기</h1><p class="muted">전세·월세·매매로 집을 구할 때 필요한 계산을 모았어요. 숫자를 넣으면 바로 계산돼요.</p></div>
        <div class="hm-tabs" role="tablist">${Object.entries(TABS).map(([k, t]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="hm-tab${tab === k ? ' on' : ''}" data-act="hm-tab" data-t="${k}"><i>${t.i}</i><b>${t.t}</b><small>${t.s}</small></button>`).join('')}</div>
        <div class="qk-grid"><section class="ez-card"><h3>숫자 넣기</h3>${ch}<div class="qk-in">${F[tab].map(inp).join('')}</div>
          <div class="row-btns">${h.btn('예시로 채워보기', 'hm-example', '', 'ghost sm')}${h.btn('모두 지우기', 'hm-clear', '', 'ghost sm')}</div>
          <p class="muted xs">금액은 "3억 5천", "150만"처럼 써도 돼요.</p></section>
          <section class="ez-card qk-res" id="hm-out">${out(tab)}</section></div>
        ${tab === 'safe' ? checklist() : ''}
        <p class="muted xs hm-basis">법정 기준 확인일 ${HR.asOf} · 기준금리 ${HR.baseRate}%(${HR.baseRateDate} 결정) · 중개보수는 공인중개사법 시행규칙 상한요율(2021.10.19 시행) · 취득세는 지방세법 일반세율(중과 제외). 제도는 자주 바뀌니 계약 전 구청·위택스·HUG에서 꼭 확인하세요.</p>`;
    },
  };

  function val(tab, k) {
    const f = F[tab].find((x) => x[0] === k), raw = N(hs()[tab][k]);
    if (!isNum(raw)) return null;
    return f && UNITV[f[2]] ? raw * UNITV[f[2]] : raw;
  }
  const need = (list) => `<h3>결과</h3><p class="muted">${esc(list.join(', '))}을(를) 넣으면 바로 계산돼요.</p>`;
  function out(tab) { return ({ cmp: outCmp, buy: outBuy, conv: outConv, fee: outFee, safe: outSafe })[tab](); }

  /* 전세·월세·매매 한 달 비용 — 원금 상환은 저축이므로 빼고, 이자·포기한 예금이자·세금·복비만 비용으로 */
  function outCmp() {
    const g = (k) => val('cmp', k), sv = (g('save') || 0) / 100, yrs = g('years') > 0 ? g('years') : 2, mo = yrs * 12;
    const cash = g('cash'), auto = isNum(cash);
    const rows = [], miss = [], warn = [];
    // 대출: 직접 넣은 값이 있으면 그 값, 없고 "내 돈"이 있으면 필요한 만큼 자동
    const loanFor = (need, typed) => (isNum(typed) ? Math.min(typed, need) : auto ? Math.max(0, need - cash) : 0);
    if (isNum(g('jDep'))) {
      const D = g('jDep'), fee = brokerFee('jeonse', { dep: D }).fee * Math.ceil(yrs / 2), loan = loanFor(D, g('jLoan')), own = D - loan;
      if (loan > 0 && !isNum(g('jRate'))) miss.push('전세대출 금리');
      else {
        if (loan > D * 0.8) warn.push(`전세는 보증금의 ${pct((loan / D) * 100, 0)}를 빌려야 해요 — 전세대출은 보통 보증금의 일부까지만 나와요`);
        rows.push({ k: '전세', loan, own, it: [['대출 이자', (loan * (g('jRate') || 0)) / 100 / 12], ['못 받는 예금이자', (own * sv) / 12], ['복비(2년마다)', fee / mo]], note: `보증금 ${eok(D)} = 내 돈 ${eok(own)} + 대출 ${eok(loan)}` });
      }
    }
    if (isNum(g('wRent'))) {
      const dep = g('wDep') || 0, fee = brokerFee('wolse', { dep, rent: g('wRent') }).fee * Math.ceil(yrs / 2);
      if (auto && dep > cash) warn.push(`월세 보증금이 내 돈보다 ${eok(dep - cash)} 많아요`);
      rows.push({ k: '월세', loan: 0, own: dep, it: [['월세', g('wRent')], ['못 받는 예금이자', (dep * sv) / 12], ['복비(2년마다)', fee / mo]], note: `보증금 ${eok(dep)} · 월세 ${man(g('wRent'))}` });
    }
    let buy = null;
    if (isNum(g('bPrice'))) {
      const P = g('bPrice'), tx = acqTax(P, false, false), fee = brokerFee('sale', { price: P }).fee, need = P + tx.total + fee;
      const loan = isNum(g('bLoan')) ? Math.min(g('bLoan'), P) : auto ? Math.min(P, Math.max(0, need - cash)) : 0, own = need - loan;
      if (loan > 0 && !isNum(g('bRate'))) miss.push('주택담보대출 금리');
      else {
        if (auto && own > cash + 1) warn.push(`매매는 세금·복비까지 내 돈이 ${eok(own - cash)} 더 필요해요`);
        if (loan > 0) warn.push(`매매는 집값의 ${pct((loan / P) * 100, 0)}를 빌려야 해요 — 실제 대출 한도는 소득·LTV·DSR 규제에 따라 달라요`);
        const it = [['대출 이자', (loan * (g('bRate') || 0)) / 100 / 12], ['못 받는 예금이자', (own * sv) / 12], ['재산세·수리비 등', (g('bHold') || 0) / 12], ['취득세·복비 나눠서', (tx.total + fee) / mo]];
        const base = it.reduce((a, x) => a + x[1], 0);
        if (g('bGrow')) it.push(['집값 오르는 몫(−)', -(P * g('bGrow')) / 100 / 12]);
        buy = { k: '매매', loan, own, it, base, P, note: `집값 ${eok(P)} + 세금·복비 = 내 돈 ${eok(own)} + 대출 ${eok(loan)}` };
        rows.push(buy);
      }
    }
    if (miss.length) return need(miss);
    if (!rows.length) return need(['전세 보증금, 월세, 집값 중 하나 이상']);
    rows.forEach((r) => { r.sum = r.it.reduce((a, x) => a + x[1], 0); r.left = auto ? cash - r.own : null; });
    const best = rows.length > 1 ? rows.reduce((a, b) => (b.sum < a.sum ? b : a)) : null;
    const others = best ? rows.filter((r) => r !== best) : [];
    const who = auto ? `내 돈 ${eok(cash)} 기준: ` : '';
    const head = best ? light('pos', `${who}${best.k}가 가장 적게 들어요 (한 달 ${man(best.sum)})`, others.map((r) => `${r.k}보다 한 달 ${man(r.sum - best.sum)} 덜 듦 (${yrs}년이면 약 ${eok((r.sum - best.sum) * mo)})`).join(' · ')) : light('mid', `${who}${rows[0].k}: 한 달 ${man(rows[0].sum)}`, '다른 방식도 넣으면 비교해 드려요');
    // 매매가 나아지려면 집값이 매년 몇 % 올라야 하나 (손익분기 상승률)
    let be = '';
    const rent = rows.filter((r) => r !== buy);
    if (buy && rent.length) {
      const alt = rent.reduce((a, b) => (b.sum < a.sum ? b : a)), gStar = ((buy.base - alt.sum) * 12 / buy.P) * 100;
      be = `<div class="hm-be"><b>🏠 매매 vs ${alt.k}</b> ${gStar <= 0 ? `집값이 안 올라도 매매가 ${alt.k}보다 한 달 ${man(alt.sum - buy.base)} 덜 들어요.` : `집값이 <b>매년 ${pct(gStar, 1)}</b> 넘게 오르면 매매가 ${alt.k}보다 나아요. 그보다 덜 오르거나 내리면 ${alt.k}가 나아요.`}</div>`;
    }
    return `<h3>결과</h3>${head}${be}
      <div class="hm-cmp">${rows.map((r) => `<div class="hm-c${best && r === best ? ' best' : ''}"><span>${r.k}${best && r === best ? ' <em>가장 적게 듦</em>' : ''}</span><b>${man(r.sum)}<small>/월</small></b><small class="muted">${r.note}</small>
        ${auto ? `<small class="${r.left < 0 ? 'neg' : 'muted'}">${r.left >= 0 ? `남는 내 돈 ${eok(r.left)} (예금)` : `내 돈 ${eok(-r.left)} 부족`}</small>` : ''}
        <ul>${r.it.map(([l, x]) => `<li><span>${l}</span><b>${man(x)}</b></li>`).join('')}</ul></div>`).join('')}</div>
      ${warn.length ? `<ul class="hm-warn">${warn.map((w) => `<li>⚠ ${w}</li>`).join('')}</ul>` : ''}
      <p class="muted xs">${auto ? '"내 돈"을 넣으면 모자란 만큼 대출받는다고 보고 자동 계산해요(대출 칸에 직접 넣으면 그 값 우선). 남는 돈은 예금에 둔다고 봐서 비용에 넣지 않았어요. ' : ''}대출 원금을 갚는 돈은 결국 내 재산(저축)이라 비용에서 뺐어요. "못 받는 예금이자"는 보증금·집값에 묶인 내 돈을 예금했다면 받았을 이자예요(예금 금리를 비우면 0). 매매는 1주택 일반세율 취득세와 법정 최대 복비를 넣었고, 집값이 내려가면 손해가 커질 수 있어요. 전세는 보증금을 돌려받지 못할 위험이 있으니 "전세 안전 점검"도 해 보세요.</p>`;
  }

  function outBuy() {
    const H = hs().buy, P = val('buy', 'price');
    if (!isNum(P)) return need(['집값']);
    const loan = Math.min(val('buy', 'loan') || 0, P), etc = val('buy', 'etc') || 0;
    const tx = acqTax(P, H.big === 'y', H.first === 'y'), bf = brokerFee('sale', { price: P }), fee = bf.fee * (H.vat === 'y' ? 1.1 : 1);
    const cash = P - loan + tx.total + fee + etc;
    const noFirst = H.first === 'y' && P > HR.firstHomeMax;
    return `<h3>결과</h3>${light('mid', `필요한 현금 약 ${eok(cash)}`, `집값 ${eok(P)} − 대출 ${eok(loan)} + 세금·복비·기타 ${man(tx.total + fee + etc)}`)}
      <div class="ez-big3"><div><span>취득세 합계</span><b>${man(tx.total)}</b><small>취득세 ${pct(tx.rate, 2)} + 지방교육세${H.big === 'y' ? ' + 농특세' : ''}</small></div>
        <div><span>복비(최대)</span><b>${man(fee)}</b><small>${pct(bf.rate)}${H.vat === 'y' ? ' + 부가세' : ''} · 협의로 낮출 수 있어요</small></div>
        <div><span>내 손에서 나가는 돈</span><b>${eok(cash)}</b><small>잔금일까지 준비</small></div></div>
      <div class="tbl-wrap"><table class="tbl sm"><tbody>
        <tr><td>취득세 (${pct(tx.rate, 4)})</td><td class="r">${won(tx.tax + tx.cut)}</td></tr>
        ${tx.cut ? `<tr><td>생애최초 감면</td><td class="r pos">−${won(tx.cut)}</td></tr>` : ''}
        <tr><td>지방교육세 (취득세율의 1/10)</td><td class="r">${won(tx.edu)}</td></tr>
        <tr><td>농어촌특별세 ${H.big === 'y' ? '(85㎡ 초과 0.2%)' : '(85㎡ 이하 비과세)'}</td><td class="r">${won(tx.farm)}</td></tr>
        <tr><td>중개보수 상한${H.vat === 'y' ? ' (부가세 포함)' : ''}</td><td class="r">${won(fee)}</td></tr>
        <tr><td>법무사·이사비 등</td><td class="r">${won(etc)}</td></tr>
        <tr class="sum"><td>세금·비용 합계</td><td class="r"><b>${won(tx.total + fee + etc)}</b></td></tr></tbody></table></div>
      ${noFirst ? '<p class="warn sm">12억원을 넘는 집은 생애최초 감면 대상이 아니라 감면을 빼고 계산했어요.</p>' : ''}
      <p class="muted xs">취득세율: 6억 이하 1%, 6억 초과~9억 이하 (집값×2÷3억−3)%, 9억 초과 3%. 집이 2채 이상이 되거나 조정대상지역 등은 중과세(최대 12%)라 이 계산과 달라요. 생애최초 감면은 12억 이하·본인과 배우자 무주택 등 조건이 있고, 3개월 안에 들어가 살지 않으면 추징될 수 있어요. 이 계산은 감면을 취득세 본세에만 반영한 단순 계산이에요. 적용 기한은 위택스·구청에서 확인하세요.</p>`;
  }

  function outConv() {
    const dep = val('conv', 'dep'), nd = val('conv', 'newDep'), rent = val('conv', 'rent') || 0;
    const base = isNum(val('conv', 'base')) ? val('conv', 'base') : HR.baseRate, mkt = val('conv', 'mkt');
    if (!isNum(dep) || !isNum(nd)) return need([!isNum(dep) && '지금 보증금', !isNum(nd) && '바꿀 보증금'].filter(Boolean));
    const cap = Math.min(HR.convCap, base + HR.convAdd), diff = dep - nd;
    if (Math.abs(diff) < 1) return need(['지금과 다른 "바꿀 보증금"']);
    const per = (r) => (Math.abs(diff) * r) / 100 / 12;
    const up = diff > 0;
    const lines = [[`법정 최대 (연 ${pct(cap, 2)})`, per(cap)]];
    if (isNum(mkt)) lines.push([`동네 전환율 (연 ${pct(mkt, 2)})`, per(mkt)]);
    return `<h3>결과</h3>${up
      ? light('mid', `월세가 최대 ${man(per(cap))} 늘어나요`, `보증금 ${eok(diff)}을 월세로 바꾸면 → 새 월세 최대 ${man(rent + per(cap))}`)
      : light('pos', `월세를 약 ${man(per(cap))} 줄일 수 있어요`, `보증금을 ${eok(-diff)} 더 내면 → 새 월세 약 ${man(Math.max(0, rent - per(cap)))} (같은 비율 기준, 협의 사항)`)}
      <div class="ez-big3">${lines.map(([l, x]) => `<div><span>${l}</span><b>${up ? '+' : '−'}${man(x)}</b><small>한 달 월세 ${up ? '증가' : '감소'}</small></div>`).join('')}
        <div><span>바꾼 뒤 월세</span><b>${man(up ? rent + per(cap) : Math.max(0, rent - per(cap)))}</b><small>법정 최대 비율 기준</small></div></div>
      <div class="qk-formula">월세 ${up ? '증가' : '감소'} = 바뀌는 보증금 <b>${eok(Math.abs(diff))}</b> × 연 <b>${pct(cap, 2)}</b> ÷ 12 = <b>${man(per(cap))}</b><br>
        법정 전환율 상한 = min(연 ${HR.convCap}%, 기준금리 ${pct(base, 2)} + ${HR.convAdd}%p) = <b>${pct(cap, 2)}</b></div>
      <p class="muted xs">주택임대차보호법상 상한은 계약 기간 중이나 갱신 때 보증금을 월세로 바꾸는 경우에 적용돼요. 새로 계약할 때는 집주인과 자유롭게 정할 수 있어요. 기준금리가 바뀌면 상한도 바뀌니 위 칸에 최신 기준금리를 넣으세요(지금 ${HR.baseRate}%, ${HR.baseRateDate} 결정).</p>`;
  }

  function outFee() {
    const H = hs().fee, kind = H.kind || 'sale', a = val('fee', 'price'), rent = val('fee', 'rent');
    if (!isNum(a) && !(kind === 'wolse' && isNum(rent))) return need(['거래 금액']);
    if (kind === 'wolse' && !isNum(rent)) return need(['월세']);
    const r = brokerFee(kind, { price: a, dep: a || 0, rent });
    if (!r) return need(['0보다 큰 거래 금액']);
    const vat = H.vat === 'y', fee = r.fee * (vat ? 1.1 : 1);
    const tb = kind === 'sale' ? HR.feeSale : HR.feeLease;
    let lo = 0;
    const tbl = tb.map(([up, rt, cp]) => { const row = `<tr class="${r.base >= lo && r.base < up ? 'on' : ''}"><td>${lo ? eok(lo) + ' 이상 ' : ''}${up === Infinity ? '' : eok(up) + ' 미만'}</td><td class="r">${rt}%</td><td class="r">${cp ? man(cp) : '없음'}</td></tr>`; lo = up; return row; }).join('');
    return `<h3>결과</h3>${light('mid', `복비 최대 ${man(fee)}`, `${{ sale: '매매', jeonse: '전세', wolse: '월세' }[kind]} · 거래금액 ${eok(r.base)} × ${r.rate}%${r.capped ? ` → 한도 ${man(r.cap)} 적용` : ''}${vat ? ' + 부가세 10%' : ''}`)}
      ${kind === 'wolse' ? `<div class="qk-formula">월세 거래금액 = 보증금 + 월세 × ${(a || 0) + rent * 100 < 5e7 ? '70 (100배로 계산한 값이 5천만원 미만이라)' : '100'} = <b>${eok(r.base)}</b></div>` : ''}
      <div class="tbl-wrap"><table class="tbl sm hm-rate"><thead><tr><th>거래금액</th><th class="r">최대 요율</th><th class="r">한도액</th></tr></thead><tbody>${tbl}</tbody></table></div>
      <p class="muted xs">법이 정한 "최대" 금액이에요. 실제 복비는 이 안에서 중개사와 협의해서 정하니, 계약 전에 미리 금액을 정해 두세요. 주택 기준이며 오피스텔·상가는 요율이 달라요.</p>`;
  }

  function outSafe() {
    const H = hs().safe, P = val('safe', 'price'), dep = val('safe', 'dep'), sen = val('safe', 'senior') || 0, off = val('safe', 'official');
    if (!isNum(P) || !isNum(dep)) return need([!isNum(P) && '집 시세', !isNum(dep) && '내 전세 보증금'].filter(Boolean));
    const ratio = ((dep + sen) / P) * 100, cushion = 100 - ratio;
    const lv = ratio >= 80 ? 'neg' : ratio >= 70 ? 'warn' : 'pos';
    const reg = H.region || '수도권', capDep = HR.hugDepCap[reg];
    const ok = (b) => (b === null ? '<i class="hm-q">?</i>' : b ? '<i class="hm-y">✓</i>' : '<i class="hm-n">✕</i>');
    const hug = [
      [`보증금 ${eok(capDep)} 이하 (${reg})`, dep <= capDep],
      [`보증금 + 선순위 대출 ≤ 주택가격의 ${HR.hugSenior}%`, dep + sen <= (P * HR.hugSenior) / 100],
      [`보증금 ≤ 공시가격의 ${HR.hugOfficial}%${isNum(off) ? ` (${eok((off * HR.hugOfficial) / 100)})` : ' — 공시가격을 넣으면 확인해요'}`, isNum(off) ? dep <= (off * HR.hugOfficial) / 100 : null],
    ];
    return `<h3>결과</h3>${light(lv, `전세가율 ${pct(ratio)} — ${lv === 'neg' ? '위험해요' : lv === 'warn' ? '주의가 필요해요' : '비교적 안전한 편이에요'}`,
      cushion > 0 ? `집값이 ${pct(cushion)} 넘게 떨어지면 경매로 팔려도 보증금을 다 못 돌려받을 수 있어요` : '지금 시세로도 보증금과 대출을 다 갚을 수 없어요 — 계약을 다시 생각해 보세요')}
      <div class="ez-big3"><div><span>전세가율</span><b>${pct(ratio)}</b><small>(보증금+집 대출) ÷ 시세</small></div>
        <div><span>버틸 수 있는 집값 하락</span><b>${cushion > 0 ? pct(cushion) : '없음'}</b><small>이보다 떨어지면 위험</small></div>
        <div><span>집에 걸린 대출</span><b>${eok(sen)}</b><small>등기부 을구 채권최고액</small></div></div>
      <h4 class="hm-h4">전세보증보험(HUG) 주요 조건</h4><ul class="hm-list">${hug.map(([t, b]) => `<li>${ok(b)}<span>${t}</span></li>`).join('')}</ul>
      <p class="muted xs">전세가율 70% 미만 초록 · 70~80% 노랑 · 80% 이상 빨강은 이 앱의 참고 기준이에요. 경매로 팔리면 보통 시세보다 낮게 팔리고, 밀린 세금이 먼저 나갈 수 있어요. HUG 조건은 ${HR.asOf} 기준 주요 항목만 넣었고(주택가격 산정 방식·계약 기간 등 다른 조건도 있어요), 자주 바뀌니 가입 전 HUG·은행에서 꼭 확인하세요.</p>`;
  }
  function checklist() {
    const L = [
      ['등기부등본 떼보기', '계약 전·잔금 전 두 번. 집주인 이름이 계약하는 사람과 같은지, 을구에 근저당(대출)이 얼마인지 확인'],
      ['건축물대장 확인', '"위반건축물"이면 전세대출·보증보험이 안 될 수 있어요. 주택 용도인지도 확인'],
      ['집주인 세금 체납 확인', '계약 후 집주인 동의 없이도 세무서·주민센터에서 미납 국세·지방세 열람 가능'],
      ['전입신고 + 확정일자', '이사 당일 바로. 다음 날 0시부터 대항력이 생겨요'],
      ['전세보증보험 가입', '계약 기간 절반이 지나기 전에 신청'],
      ['계약서 특약', '"잔금일 다음 날까지 근저당 추가 설정 금지" 같은 특약을 넣어 두기'],
    ];
    return `<section class="ez-card"><h3>계약 전 꼭 할 일 체크리스트</h3><ul class="hm-check">${L.map(([t, d], i) => `<li><label><input type="checkbox" data-hc="${i}"${(hs().chk || {})[i] ? ' checked' : ''}><span><b>${t}</b><small>${d}</small></span></label></li>`).join('')}</ul></section>`;
  }

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.hk) return;
    const H = hs(), f = F[H.tab].find((x) => x[0] === t.dataset.hk);
    H[H.tab][t.dataset.hk] = f && UNITV[f[2]] ? App.parseKo(t.value, f[2]) : t.value.trim();
    App.save();
    const o = document.getElementById('hm-out'); if (o) o.innerHTML = out(H.tab);
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.dataset || t.dataset.hc === undefined) return;
    const H = hs(); H.chk = H.chk || {}; H.chk[t.dataset.hc] = t.checked; App.save();
  });
  Object.assign(App.acts, {
    'hm-tab': (el) => { hs().tab = el.dataset.t; App.save(); App.render(); },
    'hm-set': (el) => { const H = hs(); H[H.tab][el.dataset.k] = el.dataset.v; App.save(); App.render(); },
    'hm-clear': () => { const H = hs(); H[H.tab] = {}; App.save(); App.render(); },
    'hm-example': () => { const H = hs(); H[H.tab] = Object.assign({}, EX[H.tab]); App.save(); App.render(); App.toast('예시 숫자(가상)로 채웠어요. 내 숫자로 바꿔 보세요'); },
  });
})();
