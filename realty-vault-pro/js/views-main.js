/* REALTY VAULT PRO — 메인 대시보드 · 프로젝트 대시보드 · 비교 · 지표 사전 · 설정 */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, fm = App.fmt, h = App.h, F = App.F, K = App.K, CV = App.CV;
  const isNum = R.isNum, N = R.N;
  const V = App.views;
  const sumOK = (a) => a.filter(isNum).reduce((s, x) => s + x, 0);
  const moneyAxis = (v, short) => fm.won(v, true);
  App.moneyAxis = moneyAxis;
  App.lvTag = (lv) => `<span class="tag ${lv === 'high' ? 'neg' : lv === 'mid' ? 'warn' : ''}">${lv === 'high' ? '위험' : lv === 'mid' ? '주의' : '참고'}</span>`;
  App.riskList = (risks, limit) => risks.length ? `<ul class="risks">${risks.slice(0, limit || 50).map((r) => `<li>${App.lvTag(r.lv)}<span class="mod">${esc(r.mod || '')}${r.pname ? ' · ' + esc(r.pname) : ''}</span>${esc(r.msg)}</li>`).join('')}</ul>` : '<div class="muted">감지된 주요 위험요인이 없습니다 (입력된 데이터 기준).</div>';
  App.tbl = (head, rows, o) => `<div class="tbl-wrap"><table class="tbl ${o && o.cls ? o.cls : ''}"><thead><tr>${head.map((x) => `<th${/^[#>]/.test(x) ? ' class="r"' : ''}>${esc(x.replace(/^[#>]/, ''))}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="empty">데이터가 없습니다</td></tr>`}</tbody>${o && o.foot ? `<tfoot>${o.foot}</tfoot>` : ''}</table></div>`;

  /* ================= 메인 대시보드 ================= */
  V.dashboard = {
    render() {
      const ps = S.data.projects;
      const today = App.today();
      const items = ps.map((p) => { const res = R.analyze(p, today); return { p, res, s: R.summary(p, res) }; });
      const inv = sumOK(items.map((x) => x.s.invest)), val = sumOK(items.map((x) => x.s.value)), prof = sumOK(items.map((x) => x.s.profit));
      const both = items.filter((x) => isNum(x.s.invest) && isNum(x.s.profit) && x.s.invest > 0);
      const roi = both.length ? (sumOK(both.map((x) => x.s.profit)) / sumOK(both.map((x) => x.s.invest))) * 100 : null;
      const allRisks = items.flatMap((x) => x.res.risks.map((r) => Object.assign({ pname: x.p.name }, r)));
      const ord = { high: 0, mid: 1, low: 2 };
      allRisks.sort((a, b) => ord[a.lv] - ord[b.lv]);
      const used = (k) => items.filter((x) => isNum(x.s[k])).map((x) => [x.p.name + ' (' + x.s[k === 'invest' ? 'basis' : k === 'value' ? 'valueBasis' : 'profitBasis'] + ')', x.s[k], 'won']);
      const kpis = `<div class="kpis">
        ${K({ ko: '전체 프로젝트', en: 'Projects', unit: 'num', v: ps.length, f: '등록된 프로젝트 수', used: [], missing: [], def: '' }, { sub: R.STAGES.map((s) => { const n = ps.filter((p) => p.stage === s).length; return n ? `${s} ${n}` : ''; }).filter(Boolean).join(' · ') || '—' })}
        ${K({ ko: '총 투자금액', en: 'Total Investment', unit: 'won', v: items.length ? inv : null, f: 'Σ 프로젝트별 총 사업비(개발) 또는 총 투자금액(매입)', used: used('invest').map((u) => ({ label: u[0], v: u[1], unit: 'won' })), missing: [], def: '계산 가능한 프로젝트만 합산' })}
        ${K({ ko: '총 자산가치', en: 'Total Asset Value', unit: 'won', v: items.length ? val : null, f: 'Σ 가치평가(가중 종합) → 없으면 매각가·분양매출(GDV)·AM 추정가치', used: used('value').map((u) => ({ label: u[0], v: u[1], unit: 'won' })), missing: [], def: '투자검토용 추정치 — 감정평가액 아님' })}
        ${K({ ko: '예상 사업이익', en: 'Expected Profit', unit: 'won', v: items.length ? prof : null, f: 'Σ 세전 사업이익(개발) + Σ 보유기간 세전 순현금(매입, 자기자본 기준)', used: used('profit').map((u) => ({ label: u[0], v: u[1], unit: 'won' })), missing: [], def: '세전 기준', basis: '세전' }, { sign: true })}
        ${K({ ko: '투자수익률', en: 'Portfolio ROI', abbr: 'ROI', unit: 'pct', v: roi, f: 'Σ 예상 사업이익 ÷ Σ 총 투자금액 (둘 다 계산된 프로젝트만)', used: [], missing: [], def: '세전 · 총투자 기준 단순 합산 수익률', basis: '세전 · 총투자 기준' }, { sign: true })}
      </div>`;
      if (!ps.length) {
        return `<div class="page-h"><h1>메인 대시보드</h1><p class="muted">부동산 투자·개발·운용 통합 분석 플랫폼</p></div>${kpis}
        ${h.card('시작하기', `<div class="welcome"><p>프로젝트를 만들고 토지·건축 규모, 개발 사업수지, 투자분석, 금융, AM/PM, 리츠·펀드, 가치평가를 입력하면 지표가 실시간으로 계산됩니다. 모든 결과값은 클릭하면 계산 공식과 사용된 입력값을 볼 수 있습니다.</p>
        <div class="row-btns">${h.btn('+ 새 프로젝트 만들기', 'new-project', '', 'primary')}${h.btn('샘플(가상) 프로젝트 불러오기', 'load-samples', '', 'ghost')}</div>
        <p class="muted sm">샘플은 기능 시연용 가상 데이터이며 실제 시세·거래·규제 정보가 아닙니다.</p></div>`)}`;
      }
      const rows = items.map(({ p, s, res }) => `<tr data-row="${esc([p.name, p.location, p.kind, p.stage, p.dev.type].join(' ').toLowerCase())}">
        <td><a href="#/p/${p.id}/overview" class="pname">${esc(p.name)}</a><div class="muted sm">${esc(p.location || '')}</div></td>
        <td>${esc(p.kind)}${p.kind === '개발' ? `<div class="muted sm">${esc(p.dev.type || '')}</div>` : ''}</td>
        <td><div class="prog"><span style="width:${s.progress}%"></span></div><div class="sm">${esc(p.stage)} · ${s.progress}%</div></td>
        <td class="r">${fm.won(s.invest)}<div class="muted sm">${esc(s.basis)}</div></td>
        <td class="r">${fm.won(s.value)}<div class="muted sm">${esc(s.valueBasis)}</div></td>
        <td class="r ${s.profit < 0 ? 'neg' : s.profit > 0 ? 'pos' : ''}">${fm.won(s.profit)}</td>
        <td class="r ${s.roi < 0 ? 'neg' : ''}">${fm.pct(s.roi)}</td>
        <td class="r">${fm.pct(s.irr)}</td>
        <td>${res.risks.filter((r) => r.lv === 'high').length ? `<span class="tag neg">위험 ${res.risks.filter((r) => r.lv === 'high').length}</span>` : ''}${res.risks.filter((r) => r.lv === 'mid').length ? `<span class="tag warn">주의 ${res.risks.filter((r) => r.lv === 'mid').length}</span>` : ''}${!res.risks.length ? '<span class="tag pos">양호</span>' : ''}</td>
        <td class="sm muted">${new Date(p.updatedAt).toLocaleDateString('ko-KR')}</td>
        <td class="act nowrap">${h.btn('열기', 'open-project', `data-id="${p.id}"`, 'sm')}${h.btn('복제', 'dup-project', `data-id="${p.id}"`, 'sm ghost')}${h.btn('삭제', 'del-project', `data-id="${p.id}"`, 'sm danger-ghost')}</td></tr>`);
      const chartItems = items.filter((x) => isNum(x.s.invest) || isNum(x.s.profit));
      const chart = chartItems.length ? Charts.xy({ labels: chartItems.map((x) => x.p.name.replace(/^\[샘플\]\s*/, '').slice(0, 14)), series: [{ name: '총 투자금액', values: chartItems.map((x) => x.s.invest) }, { name: '자산가치', values: chartItems.map((x) => x.s.value) }, { name: '예상 이익', values: chartItems.map((x) => x.s.profit), colorFn: (v) => (v < 0 ? '#E5675C' : '#53B96A') }], fmt: moneyAxis, yLabel: S.data.settings.money, height: 280 }) : '<div class="ch-empty">계산된 프로젝트가 없습니다</div>';
      const stageItems = R.STAGES.map((s) => ({ label: s, value: ps.filter((p) => p.stage === s).length })).filter((x) => x.value);
      const log = S.data.log.slice(0, 12).map((l) => `<li><span class="muted sm">${new Date(l.t).toLocaleString('ko-KR')}</span> <b>${esc(l.action)}</b> ${l.pid && S.data.projects.some((p) => p.id === l.pid) ? `<a href="#/p/${l.pid}/${l.view && App.PVIEWS.some((v) => v[0] === l.view) ? l.view : 'overview'}">${esc(l.pname)}</a>` : esc(l.pname)} ${l.view ? `<span class="muted sm">· ${esc((App.PVIEWS.find((v) => v[0] === l.view) || [, l.view])[1])}</span>` : ''}</li>`).join('');
      return `<div class="page-h"><div><h1>메인 대시보드</h1><p class="muted">전체 프로젝트 현황 · 기준일 ${App.today()} · 모든 금액 단위 ${esc(S.data.settings.money)}</p></div>
        <div class="row-btns">${h.btn('+ 새 프로젝트', 'new-project', '', 'primary')}${h.btn('샘플 추가', 'load-samples', '', 'ghost')}</div></div>
        ${kpis}
        <div class="cols-2">${h.card('프로젝트별 투자·가치·이익', chart)}${h.card('진행 단계 분포', Charts.donut({ items: stageItems, fmt: (v) => v + '건', center: ps.length + '건', centerSub: '전체' }))}</div>
        ${h.card('프로젝트 현황', `<div class="tbl-filter"><input type="search" data-filter="#proj-tbl" placeholder="프로젝트 검색 (이름·소재지·유형·단계)"></div>${App.tbl(['프로젝트', '유형', '진행 상황', '#총 투자', '#자산가치', '#예상 이익', '#ROI', '#IRR', '위험', '수정일', ''], rows, { cls: 'hover' }).replace('<table', '<table id="proj-tbl"')}`)}
        <div class="cols-2">${h.card(`주요 위험요인 <small>${allRisks.length}건</small>`, App.riskList(allRisks, 12))}${h.card('최근 분석 기록', log ? `<ul class="log">${log}</ul>` : '<div class="muted">기록이 없습니다</div>')}</div>`;
    },
  };
  App.acts.filter = (el) => {
    const q = el.value.trim().toLowerCase();
    document.querySelectorAll(el.dataset.filter + ' tbody tr[data-row]').forEach((tr) => (tr.hidden = q && !tr.dataset.row.includes(q)));
  };

  /* ================= 프로젝트 대시보드 ================= */
  V.overview = {
    render(p, res) {
      const info = h.card('프로젝트 기본 정보', h.grid(
        F(p, 'name', '프로젝트명', 'text', { req: true }) +
        F(p, 'kind', '프로젝트 유형', 'select', { options: ['개발', '투자', '운용', '리츠·펀드'], blank: false, rr: true }) +
        F(p, 'stage', '진행 단계', 'select', { options: R.STAGES, blank: false, rr: true }) +
        F(p, 'location', '소재지', 'text', { ph: '직접 입력' }) +
        F(p, 'memo', '메모', 'text', { wide: true }), 3) + F(p, 'notes', '주요 검토 사항 (보고서에 포함)', 'textarea', { rows: 3, ph: '의사결정에 필요한 검토 사항, 확인할 사항 등을 기록' }));
      return info + `<div id="out">${this.out(p, res)}</div>` + assumePanel(p);
    },
    out(p, res) {
      const s = R.summary(p, res);
      const kp = [];
      kp.push(kpiCustom('총 투자금액', 'Total Investment', s.invest, 'won', s.basis || '개발 사업수지 또는 투자분석 입력 필요'));
      kp.push(kpiCustom('자산가치(추정)', 'Asset Value', s.value, 'won', s.valueBasis || '가치평가·투자분석 입력 필요'));
      kp.push(kpiCustom('예상 사업이익', 'Expected Profit', s.profit, 'won', s.profitBasis || '—', true));
      kp.push(kpiCustom('투자수익률', 'ROI', s.roi, 'pct', res.dev.ok ? '사업비 대비 수익률(세전)' : res.inv.ok ? '자기자본 누적 ROI(세전)' : '—', true));
      kp.push(kpiCustom('IRR', res.inv.ok ? 'Levered IRR' : 'Equity IRR', s.irr, 'pct', res.inv.ok ? '투자분석 Levered IRR' : res.dev.ok ? '개발 자기자본 IRR' : '—', true));
      const mods = [
        ['land', '토지·건축 규모', res.land.m.gfaTotal.v !== null, res.land.m.gfaTotal.missing.join(', ')],
        ['dev', '개발 사업수지', res.dev.ok, (res.dev.r.missing || []).concat(res.dev.r.errors || []).join(', ')],
        ['inv', '투자 분석', res.inv.ok, (res.inv.r.missing || []).concat(res.inv.r.errors || []).join(', ')],
        ['am', '자산관리(AM)', res.am.assets.length > 0, '자산 미등록'],
        ['pm', '임대관리(PM)', res.pm.ts.length > 0, 'Rent Roll 미입력'],
        ['fin', '금융·PF', res.fin.tr.length > 0, '대출 트랜치 미입력'],
        ['reit', '리츠·펀드', isNum(res.reit.m.nav.v) || res.fund.ok, 'NAV 또는 펀드 워터폴 입력 필요'],
        ['val', '가치평가', isNum(res.val.m.vRecon.v), '방식별 입력 필요'],
        ['market', '시장·입지', Object.values(p.market).some((x) => Array.isArray(x) && x.length), '자료 미입력'],
      ].map(([v, l, ok, why]) => `<tr><td><a href="#/p/${p.id}/${v}">${l}</a></td><td>${ok ? '<span class="tag pos">계산 완료</span>' : '<span class="tag">입력 필요</span>'}</td><td class="sm muted">${ok ? '' : esc(why || '')}</td></tr>`);
      let chart = '';
      if (res.dev.ok) {
        const rows = res.dev.sim.rows;
        chart = h.card('월별 자금수지 요약', Charts.xy({ labels: rows.map((r) => r.t + 'M'), series: [{ name: '분양수입', values: rows.map((r) => r.salesIn), color: '#53B96A' }, { name: '사업비 지출', values: rows.map((r) => -r.out), color: '#E5675C' }, { name: '대출잔액', values: rows.map((r) => r.balB + r.balP), type: 'line', axis: 2, color: '#E0A93B' }], stacked: true, fmt: moneyAxis, height: 260 }));
      } else if (res.inv.ok) {
        const ys = res.inv.model.hy;
        chart = h.card('연도별 NOI · 세전현금흐름', Charts.xy({ labels: ys.map((y) => y.y + '년차'), series: [{ name: 'NOI', values: ys.map((y) => y.noi) }, { name: 'BTCF', values: ys.map((y) => y.btcf) }], fmt: moneyAxis, height: 260 }));
      }
      return `<div class="kpis">${kp.join('')}</div><div class="cols-2">${h.card('모듈별 분석 상태', App.tbl(['모듈', '상태', '누락 항목'], mods))}${h.card('주요 위험요인', App.riskList(res.risks))}</div>${chart}`;
    },
  };
  function kpiCustom(ko, en, v, unit, sub, sign) {
    const m = { id: 'c', ko, en, abbr: '', unit, v: isNum(v) ? v : null, f: sub, used: [], missing: [], err: isNum(v) ? null : '관련 모듈 입력 필요', def: '프로젝트 요약 지표 — ' + sub, basis: '', note: '' };
    return K(m, { sign, sub });
  }
  App.kpiCustom = kpiCustom;

  function assumePanel(p) {
    const A = p.assume;
    return h.card('적용 가정값 · 세법·규제 기준 <small>프로젝트별 수정 가능</small>', `
      ${h.note('아래 값은 공개된 기본 가정값입니다. <b>황색 테두리</b>로 표시되며 수정하면 이 프로젝트에만 적용됩니다. 세율·규제는 적용 기준일을 확인하고 실제 신고·인허가 시 전문가 검토가 필요합니다.')}
      <h4>법인세 누진세율 <small>${esc(A.corpTaxBasis)} · 적용 기준일 ${esc(A.corpTaxAsOf)}</small></h4>
      ${App.Grid(p, 'assume.corpTax', [{ k: 'upTo', l: '과세표준 상한 (빈칸=초과 전 구간)', kind: 'money', w: 180 }, { k: 'rate', l: '세율', kind: 'pct', w: 90 }])}
      ${h.grid(F(p, 'assume.localTaxRate', '지방소득세 (법인세 대비)', 'pct', { assume: true, hint: esc(A.localTaxBasis) }) +
        F(p, 'assume.acqTaxRate', '취득세 등 합계(비주거용)', 'pct', { assume: true, hint: esc(A.acqTaxBasis) + ' · 기준일 ' + esc(A.acqTaxAsOf) }) +
        F(p, 'assume.payDeposit', '분양 계약금 비율', 'pct', { assume: true, hint: '계약 시 수령' }) +
        F(p, 'assume.payMiddle', '분양 중도금 비율', 'pct', { assume: true, hint: '계약 다음 달 ~ 준공 전월 균등 수령' }) +
        F(p, 'assume.payBalance', '분양 잔금 비율', 'pct', { assume: true, hint: '준공월 수령 (준공 후 계약분은 계약월 전액)' }) +
        F(p, 'assume.curve', '공사비 집행 곡선', 'select', { assume: true, options: [['linear', '균등(직선)'], ['scurve', 'S-커브']], blank: false }), 3)}
      <div class="muted sm">용도지역 법정 한도: ${esc(A.zoneBasis)} · 기준일 ${esc(A.zoneAsOf)} · 평 환산: 1평 = 400/121㎡ ≈ 3.305785㎡</div>
      <div class="row-btns">${h.btn('전역 기본 가정값으로 재설정', 'reset-assume', '', 'ghost sm')}</div>`, { cls: 'assume-card' });
  }
  App.assumePanel = assumePanel;

  /* ================= 프로젝트 비교 ================= */
  const CMP_ROWS = [
    ['유형', (p) => esc(p.kind)], ['진행 단계', (p) => esc(p.stage)], ['소재지', (p) => esc(p.location || '—')],
    ['총 투자금액', (p, r, s) => fm.won(s.invest), (p, r, s) => s.invest], ['자산가치(추정)', (p, r, s) => fm.won(s.value), (p, r, s) => s.value],
    ['예상 사업이익', (p, r, s) => fm.won(s.profit), (p, r, s) => s.profit], ['투자수익률 ROI', (p, r, s) => fm.pct(s.roi), (p, r, s) => s.roi],
    ['개발: 총 사업비 TDC', (p, r) => App.MV(r.dev.m.totalCost), (p, r) => r.dev.m.totalCost && r.dev.m.totalCost.v],
    ['개발: 총 분양매출 GDV', (p, r) => App.MV(r.dev.m.revenue), (p, r) => r.dev.m.revenue.v],
    ['개발: 매출액 대비 이익률', (p, r) => App.MV(r.dev.m.marginRev), (p, r) => r.dev.m.marginRev && r.dev.m.marginRev.v],
    ['개발: 자기자본 IRR', (p, r) => App.MV(r.dev.m.eqIrrDev), (p, r) => r.dev.m.eqIrrDev && r.dev.m.eqIrrDev.v],
    ['개발: 손익분기 분양률', (p, r) => App.MV(r.dev.m.bepRate), (p, r) => r.dev.m.bepRate && r.dev.m.bepRate.v],
    ['투자: NOI (1년차)', (p, r) => App.MV(r.inv.m.noi), (p, r) => r.inv.m.noi && r.inv.m.noi.v],
    ['투자: 매입 Cap Rate', (p, r) => App.MV(r.inv.m.capIn), (p, r) => r.inv.m.capIn && r.inv.m.capIn.v],
    ['투자: Levered IRR', (p, r) => App.MV(r.inv.m.irrL), (p, r) => r.inv.m.irrL && r.inv.m.irrL.v],
    ['투자: Unlevered IRR', (p, r) => App.MV(r.inv.m.irrU), (p, r) => r.inv.m.irrU && r.inv.m.irrU.v],
    ['투자: Equity Multiple', (p, r) => App.MV(r.inv.m.em), (p, r) => r.inv.m.em && r.inv.m.em.v],
    ['투자: NPV (Levered)', (p, r) => App.MV(r.inv.m.npvL), (p, r) => r.inv.m.npvL && r.inv.m.npvL.v],
    ['투자: Cash on Cash', (p, r) => App.MV(r.inv.m.coc), (p, r) => r.inv.m.coc && r.inv.m.coc.v],
    ['금융: LTV', (p, r) => App.MV(r.fin.m.ltv), (p, r) => r.fin.m.ltv.v], ['금융: DSCR', (p, r) => App.MV(r.fin.m.dscr), (p, r) => r.fin.m.dscr.v],
    ['가치평가: 가중 종합', (p, r) => App.MV(r.val.m.vRecon), (p, r) => r.val.m.vRecon.v],
    ['PM: 임대율', (p, r) => App.MV(r.pm.m.occ), (p, r) => r.pm.m.occ.v], ['PM: WALE', (p, r) => App.MV(r.pm.m.wale), (p, r) => r.pm.m.wale.v],
    ['위험요인(위험/주의)', (p, r) => `${r.risks.filter((x) => x.lv === 'high').length} / ${r.risks.filter((x) => x.lv === 'mid').length}`],
  ];
  App.CMP_ROWS = CMP_ROWS;
  V.compare = {
    render() {
      const ps = S.data.projects;
      if (!S.compare.length) S.compare = ps.slice(0, 3).map((p) => p.id);
      const sel = ps.filter((p) => S.compare.includes(p.id));
      const today = App.today();
      const data = sel.map((p) => { const r = R.analyze(p, today); return { p, r, s: R.summary(p, r) }; });
      const picker = ps.map((p) => `<label class="chk-pill"><input type="checkbox" data-change="cmp-pick" value="${p.id}"${S.compare.includes(p.id) ? ' checked' : ''}><span>${esc(p.name)}</span></label>`).join('') || '<span class="muted">프로젝트가 없습니다</span>';
      const head = ['지표'].concat(data.map((d) => d.p.name));
      const rows = CMP_ROWS.map(([l, f]) => `<tr><th>${esc(l)}</th>${data.map((d) => `<td class="r">${f(d.p, d.r, d.s)}</td>`).join('')}</tr>`);
      const lbl = data.map((d) => d.p.name.replace(/^\[샘플\]\s*/, '').slice(0, 14));
      const chart1 = data.length ? Charts.xy({ labels: lbl, series: [{ name: 'ROI', values: data.map((d) => d.s.roi) }, { name: 'IRR', values: data.map((d) => d.s.irr) }], fmt: (v) => fm.pct(v, true), height: 260, title: '수익률 비교 (%)' }) : '';
      const chart2 = data.length ? Charts.xy({ labels: lbl, series: [{ name: '총 투자금액', values: data.map((d) => d.s.invest) }, { name: '예상 이익', values: data.map((d) => d.s.profit) }], fmt: moneyAxis, height: 260, title: `규모 비교 (${S.data.settings.money})` }) : '';
      return `<div class="page-h"><div><h1>프로젝트 비교</h1><p class="muted">여러 프로젝트의 입력·계산 결과를 같은 기준으로 비교합니다. 값을 클릭하면 계산 근거를 볼 수 있습니다.</p></div>
        <div class="row-btns">${h.btn('엑셀로 내보내기', 'cmp-xlsx', '', 'ghost')}${h.btn('비교보고서', 'cmp-report', '', 'ghost')}</div></div>
        ${h.card('비교 대상 선택', `<div class="pills">${picker}</div>`)}
        ${data.length ? h.card('지표 비교표', `<div class="tbl-wrap"><table class="tbl cmp"><thead><tr>${head.map((x, i) => `<th class="${i ? 'r' : ''}">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`) + `<div class="cols-2">${h.card('', chart1)}${h.card('', chart2)}</div>` : h.note('비교할 프로젝트를 선택하세요.')}`;
    },
  };
  App.acts['cmp-pick'] = (el) => { if (el.checked) S.compare.push(el.value); else S.compare = S.compare.filter((x) => x !== el.value); App.render(); };
  App.acts['cmp-report'] = () => { const p = S.data.projects.find((x) => S.compare.includes(x.id)); if (!p) return App.toast('비교할 프로젝트를 선택하세요', 'err'); App.reportType = 'compare'; App.go('report', p.id); };

  /* ================= 지표 사전 ================= */
  const GROUPS = [
    ['토지·건축 규모', ['sitePy', 'landPrice', 'landPerPy', 'footLegal', 'gfaLegal', 'foot', 'gfaFar', 'gfaAbove', 'gfaBelow', 'gfaTotal', 'leasable', 'saleable', 'netArea', 'landPerGfa', 'floorsNeed']],
    ['개발 사업수지', ['landTotal', 'hard', 'soft', 'contingency', 'salesCost', 'finCost', 'totalCost', 'revenue', 'profitPre', 'tax', 'profitPost', 'marginRev', 'marginCost', 'roeDev', 'eqIrrDev', 'bepPrice', 'bepRate', 'maxLand', 'shortfall', 'peakDebt']],
    ['투자 분석', ['gpi', 'egi', 'opex', 'noi', 'capIn', 'capInAll', 'totalInv', 'equity', 'roi', 'roe', 'coc', 'cocAvg', 'npvU', 'npvL', 'irrU', 'irrL', 'em', 'payback', 'salePrice', 'netSale', 'dscr1']],
    ['금융·PF', ['ltv', 'ltc', 'dscr', 'icr', 'dy', 'totalInt', 'maxLoan', 'reqEquity']],
    ['자산관리·임대관리', ['acqCap', 'curCap', 'amValue', 'occ', 'wale', 'waleArea', 'yoc']],
    ['리츠·펀드', ['nav', 'navPs', 'pnav', 'ffo', 'affo', 'divYield', 'payout', 'debtRatio', 'portNoi', 'portYield']],
    ['가치평가', ['vCap', 'vDcf', 'vComp', 'vRecon']],
  ];
  V.glossary = {
    render() {
      const focus = (App.curHash().split('?')[1] || '').trim();
      const body = GROUPS.map(([g, ks]) => h.card(g, `<table class="tbl gl"><thead><tr><th>지표</th><th>영문 · 약어</th><th>계산 공식</th><th>정의 · 기준</th></tr></thead><tbody>${ks.filter((k) => R.DEF[k]).map((k) => { const d = R.DEF[k]; return `<tr id="gl-${k}" data-row="${esc([d.ko, d.en, d.abbr, d.f].join(' ').toLowerCase())}" class="${focus === k ? 'hl' : ''}"><td><b>${esc(d.ko)}</b></td><td>${esc(d.en || '')}${d.abbr ? ` <span class="tag">${esc(d.abbr)}</span>` : ''}</td><td><code>${esc(d.f)}</code></td><td class="sm">${esc([d.def, d.basis].filter(Boolean).join(' · '))}</td></tr>`; }).join('')}</tbody></table>`)).join('');
      return `<div class="page-h"><div><h1>지표 사전 <small>Glossary</small></h1><p class="muted">모든 재무지표의 정의·공식·계산 기준. 연간/월간, 세전/세후, 총투자/자기자본 기준을 명시합니다.</p></div></div>
        <div class="tbl-filter"><input type="search" data-filter=".gl" placeholder="지표 검색 (예: DSCR, 순영업소득)"></div>
        ${h.card('공통 계산 원칙', `<ul class="plain">
          <li><b>금액 단위</b>: 내부 계산은 원(KRW) 단위로 하고, 화면 표시는 상단 단위 선택(원·만원·백만원·억원)에 따라 변환합니다. 입력란도 선택한 단위로 입력합니다.</li>
          <li><b>면적 단위</b>: 내부는 ㎡, 1평 = 400/121㎡(≈3.305785㎡). 평당 단가는 원/평으로 저장하고 ㎡ 선택 시 원/㎡로 환산 표시합니다.</li>
          <li><b>연간·월간</b>: 임대료·관리비·기타수입은 <b>월</b> 금액으로 입력, NOI·OPEX·CAPEX는 <b>연</b> 금액. 표·카드에 기준을 표시합니다.</li>
          <li><b>세전·세후</b>: 투자분석 수익률은 모두 세전. 개발 사업수지는 세금 적용 시 세후 이익을 별도 표시합니다.</li>
          <li><b>총투자 vs 자기자본</b>: Unlevered(총투자 기준)와 Levered(자기자본 기준)를 구분합니다.</li>
          <li><b>중복 반영 방지</b>: 임대보증금은 ① 자금조달 방식(자기자본 차감·매각 시 반환, 운용수익 없음) 또는 ② 별도적립 방식(자기자본 불변, 운용수익만 수입) 중 하나로만 반영합니다. 이자는 월초 대출잔액 기준으로 한 번만 계산하며 현금흐름의 원리금상환액에만 포함됩니다.</li>
          <li><b>누락값</b>: 필수 입력이 비어 있으면 계산하지 않고 "입력 필요"로 표시합니다. 선택 입력(부대비용 등)이 비면 0으로 처리하고 그 사실을 경고로 표시합니다.</li>
          <li><b>추정치</b>: 모든 가치평가 결과는 투자검토용 추정치로, 「감정평가 및 감정평가사에 관한 법률」에 따른 공식 감정평가액이 아닙니다.</li></ul>`)}
        ${body}`;
    },
    after() { const f = (App.curHash().split('?')[1] || '').trim(); if (f) { const el = document.getElementById('gl-' + f); if (el) el.scrollIntoView({ block: 'center' }); } },
  };

  /* ================= 설정 · 백업 ================= */
  V.settings = {
    render() {
      const st = S.data.settings, A = st.assume;
      const size = new Blob([JSON.stringify(S.data)]).size;
      const sp = { id: '$settings', assume: A };
      const Fs = (path, label, kind, o) => F(sp, path, label, kind, o).replace(/data-path="assume\./g, 'data-path="$s.assume.');
      return `<div class="page-h"><div><h1>설정 · 백업</h1><p class="muted">화면 설정, 신규 프로젝트에 적용할 기본 가정값, 데이터 백업·복원</p></div></div>
        ${h.card('화면', h.grid(F({ st }, 'st.theme', '테마', 'select', { options: [['dark', '다크 모드'], ['light', '라이트 모드']], blank: false }).replace('data-path="st.theme"', 'data-path="$s.theme" data-rr="1"') +
          F({ st }, 'st.money', '금액 표시 단위', 'select', { options: Object.keys(App.MONEY), blank: false }).replace('data-path="st.money"', 'data-path="$s.money" data-rr="1"') +
          F({ st }, 'st.area', '면적 표시 단위', 'select', { options: ['㎡', '평'], blank: false }).replace('data-path="st.area"', 'data-path="$s.area" data-rr="1"'), 3))}
        ${h.card('신규 프로젝트 기본 가정값', `${h.note('여기서 바꾼 값은 <b>앞으로 만드는 프로젝트</b>에 적용됩니다. 기존 프로젝트는 각 프로젝트 대시보드 하단 "적용 가정값"에서 수정하세요.')}
          <h4>법인세 누진세율 <small>${esc(A.corpTaxBasis)}</small></h4>
          ${App.Grid(null, '$s.assume.corpTax', [{ k: 'upTo', l: '과세표준 상한 (빈칸=초과 전 구간)', kind: 'money', w: 180 }, { k: 'rate', l: '세율', kind: 'pct', w: 90 }])}
          ${h.grid(Fs('assume.corpTaxAsOf', '법인세율 적용 기준일', 'date', { assume: true }) + Fs('assume.localTaxRate', '지방소득세(법인세 대비)', 'pct', { assume: true }) + Fs('assume.acqTaxRate', '취득세 등 합계', 'pct', { assume: true }) + Fs('assume.acqTaxAsOf', '취득세율 기준일', 'date', { assume: true }) +
            Fs('assume.payDeposit', '분양 계약금', 'pct', { assume: true }) + Fs('assume.payMiddle', '분양 중도금', 'pct', { assume: true }) + Fs('assume.payBalance', '분양 잔금', 'pct', { assume: true }) +
            Fs('assume.curve', '공사비 집행 곡선', 'select', { options: [['linear', '균등'], ['scurve', 'S-커브']], blank: false, assume: true }), 4)}
          ${Fs('assume.corpTaxBasis', '법인세 근거', 'text', { assume: true, wide: true })}${Fs('assume.acqTaxBasis', '취득세 근거', 'text', { assume: true, wide: true })}
          <div class="row-btns">${h.btn('기본 가정값 초기화(앱 기본)', 'reset-global-assume', '', 'ghost sm')}</div>`)}
        ${h.card('데이터 백업 · 복원', `<p>모든 데이터는 이 브라우저(localStorage)에 자동 저장됩니다. 현재 사용량 약 ${(size / 1024).toFixed(1)}KB · 프로젝트 ${S.data.projects.length}건.</p>
          <div class="row-btns">${h.btn('전체 백업 파일 내려받기 (.json)', 'backup', '', 'primary')}
          <label class="btn ghost">백업 파일로 복원…<input type="file" accept=".json,application/json" data-change="restore" hidden></label>
          <label class="btn ghost">프로젝트 1건 가져오기…<input type="file" accept=".json,application/json" data-change="import-project" hidden></label>
          ${h.btn('샘플 프로젝트 추가', 'load-samples', '', 'ghost')}${h.btn('모든 데이터 삭제', 'reset-all', '', 'danger-ghost')}</div>
          <p class="muted sm">복원 시 "교체"(현재 데이터를 백업 내용으로 대체) 또는 "병합"(같은 ID는 백업본으로 덮어쓰고 나머지 추가) 중 선택합니다.</p>`)}
        ${h.card('정보', `<ul class="plain sm"><li>REALTY VAULT PRO · 계산 엔진 테스트: <code>node tests/engine.test.js</code> (정상·예외 사례 70건)</li>
          <li>세율·규제 적용 기준일: 법인세 ${esc(A.corpTaxAsOf)} · 취득세 ${esc(A.acqTaxAsOf)} · 용도지역 한도 ${esc(A.zoneAsOf)}</li>
          <li>본 앱의 분석 결과는 투자검토용 추정치이며 세무·법률·감정평가 자문을 대체하지 않습니다.</li></ul>`)}`;
    },
  };
  Object.assign(App.acts, {
    'reset-global-assume': () => { S.data.settings.assume = R.clone(R.DEFAULT_ASSUMPTIONS); App.save(true); App.render(); App.toast('앱 기본 가정값으로 초기화했습니다'); },
    backup: () => { App.download(`REALTY_VAULT_PRO_백업_${App.fileStamp()}.json`, JSON.stringify(Object.assign({ app: 'REALTY VAULT PRO', exportedAt: new Date().toISOString() }, S.data), null, 1)); App.log(null, '백업', 'settings'); App.save(); },
    'reset-all': () => App.confirm('모든 프로젝트와 설정을 삭제합니다. 되돌릴 수 없습니다. 먼저 백업 파일을 내려받으세요.', () => { try { localStorage.removeItem('rvp.data.v1'); } catch (e) { /* ignore */ } App.load(); S.pid = null; App.save(true); App.go('dashboard'); App.render(); }, '모두 삭제'),
    restore: (el) => readJson(el, (d) => {
      if (!d || !Array.isArray(d.projects)) return App.toast('올바른 백업 파일이 아닙니다', 'err');
      App.modal('백업 복원', `<p>백업 파일: 프로젝트 ${d.projects.length}건${d.exportedAt ? ' · 생성 ' + new Date(d.exportedAt).toLocaleString('ko-KR') : ''}</p><p>복원 방식을 선택하세요.</p>`,
        { foot: `${h.btn('취소', 'modal-close', '', 'ghost')}${h.btn('병합', 'restore-merge', '', '')}${h.btn('교체', 'restore-replace', '', 'danger')}` });
      App._restore = d;
    }),
    'restore-replace': () => { const d = App._restore; S.data.projects = d.projects.map(R.migrate); if (d.settings) S.data.settings = Object.assign(S.data.settings, d.settings); if (d.log) S.data.log = d.log; finishRestore(); },
    'restore-merge': () => { const d = App._restore; d.projects.map(R.migrate).forEach((p) => { const i = S.data.projects.findIndex((x) => x.id === p.id); if (i >= 0) S.data.projects[i] = p; else S.data.projects.push(p); }); finishRestore(); },
    'import-project': (el) => readJson(el, (d) => {
      const p = d && d.project ? d.project : d;
      if (!p || !p.name || !p.dev) return App.toast('프로젝트 파일 형식이 아닙니다', 'err');
      const q = R.migrate(p); q.id = R.uid(); S.data.projects.unshift(q); App.log(q, '가져오기', 'overview'); App.save(true); App.go('overview', q.id); App.toast('프로젝트를 가져왔습니다');
    }),
    'export-project': () => { const p = App.project(); if (!p) return; App.download(`${App.safeFile(p.name)}_${App.fileStamp()}.json`, JSON.stringify({ app: 'REALTY VAULT PRO', project: p }, null, 1)); },
  });
  function finishRestore() { App._restore = null; App.closeModal(); S.pid = null; App.save(true); App.go('dashboard'); App.render(); App.toast('복원했습니다'); }
  function readJson(el, cb) {
    const f = el.files && el.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { let d; try { d = JSON.parse(rd.result); } catch (e) { return App.toast('JSON 파일을 읽을 수 없습니다', 'err'); } cb(d); el.value = ''; };
    rd.readAsText(f);
  }
})();
