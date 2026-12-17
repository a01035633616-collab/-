/* REALTY VAULT PRO — 보고서 (PDF 인쇄) · 엑셀 내보내기 (수식 포함) */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, fm = App.fmt, h = App.h, F = App.F;
  const isNum = R.isNum, N = R.N, PY = R.PY;
  const X = window.XLSX_LITE;

  const TYPES = [
    ['im', '투자검토보고서 (IM)'], ['feas', '개발 사업타당성 검토보고서'], ['pl', '사업수지분석표'], ['am', '부동산 자산운용보고서'],
    ['fin', '부동산 금융검토보고서'], ['compare', '투자 대상 비교보고서'], ['cf', '월별·연도별 현금흐름표'],
  ];

  /* ---------- 입력 항목 정의 (보고서 "입력 정보") ---------- */
  const FIELDS = {
    land: [['address', '소재지', 'text'], ['jimok', '지목', 'text'], ['zone', '용도지역', 'text'], ['site', '대지면적', 'm2'], ['landPrice', '토지 매입금액', 'won'], ['landPricePerPy', '토지 평당가', 'wonpy'], ['bcr', '적용 건폐율', 'pct'], ['far', '적용 용적률', 'pct'], ['floorsAbove', '지상 층수', 'num'], ['floorsBelow', '지하 층수', 'num'], ['effRatio', '전용률', 'pct'], ['use', '개발 용도', 'text']],
    dev: [['type', '개발 유형', 'text'], ['landPrice', '토지 매입금액', 'won'], ['acqCost', '취득 관련 비용', 'won'], ['demolition', '철거비', 'won'], ['eviction', '명도비', 'won'], ['gfa', '연면적', 'm2'], ['constPerPy', '평당 건축공사비', 'wonpy'], ['design', '설계비', 'won'], ['supervision', '감리비', 'won'], ['levies', '각종 부담금', 'won'], ['permit', '인허가 비용', 'won'], ['contingencyRate', '예비비율', 'pct'], ['salesFeeRate', '분양대행 수수료율', 'pct'], ['marketing', '광고·마케팅비', 'won'], ['opex', '시행사 운영비', 'won'], ['equity', '자기자본', 'won'], ['bridgeAmt', '브릿지론 한도', 'won'], ['bridgeRate', '브릿지론 금리', 'pct'], ['bridgeFeeRate', '브릿지 수수료', 'pct'], ['pfAmt', '본PF 한도', 'won'], ['pfRate', '본PF 금리', 'pct'], ['pfFeeRate', '본PF 수수료', 'pct'], ['totalMonths', '사업기간', 'mo'], ['constStart', '착공 시점', 'mo'], ['constMonths', '공사기간', 'mo'], ['salesStart', '분양 개시', 'mo'], ['salesMonths', '분양기간', 'mo'], ['salesRate', '예상 분양률', 'pct']],
    inv: [['price', '매입가격', 'won'], ['acqCost', '취득부대비용', 'won'], ['deposit', '임대보증금', 'won'], ['rent', '월 임대료', 'won'], ['other', '월 기타수입', 'won'], ['vacancy', '공실률', 'pct'], ['rentGrowth', '임대료 상승률', 'pct'], ['opex', '연 운영비', 'won'], ['opexGrowth', '운영비 상승률', 'pct'], ['capex', '연 CAPEX', 'won'], ['loanAmt', '대출금', 'won'], ['ltv', 'LTV', 'pct'], ['loanRate', '대출금리', 'pct'], ['loanFeeRate', '대출 수수료', 'pct'], ['amort', '상환방식', 'amort'], ['hold', '보유기간', 'yr'], ['exitCap', 'Exit Cap Rate', 'pct'], ['exitPrice', '예상 매각가격', 'won'], ['saleCostRate', '매각비용률', 'pct'], ['discount', '할인율', 'pct']],
    fin: [['value', '자산가치', 'won'], ['totalCost', '총 사업비', 'won'], ['noi', '연 NOI', 'won'], ['horizon', '분석기간', 'mo']],
  };
  function inputTable(p, mod) {
    const o = p[mod] || {};
    const rows = FIELDS[mod].filter(([k]) => o[k] !== null && o[k] !== undefined && o[k] !== '').map(([k, l, u]) => `<tr><td>${l}</td><td class="r">${u === 'text' ? esc(o[k]) : u === 'amort' ? R.AMORT_LABEL[o[k]] || o[k] : App.fv(N(o[k]), u)}</td><td><span class="tag in">입력</span></td></tr>`);
    return rows.length ? App.tbl(['항목', '#값', '구분'], rows) : '<div class="muted">입력 없음</div>';
  }
  function calcTable(ms) {
    return App.tbl(['지표', '계산 공식', '대입값', '#결과'], ms.filter(Boolean).map((m) => `<tr><td><b>${esc(m.ko)}</b>${m.abbr || m.en ? `<div class="muted sm">${esc(m.abbr || m.en)}</div>` : ''}</td><td class="sm"><code>${esc(m.f)}</code>${m.basis ? `<div class="muted sm">${esc(m.basis)}</div>` : ''}</td><td class="sm">${(m.used || []).filter((u) => u.v !== null && u.v !== undefined).slice(0, 6).map((u) => `${esc(u.label)} = ${u.unit === 'text' ? esc(u.v) : esc(App.fv(u.v, u.unit))}`).join('<br>')}</td><td class="r">${App.mval(m)}</td></tr>`));
  }
  function assumeTable(p) {
    const A = p.assume;
    return App.tbl(['가정 항목', '값', '근거 · 기준일'], [
      `<tr><td>법인세율</td><td>${A.corpTax.map((b) => (b.upTo ? `~${fm.won(N(b.upTo))}` : '초과') + ' ' + b.rate + '%').join(' / ')}</td><td class="sm">${esc(A.corpTaxBasis)} · ${esc(A.corpTaxAsOf)}</td></tr>`,
      `<tr><td>지방소득세</td><td>법인세의 ${A.localTaxRate}%</td><td class="sm">${esc(A.localTaxBasis)}</td></tr>`,
      `<tr><td>취득세 등</td><td>${A.acqTaxRate}%</td><td class="sm">${esc(A.acqTaxBasis)} · ${esc(A.acqTaxAsOf)}</td></tr>`,
      `<tr><td>분양대금 납부</td><td>계약금 ${A.payDeposit}% · 중도금 ${A.payMiddle}% · 잔금 ${A.payBalance}%</td><td class="sm">중도금은 계약 다음 달~준공 전월 균등, 잔금은 준공월</td></tr>`,
      `<tr><td>공사비 집행</td><td>${A.curve === 'scurve' ? 'S-커브' : '균등'}</td><td class="sm">공사기간 배분</td></tr>`,
      `<tr><td>용도지역 법정 한도</td><td>국토계획법 시행령 상한</td><td class="sm">${esc(A.zoneBasis)} · ${esc(A.zoneAsOf)}</td></tr>`,
      `<tr><td>면적 환산</td><td>1평 = 3.305785㎡</td><td class="sm">400/121㎡</td></tr>`,
      `<tr><td>이자 계산</td><td>월초 잔액 × 연금리 ÷ 12</td><td class="sm">대출 실행·상환 시점 반영, 이자·보증금 중복 반영 없음</td></tr>`,
    ]);
  }
  const sec = (n, t, body) => `<section class="rp-sec"><h2>${n}. ${t}</h2>${body}</section>`;
  const kpiTable = (ms) => `<div class="rp-kpis">${ms.filter(Boolean).map((m) => `<div><span>${esc(m.ko)}${m.abbr ? ` (${esc(m.abbr)})` : ''}</span><b>${App.mval(m)}</b></div>`).join('')}</div>`;
  function reviewItems(p, res, extra) {
    const auto = [];
    if (p.sample) auto.push('본 프로젝트는 기능 시연용 가상(샘플) 데이터입니다. 실제 의사결정에 사용하지 마십시오.');
    if (res.dev.r.zeroed && res.dev.r.zeroed.length && res.dev.ok) auto.push('개발 사업수지 미입력 항목(0 처리): ' + res.dev.r.zeroed.join(', '));
    if (res.inv.r.zeroed && res.inv.r.zeroed.length && res.inv.ok) auto.push('투자분석 미입력 항목(0 처리): ' + res.inv.r.zeroed.join(', '));
    (extra || []).forEach((x) => auto.push(x));
    auto.push('세율·규제는 적용 기준일 이후 개정 여부를 확인하고, 실제 세무·인허가는 전문가 검토가 필요합니다.');
    auto.push('가치평가 결과는 투자검토용 추정치이며 공식 감정평가액이 아닙니다.');
    return `${p.notes ? `<div class="rp-notes">${esc(p.notes).replace(/\n/g, '<br>')}</div>` : '<div class="muted">사용자 입력 검토 사항 없음 (프로젝트 대시보드에서 입력)</div>'}<ul>${auto.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  }

  function buildReport(type, p, res) {
    const T = (TYPES.find((t) => t[0] === type) || TYPES[0])[1];
    const head = `<header class="rp-head"><div class="rp-brand">${App.logo(28, { bg: '#2563EB' })}<span>REALTY VAULT PRO</span></div><h1>${esc(T)}</h1><div class="rp-meta"><b>${esc(p.name)}</b> · ${esc(p.kind)} · ${esc(p.location || '소재지 미입력')} · 진행 단계 ${esc(p.stage)}<br>작성일 ${new Date().toLocaleString('ko-KR')} · 금액 단위 ${esc(S.data.settings.money)} · 면적 단위 ${esc(S.data.settings.area)}</div>
      <div class="rp-disc">본 보고서는 입력값과 공개된 가정에 기반한 투자검토용 추정 결과입니다. 공식 감정평가·세무·법률 자문을 대체하지 않습니다.${p.sample ? ' <b>[샘플 — 가상 데이터]</b>' : ''}</div></header>`;
    const risks = sec(5, '위험요인', App.riskList(res.risks));
    const d = res.dev, iv = res.inv, f = res.fin;
    let body = '';
    if (type === 'im') {
      body = sec(1, '입력 정보', `<h3>대상 부동산</h3>${inputTable(p, 'land')}<h3>투자 조건</h3>${inputTable(p, 'inv')}`) +
        sec(2, '적용 가정', assumeTable(p) + `<p class="sm">보증금 처리: ${p.inv.depositMode === 'reserve' ? '별도적립(운용수익 인식)' : '자금조달(자기자본 차감, 매각 시 반환)'} · 매각가 산정: ${p.inv.exitMode === 'price' ? '직접 입력' : 'Exit Cap Rate'}</p>`) +
        sec(3, '계산 과정', iv.ok ? calcTable([iv.m.noi, iv.m.capIn, iv.m.equity, iv.m.salePrice, iv.m.irrU, iv.m.irrL, iv.m.npvL, iv.m.em, iv.m.coc, iv.m.dscr1, iv.m.payback]) : App.missBox(iv.r.missing, '투자분석')) +
        sec(4, '분석 결과', iv.ok ? kpiTable([iv.m.totalInv, iv.m.equity, iv.m.noi, iv.m.capIn, iv.m.irrL, iv.m.irrU, iv.m.npvL, iv.m.em, iv.m.roi, iv.m.coc, iv.m.dscr1, iv.m.payback]) + annualCF(iv) + valSummary(res) + finSummary(res) : '<p>투자분석 입력 필요</p>') + risks + sec(6, '주요 검토 사항', reviewItems(p, res));
    } else if (type === 'feas' || type === 'pl') {
      const lm = res.land.m;
      body = sec(1, '입력 정보', (type === 'feas' ? `<h3>토지 및 건축 규모</h3>${inputTable(p, 'land')}` : '') + `<h3>사업 조건</h3>${inputTable(p, 'dev')}<h3>용도별 분양 계획</h3>${App.tbl(['용도', '#분양면적', '#평당 분양가', '#분양가 총액'], (d.r.salesRows || []).map((s) => `<tr><td>${esc(s.use)}</td><td class="r">${fm.m2(s.area)}</td><td class="r">${fm.wonpy(s.price)}</td><td class="r">${fm.won(s.rev)}</td></tr>`))}`) +
        sec(2, '적용 가정', assumeTable(p)) +
        sec(3, '계산 과정', d.ok ? calcTable((type === 'feas' ? [lm.gfaFar, lm.gfaTotal, lm.landPerGfa] : []).concat([d.m.landTotal, d.m.hard, d.m.soft, d.m.contingency, d.m.salesCost, d.m.finCost, d.m.totalCost, d.m.revenue, d.m.profitPre, d.m.tax, d.m.profitPost, d.m.marginRev, d.m.marginCost, d.m.roeDev, d.m.bepPrice, d.m.bepRate, d.m.maxLand])) : App.missBox(d.r.missing, '사업수지')) +
        sec(4, '분석 결과', d.ok ? kpiTable([d.m.totalCost, d.m.revenue, d.m.profitPre, d.m.profitPost, d.m.marginRev, d.m.marginCost, d.m.roeDev, d.m.eqIrrDev, d.m.bepPrice, d.m.bepRate, d.m.shortfall, d.m.peakDebt]) + plTable(d) + (type === 'feas' ? yearlyDev(d) + tornadoSec(p) : monthlyCompact(d)) : '<p>사업수지 입력 필요</p>') + risks + sec(6, '주요 검토 사항', reviewItems(p, res));
    } else if (type === 'am') {
      const pm = res.pm, am = res.am;
      body = sec(1, '입력 정보', `<h3>보유 자산</h3>${App.tbl(['자산', '#매입가', '#현재 NOI', '#시장 Cap', '#평가액'], am.assets.map((a) => `<tr><td>${esc(a.name)}</td><td class="r">${fm.won(a.price)}</td><td class="r">${fm.won(a.noiC)}</td><td class="r">${fm.pct(a.mcap)}</td><td class="r">${fm.won(a.appr)}</td></tr>`))}<h3>Rent Roll 요약</h3><p>기준일 ${pm.asOf.toISOString().slice(0, 10)} · 호실 ${pm.ts.length}개 · 임대면적 ${fm.m2(pm.leasedArea)} / ${fm.m2(pm.totalArea)}</p>`) +
        sec(2, '적용 가정', '<p>자산가치 = NOI ÷ 시장 Cap Rate (투자검토용 추정). WALE는 기준일 현재 임대 중인 계약의 잔여기간을 월 임대료(및 면적)로 가중평균.</p>') +
        sec(3, '계산 과정', calcTable([am.m.portNoi, am.m.portCap, pm.m.occ, pm.m.wale, pm.m.waleArea, am.m.valChange, am.m.rentUpVal, am.m.opexVal, am.m.yoc, am.m.renoVal])) +
        sec(4, '분석 결과', kpiTable([am.m.portNoi, am.m.portCap, pm.m.occ, pm.m.wale, pm.m.rentM, pm.m.arrears, pm.m.depositT]) +
          `<h3>자산별 운영 성과</h3>${App.tbl(['자산', '#매입 Cap', '#현재 NOI', '#추정가치', '#현재 Cap', '#임대율', '#NOI 예산 대비'], am.assets.map((a) => `<tr><td>${esc(a.name)}</td><td class="r">${App.mval(a.acqCap)}</td><td class="r">${fm.won(a.noiC)}</td><td class="r">${App.mval(a.value)}</td><td class="r">${App.mval(a.curCap)}</td><td class="r">${App.mval(a.occ)}</td><td class="r">${fm.won(a.noiVar)}</td></tr>`))}
          <h3>임대차 만기 예정 (1년 이내)</h3>${App.tbl(['임차인', '층/호', '만료일', 'D-day', '#월 임대료'], pm.alerts.map((t) => `<tr><td>${esc(t.name)}</td><td>${esc(t.floor)} ${esc(t.unit)}</td><td>${esc(t.end)}</td><td>${t.daysToExp}</td><td class="r">${fm.won(t.rent)}</td></tr>`))}
          <h3>예산 대비 실적</h3>${App.tbl(['항목', '구분', '#예산', '#실적', '#차이', '#차이율'], am.budget.map((b) => `<tr><td>${esc(b.item)}</td><td>${esc(b.kind)}</td><td class="r">${fm.won(b.bud)}</td><td class="r">${fm.won(b.act)}</td><td class="r">${fm.won(b.varAmt)}</td><td class="r">${fm.pct(b.varPct)}</td></tr>`))}
          <h3>CAPEX 집행 계획</h3>${App.tbl(['연도', '항목', '#금액', '구분'], am.capex.map((c) => `<tr><td>${c.year}</td><td>${esc(c.item)}</td><td class="r">${fm.won(N(c.amount))}</td><td>${esc(c.status || '')}</td></tr>`))}
          ${pm.dist.length ? Charts.xy({ labels: pm.dist.map((x) => x.year + ''), series: [{ name: '만기 월 임대료', values: pm.dist.map((x) => x.rent) }], fmt: App.moneyAxis, height: 200, title: '임대차 만기 분포' }) : ''}`) + risks + sec(6, '주요 검토 사항', reviewItems(p, res));
    } else if (type === 'fin') {
      body = sec(1, '입력 정보', inputTable(p, 'fin') + `<h3>대출 트랜치</h3>${App.tbl(['구분', '금융기관', '#금액', '#금리', '#수수료', '#실행월', '#만기', '상환'], (p.fin.tranches || []).map((t) => `<tr><td>${esc(t.kind)}</td><td>${esc(t.lender || '')}</td><td class="r">${fm.won(N(t.amount))}</td><td class="r">${fm.pct(N(t.rate))}</td><td class="r">${fm.pct(N(t.fee))}</td><td class="r">${t.start || 0}</td><td class="r">${t.term || '—'}</td><td>${R.AMORT_LABEL[t.amort] || ''}</td></tr>`))}`) +
        sec(2, '적용 가정', '<p>이자 = 월초 잔액 × 연금리 ÷ 12. DSCR·ICR은 각 트랜치 실행 후 첫 12개월 정기 원리금(만기 일시상환액 제외) 기준. 최대 대출 가능금액은 입력된 약정 한도 중 가장 작은 값.</p>' + assumeTable(p)) +
        sec(3, '계산 과정', calcTable([f.m.ltv, f.m.ltc, f.m.dscr, f.m.icr, f.m.dy, f.m.totalInt, f.m.maxLoan, f.m.reqEquity])) +
        sec(4, '분석 결과', kpiTable([f.m.ltv, f.m.ltc, f.m.dscr, f.m.icr, f.m.dy, f.m.totalInt, f.m.maxLoan]) +
          `<h3>금융약정 충족 여부</h3>${App.tbl(['항목', '#기준', '#현재', '판정'], f.cov.map((c) => `<tr><td>${esc(c.name)}</td><td class="r">${c.lim}${c.unit}</td><td class="r">${isNum(c.val) ? c.val.toFixed(2) + c.unit : '—'}</td><td>${c.ok === null ? '계산 불가' : c.ok ? '충족' : '<b class="neg">미충족</b>'}</td></tr>`))}
          <h3>만기·차환 위험</h3>${App.tbl(['트랜치', '#만기(개월)', '#만기 잔액', '판정'], f.tr.map((t) => `<tr><td>${esc(t.kind)} ${esc(t.lender)}</td><td class="r">${t.maturity || '—'}</td><td class="r">${fm.won(t.balloonAtMat)}</td><td>${t.maturity < N(p.fin.horizon) ? '<b class="neg">차환 필요</b>' : '기간 내 만기 없음'}</td></tr>`))}
          ${f.offers.length ? `<h3>금융기관 조건 비교</h3>${App.tbl(['금융기관', '#금리', '#수수료', '#총 이자', '#All-in 금리'], f.offers.filter((o) => o.ok).map((o) => `<tr><td>${esc(o.lender)}${o.best ? ' ★' : ''}</td><td class="r">${fm.pct(o.rate)}</td><td class="r">${fm.pct(o.fee)}</td><td class="r">${fm.won(o.totalInt)}</td><td class="r">${fm.pct(o.allIn)}</td></tr>`))}` : ''}
          ${yearlyFin(f)}${d.ok ? `<h3>개발사업 PF 실제 잔액 기준 금융비용</h3>${kpiTable([d.m.finCost, d.m.peakDebt, d.m.shortfall])}` : ''}`) + risks + sec(6, '주요 검토 사항', reviewItems(p, res));
    } else if (type === 'compare') {
      const sel = S.data.projects.filter((x) => (S.compare.length ? S.compare.includes(x.id) : x.id === p.id));
      const today = App.today();
      const data = sel.map((q) => { const r = R.analyze(q, today); return { p: q, r, s: R.summary(q, r) }; });
      body = sec(1, '비교 대상', App.tbl(['프로젝트', '유형', '소재지', '단계'], data.map((x) => `<tr><td>${esc(x.p.name)}</td><td>${esc(x.p.kind)}</td><td>${esc(x.p.location || '')}</td><td>${esc(x.p.stage)}</td></tr>`))) +
        sec(2, '적용 가정', '<p>각 프로젝트의 개별 가정값을 그대로 사용합니다. 개발 프로젝트는 세전 사업이익·사업비 대비 수익률, 매입 프로젝트는 자기자본 기준 누적 ROI·Levered IRR을 기준으로 합니다.</p>') +
        sec(3, '비교 지표', `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>지표</th>${data.map((x) => `<th class="r">${esc(x.p.name)}</th>`).join('')}</tr></thead><tbody>${App.CMP_ROWS.map(([l, fn]) => `<tr><th>${esc(l)}</th>${data.map((x) => `<td class="r">${fn(x.p, x.r, x.s)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`) +
        sec(4, '분석 결과', Charts.xy({ labels: data.map((x) => x.p.name.slice(0, 14)), series: [{ name: 'ROI', values: data.map((x) => x.s.roi) }, { name: 'IRR', values: data.map((x) => x.s.irr) }], fmt: (v) => fm.pct(v, true), height: 230 })) +
        sec(5, '위험요인', data.map((x) => `<h3>${esc(x.p.name)}</h3>${App.riskList(x.r.risks, 8)}`).join('')) + sec(6, '주요 검토 사항', data.map((x) => `<h3>${esc(x.p.name)}</h3>${x.p.notes ? esc(x.p.notes) : '<span class="muted">—</span>'}`).join(''));
    } else if (type === 'cf') {
      body = sec(1, '입력 정보', (d.ok ? `<h3>개발 사업</h3>${inputTable(p, 'dev')}` : '') + (iv.ok ? `<h3>투자 조건</h3>${inputTable(p, 'inv')}` : '') || '<p>개발 사업수지 또는 투자분석 입력 필요</p>') +
        sec(2, '적용 가정', assumeTable(p)) +
        sec(3, '계산 과정', '<p>개발: 월초 잔액 기준 이자, 분양대금 납부 일정, 브릿지→본PF 차환, 준공 후 분양수입으로 대출 상환. 투자: 연간 GPI→EGI→NOI→CFBD→BTCF, 매각연도에 순매각대금 반영.</p>') +
        sec(4, '분석 결과', (d.ok ? `<h3>월별 자금수지표 (개발)</h3>${monthlyCompact(d)}<h3>연도별 요약 (개발)</h3>${yearlyDev(d)}` : '') + (iv.ok ? `<h3>연도별 현금흐름표 (투자)</h3>${annualCF(iv)}` : '')) + risks + sec(6, '주요 검토 사항', reviewItems(p, res));
    }
    return `<article class="report">${head}${body}<footer class="rp-foot">REALTY VAULT PRO · ${esc(p.name)} · ${new Date().toLocaleDateString('ko-KR')}</footer></article>`;
  }

  function plTable(d) {
    const s = d.sim, tc = s.totalCost;
    const L = (l, v, c) => `<tr class="${c || ''}"><td>${l}</td><td class="r">${fm.won(v)}</td><td class="r">${fm.pct((v / tc) * 100)}</td></tr>`;
    return `<h3>사업수지표</h3>` + App.tbl(['항목', '#금액', '#총사업비 대비'], [L('총 분양매출', s.sold, 'sub'), L('총 토지비', s.landTotal), L('직접공사비', s.hard), L('간접공사비', s.soft), L('예비비', s.cont), L('판매비', s.salesCost), L('시행사 운영비', s.opex), L('총 금융비용', s.finCost), L('총 사업비', tc, 'tot'), L('세전 사업이익', s.profit, 'tot')]);
  }
  function yearlyDev(d) {
    const s = d.sim, ys = {};
    s.rows.forEach((r) => { const y = Math.floor(r.t / 12) + 1; ys[y] = ys[y] || { y, out: 0, inc: 0, int: 0, bal: 0, eq: 0 }; ys[y].out += r.out; ys[y].inc += r.salesIn; ys[y].int += r.intB + r.intP + r.fees; ys[y].bal = r.balB + r.balP; ys[y].eq += r.equityIn + r.shortfall; });
    return `<h3>연도별 자금수지 요약</h3>` + App.tbl(['사업연차(12개월)', '#사업비 지출', '#분양 수입', '#금융비용', '#자기자본·추가조달', '#연말 대출잔액'], Object.values(ys).map((y) => `<tr><td>${y.y}년차</td><td class="r">${fm.won(y.out)}</td><td class="r">${fm.won(y.inc)}</td><td class="r">${fm.won(y.int)}</td><td class="r">${fm.won(y.eq)}</td><td class="r">${fm.won(y.bal)}</td></tr>`));
  }
  function monthlyCompact(d) {
    const s = d.sim;
    return `<div class="tbl-wrap"><table class="tbl mono xs"><thead><tr><th>월</th><th>구분</th><th class="r">사업비</th><th class="r">금융비용</th><th class="r">분양수입</th><th class="r">대출 실행</th><th class="r">대출 상환</th><th class="r">추가조달</th><th class="r">대출잔액</th><th class="r">현금</th></tr></thead><tbody>${s.rows.map((r) => `<tr><td>${r.t}</td><td>${esc(r.phase)}</td><td class="r">${fm.won(r.out - r.intB - r.intP - r.fees, true)}</td><td class="r">${fm.won(r.intB + r.intP + r.fees, true)}</td><td class="r">${fm.won(r.salesIn, true)}</td><td class="r">${fm.won(r.bDraw + r.pDraw, true)}</td><td class="r">${fm.won(r.bRepay + r.pRepay, true)}</td><td class="r">${fm.won(r.shortfall, true)}</td><td class="r">${fm.won(r.balB + r.balP, true)}</td><td class="r">${fm.won(r.cash, true)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function annualCF(iv) {
    const M = iv.model, H = iv.r.hold;
    const row = (l, f) => `<tr><th>${l}</th>${M.hy.map((y) => `<td class="r">${fm.won(f(y), true)}</td>`).join('')}</tr>`;
    return `<h3>연도별 현금흐름 (세전, 연간)</h3><div class="tbl-wrap"><table class="tbl mono xs"><thead><tr><th>항목</th>${M.hy.map((y) => `<th class="r">${y.y}년차</th>`).join('')}</tr></thead><tbody>${row('GPI', (y) => y.gpi)}${row('EGI', (y) => y.egi)}${row('OPEX', (y) => -y.opex)}${row('NOI', (y) => y.noi)}${row('CAPEX', (y) => -y.capex)}${row('원리금', (y) => -y.ds)}${row('BTCF', (y) => y.btcf)}<tr><th>자기자본 CF</th>${M.cfL.slice(1).map((c) => `<td class="r">${fm.won(c, true)}</td>`).join('')}</tr></tbody></table></div><p class="sm">t0 자기자본 ${fm.won(M.equity)} · ${H}년말 순매각대금 ${fm.won(M.netSale)} (대출상환 ${fm.won(M.loanBal)}, 보증금 반환 ${fm.won(M.depFin)})</p>`;
  }
  function valSummary(res) { const v = res.val.m; return isNum(v.vCap.v) || isNum(v.vDcf.v) || isNum(v.vComp.v) ? `<h3>가치평가 (투자검토용 추정치 — 감정평가액 아님)</h3>${kpiTable([v.vCap, v.vDcf, v.vComp, v.vRecon])}` : ''; }
  function finSummary(res) { const f = res.fin.m; return res.fin.tr.length ? `<h3>금융 구조</h3>${kpiTable([f.ltv, f.ltc, f.dscr, f.icr, f.dy, f.totalInt])}` : ''; }
  function yearlyFin(f) {
    if (!f.months.length) return '';
    const ys = {};
    f.months.forEach((m) => { if (!m.m) return; const y = Math.ceil(m.m / 12); ys[y] = ys[y] || { y, int: 0, prin: 0, bal: 0 }; ys[y].int += m.int; ys[y].prin += m.prin + m.balloon; ys[y].bal = m.bal; });
    return `<h3>연도별 원리금 상환</h3>` + App.tbl(['연차', '#이자', '#원금(만기상환 포함)', '#연말 잔액'], Object.values(ys).map((y) => `<tr><td>${y.y}</td><td class="r">${fm.won(y.int)}</td><td class="r">${fm.won(y.prin)}</td><td class="r">${fm.won(y.bal)}</td></tr>`));
  }
  function tornadoSec(p) { const t = R.tornado(p, 'dev', 'profitPre', p.scen.ranges); return `<h3>민감도 (세전 사업이익)</h3>${Charts.tornado({ rows: t, fmt: (v) => fm.won(v) })}`; }

  /* ================= 보고서 화면 ================= */
  App.views.report = {
    render(p, res) {
      if (!App.reportType) App.reportType = p.kind === '개발' ? 'feas' : p.kind === '운용' ? 'am' : 'im';
      const t = App.reportType;
      const ctl = h.card('보고서 생성', `<div class="rp-types">${TYPES.map(([k, l]) => `<button type="button" class="btn ${k === t ? 'primary' : 'ghost'} sm" data-act="rp-type" data-type="${k}">${l}</button>`).join('')}</div>
        ${t === 'compare' ? `<div class="pills">${S.data.projects.map((x) => `<label class="chk-pill"><input type="checkbox" data-change="rp-cmp" value="${x.id}"${S.compare.includes(x.id) ? ' checked' : ''}><span>${esc(x.name)}</span></label>`).join('')}</div>` : ''}
        <div class="row-btns">${h.btn('⎙ PDF로 저장 (인쇄)', 'rp-print', '', 'primary')}${h.btn('엑셀 내려받기 (수식 포함)', 'rp-xlsx', '', '')}${h.btn('HTML 파일로 저장', 'rp-html', '', 'ghost')}${h.btn('프로젝트 데이터(JSON)', 'export-project', '', 'ghost')}</div>
        <p class="muted sm">PDF: 인쇄 대화상자에서 "PDF로 저장"을 선택하세요. 보고서에는 입력 정보 · 적용 가정 · 계산 과정 · 분석 결과 · 위험요인 · 주요 검토 사항이 포함됩니다.</p>`, { cls: 'no-print' });
      return ctl + `<div id="report-doc">${buildReport(t, p, res)}</div>`;
    },
  };
  Object.assign(App.acts, {
    'rp-type': (el) => { App.reportType = el.dataset.type; App.render(); },
    'rp-cmp': (el) => { if (el.checked) S.compare.push(el.value); else S.compare = S.compare.filter((x) => x !== el.value); App.render(); },
    'rp-print': () => { App.log(App.project(), '보고서 출력', 'report'); App.save(); try { window.print(); } catch (e) { /* ignore */ } if (window.self !== window.top) App.toast('인쇄 창이 열리지 않으면 "HTML 저장" 후 그 파일을 브라우저에서 열어 PDF로 인쇄하세요'); },
    'rp-html': () => {
      const p = App.project(), doc = document.getElementById('report-doc').innerHTML;
      const css = [...document.styleSheets].map((s) => { try { return [...s.cssRules].map((r) => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
      App.download(`${App.safeFile(p.name)}_보고서_${App.fileStamp()}.html`, `<!DOCTYPE html><html lang="ko" data-theme="light"><head><meta charset="utf-8"><title>${esc(p.name)} 보고서</title><style>${css}</style></head><body class="print-doc">${doc}</body></html>`, 'text/html');
    },
    'rp-xlsx': () => {
      const p = App.project(), res = App.analyze(p), t = App.reportType;
      const map = { im: () => xlsxInv(p, res), feas: () => xlsxDev(p, res), pl: () => xlsxDev(p, res), am: () => xlsxAM(p, res), fin: () => xlsxFin(p, res), compare: () => xlsxCompare(), cf: () => (res.dev.ok ? xlsxDev(p, res) : xlsxInv(p, res)) };
      (map[t] || map.im)();
      App.log(p, '엑셀 내보내기', 'report'); App.save();
    },
    'xlsx-dev': () => { const p = App.project(); xlsxDev(p, App.analyze(p)); },
    'xlsx-inv': () => { const p = App.project(); xlsxInv(p, App.analyze(p)); },
    'xlsx-rr': () => { const p = App.project(); xlsxRentRoll(p, App.analyze(p)); },
    'xlsx-fin': () => { const p = App.project(); xlsxFin(p, App.analyze(p)); },
    'cmp-xlsx': () => xlsxCompare(),
  });

  /* ================= 엑셀 (수식 포함) ================= */
  const H_ = (v) => ({ v, s: 'h' });
  const B_ = (v) => ({ v, s: 'b' });
  const pct = (v) => (isNum(v) ? { v: v / 100, s: 'pct' } : null);
  const won = (v) => (isNum(v) ? { v: Math.round(v), s: 'won' } : null);
  const col = X.colName;
  function metricsSheet(list) {
    const rows = [[H_('지표'), H_('영문/약어'), H_('값'), H_('단위'), H_('계산 공식'), H_('계산 기준'), H_('비고')]];
    list.filter(Boolean).forEach((m) => rows.push([m.ko, [m.en, m.abbr].filter(Boolean).join(' / '), isNum(m.v) ? { v: m.unit === 'pct' ? m.v / 100 : m.v, s: m.unit === 'pct' ? 'pct' : m.unit === 'x' || m.unit === 'yr' ? 'num2' : 'won' } : m.missing && m.missing.length ? '입력 필요: ' + m.missing.join(', ') : m.err || '—', m.unit === 'pct' ? '%' : m.unit === 'won' ? '원' : m.unit === 'wonpy' ? '원/평' : m.unit === 'm2' ? '㎡' : m.unit, m.f, m.basis || '', m.note || '']));
    return { name: '지표_계산근거', cols: [26, 22, 18, 8, 60, 22, 30], rows, freeze: 1 };
  }
  function infoSheet(p, title) {
    const A = p.assume;
    return { name: '개요', cols: [24, 80], rows: [[B_('REALTY VAULT PRO — ' + title)], ['프로젝트', p.name], ['유형 / 단계', p.kind + ' / ' + p.stage], ['소재지', p.location || ''], ['작성일', new Date().toLocaleString('ko-KR')], ['금액 단위', '원 (엑셀 내 모든 금액은 원 단위)'], [], [B_('적용 가정')],
      ['법인세율', A.corpTax.map((b) => (b.upTo ? '~' + N(b.upTo).toLocaleString() + '원' : '초과') + ' ' + b.rate + '%').join(' / ') + ' (' + A.corpTaxBasis + ', ' + A.corpTaxAsOf + ')'], ['지방소득세', '법인세의 ' + A.localTaxRate + '%'], ['취득세 등', A.acqTaxRate + '% (' + A.acqTaxBasis + ')'], ['분양대금 납부', `계약금 ${A.payDeposit}% / 중도금 ${A.payMiddle}% / 잔금 ${A.payBalance}%`], ['평 환산', '1평 = 400/121㎡'],
      [], [{ v: '※ 투자검토용 추정치 — 공식 감정평가·세무 자문 아님' + (p.sample ? ' · 샘플(가상) 데이터' : ''), s: 'note' }]] };
  }

  function xlsxDev(p, res) {
    const d = res.dev;
    if (!d.ok) return App.toast('개발 사업수지 필수 입력이 누락되어 엑셀을 만들 수 없습니다: ' + d.r.missing.join(', '), 'err');
    const r = d.r, s = d.sim;
    // 입력 시트
    const inRows = [[H_('항목'), H_('값'), H_('단위'), H_('구분')]];
    const ref = {};
    const add = (k, l, v, unit, style, src) => { inRows.push([l, { v, s: style || 'won' }, unit, src || '입력']); ref[k] = `'입력'!$B$${inRows.length}`; };
    add('land', '토지 매입금액', r.landPrice, '원', 'won', r.src.landPrice); add('acq', '취득 관련 비용', r.acqCost, '원'); add('demo', '철거비', r.demolition, '원'); add('evic', '명도비', r.eviction, '원');
    add('gfa', '연면적', r.gfa, '㎡', 'num2', r.src.gfa); add('cpy', '평당 건축공사비', r.constPerPy, '원/평'); add('design', '설계비', r.design, '원'); add('sup', '감리비', r.supervision, '원'); add('lev', '각종 부담금', r.levies, '원'); add('perm', '인허가 비용', r.permit, '원');
    add('cont', '예비비율(직접공사비 대비)', r.contingencyRate / 100, '%', 'pct'); add('fee', '분양대행 수수료율', r.salesFeeRate / 100, '%', 'pct'); add('mkt', '광고·마케팅비', r.marketing, '원'); add('opex', '시행사 운영비', r.opex, '원');
    add('eq', '자기자본', r.equity, '원'); add('srate', '예상 분양률', r.salesRate / 100, '%', 'pct'); add('py', '평 환산(㎡/평)', PY, '㎡', 'num2', '상수');
    add('taxon', '세금 적용(1=적용)', r.taxOn ? 1 : 0, '', 'num2', '선택');
    inRows.push([]); inRows.push([H_('용도'), H_('분양면적(㎡)'), H_('평당 분양가(원)'), H_('분양가 총액(100%)')]);
    const sr0 = inRows.length + 1;
    r.salesRows.forEach((x) => { const rr = inRows.length + 1; inRows.push([x.use, { v: x.area, s: 'num2' }, { v: x.price, s: 'won' }, { f: `B${rr}/${ref.py}*C${rr}`, v: x.rev, s: 'won' }]); });
    const sr1 = inRows.length;
    // 월별 시트
    const MC = [['월', 't'], ['구분', 'phase'], ['토지·취득·철거명도', (x) => x.land + x.acq + x.demo], ['직접공사비', 'hard'], ['예비비', 'contingency'], ['간접공사비', 'soft'], ['판매비', 'salesCost'], ['운영비', 'opex'], ['브릿지 이자', 'intB'], ['본PF 이자', 'intP'], ['금융 수수료', 'fees'], ['지출 합계', null], ['분양 수입', 'salesIn'], ['자기자본 투입', 'equityIn'], ['브릿지 실행', 'bDraw'], ['브릿지 상환', 'bRepay'], ['본PF 실행', 'pDraw'], ['본PF 상환', 'pRepay'], ['추가 자금조달', 'shortfall'], ['브릿지 잔액', 'balB'], ['본PF 잔액', 'balP'], ['현금 잔액', 'cash']];
    const mRows = [MC.map((c) => H_(c[0]))];
    s.rows.forEach((x, i) => {
      const rr = i + 2;
      mRows.push(MC.map((c, ci) => {
        if (c[0] === '지출 합계') return { f: `SUM(C${rr}:K${rr})`, v: x.out, s: 'won' };
        const v = typeof c[1] === 'function' ? c[1](x) : x[c[1]];
        return ci <= 1 ? v : { v: Math.round(v * 100) / 100, s: 'won' };
      }));
    });
    const last = s.rows.length + 1;
    mRows.push(MC.map((c, ci) => (ci === 0 ? B_('합계') : ci === 1 || /잔액/.test(c[0]) ? null : { f: `SUM(${col(ci)}2:${col(ci)}${last})`, s: 'bwon' })));
    const tot = (name) => `'월별자금수지'!${col(MC.findIndex((c) => c[0] === name))}${last + 1}`;
    // 사업수지 시트 (수식)
    const P = [[H_('구분'), H_('금액(원)'), H_('총사업비 대비'), H_('계산식 설명')]];
    const L = {};
    const put = (k, l, f, v, note, style) => { P.push([l, { f, v, s: style || 'won' }, null, note || '']); L[k] = P.length; };
    put('rev100', '분양 가능 매출(100%)', `SUM('입력'!D${sr0}:D${sr1})`, s.gross, 'Σ 분양면적(평) × 평당 분양가');
    put('rev', '총 분양매출', `B${L.rev100}*${ref.srate}`, s.sold, '× 예상 분양률', 'bwon');
    put('landT', '총 토지비', `${ref.land}+${ref.acq}+${ref.demo}+${ref.evic}`, s.landTotal, '토지 + 취득 + 철거 + 명도');
    put('hard', '직접공사비', `${ref.cpy}*${ref.gfa}/${ref.py}`, s.hard, '평당 공사비 × 연면적(평)');
    put('soft', '간접공사비', `${ref.design}+${ref.sup}+${ref.lev}+${ref.perm}`, s.soft, '설계 + 감리 + 부담금 + 인허가');
    put('cont', '예비비', `B${L.hard}*${ref.cont}`, s.cont, '직접공사비 × 예비비율');
    put('sales', '판매비', `B${L.rev}*${ref.fee}+${ref.mkt}`, s.salesCost, '분양매출 × 수수료율 + 마케팅비');
    put('opex', '시행사 운영비', `${ref.opex}`, s.opex, '입력값');
    put('fin', '총 금융비용', `${tot('브릿지 이자')}+${tot('본PF 이자')}+${tot('금융 수수료')}`, s.finCost, '월별자금수지 시트의 실제 잔액 기준 이자 + 수수료');
    put('tc', '총 사업비', `B${L.landT}+B${L.hard}+B${L.soft}+B${L.cont}+B${L.sales}+B${L.opex}+B${L.fin}`, s.totalCost, '합계', 'bwon');
    put('pp', '세전 사업이익', `B${L.rev}-B${L.tc}`, s.profit, '매출 − 총사업비', 'bwon');
    const brackets = r.corpTax.map((b) => [N(b.upTo), N(b.rate)]);
    let taxF = '0', prev = 0;
    brackets.forEach(([up, rt]) => { const top = isNum(up) ? up : 1e18; taxF += `+MAX(0,MIN(MAX(B${L.pp},0),${top})-${prev})*${rt / 100}`; prev = top; });
    put('tax', '법인세 등 (세금 적용 시)', `IF(${ref.taxon}=1,(${taxF})*(1+${r.localTaxRate / 100}),0)`, r.taxOn ? d.m.tax.v : 0, '누진세율 × (1 + 지방소득세율)');
    put('pa', '세후 사업이익', `B${L.pp}-B${L.tax}`, r.taxOn ? d.m.profitPost.v : s.profit, '', 'bwon');
    P.push([]);
    P.push(['매출액 대비 사업이익률', { f: `IFERROR(B${L.pp}/B${L.rev},"계산 불가")`, v: s.profit / s.sold, s: 'pct' }, null, '세전']);
    P.push(['사업비 대비 수익률', { f: `IFERROR(B${L.pp}/B${L.tc},"계산 불가")`, v: s.profit / s.totalCost, s: 'pct' }, null, '세전']);
    P.push(['자기자본수익률(ROE)', { f: `IFERROR(B${L.pp}/(${ref.eq}+${tot('추가 자금조달')}),"계산 불가")`, v: d.m.roeDev.v / 100, s: 'pct' }, null, '세전 · (자기자본+추가조달) 기준']);
    P.push(['추가 자금조달 필요액', { f: tot('추가 자금조달'), v: s.shortfall, s: 'won' }, null, '자기자본·대출 한도 초과 부족분']);
    P.push(['손익분기 분양가(평균, 원/평)', won(d.m.bepPrice.v), null, '앱 계산값(이분법, 금융비용 재계산 포함)']);
    P.push(['손익분기 분양률', pct(d.m.bepRate.v), null, '앱 계산값(이분법)']);
    [L.landT, L.hard, L.soft, L.cont, L.sales, L.opex, L.fin, L.tc].forEach((ri) => (P[ri - 1][2] = { f: `IFERROR(B${ri}/B${L.tc},0)`, s: 'pct' }));
    X.download([infoSheet(p, '사업수지분석'), { name: '입력', cols: [30, 20, 10, 22], rows: inRows, freeze: 1 }, { name: '사업수지', cols: [30, 20, 14, 50], rows: P, freeze: 1 }, { name: '월별자금수지', cols: [6, 16].concat(Array(20).fill(15)), rows: mRows, freeze: 1 }, metricsSheet(Object.values(d.m).concat(Object.values(res.land.m)))], `${App.safeFile(p.name)}_사업수지_${App.fileStamp()}`);
    App.toast('엑셀 파일을 내려받았습니다 (수식 포함)');
  }

  function xlsxInv(p, res) {
    const c = res.inv;
    if (!c.ok) return App.toast('투자분석 필수 입력이 누락되어 엑셀을 만들 수 없습니다: ' + c.r.missing.join(', '), 'err');
    const r = c.r, M = c.model, H = r.hold;
    const inRows = [[H_('항목'), H_('값'), H_('단위')]];
    const ref = {};
    const add = (k, l, v, st, unit) => { inRows.push([l, { v, s: st || 'won' }, unit || '원']); ref[k] = `'입력'!$B$${inRows.length}`; };
    add('price', '매입가격', r.price); add('acq', '취득부대비용', r.acqCost); add('dep', '임대보증금', r.deposit); add('rent', '월 임대료', r.rent); add('other', '월 기타수입', r.other);
    add('vac', '공실률', r.vacancy / 100, 'pct', '%'); add('g', '임대료 상승률', r.rentGrowth / 100, 'pct', '%'); add('opex', '연 운영비', r.opex); add('og', '운영비 상승률', r.opexGrowth / 100, 'pct', '%'); add('capex', '연 CAPEX', r.capex);
    add('loan', '대출금', r.loan); add('rate', '대출금리', r.loanRate / 100, 'pct', '%'); add('lfee', '대출 수수료', r.loanFeeRate / 100, 'pct', '%');
    add('ecap', 'Exit Cap Rate', r.exitMode === 'cap' ? r.exitCap / 100 : null, 'pct', '%'); add('eprice', '예상 매각가격(직접)', r.exitMode === 'price' ? r.exitPrice : null); add('sc', '매각비용률', r.saleCostRate / 100, 'pct', '%'); add('disc', '할인율', r.discount / 100, 'pct', '%');
    add('dy', '보증금 운용수익률', r.depositMode === 'reserve' ? r.depositYield / 100 : 0, 'pct', '%');
    inRows.push(['보증금 처리', r.depositMode === 'financing' ? '자금조달(자기자본 차감·매각 시 반환)' : '별도적립(운용수익만)']);
    inRows.push(['상환방식', R.AMORT_LABEL[r.amort] + ' (이자·원금은 앱 스케줄 값)']);
    const C = (y) => col(y + 1); // y=0 → B
    const lastY = C(H), exitC = C(H + 1);
    const rows = [];
    const rowsIdx = {};
    const line = (key, label, fn, style) => { const ri = rows.length + 1; rowsIdx[key] = ri; rows.push([label].concat(Array.from({ length: H + 2 }, (_, y) => fn(y, ri)))); };
    rows.push([H_('항목 (연간, 원)')].concat(Array.from({ length: H + 2 }, (_, y) => H_(y === 0 ? '매입 t0' : y === H + 1 ? `${H + 1}년차(매각가 산정용)` : `${y}년차`))));
    line('yr', '연차', (y) => y);
    const R_ = (k, y) => `${C(y)}${rowsIdx[k]}`;
    const yr = (y) => `${C(y)}${rowsIdx.yr}`;
    const Y = (y) => M.years[y - 1];
    line('rent', '임대료 수입', (y) => (y ? { f: `${ref.rent}*12*(1+${ref.g})^(${yr(y)}-1)`, v: Y(y).rentA, s: 'won' } : null));
    line('other', '기타 수입', (y) => (y ? { f: `${ref.other}*12*(1+${ref.g})^(${yr(y)}-1)`, v: Y(y).otherA, s: 'won' } : null));
    line('depi', '보증금 운용수익', (y) => (y ? { f: `${ref.dep}*${ref.dy}`, v: Y(y).depInc, s: 'won' } : null));
    line('gpi', 'GPI 잠재총수입', (y) => (y ? { f: `SUM(${R_('rent', y)}:${R_('depi', y)})`, v: Y(y).gpi, s: 'bwon' } : null));
    line('vl', '(−) 공실·대손', (y) => (y ? { f: `-(${R_('rent', y)}+${R_('other', y)})*${ref.vac}`, v: -Y(y).vacLoss, s: 'won' } : null));
    line('egi', 'EGI 유효총수입', (y) => (y ? { f: `${R_('gpi', y)}+${R_('vl', y)}`, v: Y(y).egi, s: 'bwon' } : null));
    line('opex', '(−) OPEX', (y) => (y ? { f: `-${ref.opex}*(1+${ref.og})^(${yr(y)}-1)`, v: -Y(y).opex, s: 'won' } : null));
    line('noi', 'NOI 순영업소득', (y) => (y ? { f: `${R_('egi', y)}+${R_('opex', y)}`, v: Y(y).noi, s: 'bwon' } : null));
    line('capex', '(−) CAPEX', (y) => (y && y <= H ? { f: `-${ref.capex}`, v: -r.capex, s: 'won' } : null));
    line('cfbd', 'CFBD 부채상환전 현금흐름', (y) => (y && y <= H ? { f: `${R_('noi', y)}+${R_('capex', y)}`, v: Y(y).cfbd, s: 'bwon' } : null));
    line('int', '(−) 이자', (y) => (y && y <= H ? { v: -Y(y).int, s: 'won' } : null));
    line('prin', '(−) 원금상환', (y) => (y && y <= H ? { v: -Y(y).prin, s: 'won' } : null));
    line('btcf', 'BTCF 세전현금흐름', (y) => (y && y <= H ? { f: `${R_('cfbd', y)}+${R_('int', y)}+${R_('prin', y)}`, v: Y(y).btcf, s: 'bwon' } : null));
    line('sp', '매각가격', (y) => (y === H ? (r.exitMode === 'cap' ? { f: `${exitC}${rowsIdx.noi}/${ref.ecap}`, v: M.salePrice, s: 'won' } : { f: ref.eprice, v: M.salePrice, s: 'won' }) : null));
    line('scost', '(−) 매각비용', (y) => (y === H ? { f: `-${R_('sp', y)}*${ref.sc}`, v: -M.saleCost, s: 'won' } : null));
    line('lbal', '(−) 대출잔액 상환', (y) => (y === H ? { v: -M.loanBal, s: 'won' } : null));
    line('depr', '(−) 보증금 반환', (y) => (y === H ? { f: r.depositMode === 'financing' ? `-${ref.dep}` : '0', v: -M.depFin, s: 'won' } : null));
    line('cfu', 'Unlevered 현금흐름', (y) => (y === 0 ? { f: `-(${ref.price}+${ref.acq})`, v: M.cfU[0], s: 'bwon' } : y <= H ? { f: `${R_('cfbd', y)}` + (y === H ? `+${R_('sp', y)}+${R_('scost', y)}` : ''), v: M.cfU[y], s: 'bwon' } : null));
    line('cfl', 'Levered 현금흐름(자기자본)', (y) => (y === 0 ? { f: `-(${ref.price}+${ref.acq}+${ref.loan}*${ref.lfee}-${ref.loan}` + (r.depositMode === 'financing' ? `-${ref.dep})` : ')'), v: M.cfL[0], s: 'bwon' } : y <= H ? { f: `${R_('btcf', y)}` + (y === H ? `+${R_('sp', y)}+${R_('scost', y)}+${R_('lbal', y)}+${R_('depr', y)}` : ''), v: M.cfL[y], s: 'bwon' } : null));
    rows.push([]);
    const rngU = `B${rowsIdx.cfu}:${lastY}${rowsIdx.cfu}`, rngL = `B${rowsIdx.cfl}:${lastY}${rowsIdx.cfl}`;
    rows.push([B_('수익률 지표')]);
    rows.push(['Unlevered IRR', { f: `IFERROR(IRR(${rngU}),"계산 불가")`, v: isNum(c.m.irrU.v) ? c.m.irrU.v / 100 : '계산 불가', s: 'bpct' }]);
    rows.push(['Levered IRR', { f: `IFERROR(IRR(${rngL}),"계산 불가")`, v: isNum(c.m.irrL.v) ? c.m.irrL.v / 100 : '계산 불가', s: 'bpct' }]);
    rows.push(['NPV (Unlevered)', { f: `NPV(${ref.disc},C${rowsIdx.cfu}:${lastY}${rowsIdx.cfu})+B${rowsIdx.cfu}`, v: c.m.npvU.v, s: 'bwon' }]);
    rows.push(['NPV (Levered)', { f: `NPV(${ref.disc},C${rowsIdx.cfl}:${lastY}${rowsIdx.cfl})+B${rowsIdx.cfl}`, v: c.m.npvL.v, s: 'bwon' }]);
    rows.push(['Equity Multiple', { f: `IFERROR(SUM(C${rowsIdx.cfl}:${lastY}${rowsIdx.cfl})/-B${rowsIdx.cfl},"계산 불가")`, v: c.m.em.v, s: 'num2' }]);
    rows.push(['매입 Cap Rate', { f: `C${rowsIdx.noi}/${ref.price}`, v: c.m.capIn.v / 100, s: 'pct' }]);
    rows.push(['Cash on Cash (1년차)', { f: `IFERROR(C${rowsIdx.btcf}/-B${rowsIdx.cfl},"계산 불가")`, v: isNum(c.m.coc.v) ? c.m.coc.v / 100 : null, s: 'pct' }]);
    rows.push(['DSCR (1년차)', { f: `IFERROR(C${rowsIdx.noi}/-(C${rowsIdx.int}+C${rowsIdx.prin}),"대출 없음")`, v: isNum(c.m.dscr1.v) ? c.m.dscr1.v : '대출 없음', s: 'num2' }]);
    rows.push([]);
    rows.push([{ v: '※ 이자·원금·대출잔액은 앱의 월별 상환 스케줄을 연 합계한 값입니다. 나머지 항목은 입력 시트를 참조하는 수식입니다.', s: 'note' }]);
    X.download([infoSheet(p, '투자분석'), { name: '입력', cols: [26, 20, 8], rows: inRows, freeze: 1 }, { name: '연도별현금흐름', cols: [28].concat(Array(H + 2).fill(16)), rows, freeze: 1 }, metricsSheet(Object.values(c.m).concat([res.val.m.vCap, res.val.m.vDcf, res.val.m.vComp, res.val.m.vRecon]))], `${App.safeFile(p.name)}_투자분석_${App.fileStamp()}`);
    App.toast('엑셀 파일을 내려받았습니다 (수식 포함)');
  }

  const xlDate = (s) => { const d = s ? new Date(String(s).slice(0, 10) + 'T00:00:00Z') : null; return d && !isNaN(d) ? { v: Math.round((d - Date.UTC(1899, 11, 30)) / 864e5), s: 'date' } : null; };
  function rentRollSheet(p, res) {
    const pm = res.pm;
    const head = ['층', '호실', '임차인', '업종', '임대면적(㎡)', '계약 시작', '계약 만료', '보증금', '월 임대료', '월 관리비', '렌트프리(월)', '미수금', '상태', '공실 시작일', '잔여기간(년)', 'WALE 대상', '연 임대료'].map(H_);
    const rows = [[B_('Rent Roll'), null, '기준일', xlDate(pm.asOf.toISOString().slice(0, 10))], head];
    const r0 = 3;
    pm.ts.forEach((t, i) => {
      const rr = r0 + i;
      rows.push([t.floor || '', t.unit || '', t.name || '', t.industry || '', isNum(t.area) ? { v: t.area, s: 'num2' } : null, xlDate(t.start), xlDate(t.end), won(t.deposit), won(t.rent), won(t.mgmt), isNum(N(t.rentFree)) ? N(t.rentFree) : null, won(t.arrears), t.vacant ? '공실' : '임대', xlDate(t.vacantSince),
        { f: `IF(AND(M${rr}="임대",ISNUMBER(G${rr})),MAX(0,(G${rr}-$D$1)/365),0)`, v: isNum(t.remYears) ? t.remYears : 0, s: 'num2' }, { f: `IF(AND(M${rr}="임대",ISNUMBER(G${rr}),G${rr}>=$D$1,OR(NOT(ISNUMBER(F${rr})),F${rr}<=$D$1)),1,0)`, v: t.active && isNum(t.remYears) ? 1 : 0 }, { f: `IF(M${rr}="임대",I${rr}*12,0)`, v: t.vacant ? 0 : (t.rent || 0) * 12, s: 'won' }]);
    });
    const rl = r0 + pm.ts.length - 1, tr = rl + 1;
    rows.push([B_('합계'), null, null, null, { f: `SUM(E${r0}:E${rl})`, s: 'num2' }, null, null, { f: `SUMIF(M${r0}:M${rl},"임대",H${r0}:H${rl})`, s: 'bwon' }, { f: `SUMIF(M${r0}:M${rl},"임대",I${r0}:I${rl})`, s: 'bwon' }, { f: `SUMIF(M${r0}:M${rl},"임대",J${r0}:J${rl})`, s: 'bwon' }, null, { f: `SUM(L${r0}:L${rl})`, s: 'bwon' }, null, null, null, null, { f: `SUM(Q${r0}:Q${rl})`, s: 'bwon' }]);
    rows.push([]);
    rows.push(['임대율(면적)', null, null, null, { f: `IFERROR(SUMIF(M${r0}:M${rl},"임대",E${r0}:E${rl})/E${tr},"계산 불가")`, v: isNum(pm.m.occ.v) ? pm.m.occ.v / 100 : null, s: 'bpct' }]);
    rows.push(['WALE(임대료 가중, 년)', null, null, null, { f: `IFERROR(SUMPRODUCT(O${r0}:O${rl},I${r0}:I${rl},P${r0}:P${rl})/SUMPRODUCT(I${r0}:I${rl},P${r0}:P${rl}),"계산 불가")`, v: pm.m.wale.v, s: 'num2' }]);
    rows.push(['WALE(면적 가중, 년)', null, null, null, { f: `IFERROR(SUMPRODUCT(O${r0}:O${rl},E${r0}:E${rl},P${r0}:P${rl})/SUMPRODUCT(E${r0}:E${rl},P${r0}:P${rl}),"계산 불가")`, v: pm.m.waleArea.v, s: 'num2' }]);
    return { name: 'Rent Roll', cols: [7, 8, 22, 12, 12, 12, 12, 15, 14, 14, 9, 13, 7, 12, 11, 9, 16], rows, freeze: 2 };
  }
  function xlsxRentRoll(p, res) {
    if (!res.pm.ts.length) return App.toast('Rent Roll 데이터가 없습니다', 'err');
    const pm = res.pm;
    const mo = [[H_('월'), H_('임대료 수입'), H_('관리비 수입'), H_('기타 수입'), H_('운영비'), H_('NOI'), H_('구분')]].concat(pm.monthly.map((x, i) => [x.month || '', won(N(x.rentIncome)), won(N(x.mgmtIncome)), won(N(x.otherIncome)), won(N(x.opex)), { f: `B${i + 2}+C${i + 2}+D${i + 2}-E${i + 2}`, v: x.noi, s: 'won' }, x.status || '']));
    const mt = [[H_('일자'), H_('항목'), H_('금액'), H_('구분')]].concat(pm.maint.map((x) => [xlDate(x.date), x.item || '', won(N(x.amount)), x.status || '']));
    mt.push([B_('합계'), null, { f: `SUM(C2:C${mt.length})`, s: 'bwon' }]);
    X.download([rentRollSheet(p, res), { name: '월별운영실적', cols: [10, 16, 16, 16, 16, 16, 8], rows: mo, freeze: 1 }, { name: '유지보수', cols: [12, 30, 16, 8], rows: mt, freeze: 1 }], `${App.safeFile(p.name)}_RentRoll_${App.fileStamp()}`);
    App.toast('Rent Roll 엑셀을 내려받았습니다');
  }
  function xlsxAM(p, res) {
    const am = res.am;
    const rows = [[H_('자산'), H_('매입가격'), H_('매입 NOI'), H_('현재 NOI'), H_('예산 NOI'), H_('시장 Cap'), H_('현재 평가액'), H_('매입 Cap'), H_('추정가치'), H_('현재 Cap'), H_('NOI 예산 대비')]];
    am.assets.forEach((a, i) => { const r = i + 2; rows.push([a.name, won(a.price), won(a.noiA), won(a.noiC), won(a.bud), pct(a.mcap), won(a.appr), { f: `IFERROR(C${r}/B${r},"")`, s: 'pct' }, { f: `IFERROR(D${r}/F${r},"")`, s: 'won' }, { f: `IFERROR(D${r}/IF(ISNUMBER(G${r}),G${r},I${r}),"")`, s: 'pct' }, { f: `IFERROR(D${r}-E${r},"")`, s: 'won' }]); });
    const bud = [[H_('항목'), H_('구분'), H_('예산'), H_('실적'), H_('차이'), H_('달성률')]].concat(am.budget.map((b, i) => [b.item || '', b.kind || '', won(b.bud), won(b.act), { f: `IFERROR(D${i + 2}-C${i + 2},"")`, s: 'won' }, { f: `IFERROR(D${i + 2}/C${i + 2},"")`, s: 'pct' }]));
    const cap = [[H_('연도'), H_('항목'), H_('금액'), H_('구분')]].concat(am.capex.map((c) => [N(c.year), c.item || '', won(N(c.amount)), c.status || '']));
    const sheets = [infoSheet(p, '자산운용'), { name: '자산별성과', cols: [22, 16, 16, 16, 16, 10, 16, 10, 16, 10, 16], rows, freeze: 1 }, { name: '예산대비실적', cols: [24, 8, 16, 16, 16, 10], rows: bud, freeze: 1 }, { name: 'CAPEX계획', cols: [8, 30, 16, 8], rows: cap, freeze: 1 }];
    if (res.pm.ts.length) sheets.push(rentRollSheet(p, res));
    sheets.push(metricsSheet(Object.values(am.m).concat(Object.values(res.pm.m))));
    X.download(sheets, `${App.safeFile(p.name)}_자산운용_${App.fileStamp()}`);
    App.toast('엑셀 파일을 내려받았습니다');
  }
  function xlsxFin(p, res) {
    const f = res.fin;
    const inRows = [[H_('항목'), H_('값')], ['자산가치', won(N(p.fin.value))], ['총 사업비', won(N(p.fin.totalCost))], ['연 NOI', won(N(p.fin.noi))], ['분석기간(개월)', N(p.fin.horizon)]];
    const tr = [[H_('구분'), H_('금융기관'), H_('금액'), H_('금리'), H_('수수료율'), H_('실행월'), H_('만기(개월)'), H_('상환방식'), H_('수수료'), H_('분석기간 이자')]];
    f.tr.forEach((t, i) => tr.push([t.kind, t.lender, won(t.P), pct(t.rate), pct(t.fee), t.start, t.term, R.AMORT_LABEL[t.amort], { f: `C${i + 2}*E${i + 2}`, v: t.feeAmt, s: 'won' }, won(t.totalInt)]));
    const n = f.tr.length + 1;
    tr.push([]);
    tr.push([B_('총 대출금'), null, { f: `SUMIF(A2:A${n},"<>자기자본",C2:C${n})`, v: f.debt, s: 'bwon' }]);
    const dr = tr.length;
    tr.push(['LTV', null, { f: `IFERROR(C${dr}/'입력'!B2,"계산 불가")`, v: isNum(f.m.ltv.v) ? f.m.ltv.v / 100 : null, s: 'pct' }]);
    tr.push(['LTC', null, { f: `IFERROR(C${dr}/'입력'!B3,"계산 불가")`, v: isNum(f.m.ltc.v) ? f.m.ltc.v / 100 : null, s: 'pct' }]);
    tr.push(['Debt Yield', null, { f: `IFERROR('입력'!B4/C${dr},"계산 불가")`, v: isNum(f.m.dy.v) ? f.m.dy.v / 100 : null, s: 'pct' }]);
    tr.push(['DSCR', null, isNum(f.m.dscr.v) ? { v: f.m.dscr.v, s: 'num2' } : '계산 불가', '연 NOI ÷ 첫 12개월 정기 원리금']);
    tr.push(['ICR', null, isNum(f.m.icr.v) ? { v: f.m.icr.v, s: 'num2' } : '계산 불가', '연 NOI ÷ 첫 12개월 이자']);
    const ms = [[H_('월'), H_('이자'), H_('정기 원금'), H_('만기 일시상환'), H_('수수료'), H_('원리금 합계'), H_('월말 잔액')]].concat(f.months.map((m, i) => [m.m, won(m.int), won(m.prin), won(m.balloon), won(m.fee), { f: `SUM(B${i + 2}:E${i + 2})`, s: 'won' }, won(m.bal)]));
    ms.push([B_('합계'), { f: `SUM(B2:B${ms.length})`, s: 'bwon' }, { f: `SUM(C2:C${ms.length})`, s: 'bwon' }, { f: `SUM(D2:D${ms.length})`, s: 'bwon' }, { f: `SUM(E2:E${ms.length})`, s: 'bwon' }]);
    const off = [[H_('금융기관'), H_('금액'), H_('금리'), H_('수수료율'), H_('만기'), H_('상환방식'), H_('총 이자'), H_('총 금융비용'), H_('All-in 금리')]].concat(f.offers.filter((o) => o.ok).map((o, i) => [o.lender, won(o.P), pct(o.rate), pct(o.fee), o.term, R.AMORT_LABEL[o.amort], won(o.totalInt), { f: `G${i + 2}+B${i + 2}*D${i + 2}`, v: o.totalCost, s: 'won' }, pct(o.allIn)]));
    X.download([infoSheet(p, '금융검토'), { name: '입력', cols: [20, 20], rows: inRows }, { name: '트랜치', cols: [12, 18, 16, 9, 9, 8, 10, 14, 14, 16, 40], rows: tr, freeze: 1 }, { name: '월별상환', cols: [6, 16, 16, 16, 14, 16, 18], rows: ms, freeze: 1 }, { name: '금융기관비교', cols: [18, 16, 9, 9, 8, 14, 16, 16, 12], rows: off, freeze: 1 }, metricsSheet(Object.values(f.m))], `${App.safeFile(p.name)}_금융검토_${App.fileStamp()}`);
    App.toast('엑셀 파일을 내려받았습니다');
  }
  function xlsxCompare() {
    const sel = S.data.projects.filter((x) => S.compare.includes(x.id));
    if (!sel.length) return App.toast('비교할 프로젝트를 선택하세요', 'err');
    const today = App.today();
    const data = sel.map((q) => { const r = R.analyze(q, today); return { p: q, r, s: R.summary(q, r) }; });
    const rows = [[H_('지표')].concat(data.map((d) => H_(d.p.name)))];
    App.CMP_ROWS.forEach(([l, fn, raw]) => rows.push([l].concat(data.map((d) => { if (raw) { const v = raw(d.p, d.r, d.s); return isNum(v) ? (/IRR|ROI|율|Cap|LTV|Cash on/.test(l) && !/금액|가치|이익|사업비|매출|NOI|NPV/.test(l) ? { v: v / 100, s: 'pct' } : /Multiple|DSCR|WALE/.test(l) ? { v, s: 'num2' } : { v, s: 'won' }) : '—'; } return fn(d.p, d.r, d.s).replace(/<[^>]+>/g, ''); }))));
    X.download([{ name: '프로젝트비교', cols: [26].concat(data.map(() => 22)), rows, freeze: 1 }], `프로젝트비교_${App.fileStamp()}`);
    App.toast('비교표 엑셀을 내려받았습니다');
  }
  App.xlsx = { xlsxDev, xlsxInv, xlsxRentRoll, xlsxFin, xlsxAM, xlsxCompare, buildReport };
})();
