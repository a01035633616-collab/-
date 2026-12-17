/* REALTY VAULT PRO — 토지·건축 / 개발 사업수지 / 투자분석 / 금융·PF 화면 */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, fm = App.fmt, h = App.h, F = App.F, K = App.K, MV = App.MV;
  const isNum = R.isNum, N = R.N, PY = R.PY;
  const V = App.views;
  const mA = (v) => App.moneyAxis(v);
  const warnList = (ws) => (ws && ws.length ? `<ul class="risks">${ws.map((w) => `<li>${App.lvTag(w.lv)}${esc(w.msg)}</li>`).join('')}</ul>` : '');
  App.warnList = warnList;
  const missBox = (list, what) => (list && list.length ? h.note(`<b>${what || '계산'}에 필요한 필수 입력이 누락되었습니다</b> — 임의의 값으로 계산하지 않습니다.<br>누락: ${list.map((x) => `<span class="tag miss">${esc(x)}</span>`).join(' ')}`, 'err') : '');
  App.missBox = missBox;

  /* ================= 토지 및 건축 규모 ================= */
  const JIMOK = ['대', '전', '답', '임야', '잡종지', '공장용지', '창고용지', '주차장', '도로', '학교용지', '기타'];
  V.land = {
    render(p, res) {
      const L = p.land;
      const zone = R.ZONES.find((z) => z.name === L.zone);
      const inputs = h.card('대지 정보', h.grid(
        F(p, 'land.address', '소재지', 'text', { ph: '지번 또는 도로명 주소 (직접 입력)', wide: true }) +
        F(p, 'land.jimok', '지목', 'select', { options: JIMOK }) +
        F(p, 'land.zone', '용도지역', 'select', { options: R.ZONES.map((z) => [z.name, `${z.name} (법정 상한 ${z.bcr}% / ${z.far}%)`]), rr: true, req: true }) +
        F(p, 'land.use', '개발 용도', 'text', { ph: '예: 오피스텔·근린생활시설' }) +
        F(p, 'land.site', '대지면적', 'area', { req: true }) +
        F(p, 'land.landPrice', '토지 매입금액', 'money', { hint: '금액 또는 평당가 중 하나 입력' }) +
        F(p, 'land.landPricePerPy', '토지 평당 매입가격', 'ppa', { hint: '매입금액 미입력 시 평당가 × 면적' }), 4)) +
        h.card('건축 계획 <small>실제 적용값(조례·지구단위계획 등) — 법정 상한과 구분</small>', h.grid(
          F(p, 'land.bcr', '적용 건폐율', 'pct', { req: true, hint: zone ? `법정 상한 ${zone.bcr}% (조례·지구단위계획 확인)` : '용도지역 선택 시 법정 상한 표시' }) +
          F(p, 'land.far', '적용 용적률', 'pct', { req: true, hint: zone ? `법정 상한 ${zone.far}% (조례·인센티브 확인)` : '' }) +
          F(p, 'land.floorsAbove', '지상 층수', 'int') +
          F(p, 'land.floorsBelow', '지하 층수', 'int') +
          F(p, 'land.basementPlate', '지하층 바닥면적(1개층)', 'area', { hint: '층별 면적표가 없을 때 사용' }) +
          F(p, 'land.plannedGFA', '인허가(계획) 지상 연면적', 'area', { hint: '설계·인허가 확정 면적이 있으면 입력' }) +
          F(p, 'land.effRatio', '전용률', 'pct', { req: true }) +
          F(p, 'land.nonSaleArea', '비임대·비분양 면적', 'area', { hint: '관리실·공용시설 등 (선택)' }) +
          F(p, 'land.inclBasement', '지하 면적을 임대·분양 면적에 포함', 'bool'), 4)) +
        h.card('층별 면적 <small>입력 시 지상·지하 연면적은 이 표의 합계로 계산</small>', App.Grid(p, 'land.floors', [
          { k: 'floor', l: '층', w: 70 }, { k: 'type', l: '구분', kind: 'select', options: ['지상', '지하'], blank: false, def: '지상' },
          { k: 'area', l: '바닥면적', kind: 'area', w: 120 }, { k: 'use', l: '용도', w: 160 },
        ], { foot: (rows) => `<tr><td></td><td>합계</td><td></td><td class="r calc">${fm.m2(R.sum(rows.map((r) => N(r.area))))}</td><td></td><td></td></tr>` }));
      return inputs + `<div id="out">${this.out(p, res)}</div>`;
    },
    out(p, res) {
      const m = res.land.m, raw = res.land.raw, zone = res.land.zone;
      const kp = `<div class="kpis">${K(m.sitePy)}${K(m.landPrice)}${K(m.landPerPy)}${K(m.foot)}${K(m.gfaFar)}${K(m.gfaAbove)}${K(m.gfaBelow)}${K(m.gfaTotal, { big: true })}${K(m.leasable)}${K(m.saleable)}${K(m.netArea)}${K(m.landPerGfa)}${K(m.floorsNeed)}</div>`;
      const cmp = App.tbl(['구분', '#건폐율', '#최대 건축면적', '#용적률', '#지상 연면적 한도', '비고'], [
        `<tr><td><b>법정 상한</b> (단순 계산)</td><td class="r">${zone ? zone.bcr + '%' : '—'}</td><td class="r">${MV(m.footLegal)}</td><td class="r">${zone ? zone.far + '%' : '—'}</td><td class="r">${MV(m.gfaLegal)}</td><td class="sm">국토계획법 시행령 제84·85조 상한. <b>인허가 가능 면적 아님</b></td></tr>`,
        `<tr><td><b>적용 기준</b> (조례·지구단위 등)</td><td class="r">${isNum(N(p.land.bcr)) ? p.land.bcr + '%' : '—'}</td><td class="r">${MV(m.foot)}</td><td class="r">${isNum(N(p.land.far)) ? p.land.far + '%' : '—'}</td><td class="r">${MV(m.gfaFar)}</td><td class="sm">사용자 입력 적용 비율</td></tr>`,
        `<tr><td><b>실제 계획</b></td><td class="r">${isNum(raw.site) && isNum(planFoot(p)) ? fm.pct((planFoot(p) / raw.site) * 100) : '—'}</td><td class="r">${fm.m2(planFoot(p))}</td><td class="r">${isNum(raw.gfaAbove) && raw.site ? fm.pct((raw.gfaAbove / raw.site) * 100) : '—'}</td><td class="r">${MV(m.gfaAbove)}</td><td class="sm">${esc(raw.aboveSrc || '—')}</td></tr>`,
      ]);
      const chart = Charts.xy({ labels: ['최대 건축면적', '지상 연면적'], series: [{ name: '법정 상한', values: [m.footLegal.v, m.gfaLegal.v], color: '#A3AFC2' }, { name: '적용 기준', values: [m.foot.v, m.gfaFar.v], color: '#4C8DFF' }, { name: '실제 계획', values: [planFoot(p), raw.gfaAbove], color: '#2BB3A3' }], fmt: (v) => fm.m2(v).replace(/\s.*/, ''), yLabel: S.data.settings.area === '평' ? '㎡(내부)' : '㎡', height: 250 });
      return `${warnList(res.land.warn)}${kp}
        <div class="cols-2">${h.card('법정 한도 vs 적용 기준 vs 실제 계획', cmp + h.note('법정 상한은 용도지역별 법률상 최대치로, 실제 허용 건폐율·용적률은 지자체 도시계획조례, 지구단위계획, 일조·사선·주차·높이 제한 등에 따라 낮아질 수 있습니다. 인허가 가능 여부는 별도 검토가 필요합니다.', 'sm'))}
        ${h.card('건축 규모 시각화 (입면 개념도)', massing(p, res))}</div>${h.card('면적 비교', chart)}`;
    },
  };
  function planFoot(p) { const ab = (p.land.floors || []).filter((f) => f.type !== '지하' && isNum(N(f.area))); return ab.length ? Math.max(...ab.map((f) => N(f.area))) : null; }
  function massing(p, res) {
    const L = p.land, m = res.land.m, site = N(L.site);
    if (!isNum(site) || site <= 0) return '<div class="ch-empty">대지면적을 입력하면 표시됩니다</div>';
    const W = 560, H = 360, gx = 60, gw = 440, ground = 250, fh = 11;
    const sc = (a) => (a / site) * gw;
    let floors = (L.floors || []).filter((f) => isNum(N(f.area)));
    let above = floors.filter((f) => f.type !== '지하').map((f) => N(f.area));
    let below = floors.filter((f) => f.type === '지하').map((f) => N(f.area));
    if (!above.length && isNum(m.foot.v)) { const n = N(L.floorsAbove) || m.floorsNeed.v || 0; const tot = m.gfaAbove.v || 0; for (let i = 0; i < n; i++) above.push(Math.min(m.foot.v, Math.max(0, tot - m.foot.v * i))); above = above.filter((x) => x > 0); }
    if (!below.length && isNum(N(L.floorsBelow)) && isNum(N(L.basementPlate))) for (let i = 0; i < N(L.floorsBelow); i++) below.push(N(L.basementPlate));
    const maxF = Math.min(40, above.length);
    const scaleH = Math.min(fh, (ground - 30) / Math.max(1, maxF, isNum(m.gfaLegal.v) && isNum(m.footLegal.v) ? Math.ceil(m.gfaLegal.v / m.footLegal.v) : 1));
    let g = `<svg class="chart massing" viewBox="0 0 ${W} ${H}">`;
    g += `<rect x="${gx}" y="${ground}" width="${gw}" height="4" class="site"/><text class="ax" x="${gx}" y="${ground + 20}">대지 ${fm.m2(site)}</text>`;
    if (isNum(m.footLegal.v) && isNum(m.gfaLegal.v)) { const n = Math.ceil(m.gfaLegal.v / m.footLegal.v); const w = sc(m.footLegal.v); g += `<rect x="${gx + (gw - w) / 2}" y="${ground - n * scaleH}" width="${w}" height="${n * scaleH}" class="env-legal" data-tip="법정 상한 엔벨로프: 건축면적 ${fm.m2(m.footLegal.v)} × ${n}개층 ≈ ${fm.m2(m.gfaLegal.v)}"/>`; }
    if (isNum(m.foot.v) && isNum(m.gfaFar.v)) { const n = Math.ceil(m.gfaFar.v / m.foot.v); const w = sc(m.foot.v); g += `<rect x="${gx + (gw - w) / 2}" y="${ground - n * scaleH}" width="${w}" height="${n * scaleH}" class="env-app" data-tip="적용 기준 엔벨로프: ${fm.m2(m.foot.v)} × ${n}개층 ≈ ${fm.m2(m.gfaFar.v)}"/>`; }
    above.slice(0, 40).forEach((a, i) => { const w = sc(a); g += `<rect x="${gx + (gw - w) / 2}" y="${ground - (i + 1) * scaleH}" width="${w}" height="${scaleH - 1}" class="fl-a" data-tip="지상 ${i + 1}층: ${fm.m2(a)}"/>`; });
    below.slice(0, 10).forEach((a, i) => { const w = sc(a); g += `<rect x="${gx + (gw - w) / 2}" y="${ground + 6 + i * scaleH}" width="${w}" height="${scaleH - 1}" class="fl-b" data-tip="지하 ${i + 1}층: ${fm.m2(a)}"/>`; });
    g += `</svg><div class="mass-leg"><span><i class="env-legal"></i>법정 상한</span><span><i class="env-app"></i>적용 건폐율·용적률</span><span><i class="fl-a"></i>지상층(계획)</span><span><i class="fl-b"></i>지하층</span></div>`;
    return g;
  }

  /* ================= 개발 사업수지 ================= */
  V.dev = {
    render(p, res) {
      const d = p.dev, r = res.dev.r;
      const lc = res.land.raw;
      const top = h.card('사업 개요', h.grid(
        F(p, 'dev.type', '개발 유형', 'select', { options: R.DEV_TYPES, blank: false }) +
        F(p, 'dev.curve', '공사비 집행 곡선', 'select', { options: [['linear', '균등(직선)'], ['scurve', 'S-커브']], blank: false }) +
        F(p, 'dev.taxOn', '세후 이익 계산(법인세 누진세율 적용)', 'bool', { hint: '적용 세율은 프로젝트 대시보드 "적용 가정값"에서 확인·수정' }) +
        F(p, 'dev.targetMargin', '목표 매출이익률(최대 토지가 산정용)', 'pct'), 4));
      const land = h.card('토지비', h.grid(
        F(p, 'dev.landPrice', '토지 매입금액', 'money', { req: true, linked: isNum(lc.landPrice) && !isNum(N(d.landPrice)) ? lc.landPrice : null, hint: '비우면 토지·건축 분석 값 연동' }) +
        F(p, 'dev.acqCost', '취득 관련 비용', 'money', { hint: `취득세·등기·중개 등 <a href="#" data-act="acq-tax" data-mod="dev">취득세 ${esc(p.assume.acqTaxRate)}% 적용</a>` }) +
        F(p, 'dev.demolition', '철거비', 'money') + F(p, 'dev.eviction', '명도비', 'money'), 4));
      const cost = h.card('공사비', h.grid(
        F(p, 'dev.gfa', '연면적', 'area', { req: true, linked: isNum(lc.gfaTotal) && !isNum(N(d.gfa)) ? lc.gfaTotal : null, hint: '비우면 토지·건축 전체 연면적 연동' }) +
        F(p, 'dev.constPerPy', '평당 건축공사비', 'ppa', { req: true }) +
        F(p, 'dev.design', '설계비', 'money') + F(p, 'dev.supervision', '감리비', 'money') +
        F(p, 'dev.levies', '각종 부담금', 'money', { hint: '학교용지·광역교통·기반시설 등' }) + F(p, 'dev.permit', '인허가 비용', 'money') +
        F(p, 'dev.contingencyRate', '예비비율 (직접공사비 대비)', 'pct'), 4));
      const sell = h.card('판매비 · 관리비', h.grid(F(p, 'dev.salesFeeRate', '분양대행 수수료율 (매출 대비)', 'pct') + F(p, 'dev.marketing', '광고 및 마케팅비', 'money') + F(p, 'dev.opex', '시행사 운영비(사업기간 합계)', 'money'), 3));
      const fin = h.card('자금 조달 <small>브릿지론 → 착공 시 본PF로 상환, 월초 잔액 기준 이자</small>', h.grid(
        F(p, 'dev.equity', '자기자본', 'money', { req: true }) +
        F(p, 'dev.bridgeAmt', '브릿지론 한도', 'money') + F(p, 'dev.bridgeRate', '브릿지론 금리(연)', 'pct') + F(p, 'dev.bridgeFeeRate', '브릿지 수수료(약정액 대비)', 'pct') +
        F(p, 'dev.pfAmt', '본PF 한도', 'money') + F(p, 'dev.pfRate', '본PF 금리(연)', 'pct') + F(p, 'dev.pfFeeRate', '본PF 수수료(약정액 대비)', 'pct'), 4));
      const sch = h.card('사업 일정 · 분양 <small>토지 매입월 = 0개월</small>', h.grid(
        F(p, 'dev.totalMonths', '사업기간', 'mo', { req: true }) + F(p, 'dev.constStart', '착공 시점', 'mo', { req: true, hint: '토지 매입 후 n개월' }) + F(p, 'dev.constMonths', '공사기간', 'mo', { req: true }) +
        F(p, 'dev.salesStart', '분양 개시 시점', 'mo', { req: true }) + F(p, 'dev.salesMonths', '분양기간', 'mo', { req: true }) + F(p, 'dev.salesRate', '예상 분양률', 'pct', { req: true }), 3) +
        `<h4>용도별 분양 계획</h4>` + App.Grid(p, 'dev.sales', [
          { k: 'use', l: '용도', w: 140 }, { k: 'area', l: '분양면적(계약면적)', kind: 'area', w: 140 }, { k: 'price', l: '평당 분양가격', kind: 'ppa', w: 140 },
          { k: '_rev', l: '분양가 총액(100%)', ro: (row) => (isNum(N(row.area)) && isNum(N(row.price)) ? fm.won((N(row.area) / PY) * N(row.price)) : '—') },
        ], { foot: (rows) => `<tr><td></td><td>합계</td><td class="r calc">${fm.m2(R.sum(rows.map((x) => N(x.area))))}</td><td></td><td class="r calc">${fm.won(R.sum(rows.map((x) => (isNum(N(x.area)) && isNum(N(x.price)) ? (N(x.area) / PY) * N(x.price) : 0))))}</td><td></td></tr>` }) +
        `<div class="muted sm">분양대금 회수: 계약금 ${p.assume.payDeposit}% · 중도금 ${p.assume.payMiddle}% · 잔금 ${p.assume.payBalance}% (가정값, 프로젝트 대시보드에서 수정)</div>`);
      return top + land + cost + sell + fin + sch + `<div id="out">${this.out(p, res)}</div>`;
    },
    out(p, res) {
      const D = res.dev, m = D.m;
      const tools = `${h.btn('사업수지 엑셀(수식 포함)', 'xlsx-dev', '', 'sm')}${h.btn('보고서', 'goto-report', 'data-type="feas"', 'sm ghost')}`;
      if (!D.ok) {
        return missBox((D.r.missing || []), '사업수지 계산') + warnList(D.warn) + `<div class="kpis">${K(m.landTotal)}${K(m.hard)}${K(m.soft)}${K(m.contingency)}${K(m.revenue)}</div>`;
      }
      const s = D.sim;
      const kp = `<div class="kpis">
        ${K(m.totalCost, { big: true })}${K(m.revenue, { big: true })}${K(m.profitPre, { big: true, sign: true })}${K(m.profitPost, { sign: true })}
        ${K(m.marginRev, { sign: true })}${K(m.marginCost, { sign: true })}${K(m.roeDev, { sign: true })}${K(m.eqIrrDev, { sign: true })}
        ${K(m.bepPrice)}${K(m.bepRate, { good: N(p.dev.salesRate), lower: true })}${K(m.maxLand)}${K(m.shortfall, { good: 0, lower: true })}
        ${K(m.finCost)}${K(m.peakDebt)}${K(m.tax)}</div>`;
      const gfaPy = D.r.gfa / PY, tc = s.totalCost;
      const line = (l, mm, v, cls) => `<tr class="${cls || ''}"><td>${l}</td><td class="r">${mm ? MV(mm) : fm.won(v)}</td><td class="r">${tc ? fm.pct(((mm ? mm.v : v) / tc) * 100) : '—'}</td><td class="r">${fm.wonpy((mm ? mm.v : v) / gfaPy)}</td></tr>`;
      const pl = App.tbl(['항목', '#금액', '#비중(총사업비)', '#연면적 평당'], [
        `<tr class="grp"><td colspan="4">매출</td></tr>`,
        ...D.r.salesRows.map((x) => `<tr><td class="ind">${esc(x.use)} (${fm.py(x.area / PY)} × ${fm.wonpy(x.rev / (x.area / PY))})</td><td class="r">${fm.won(x.rev * D.r.salesRate / 100)}</td><td></td><td></td></tr>`),
        `<tr class="sub"><td>총 분양매출 (분양률 ${D.r.salesRate}%)</td><td class="r">${MV(m.revenue)}</td><td></td><td class="r">${fm.wonpy(s.sold / gfaPy)}</td></tr>`,
        `<tr class="grp"><td colspan="4">사업비</td></tr>`,
        line('<span class="ind">토지 매입금액</span>', null, D.r.landPrice), line('<span class="ind">취득 관련 비용</span>', null, D.r.acqCost), line('<span class="ind">철거·명도비</span>', null, D.r.demolition + D.r.eviction),
        line('총 토지비', m.landTotal, null, 'sub'),
        line('직접공사비', m.hard), line('<span class="ind">설계·감리·부담금·인허가</span>', null, s.soft), line('간접공사비', m.soft, null, 'sub'), line('예비비', m.contingency),
        line('판매비 (분양대행·마케팅)', m.salesCost), line('시행사 운영비', null, s.opex),
        line('<span class="ind">이자 (브릿지+본PF)</span>', null, s.interest), line('<span class="ind">금융 수수료</span>', null, s.fees), line('총 금융비용', m.finCost, null, 'sub'),
        line('총 사업비', m.totalCost, null, 'tot'),
        `<tr class="tot ${s.profit < 0 ? 'neg' : 'pos'}"><td>세전 사업이익</td><td class="r">${MV(m.profitPre)}</td><td class="r">${fm.pct((s.profit / tc) * 100)}</td><td class="r">${fm.wonpy(s.profit / gfaPy)}</td></tr>`,
        D.r.taxOn ? `<tr><td>법인세 등</td><td class="r">${MV(m.tax)}</td><td></td><td></td></tr><tr class="tot"><td>세후 사업이익</td><td class="r">${MV(m.profitPost)}</td><td></td><td></td></tr>` : '',
      ]);
      const donut = Charts.donut({ items: [{ label: '토지비', value: s.landTotal }, { label: '직접공사비', value: s.hard }, { label: '간접공사비', value: s.soft }, { label: '예비비', value: s.cont }, { label: '판매비', value: s.salesCost }, { label: '운영비', value: s.opex }, { label: '금융비용', value: s.finCost }], fmt: (v) => fm.won(v), center: fm.won(tc, true), centerSub: S.data.settings.money });
      const rows = s.rows;
      const cf = Charts.xy({ labels: rows.map((x) => x.t + 'M'), series: [{ name: '분양 수입', values: rows.map((x) => x.salesIn), color: '#53B96A' }, { name: '사업비(이자 포함) 지출', values: rows.map((x) => -x.out), color: '#E5675C' }, { name: '브릿지 잔액', values: rows.map((x) => x.balB), type: 'line', axis: 2, color: '#E0A93B' }, { name: '본PF 잔액', values: rows.map((x) => x.balP), type: 'line', axis: 2, color: '#8E7CF0' }], stacked: true, fmt: mA, fmt2: mA, height: 320, yLabel: '월 현금흐름 / 대출잔액(우)', markX: s.C });
      const cum = []; let c0 = 0; s.eqFlows.forEach((v) => { c0 += v; cum.push(c0); });
      const table = monthlyTable(s);
      return warnList(D.warn) + kp + `<div class="cols-2-1">${h.card('사업수지표', pl, { tools })}${h.card('사업비 구성', donut)}</div>` +
        h.card(`월별 자금수지 <small>준공 ${s.C}개월차(점선) · 분석기간 0~${s.H}개월</small>`, cf) +
        h.card('월별 자금수지표 <small>토지 매입 → 착공 → 분양 → 준공 → 대출 상환</small>', table, { tools: h.btn('엑셀', 'xlsx-dev', '', 'sm') });
    },
  };
  function monthlyTable(s) {
    const cols = [['구분', (r) => '<span class="nowrap">' + esc(r.phase) + '</span>'], ['토지비', (r) => r.land + r.acq + r.demo], ['공사비', (r) => r.hard + r.contingency], ['간접비', (r) => r.soft], ['판매비', (r) => r.salesCost], ['운영비', (r) => r.opex], ['이자', (r) => r.intB + r.intP], ['수수료', (r) => r.fees], ['지출 계', (r) => r.out], ['분양수입', (r) => r.salesIn], ['자기자본', (r) => r.equityIn], ['브릿지 실행', (r) => r.bDraw], ['브릿지 상환', (r) => r.bRepay], ['PF 실행', (r) => r.pDraw], ['PF 상환', (r) => r.pRepay], ['추가조달', (r) => r.shortfall], ['브릿지 잔액', (r) => r.balB], ['PF 잔액', (r) => r.balP], ['현금 잔액', (r) => r.cash]];
    const v = (x) => (typeof x === 'number' ? (Math.abs(x) < 0.5 ? '<span class="muted">-</span>' : fm.won(x, true)) : x);
    const body = s.rows.map((r) => `<tr><th>${r.t}</th>${cols.map(([, f]) => `<td class="r">${v(f(r))}</td>`).join('')}</tr>`).join('');
    const tot = `<tr class="tot"><th>합계</th><td></td>${cols.slice(1).map(([l, f]) => (/잔액/.test(l) ? '<td></td>' : `<td class="r">${v(R.sum(s.rows.map(f)))}</td>`)).join('')}</tr>`;
    return `<div class="tbl-wrap tall"><table class="tbl mono sm sticky"><thead><tr><th>월</th>${cols.map((c) => `<th class="r">${c[0]}</th>`).join('')}</tr></thead><tbody>${body}</tbody><tfoot>${tot}</tfoot></table></div><div class="muted sm">단위: ${S.data.settings.money} · 이자는 월초 대출잔액 × 연금리 ÷ 12 (실행 전·상환 후 이자 없음) · 분양수입은 계약금·중도금·잔금 납부 일정 반영</div>`;
  }

  /* ================= 투자 분석 ================= */
  V.inv = {
    render(p, res) {
      const I = p.inv;
      const buy = h.card('매입', h.grid(F(p, 'inv.price', '부동산 매입가격', 'money', { req: true }) + F(p, 'inv.acqCost', '취득부대비용', 'money', { hint: `<a href="#" data-act="acq-tax" data-mod="inv">취득세 ${esc(p.assume.acqTaxRate)}% 적용</a> + 중개·법무·실사비 등` }), 4));
      const inc = h.card('임대 수입 <small>임대료·기타수입은 월 금액</small>', h.grid(
        F(p, 'inv.rent', '월 임대료', 'money', { req: true }) + F(p, 'inv.other', '월 기타수입', 'money', { hint: '주차·관리비 차익 등' }) +
        F(p, 'inv.vacancy', '공실률(공실·대손)', 'pct', { req: true }) + F(p, 'inv.rentGrowth', '임대료 상승률(연)', 'pct') +
        F(p, 'inv.deposit', '임대보증금', 'money') +
        F(p, 'inv.depositMode', '보증금 처리 방식', 'select', { options: [['financing', '자금조달(자기자본 차감·매각 시 반환)'], ['reserve', '별도적립(운용수익만 인식)']], blank: false, rr: true, hint: '한 가지 방식만 적용 — 중복 반영 방지' }) +
        (I.depositMode === 'reserve' ? F(p, 'inv.depositYield', '보증금 운용수익률(연)', 'pct') : ''), 4));
      const op = h.card('운영 <small>연 금액</small>', h.grid(F(p, 'inv.opex', '연 운영비(OPEX)', 'money', { req: true }) + F(p, 'inv.opexGrowth', '운영비 상승률(연)', 'pct') + F(p, 'inv.capex', '연 자본적 지출(CAPEX)', 'money'), 4));
      const loan = h.card('대출', h.grid(
        F(p, 'inv.loanMode', '대출금 입력 방식', 'select', { options: [['amount', '금액'], ['ltv', 'LTV 비율']], blank: false, rr: true }) +
        (I.loanMode === 'ltv' ? F(p, 'inv.ltv', 'LTV (매입가 대비)', 'pct') : F(p, 'inv.loanAmt', '대출금', 'money')) +
        F(p, 'inv.loanRate', '대출금리(연)', 'pct') + F(p, 'inv.loanFeeRate', '대출 취급수수료', 'pct') +
        F(p, 'inv.amort', '상환방식', 'select', { options: [['bullet', '만기일시상환'], ['annuity', '원리금균등상환'], ['equal', '원금균등상환']], blank: false }) +
        F(p, 'inv.amortYears', '상환(원금 분할) 기간', 'yr', { hint: '비우면 보유기간. 매각 시 잔액 일시상환' }), 3));
      const exit = h.card('보유 · 매각', h.grid(
        F(p, 'inv.hold', '보유기간', 'yr', { req: true }) + F(p, 'inv.discount', '할인율', 'pct', { req: true }) +
        F(p, 'inv.exitMode', '매각가격 산정', 'select', { options: [['cap', 'Exit Cap Rate 방식'], ['price', '직접 입력']], blank: false, rr: true }) +
        (I.exitMode === 'price' ? F(p, 'inv.exitPrice', '예상 매각가격', 'money', { req: true }) : F(p, 'inv.exitCap', 'Exit Cap Rate', 'pct', { req: true, hint: '(보유기간+1)년차 NOI ÷ Exit Cap' })) +
        F(p, 'inv.saleCostRate', '매각비용률', 'pct'), 3));
      return buy + inc + op + loan + exit + `<div id="out">${this.out(p, res)}</div>`;
    },
    out(p, res) {
      const C = res.inv, m = C.m;
      if (!C.ok) return missBox(C.r.missing, '투자분석') + warnList(C.warn) + `<div class="kpis">${K(m.totalInv)}${K(m.gpi)}${K(m.egi)}${K(m.noi)}${K(m.capIn)}</div>`;
      const M = C.model, H = C.r.hold;
      const kp = `<div class="kpis">${K(m.totalInv)}${K(m.equity)}${K(m.noi, { big: true })}${K(m.capIn)}${K(m.irrL, { big: true, good: C.r.discount })}${K(m.irrU, { good: C.r.discount })}
        ${K(m.npvL, { sign: true })}${K(m.npvU, { sign: true })}${K(m.em, { good: 1 })}${K(m.roi, { sign: true })}${K(m.roe, { sign: true })}${K(m.coc, { sign: true })}${K(m.cocAvg, { sign: true })}
        ${K(m.dscr1, { good: 1.2 })}${K(m.payback)}${K(m.salePrice)}${K(m.capInAll)}${K(m.gpi)}${K(m.egi)}</div>`;
      const ys = M.years;
      const col = (f, rr) => ys.slice(0, H).map((y, i) => `<td class="r">${fm.won(f(y, i), true)}</td>`).join('') + (rr ? '' : '');
      const exitCol = (v) => `<td class="r ex">${v === null ? '' : fm.won(v, true)}</td>`;
      const tr = (l, f, ex, cls, t0) => `<tr class="${cls || ''}"><th>${l}</th><td class="r">${t0 === undefined ? '' : fm.won(t0, true)}</td>${col(f)}${exitCol(ex === undefined ? null : ex)}</tr>`;
      const cfTable = `<div class="tbl-wrap"><table class="tbl mono sm sticky"><thead><tr><th>항목 (연간)</th><th class="r">매입 t0</th>${ys.slice(0, H).map((y) => `<th class="r">${y.y}년차</th>`).join('')}<th class="r ex">매각(${H}년말)</th></tr></thead><tbody>
        ${tr('임대료 수입', (y) => y.rentA)}${tr('기타 수입', (y) => y.otherA)}${C.r.depositMode === 'reserve' ? tr('보증금 운용수익', (y) => y.depInc) : ''}
        ${tr('GPI 잠재총수입', (y) => y.gpi, undefined, 'sub')}${tr('(−) 공실·대손', (y) => -y.vacLoss)}${tr('EGI 유효총수입', (y) => y.egi, undefined, 'sub')}
        ${tr('(−) OPEX 운영비', (y) => -y.opex)}${tr('NOI 순영업소득', (y) => y.noi, undefined, 'tot')}${tr('(−) CAPEX', (y) => -y.capex)}
        ${tr('CFBD 부채상환전 현금흐름', (y) => y.cfbd, M.netSale, 'sub', -M.totalInv)}
        ${tr('(−) 이자', (y) => -y.int)}${tr('(−) 원금상환', (y) => -y.prin)}${tr('대출잔액(연말)', (y) => y.bal)}
        ${tr('BTCF 세전현금흐름', (y) => y.btcf, undefined, 'tot')}
        <tr><th>매각: 매각가 / 매각비 / 대출상환 / 보증금반환</th><td></td>${ys.slice(0, H).map(() => '<td></td>').join('')}<td class="r ex sm">${fm.won(M.salePrice, true)} / −${fm.won(M.saleCost, true)} / −${fm.won(M.loanBal, true)} / −${fm.won(M.depFin, true)}</td></tr>
        <tr class="tot"><th>자기자본 현금흐름 (Levered)</th>${M.cfL.map((c, i) => `<td class="r ${c < 0 ? 'neg' : ''}">${fm.won(c, true)}</td>`).join('')}<td class="r ex">${fm.won(M.exitEq, true)} 포함</td></tr>
        <tr class="sub"><th>총투자 현금흐름 (Unlevered)</th>${M.cfU.map((c) => `<td class="r ${c < 0 ? 'neg' : ''}">${fm.won(c, true)}</td>`).join('')}<td></td></tr>
        </tbody></table></div><div class="muted sm">단위: ${S.data.settings.money} · 연간 · 세전 · 매각 연도 현금흐름에 매각 순회수액 포함 · 보증금 처리: ${C.r.depositMode === 'financing' ? '자금조달 방식(초기 자기자본 차감, 매각 시 반환)' : '별도적립 방식'}</div>`;
      let cum = 0;
      const chart = Charts.xy({ labels: ['t0'].concat(ys.slice(0, H).map((y) => y.y + '년')), series: [{ name: 'NOI', values: [null].concat(ys.slice(0, H).map((y) => y.noi)) }, { name: '자기자본 현금흐름', values: M.cfL, colorFn: (v) => (v < 0 ? '#E5675C' : '#2BB3A3') }, { name: '누적 자기자본 현금흐름', type: 'line', values: M.cfL.map((c) => (cum += c)), color: '#E0A93B' }], fmt: mA, height: 300 });
      const et = R.exitTiming(p) || [];
      const etChart = et.length ? Charts.xy({ labels: et.map((x) => x.year + '년'), series: [{ name: 'Levered IRR', type: 'line', values: et.map((x) => x.irrL) }, { name: 'Unlevered IRR', type: 'line', values: et.map((x) => x.irrU) }, { name: 'Equity Multiple', type: 'line', axis: 2, values: et.map((x) => x.em), dash: true }], fmt: (v) => fm.pct(v, true), fmt2: (v) => fm.x(v), height: 240, markX: et.findIndex((x) => x.year === H) }) : '';
      const etTbl = App.tbl(['매각 시점', '#예상 매각가', '#Levered IRR', '#Unlevered IRR', '#EM', '#NPV(Levered)'], et.map((x) => `<tr class="${x.year === H ? 'hl' : ''}"><td>${x.year}년 보유 후</td><td class="r">${fm.won(x.salePrice)}</td><td class="r">${fm.pct(x.irrL)}</td><td class="r">${fm.pct(x.irrU)}</td><td class="r">${fm.x(x.em)}</td><td class="r">${fm.won(x.npvL)}</td></tr>`));
      return warnList(C.warn) + kp + h.card('연도별 현금흐름 (세전)', cfTable, { tools: h.btn('엑셀(수식 포함)', 'xlsx-inv', '', 'sm') + h.btn('IM 보고서', 'goto-report', 'data-type="im"', 'sm ghost') }) +
        `<div class="cols-2">${h.card('NOI · 자기자본 현금흐름', chart)}${h.card('매각 시점별 기대수익률 <small>' + (C.r.exitMode === 'cap' ? 'Exit Cap 고정' : '매각가 고정') + '</small>', etChart + etTbl)}</div>`;
    },
  };

  /* ================= 금융 · PF ================= */
  const KINDS = ['브릿지론', '본PF', '선순위', '중순위', '후순위', '메자닌', '자기자본'];
  const AMORTS = [['bullet', '만기일시'], ['annuity', '원리금균등'], ['equal', '원금균등']];
  V.fin = {
    render(p, res) {
      const base = h.card('기준 정보', h.grid(
        F(p, 'fin.value', '자산가치(담보가치)', 'money', { req: true }) + F(p, 'fin.totalCost', '총 사업비(총 투자비)', 'money', { req: true }) +
        F(p, 'fin.noi', '연 NOI', 'money', { hint: 'DSCR·ICR·Debt Yield 계산용 (연간)' }) + F(p, 'fin.horizon', '분석기간', 'mo', { req: true }), 4) +
        `<div class="row-btns">${h.btn('투자분석 값 불러오기', 'fin-from-inv', '', 'sm ghost')}${h.btn('개발 사업수지 값 불러오기', 'fin-from-dev', '', 'sm ghost')}</div>`);
      const tr = h.card('자본 구조 · 금융기관별 대출 조건 <small>실행월 0 = 분석 시작</small>', App.Grid(p, 'fin.tranches', [
        { k: 'kind', l: '구분', kind: 'select', options: KINDS, blank: false, def: '선순위', w: 90 }, { k: 'lender', l: '금융기관', w: 120 },
        { k: 'amount', l: '약정·실행금액', kind: 'money', w: 110 }, { k: 'rate', l: '금리(연)', kind: 'pct', w: 70 }, { k: 'fee', l: '수수료', kind: 'pct', w: 60 },
        { k: 'start', l: '실행월', kind: 'int', w: 60, def: 0 }, { k: 'term', l: '만기(개월)', kind: 'int', w: 70 },
        { k: 'amort', l: '상환방식', kind: 'select', options: AMORTS, blank: false, def: 'bullet', w: 90 }, { k: 'amortMonths', l: '원금 분할기간(개월)', kind: 'int', w: 80 },
      ]));
      const cov = h.card('금융약정 기준 (Covenant)', h.grid(F(p, 'fin.cov.ltvMax', 'LTV 상한', 'pct') + F(p, 'fin.cov.dscrMin', 'DSCR 하한', 'x') + F(p, 'fin.cov.icrMin', 'ICR 하한', 'x') + F(p, 'fin.cov.dyMin', 'Debt Yield 하한', 'pct'), 4));
      const off = h.card('금융기관 제안 조건 비교', App.Grid(p, 'fin.offers', [
        { k: 'lender', l: '금융기관', w: 130 }, { k: 'amount', l: '대출금액', kind: 'money', w: 110 }, { k: 'rate', l: '금리(연)', kind: 'pct', w: 70 }, { k: 'fee', l: '수수료', kind: 'pct', w: 60 },
        { k: 'term', l: '만기(개월)', kind: 'int', w: 70 }, { k: 'amort', l: '상환방식', kind: 'select', options: AMORTS, blank: false, def: 'bullet' }, { k: 'amortMonths', l: '원금 분할기간', kind: 'int', w: 80 },
      ]) + '<div id="offers-out"></div>');
      return base + tr + cov + `<div id="out">${this.out(p, res)}</div>` + off;
    },
    out(p, res) {
      const f = res.fin, m = f.m;
      const miss = [];
      f.tr.forEach((t) => t.missing.length && miss.push(`${t.kind}(${t.lender}): ${t.missing.join(', ')}`));
      const kp = `<div class="kpis">${K(m.ltv, { good: N((p.fin.cov || {}).ltvMax) || 70, lower: true })}${K(m.ltc)}${K(m.dscr, { good: N((p.fin.cov || {}).dscrMin) || 1.2 })}${K(m.icr, { good: N((p.fin.cov || {}).icrMin) || 1.5 })}${K(m.dy)}${K(m.totalInt)}${K(m.totalFee)}${K(m.maxLoan)}${K(m.reqEquity)}</div>`;
      const covT = f.cov.length ? App.tbl(['약정 항목', '#기준', '#현재', '판정'], f.cov.map((c) => `<tr><td>${esc(c.name)}</td><td class="r">${c.lim}${c.unit}</td><td class="r">${isNum(c.val) ? c.val.toFixed(2) + c.unit : '—'}</td><td>${c.ok === null ? '<span class="tag">계산 불가</span>' : c.ok ? '<span class="tag pos">충족</span>' : '<span class="tag neg">미충족</span>'}</td></tr>`)) : '<div class="muted">약정 기준을 입력하면 충족 여부를 판정합니다.</div>';
      const trT = App.tbl(['구분', '금융기관', '#금액', '#금리', '상환', '#실행~만기', '#분석기간 이자', '#수수료', '#만기 잔액(차환)', '위험'], f.tr.map((t) => `<tr><td>${esc(t.kind)}</td><td>${esc(t.lender)}</td><td class="r">${fm.won(t.P)}</td><td class="r">${fm.pct(t.rate)}</td><td>${R.AMORT_LABEL[t.amort]}</td><td class="r">${t.start}~${isNum(t.term) ? t.start + t.term : '?'}M</td><td class="r">${fm.won(t.totalInt)}</td><td class="r">${fm.won(t.feeAmt)}</td><td class="r">${isNum(t.balloonAtMat) ? fm.won(t.balloonAtMat) : '—'}</td><td>${t.missing.length ? '<span class="tag miss">입력 누락</span>' : t.maturity < N(p.fin.horizon) ? '<span class="tag neg">차환 위험</span>' : '<span class="tag pos">기간 내 만기 없음</span>'}</td></tr>`).concat(f.equity ? [`<tr><td>자기자본</td><td>-</td><td class="r">${fm.won(f.equity)}</td><td colspan="7"></td></tr>`] : []));
      const stack = f.tr.length ? Charts.donut({ items: f.tr.map((t) => ({ label: `${t.kind} ${t.lender}`, value: t.P })).concat(f.equity ? [{ label: '자기자본', value: f.equity, color: '#A3AFC2' }] : []), fmt: (v) => fm.won(v), center: fm.won(f.debt + f.equity, true), centerSub: '총 자본' }) : '';
      const ms = f.months;
      const balChart = ms.length > 1 ? Charts.xy({ labels: ms.map((x) => x.m + 'M'), series: f.tr.filter((t) => t.rows).map((t) => ({ name: `${t.kind} ${t.lender}`, values: ms.map((x) => x.by[t.idx] || 0) })).concat([{ name: '월 이자', type: 'line', axis: 2, values: ms.map((x) => x.int), color: '#E5675C' }]), stacked: true, fmt: mA, fmt2: mA, height: 280, yLabel: '대출잔액 / 월이자(우)' }) : '';
      const sched = ms.length > 1 ? `<details><summary>월별 원리금 상환 스케줄 (${ms.length - 1}개월)</summary><div class="tbl-wrap tall"><table class="tbl mono sm sticky"><thead><tr><th>월</th><th class="r">이자</th><th class="r">정기 원금</th><th class="r">만기 일시상환</th><th class="r">수수료</th><th class="r">월말 잔액</th></tr></thead><tbody>${ms.map((x) => `<tr><th>${x.m}</th><td class="r">${fm.won(x.int, true)}</td><td class="r">${fm.won(x.prin, true)}</td><td class="r">${x.balloon ? fm.won(x.balloon, true) : '-'}</td><td class="r">${x.fee ? fm.won(x.fee, true) : '-'}</td><td class="r">${fm.won(x.bal, true)}</td></tr>`).join('')}</tbody></table></div></details>` : '';
      let devPF = '';
      if (res.dev.ok) {
        const s = res.dev.sim;
        devPF = h.card('개발사업 PF — 사업 진행에 따른 실제 대출잔액 기준 금융비용', `<div class="kpis">${K(res.dev.m.finCost)}${K(res.dev.m.peakDebt)}${App.kpiCustom('브릿지 실행액', 'Bridge Drawn', s.bridgeUsed, 'won', '한도 ' + fm.won(res.dev.r.bridgeAmt))}${App.kpiCustom('본PF 실행액', 'PF Drawn', s.pfUsed, 'won', '한도 ' + fm.won(res.dev.r.pfAmt))}${K(res.dev.m.shortfall)}</div>` +
          Charts.xy({ labels: s.rows.map((x) => x.t + 'M'), series: [{ name: '브릿지 잔액', values: s.rows.map((x) => x.balB), color: '#E0A93B' }, { name: '본PF 잔액', values: s.rows.map((x) => x.balP), color: '#8E7CF0' }, { name: '월 이자', type: 'line', axis: 2, values: s.rows.map((x) => x.intB + x.intP), color: '#E5675C' }], stacked: true, fmt: mA, fmt2: mA, height: 240 }) +
          h.note('개발 사업수지의 월별 자금수지 시뮬레이션에서 실제 인출·상환된 잔액으로 이자를 계산합니다 (약정 한도 전액에 이자를 부과하지 않음).', 'sm'));
      }
      return (miss.length ? missBox(miss, '대출 스케줄') : '') + (f.missingAll ? missBox(f.missingAll, '금융 분석') : '') + warnList(f.warn) + kp +
        `<div class="cols-2">${h.card('금융약정 충족 여부', covT + (f.caps && f.caps.length ? `<h4>최대 대출 가능금액 산정</h4>${App.tbl(['기준', '#한도'], f.caps.map((c) => `<tr><td>${c[0]}</td><td class="r">${fm.won(c[1])}</td></tr>`))}<div class="muted sm">기준 금리 ${fm.pct(f.refRate)} · ${R.AMORT_LABEL[f.refAmort]} 기준 연 상환상수 ${isNum(f.k) ? f.k.toFixed(4) : '—'}</div>` : ''))}${h.card('자본 구조 (Capital Stack)', stack)}</div>` +
        h.card('트랜치별 조건 · 만기 · 차환 위험', trT) + h.card('대출 잔액 · 이자 추이', balChart + sched, { tools: h.btn('엑셀', 'xlsx-fin', '', 'sm') + h.btn('금융검토보고서', 'goto-report', 'data-type="fin"', 'sm ghost') }) + devPF;
    },
    after(p, res) {
      const el = document.getElementById('offers-out');
      if (!el) return;
      const o = res.fin.offers;
      if (!o.length) { el.innerHTML = ''; return; }
      const ok = o.filter((x) => x.ok);
      el.innerHTML = App.tbl(['금융기관', '#금액', '#표면금리', '#수수료', '#만기', '상환', '#첫 달 상환액', '#총 이자', '#총 금융비용', '#All-in 금리(연)', ''], o.map((x) => x.ok ? `<tr class="${x.best ? 'hl' : ''}"><td>${esc(x.lender)}</td><td class="r">${fm.won(x.P)}</td><td class="r">${fm.pct(x.rate)}</td><td class="r">${fm.pct(x.fee)}</td><td class="r">${x.term}개월</td><td>${R.AMORT_LABEL[x.amort]}</td><td class="r">${fm.won(x.firstPay)}</td><td class="r">${fm.won(x.totalInt)}</td><td class="r">${fm.won(x.totalCost)}</td><td class="r"><b>${fm.pct(x.allIn)}</b></td><td>${x.best ? '<span class="tag pos">최저 비용</span>' : ''}</td></tr>` : `<tr><td>${esc(x.lender)}</td><td colspan="10" class="miss-v">${esc(x.err)}</td></tr>`)) +
        (ok.length ? Charts.xy({ labels: ok.map((x) => x.lender), series: [{ name: 'All-in 금리', values: ok.map((x) => x.allIn) }, { name: '표면금리', values: ok.map((x) => x.rate) }], fmt: (v) => fm.pct(v, true), height: 200 }) : '') +
        h.note('All-in 금리 = 수수료 차감 후 실수령액과 월별 원리금 상환액의 IRR을 연환산한 값 (수수료·상환구조를 반영한 실질 차입비용).', 'sm');
    },
  };
  App.acts['fin-from-inv'] = () => {
    const p = App.project(), c = R.invCalc(p);
    if (!c.ok) return App.toast('투자분석 필수 입력을 먼저 완료하세요', 'err');
    Object.assign(p.fin, { value: c.r.price, totalCost: c.model.totalInv, noi: Math.round(c.model.years[0].noi), horizon: c.r.hold * 12 });
    if (!p.fin.tranches.some((t) => t.kind !== '자기자본') && c.r.loan > 0) p.fin.tranches.push({ kind: '선순위', lender: '투자분석 대출', amount: c.r.loan, rate: c.r.loanRate, fee: c.r.loanFeeRate, start: 0, term: c.r.hold * 12, amort: c.r.amort, amortMonths: isNum(c.r.amortYears) ? c.r.amortYears * 12 : null });
    App.touch(p); App.render(); App.toast('투자분석 값을 불러왔습니다');
  };
  App.acts['fin-from-dev'] = () => {
    const p = App.project(), c = R.devCalc(p);
    if (!c.ok) return App.toast('개발 사업수지 필수 입력을 먼저 완료하세요', 'err');
    Object.assign(p.fin, { totalCost: Math.round(c.sim.totalCost), horizon: c.sim.H, value: p.fin.value || Math.round(c.sim.sold) });
    const d = c.r;
    if (!p.fin.tranches.length) {
      if (d.equity) p.fin.tranches.push({ kind: '자기자본', lender: '시행사', amount: d.equity });
      if (d.bridgeAmt) p.fin.tranches.push({ kind: '브릿지론', lender: '', amount: d.bridgeAmt, rate: d.bridgeRate, fee: d.bridgeFeeRate, start: 0, term: Math.max(1, d.constStart), amort: 'bullet' });
      if (d.pfAmt) p.fin.tranches.push({ kind: '본PF', lender: '', amount: d.pfAmt, rate: d.pfRate, fee: d.pfFeeRate, start: d.constStart, term: c.sim.H - d.constStart, amort: 'bullet' });
    }
    App.touch(p); App.render(); App.toast('개발 사업수지 값을 불러왔습니다 (약정 한도 기준 — 실제 잔액은 아래 PF 섹션 참조)');
  };
  App.acts['goto-report'] = (el) => { App.reportType = el.dataset.type; App.go('report', S.pid); };
})();
