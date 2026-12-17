/* REALTY VAULT PRO — 내 돈으로 뭐 할까: 가진 돈 ○억으로 예금·리츠·임대 투자·개발사업 중 어디가 나은지 한 화면 비교
 * 원칙: 수익률은 사용자가 넣은 값 또는 앱 안 프로젝트의 엔진 계산값만 사용(시장 수익률을 지어내지 않음). */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, h = App.h;
  const isNum = R.isNum, N = R.N, V = App.views;
  const nf = (v, d) => App.numFmt(v, d);
  const eok = (v) => (isNum(v) ? nf(v / 1e8, Math.abs(v) < 1e9 ? 2 : 1) + '억원' : '—');
  const man = (v) => (isNum(v) ? nf(v / 1e4, 0) + '만원' : '—');
  const pct = (v, d) => (isNum(v) ? nf(v, d === undefined ? 1 : d) + '%' : '—');
  const light = (lv, t, s) => `<div class="ez-verdict ${lv}"><span class="ez-lamp"></span><div><b>${t}</b><p>${s}</p></div></div>`;
  const RISK = { 1: ['낮음', 'pos'], 2: ['중간', 'warn'], 3: ['높음', 'neg'] };

  const ms = () => { const m = (S.data.settings.myMoney = S.data.settings.myMoney || {}); m.custom = m.custom || []; m.off = m.off || {}; return m; };
  const amt = (v) => { const x = N(v); return isNum(x) ? x * 1e8 : null; };

  /** 비교할 선택지 목록: 예금 · 상장 리츠(입력값) · 내 프로젝트(엔진 계산) · 직접 추가 */
  function options() {
    const M = ms(), out = [], today = new Date().toISOString().slice(0, 10);
    if (isNum(N(M.dep))) out.push({ id: 'dep', icon: '🏦', name: '예금·적금', ret: N(M.dep), need: 0, risk: 1, src: '입력한 예금 금리', liq: '언제든 찾을 수 있음 (중도해지 시 이자 감소)', how: '예금자보호 한도 안에서 원금 보장' });
    if (isNum(N(M.reit))) out.push({ id: 'reit', icon: '📈', name: '상장 리츠 (주식처럼 사는 부동산)', ret: N(M.reit), need: 0, risk: 2, src: '입력한 예상 배당수익률', liq: '주식시장에서 매일 사고팔 수 있음', how: '소액 가능 · 주가가 오르내려 원금 손실 가능' });
    S.data.projects.forEach((p) => {
      let res; try { res = R.analyze(p, today); } catch (e) { return; }
      const tag = p.sample ? ' (샘플·가상)' : '', pname = p.name.replace(/^\[샘플\]\s*/, '');
      if (res.dev && res.dev.ok) {
        const need = N(res.dev.r.equity) + Math.max(0, res.dev.sim.shortfall || 0), irr = res.dev.m.eqIrrDev.v;
        const yrs = res.dev.r.totalMonths / 12, ret = isNum(irr) ? irr : isNum(res.dev.m.roeDev.v) && yrs > 0 ? res.dev.m.roeDev.v / yrs : null;
        out.push({ id: p.id, pid: p.id, icon: '🏗', name: pname + tag, ret, need, risk: 3, src: isNum(irr) ? '이 앱의 개발사업 계산 (내 돈 기준 연 IRR, 세전)' : '이익 ÷ 내 돈 ÷ 사업 기간', liq: `약 ${nf(yrs, 1)}년 묶임 · 중간에 빼기 어려움`, how: '분양이 안 되거나 공사비가 오르면 손실 가능' });
      } else if (res.inv && res.inv.ok) {
        const need = res.inv.m.equity.v;
        out.push({ id: p.id, pid: p.id, icon: '🏢', name: pname + tag, ret: res.inv.m.irrL.v, need, risk: 2, src: '이 앱의 임대 투자 계산 (내 돈 기준 연 IRR, 세전, 매각 포함)', liq: `약 ${res.inv.r.hold}년 보유 후 매각 · 바로 팔기 어려움`, how: '공실·금리·매각 가격에 따라 달라짐' });
      } else if (res.reit && isNum(res.reit.m.divYield && res.reit.m.divYield.v)) {
        out.push({ id: p.id, pid: p.id, icon: '◈', name: pname + tag, ret: res.reit.m.divYield.v, need: 0, risk: 2, src: '이 앱의 리츠 계산 (배당수익률, 주가 변동 제외)', liq: '상장이면 매일 거래 · 비상장은 만기까지 묶임', how: '주가·배당이 바뀔 수 있음' });
      }
    });
    M.custom.forEach((c, i) => { if (c.name && isNum(N(c.ret))) out.push({ id: 'c' + i, ci: i, icon: '✚', name: c.name, ret: N(c.ret), need: amt(c.need) || 0, risk: +c.risk || 2, src: '직접 입력', liq: c.liq || '—', how: '' }); });
    return out.filter((o) => !M.off[o.id]);
  }

  function evaluate() {
    const M = ms(), cash = amt(M.cash), dep = N(M.dep) || 0, yrs = N(M.years) > 0 ? N(M.years) : null;
    const opts = options().map((o) => {
      const fits = !o.need || o.need <= cash;
      const put = o.need ? Math.min(o.need, cash) : cash, rest = cash - put;
      // 내 돈 전체 기준: 넣은 돈은 그 수익률, 남는 돈은 예금 금리
      const blend = fits && isNum(o.ret) ? ((put * o.ret + rest * (o.id === 'dep' ? o.ret : dep)) / cash) : null;
      return Object.assign(o, { fits, put, rest, blend, yearly: isNum(blend) ? (cash * blend) / 100 : null, total: isNum(blend) && yrs ? cash * (Math.pow(1 + blend / 100, yrs) - 1) : null, short: fits ? 0 : o.need - cash });
    });
    return { cash, dep, yrs, opts };
  }

  V.money = {
    render() {
      const M = ms(), all = options.call(null);
      const f = (k, l, u, ph) => `<label class="ez-in"><span class="ez-l">${l}</span><span class="ez-box"><input data-mk="${k}" type="text" inputmode="decimal" value="${esc(M[k] ?? '')}" placeholder="${ph}"><em>${u}</em></span></label>`;
      const offList = Object.keys(M.off).filter((k) => M.off[k]);
      const cust = M.custom.map((c, i) => `<div class="mn-cust"><input data-mc="${i}" data-f="name" type="text" value="${esc(c.name || '')}" placeholder="이름 (예: 공모 리츠 A)"><span class="ez-box"><input data-mc="${i}" data-f="need" type="text" inputmode="decimal" value="${esc(c.need ?? '')}" placeholder="최소 금액"><em>억원</em></span><span class="ez-box"><input data-mc="${i}" data-f="ret" type="text" inputmode="decimal" value="${esc(c.ret ?? '')}" placeholder="연 수익률"><em>%</em></span>
        <select data-mc="${i}" data-f="risk" aria-label="위험">${[1, 2, 3].map((r) => `<option value="${r}"${(+c.risk || 2) === r ? ' selected' : ''}>위험 ${RISK[r][0]}</option>`).join('')}</select><button type="button" class="ic" data-act="mn-del" data-i="${i}" aria-label="삭제">✕</button></div>`).join('');
      return `<div class="page-h"><h1>💰 내 돈으로 뭐 할까</h1><p class="muted">가진 돈을 넣으면 예금·리츠·임대 투자·개발사업 중 어디에 넣을 때 얼마가 남는지 나란히 비교해요.</p></div>
        <div class="qk-grid"><section class="ez-card"><h3>1. 내 돈</h3><div class="qk-in">${f('cash', '넣을 수 있는 돈', '억원', '예: 5')}${f('years', '생각하는 기간 (선택)', '년', '예: 5')}</div>
          <h3>2. 비교할 곳의 수익률</h3><div class="qk-in">${f('dep', '예금 금리', '%', '은행 금리')}${f('reit', '상장 리츠 예상 배당수익률 (선택)', '%', '증권사 앱에서 확인')}</div>
          <p class="muted xs">수익률은 직접 확인한 숫자를 넣으세요. 이 앱은 시장 수익률을 지어내지 않아요.</p>
          <h3>3. 내 프로젝트 · 직접 추가</h3>
          <p class="muted sm">앱에 만든 개발사업·임대 투자·리츠 프로젝트는 자동으로 비교에 들어가요 (지금 ${S.data.projects.length}개).</p>
          <div class="row-btns">${h.btn('🏗 개발사업 계산하러 가기', 'easy-start', 'data-kind="개발"', 'ghost sm')}${h.btn('🏢 임대 투자 계산하러 가기', 'easy-start', 'data-kind="투자"', 'ghost sm')}</div>
          ${cust}<div class="row-btns">${h.btn('+ 다른 투자처 직접 추가', 'mn-add', '', 'ghost sm')}${offList.length ? h.btn(`숨긴 항목 ${offList.length}개 다시 보기`, 'mn-showall', '', 'ghost sm') : ''}</div>
          <div class="row-btns">${h.btn('예시로 채워보기', 'mn-example', '', 'ghost sm')}${h.btn('모두 지우기', 'mn-clear', '', 'ghost sm')}</div>
          <p class="muted xs">금액은 "5억", "3억 5천"처럼 써도 돼요.</p></section>
          <section class="ez-card qk-res" id="mn-out">${out()}</section></div>`;
    },
  };

  function out() {
    const E = evaluate();
    if (!isNum(E.cash) || E.cash <= 0) return '<h3>결과</h3><p class="muted">먼저 "넣을 수 있는 돈"을 넣어 주세요.</p>';
    if (!E.opts.length) return '<h3>결과</h3><p class="muted">예금 금리나 리츠 배당수익률을 넣거나, 개발사업·임대 투자 프로젝트를 만들면 비교해 드려요.</p>';
    const ok = E.opts.filter((o) => o.fits && isNum(o.blend)).sort((a, b) => b.blend - a.blend);
    const no = E.opts.filter((o) => !o.fits || !isNum(o.blend));
    const top = ok[0], safe = ok.filter((o) => o.risk === 1)[0], mid = ok.filter((o) => o.risk <= 2)[0];
    let head;
    if (!top) head = light('warn', '내 돈만으로 할 수 있는 선택지가 없어요', '아래에서 얼마가 모자란지 확인하세요');
    else {
      const sub = [];
      if (top.risk > 1 && safe) sub.push(`안전하게는 ${safe.name} 연 ${pct(safe.blend, 2)}`);
      if (top.risk === 3 && mid && mid !== top && mid !== safe) sub.push(`위험 중간까지는 ${mid.name} 연 ${pct(mid.blend, 2)}`);
      sub.push(`위험: ${RISK[top.risk][0]}`);
      head = light(top.risk === 3 ? 'warn' : 'pos', `수익만 보면 ${esc(top.name)} — 내 돈 전체 기준 연 ${pct(top.blend, 2)}`, esc(sub.join(' · ')));
    }
    const maxY = Math.max(1, ...ok.map((o) => Math.abs(o.yearly)));
    const card = (o, i) => `<div class="mn-row${i === 0 ? ' best' : ''}">
        <div class="mn-h"><span class="mn-rank">${i + 1}</span><b>${o.icon} ${esc(o.name)}</b><span class="tag ${RISK[o.risk][1]}">위험 ${RISK[o.risk][0]}</span>${o.pid ? `<a href="#/p/${o.pid}/easy" class="sm">보기</a>` : ''}<button type="button" class="ic sm" data-act="mn-off" data-id="${o.id}" title="비교에서 빼기" aria-label="비교에서 빼기">✕</button></div>
        <div class="mn-bar"><i style="width:${Math.max(2, (Math.abs(o.yearly) / maxY) * 100)}%" class="${o.yearly < 0 ? 'neg' : ''}"></i></div>
        <div class="mn-nums"><span>1년에 약 <b>${man(o.yearly)}</b></span><span>내 돈 전체 기준 <b>연 ${pct(o.blend, 2)}</b></span>${isNum(o.total) ? `<span>${nf(E.yrs, 0)}년이면 약 <b>${eok(o.total)}</b></span>` : ''}</div>
        <small class="muted">${o.need ? `여기에 ${eok(o.put)} (연 ${pct(o.ret, 2)})${o.rest > 0 ? ` + 남는 ${eok(o.rest)}은 예금(연 ${pct(E.dep, 2)})` : ''}` : `전액 연 ${pct(o.ret, 2)}`} · ${esc(o.liq)}${o.how ? ' · ' + esc(o.how) : ''}<br>근거: ${esc(o.src)}</small></div>`;
    return `<h3>결과 (내 돈 ${eok(E.cash)})</h3>${head}
      <div class="mn-list">${ok.map(card).join('')}</div>
      ${no.length ? `<h4 class="hm-h4">내 돈만으로는 어려워요</h4><ul class="mn-no">${no.map((o) => `<li><b>${o.icon} ${esc(o.name)}</b> ${o.fits ? '— 수익률을 계산할 수 없어요(입력 부족)' : `— 내 돈이 ${eok(o.short)} 모자라요 (필요 ${eok(o.need)})`}${o.pid ? ` <a href="#/p/${o.pid}/easy">보기</a>` : ''}</li>`).join('')}</ul>` : ''}
      <p class="muted xs">순위는 수익률만 본 거예요. 위험(원금 손실 가능성)과 돈이 묶이는 기간이 서로 달라서 수익률이 높을수록 좋은 게 아니에요. 개발·임대 투자 수익률은 세전 IRR이고, 남는 돈은 예금 금리로 굴린다고 계산한 대략값이에요. 투자 권유가 아니며, 실제 결정 전에는 전문가 상담을 권해요.</p>`;
  }

  const refresh = () => { const o = document.getElementById('mn-out'); if (o) o.innerHTML = out(); };
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.mk) { ms()[t.dataset.mk] = ['cash'].includes(t.dataset.mk) ? App.parseKo(t.value, '억원') : t.value.trim(); App.save(); refresh(); }
    else if (t.dataset && t.dataset.mc !== undefined && t.tagName !== 'SELECT') { const c = ms().custom[+t.dataset.mc]; if (c) { c[t.dataset.f] = t.dataset.f === 'need' ? App.parseKo(t.value, '억원') : t.value.trim(); App.save(); refresh(); } }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.tagName === 'SELECT' && t.dataset && t.dataset.mc !== undefined) { const c = ms().custom[+t.dataset.mc]; if (c) { c.risk = t.value; App.save(); refresh(); } }
  });
  Object.assign(App.acts, {
    'mn-add': () => { ms().custom.push({ name: '', need: '', ret: '', risk: 2 }); App.save(); App.render(); },
    'mn-del': (el) => { ms().custom.splice(+el.dataset.i, 1); App.save(); App.render(); },
    'mn-off': (el) => { ms().off[el.dataset.id] = true; App.save(); App.render(); App.toast('비교에서 뺐어요. "숨긴 항목 다시 보기"로 되돌릴 수 있어요'); },
    'mn-showall': () => { ms().off = {}; App.save(); App.render(); },
    'mn-clear': () => { S.data.settings.myMoney = {}; App.save(); App.render(); },
    'mn-example': () => {
      const M = ms(); Object.assign(M, { cash: '5', years: '5', dep: '3', reit: '6' });
      if (!S.data.projects.length && App.acts['load-samples']) App.acts['load-samples']();
      App.save(); App.render(); App.toast('예시 숫자(가상)로 채웠어요. 리츠 배당수익률 등은 직접 확인한 값으로 바꾸세요');
    },
  });
  App.moneyEval = evaluate;
})();
