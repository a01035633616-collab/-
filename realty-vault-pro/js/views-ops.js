/* REALTY VAULT PRO — AM / PM / 리츠·펀드 / 가치평가 화면 */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, fm = App.fmt, h = App.h, F = App.F, K = App.K, MV = App.MV;
  const isNum = R.isNum, N = R.N, PY = R.PY;
  const V = App.views;
  const mA = (v) => App.moneyAxis(v);
  const STATUS = ['확정', '예상'];

  /* ================= 자산관리 AM ================= */
  V.am = {
    render(p, res) {
      const assets = h.card('보유 자산 <small>NOI는 연간</small>', App.Grid(p, 'am.assets', [
        { k: 'name', l: '자산명', w: 130 }, { k: 'price', l: '매입가격', kind: 'money', w: 100 }, { k: 'noiAcq', l: '매입 시 NOI', kind: 'money', w: 100 },
        { k: 'noiCur', l: '현재 NOI', kind: 'money', w: 100 }, { k: 'budgetNoi', l: '예산 NOI', kind: 'money', w: 100 }, { k: 'marketCap', l: '시장 Cap Rate', kind: 'pct', w: 80 },
        { k: 'appraisal', l: '현재 평가액(선택)', kind: 'money', w: 100 }, { k: 'area', l: '임대 가능 면적', kind: 'area', w: 90 }, { k: 'leasedArea', l: '임대면적', kind: 'area', w: 90 },
      ]) + `<div class="row-btns">${h.btn('투자분석·PM 값으로 자산 추가', 'am-from-inv', '', 'sm ghost')}</div>`);
      const sim = h.card('가치 변동 · 임대료 인상 · 운영비 절감 시뮬레이션', h.grid(
        F(p, 'am.noiDelta', 'NOI 변동률', 'pct') + F(p, 'am.capDelta', 'Cap Rate 변동', 'bp') +
        F(p, 'am.rentIncome', '연 임대수입 (비우면 PM 연동)', 'money', { linked: res.pm.rentM ? res.pm.rentM * 12 : null }) + F(p, 'am.rentUp', '임대료 인상률', 'pct') + F(p, 'am.opexCut', '연 운영비 절감액', 'money'), 5));
      const reno = h.card('리모델링 투자수익 분석', h.grid(
        F(p, 'am.reno.cost', '리모델링 투자비', 'money') + F(p, 'am.reno.baseRent', '대상 면적 연 임대수입', 'money') + F(p, 'am.reno.uplift', '리모델링 후 임대료 상승률', 'pct') +
        F(p, 'am.reno.downtime', '공사기간 임대 중단', 'mo') + F(p, 'am.reno.opexChange', '연 운영비 증가(감소는 음수)', 'money') + F(p, 'am.reno.cap', '적용 Cap Rate (비우면 포트폴리오)', 'pct'), 3));
      const capex = h.card('CAPEX 집행 계획', App.Grid(p, 'am.capexPlan', [{ k: 'year', l: '연도', kind: 'int', w: 70 }, { k: 'item', l: '항목', w: 200 }, { k: 'amount', l: '금액', kind: 'money', w: 120 }, { k: 'status', l: '구분', kind: 'select', options: STATUS, blank: false, def: '예상' }]));
      const bud = h.card('예산 대비 실적', App.Grid(p, 'am.budget', [{ k: 'item', l: '항목', w: 180 }, { k: 'kind', l: '구분', kind: 'select', options: ['수입', '비용'], blank: false, def: '수입' }, { k: 'budget', l: '예산', kind: 'money', w: 120 }, { k: 'actual', l: '실적(확정)', kind: 'money', w: 120 },
        { k: '_v', l: '차이', ro: (r) => (isNum(N(r.actual)) && isNum(N(r.budget)) ? `<span class="${(N(r.actual) - N(r.budget)) * (r.kind === '비용' ? -1 : 1) < 0 ? 'neg' : 'pos'}">${fm.won(N(r.actual) - N(r.budget))}</span>` : '—') },
        { k: '_p', l: '달성률', ro: (r) => (isNum(N(r.actual)) && N(r.budget) ? fm.pct((N(r.actual) / N(r.budget)) * 100) : '—') }]));
      const hold = h.card('보유 vs 매각 전략 비교 <small>투자분석 모듈 연동</small>', h.grid(F(p, 'am.curValue', '현재 매각 가능가격', 'money', { hint: '비우면 AM 추정가치 사용' }), 4));
      return assets + `<div id="out">${this.out(p, res)}</div>` + sim + `<div id="out-sim"></div>` + reno + `<div id="out-reno"></div>` + capex + bud + hold + `<div id="out-hold"></div>`;
    },
    out(p, res) {
      const A = res.am;
      const rows = A.assets.map((a) => `<tr><td>${esc(a.name)}</td><td class="r">${MV(a.acqCap)}</td><td class="r">${fm.won(a.noiC)}</td><td class="r">${MV(a.value)}</td><td class="r">${MV(a.curCap)}</td><td class="r">${MV(a.occ)}</td><td class="r ${a.gain < 0 ? 'neg' : 'pos'}">${fm.won(a.gain)}</td><td class="r ${a.noiVar < 0 ? 'neg' : ''}">${fm.won(a.noiVar)}</td></tr>`);
      const kp = `<div class="kpis">${K(A.m.portNoi)}${App.kpiCustom('포트폴리오 가치', 'Portfolio Value', A.assets.length ? A.valT : null, 'won', '현재 평가액(없으면 NOI÷시장Cap)')}${K(A.m.portCap)}${K(res.pm.m.occ, { label: '임대율 (PM 기준)' })}${K(res.pm.m.wale, { label: 'WALE (PM Rent Roll)' })}${K(res.pm.m.waleArea)}</div>`;
      const perf = A.assets.length ? Charts.xy({ labels: A.assets.map((a) => a.name), series: [{ name: '매입 시 NOI', values: A.assets.map((a) => a.noiA) }, { name: '예산 NOI', values: A.assets.map((a) => a.bud) }, { name: '현재 NOI', values: A.assets.map((a) => a.noiC) }], fmt: mA, height: 230 }) : '';
      const ind = res.pm.industry.length ? Charts.donut({ items: res.pm.industry.map((x) => ({ label: x.k, value: x.rent })), fmt: (v) => fm.won(v) + '/월', title: '임차인 업종 구성 (월 임대료 기준)' }) : '<div class="ch-empty">PM Rent Roll을 입력하면 임차인 구성이 표시됩니다</div>';
      return kp + h.card('자산별 운영 성과 · 가치평가', App.tbl(['자산', '#매입 Cap', '#현재 NOI', '#추정가치(NOI÷시장Cap)', '#현재가치 기준 Cap', '#임대율', '#평가손익', '#NOI 예산 대비'], rows) + perf) +
        `<div class="cols-2">${h.card('임차인 구성 분석', ind)}${h.card('임대차 만기 분포 (PM 연동)', res.pm.dist.length ? Charts.xy({ labels: res.pm.dist.map((d) => d.year + ''), series: [{ name: '만기 임대료(월)', values: res.pm.dist.map((d) => d.rent) }], fmt: mA, height: 220 }) : '<div class="ch-empty">데이터 없음</div>')}</div>`;
    },
    after(p, res) {
      const A = res.am;
      const sim = document.getElementById('out-sim');
      if (sim) {
        let grid = '<div class="ch-empty">자산의 현재 NOI·시장 Cap Rate를 입력하면 가치 민감도표가 표시됩니다</div>';
        if (A.grid) {
          const all = A.grid.vals.flat().filter(isNum), mn = Math.min(...all), mx = Math.max(...all);
          grid = `<div class="tbl-wrap"><table class="tbl heat"><thead><tr><th>NOI 변동 ＼ Cap 변동</th>${A.grid.cd.map((c) => `<th class="r">${c > 0 ? '+' : ''}${c}bp<br><small>${fm.pct(A.m.portCap.v + c / 100)}</small></th>`).join('')}</tr></thead><tbody>${A.grid.nd.map((n, i) => `<tr><th>${n > 0 ? '+' : ''}${n}%</th>${A.grid.vals[i].map((v) => `<td class="r" style="${heat(v, mn, mx, A.grid.base)}" data-tip="가치 ${fm.won(v)} · 현재 대비 ${fm.pct(((v - A.grid.base) / A.grid.base) * 100)}">${fm.won(v, true)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        }
        sim.innerHTML = h.card('NOI · Cap Rate 변동에 따른 자산가치', `<div class="kpis">${K(A.m.valChange)}${K(A.m.valDiff, { sign: true })}${K(A.m.rentUpNoi, { sign: true })}${K(A.m.rentUpVal, { sign: true })}${K(A.m.opexVal, { sign: true })}</div>${grid}<div class="muted sm">가치 = NOI ÷ Cap Rate · 단위 ${S.data.settings.money} · 투자검토용 추정치</div>`);
      }
      const reno = document.getElementById('out-reno');
      if (reno) reno.innerHTML = `<div class="kpis">${K(A.m.renoNoi, { sign: true })}${K(A.m.renoLost)}${K(A.m.yoc)}${K(A.m.renoVal, { sign: true })}${K(A.m.renoPb)}</div>` +
        (A.capex.length ? h.card('연도별 CAPEX', Charts.xy({ labels: [...new Set(A.capex.map((c) => c.year))].sort().map(String), series: STATUS.map((st) => ({ name: st, values: [...new Set(A.capex.map((c) => c.year))].sort().map((y) => R.sum(A.capex.filter((c) => c.year === y && (c.status || '예상') === st).map((c) => N(c.amount)))) })), stacked: true, fmt: mA, height: 200 })) : '');
      const hold = document.getElementById('out-hold');
      if (hold) {
        const cv = isNum(N(p.am.curValue)) ? N(p.am.curValue) : A.valT || null;
        const hv = R.holdVsSell(p, cv);
        const et = R.exitTiming(p);
        hold.innerHTML = hv ? `<div class="kpis">${App.kpiCustom('즉시 매각 시 자기자본 회수', 'Sell Now (Equity)', hv.sellNow, 'won', '현재가 × (1−매각비) − 대출 − 보증금')}${App.kpiCustom('보유 시 현재가치', 'Hold PV (Equity)', hv.pvHold, 'won', '할인율로 할인한 보유기간 BTCF + 매각 회수액')}${App.kpiCustom('보유 − 매각 차이', 'Hold − Sell', hv.diff, 'won', hv.better + ' 유리', true)}</div>
          ${et ? App.tbl(['매각 시점', '#Levered IRR', '#Unlevered IRR', '#EM'], et.map((x) => `<tr><td>${x.year}년 후</td><td class="r">${fm.pct(x.irrL)}</td><td class="r">${fm.pct(x.irrU)}</td><td class="r">${fm.x(x.em)}</td></tr>`)) : ''}
          ${h.note('보유 시 가치는 투자분석의 할인율·보유기간·Exit Cap 가정에 따르며, 현재 대출 잔액은 투자분석의 초기 대출금으로 근사합니다.', 'sm')}` : h.note('투자분석 필수 입력과 현재 매각 가능가격(또는 AM 추정가치)이 있어야 비교할 수 있습니다.');
      }
    },
  };
  function heat(v, mn, mx, base) {
    if (!isNum(v)) return '';
    const t = mx > mn ? (v - mn) / (mx - mn) : 0.5;
    const hue = 4 + t * 128;
    return `background:hsla(${hue},62%,45%,.38)` + (Math.abs(v - base) < 1 ? ';outline:2px solid var(--fg)' : '');
  }
  App.heat = heat;
  App.acts['am-from-inv'] = () => {
    const p = App.project(), c = R.invCalc(p), pm = R.pmCalc(p, App.today());
    if (!c.ok && !pm.ts.length) return App.toast('투자분석 또는 PM 데이터가 필요합니다', 'err');
    p.am.assets.push({ name: p.name, price: c.ok ? c.r.price : null, noiAcq: c.ok ? Math.round(c.model.years[0].noi) : null, noiCur: c.ok ? Math.round(c.model.years[0].noi) : null, marketCap: c.ok && c.r.exitMode === 'cap' ? c.r.exitCap : null, area: pm.totalArea || null, leasedArea: pm.leasedArea || null });
    App.touch(p); App.render();
  };

  /* ================= 임대관리 PM ================= */
  V.pm = {
    render(p, res) {
      const head = h.card('기준일', h.grid(F(p, 'pm.asOf', '분석 기준일 (비우면 오늘)', 'date'), 4));
      const rr = h.card('Rent Roll <small>임대료·관리비는 월 금액 · 공실은 상태를 "공실"로</small>', App.Grid(p, 'pm.tenants', [
        { k: 'floor', l: '층', w: 50 }, { k: 'unit', l: '호실', w: 60 }, { k: 'name', l: '임차인', w: 130 }, { k: 'industry', l: '업종', w: 90 },
        { k: 'area', l: '임대면적', kind: 'area', w: 80 }, { k: 'start', l: '계약 시작', kind: 'date' }, { k: 'end', l: '계약 만료', kind: 'date' },
        { k: 'deposit', l: '보증금', kind: 'money', w: 90 }, { k: 'rent', l: '월 임대료', kind: 'money', w: 90 }, { k: 'mgmt', l: '월 관리비', kind: 'money', w: 90 },
        { k: 'rentFree', l: '렌트프리', kind: 'mo', w: 60 }, { k: 'arrears', l: '연체·미수금', kind: 'money', w: 90 },
        { k: 'status', l: '상태', kind: 'select', options: ['임대', '공실'], blank: false, def: '임대' }, { k: 'vacantSince', l: '공실 시작일', kind: 'date' },
      ]), { tools: h.btn('Rent Roll 엑셀 다운로드', 'xlsx-rr', '', 'sm primary') });
      const mt = h.card('시설 유지보수 비용', App.Grid(p, 'pm.maintenance', [{ k: 'date', l: '일자', kind: 'date' }, { k: 'item', l: '항목', w: 200 }, { k: 'amount', l: '금액', kind: 'money', w: 120 }, { k: 'status', l: '구분', kind: 'select', options: STATUS, blank: false, def: '확정' }]));
      const mo = h.card('월별 운영 실적', App.Grid(p, 'pm.monthly', [{ k: 'month', l: '월', kind: 'month' }, { k: 'rentIncome', l: '임대료 수입', kind: 'money', w: 110 }, { k: 'mgmtIncome', l: '관리비 수입', kind: 'money', w: 110 }, { k: 'otherIncome', l: '기타 수입', kind: 'money', w: 100 }, { k: 'opex', l: '운영비', kind: 'money', w: 110 }, { k: 'status', l: '구분', kind: 'select', options: STATUS, blank: false, def: '확정' },
        { k: '_n', l: 'NOI', ro: (r) => fm.won(R.Z(r.rentIncome) + R.Z(r.mgmtIncome) + R.Z(r.otherIncome) - R.Z(r.opex)) }]));
      const bd = h.card('연간 운영 예산', App.Grid(p, 'pm.budget', [{ k: 'item', l: '항목', w: 180 }, { k: 'kind', l: '구분', kind: 'select', options: ['수입', '비용'], blank: false, def: '비용' }, { k: 'budget', l: '연간 예산', kind: 'money', w: 120 }, { k: 'actual', l: '실적(누계, 선택)', kind: 'money', w: 120 },
        { k: '_r', l: '집행률', ro: (r) => (isNum(N(r.actual)) && N(r.budget) ? fm.pct((N(r.actual) / N(r.budget)) * 100) : '—') }]));
      return head + rr + `<div id="out">${this.out(p, res)}</div>` + mt + mo + bd + '<div id="out-ops"></div>';
    },
    out(p, res) {
      const P = res.pm, m = P.m;
      if (!P.ts.length) return h.note('Rent Roll을 입력하면 임대 현황·만기 알림·WALE이 계산됩니다.');
      const kp = `<div class="kpis">${K(m.occ, { good: 90 })}${K(m.wale)}${K(m.waleArea)}${K(m.rentM)}${K(m.rentA)}${K(m.depositT)}${K(m.arrears, { good: 0, lower: true })}
        ${App.kpiCustom('월 관리비 합계', 'Monthly Service Charge', P.mgmtM, 'won', '월간')}${App.kpiCustom('실효 월 임대료', 'Effective Rent', P.effRentM, 'won', '렌트프리 반영 (계약기간 평균)')}</div>`;
      const alerts = P.alerts.length ? App.tbl(['D-day', '층/호', '임차인', '#임대면적', '계약 만료', '#월 임대료', '알림'], P.alerts.map((t) => `<tr class="${t.daysToExp < 0 ? 'neg' : t.daysToExp <= 90 ? 'warn' : ''}"><td>${t.daysToExp < 0 ? '만료 ' + -t.daysToExp + '일 경과' : 'D-' + t.daysToExp}</td><td>${esc(t.floor)} ${esc(t.unit)}</td><td>${esc(t.name)}</td><td class="r">${fm.m2(t.area)}</td><td>${esc(t.end)}</td><td class="r">${fm.won(t.rent)}</td><td>${t.daysToExp < 0 ? '<span class="tag neg">만료(확인 필요)</span>' : t.daysToExp <= 90 ? '<span class="tag neg">90일 이내</span>' : t.daysToExp <= 180 ? '<span class="tag warn">180일 이내</span>' : '<span class="tag">1년 이내</span>'}</td></tr>`)) : '<div class="muted">1년 이내 만기 예정 계약이 없습니다.</div>';
      const vac = P.ts.filter((t) => t.vacant);
      const vacT = vac.length ? App.tbl(['층/호', '#면적', '공실 시작일', '#공실 기간'], vac.map((t) => `<tr><td>${esc(t.floor)} ${esc(t.unit)}</td><td class="r">${fm.m2(t.area)}</td><td>${esc(t.vacantSince || '—')}</td><td class="r">${isNum(t.vacDays) ? t.vacDays + '일' : '—'}</td></tr>`)) : '<div class="muted">공실 없음</div>';
      const fl = Charts.xy({ labels: P.floors.map((f) => f.floor), series: [{ name: '임대', values: P.floors.map((f) => f.leased), color: '#2BB3A3' }, { name: '공실', values: P.floors.map((f) => f.area - f.leased), color: '#E5675C' }], stacked: true, fmt: (v) => fm.m2(v).replace(/\s.*/, ''), height: 240, yLabel: '면적(㎡)' });
      const dist = Charts.xy({ labels: P.dist.map((d) => d.year + '년'), series: [{ name: '만기 면적(㎡)', values: P.dist.map((d) => d.area) }, { name: '만기 월 임대료', type: 'line', axis: 2, values: P.dist.map((d) => d.rent), color: '#E0A93B' }], fmt: (v) => App.numFmt(v, 0), fmt2: mA, height: 240 });
      const flT = App.tbl(['층', '#임대 가능', '#임대', '#임대율', '#월 임대료', '호실(공실)'], P.floors.map((f) => `<tr><td>${esc(f.floor)}</td><td class="r">${fm.m2(f.area)}</td><td class="r">${fm.m2(f.leased)}</td><td class="r">${f.area ? fm.pct((f.leased / f.area) * 100) : '—'}</td><td class="r">${fm.won(f.rent)}</td><td>${f.units}${f.vacUnits ? ` (<span class="neg">${f.vacUnits}</span>)` : ''}</td></tr>`));
      return App.warnList(P.warn) + kp + `<div class="cols-2">${h.card('임대차 만료 예정 알림 (1년 이내)', alerts)}${h.card('공실 현황 · 공실 기간', vacT)}</div>` +
        `<div class="cols-2">${h.card('층별 임대 현황', fl + flT)}${h.card('임대차 만기 분포', dist)}</div>`;
    },
    after(p, res) {
      const el = document.getElementById('out-ops');
      if (!el) return;
      const P = res.pm;
      const mo = P.monthly;
      el.innerHTML = (mo.length ? h.card('월별 운영 실적 추이', Charts.xy({ labels: mo.map((x) => x.month || '-'), series: [{ name: '수입', values: mo.map((x) => x.inc), color: '#2BB3A3' }, { name: '운영비', values: mo.map((x) => -R.Z(x.opex)), color: '#E5675C' }, { name: 'NOI', type: 'line', values: mo.map((x) => x.noi), color: '#E0A93B' }], fmt: mA, height: 230 }) + `<div class="kpis">${App.kpiCustom('실적 수입 합계', 'Actual Income', P.actInc, 'won', mo.length + '개월')}${App.kpiCustom('실적 운영비 합계', 'Actual OPEX', P.actOpex, 'won', mo.length + '개월')}${App.kpiCustom('실적 NOI 합계', 'Actual NOI', P.actInc - P.actOpex, 'won', '확정·예상 포함', true)}${App.kpiCustom('유지보수비 합계', 'Maintenance', P.maintTotal, 'won', '확정 ' + fm.won(P.maintConf))}</div>`) : '');
    },
  };

  /* ================= 리츠 · 펀드 ================= */
  V.reit = {
    render(p, res) {
      const bs = h.card('리츠 재무 정보', h.grid(
        F(p, 'reit.totalAssets', '총자산(장부)', 'money', { req: true }) + F(p, 'reit.totalLiab', '총부채', 'money', { req: true }) + F(p, 'reit.propValue', '보유 부동산 가치(시가)', 'money') + F(p, 'reit.propBook', '부동산 장부가액', 'money', { hint: '입력 시 NAV를 시가 조정' }) +
        F(p, 'reit.shares', '발행주식수', 'num') + F(p, 'reit.price', '주가', 'wonps') + F(p, 'reit.netIncome', '당기순이익', 'money') + F(p, 'reit.depreciation', '감가상각비', 'money') +
        F(p, 'reit.gainOnSale', '자산매각이익(손실은 음수)', 'money') + F(p, 'reit.recurringCapex', '반복적 자본적 지출', 'money') + F(p, 'reit.dividends', '배당금 총액', 'money') + F(p, 'reit.mgmtFee', '운용보수', 'money') + F(p, 'reit.fundSize', '펀드 설정액', 'money'), 4));
      const ffo = h.card('FFO · AFFO 산정 기준 <small>조정 항목 수정 가능</small>', F(p, 'reit.ffoBasis', '적용 산정 기준', 'textarea', { rows: 2 }) +
        `<div class="cols-2"><div><h4>FFO 추가 조정 항목</h4>${App.Grid(p, 'reit.ffoAdj', [{ k: 'on', l: '적용', kind: 'bool' }, { k: 'label', l: '항목', w: 160 }, { k: 'sign', l: '가감', kind: 'select', options: [['+', '(+) 가산'], ['-', '(−) 차감']], blank: false, def: '+' }, { k: 'amount', l: '금액', kind: 'money', w: 100 }])}</div>
        <div><h4>AFFO 추가 조정 항목</h4>${App.Grid(p, 'reit.affoAdj', [{ k: 'on', l: '적용', kind: 'bool' }, { k: 'label', l: '항목', w: 160 }, { k: 'sign', l: '가감', kind: 'select', options: [['+', '(+) 가산'], ['-', '(−) 차감']], blank: false, def: '-' }, { k: 'amount', l: '금액', kind: 'money', w: 100 }])}</div></div>`);
      const as = h.card('보유 자산 <small>NOI 연간</small>', App.Grid(p, 'reit.assets', [{ k: 'name', l: '자산명', w: 160 }, { k: 'value', l: '자산가치', kind: 'money', w: 120 }, { k: 'noi', l: 'NOI', kind: 'money', w: 120 }]));
      const fund = h.card('부동산 펀드 — 투자자 · 분배 워터폴 <small>유럽식(펀드 전체) · 연 단위</small>', h.grid(F(p, 'fund.pref', '우선수익률(연복리)', 'pct') + F(p, 'fund.carry', '성과보수율(GP)', 'pct') + F(p, 'fund.catchUp', 'GP Catch-up 적용 (100%)', 'bool'), 3) +
        `<div class="cols-2"><div><h4>투자자별 출자금</h4>${App.Grid(p, 'fund.investors', [{ k: 'name', l: '투자자', w: 150 }, { k: 'cls', l: '구분', w: 60 }, { k: 'commit', l: '출자금', kind: 'money', w: 120 }])}</div>
        <div><h4>연도별 분배가능 현금 (펀드 전체)</h4>${App.Grid(p, 'fund.dists', [{ k: 'year', l: '연차', kind: 'int', w: 60 }, { k: 'amount', l: '분배가능 현금', kind: 'money', w: 140 }])}<div class="row-btns">${h.btn('투자분석 자기자본 현금흐름 불러오기', 'fund-from-inv', '', 'sm ghost')}</div></div></div>`);
      return bs + ffo + as + `<div id="out">${this.out(p, res)}</div>` + fund + '<div id="out-fund"></div>';
    },
    out(p, res) {
      const m = res.reit.m;
      const kp = `<div class="kpis">${K(m.nav, { big: true })}${K(m.navPs)}${K(m.pnav)}${K(m.ffo, { big: true })}${K(m.affo)}${K(m.ffoPs)}${K(m.pffo)}${K(m.divYield)}${K(m.payout)}${K(m.payoutFfo)}${K(m.payoutAffo)}${K(m.debtRatio)}${K(m.lta)}${K(m.portNoi)}${K(m.portYield)}${K(m.feeRate)}</div>`;
      const ffoT = App.tbl(['FFO / AFFO 산정 과정', '#금액'], [
        ...m.ffo.used.map((u) => `<tr><td>${esc(u.label)}</td><td class="r">${fm.won(u.v)}</td></tr>`), `<tr class="tot"><td>FFO</td><td class="r">${MV(m.ffo)}</td></tr>`,
        ...m.affo.used.slice(1).map((u) => `<tr><td>${esc(u.label)}</td><td class="r">${fm.won(u.v)}</td></tr>`), `<tr class="tot"><td>AFFO</td><td class="r">${MV(m.affo)}</td></tr>`]);
      const as = res.reit.assets;
      const asT = App.tbl(['자산', '#자산가치', '#투자 비중', '#NOI', '#NOI 수익률'], as.map((a) => `<tr><td>${esc(a.name)}</td><td class="r">${fm.won(a.value)}</td><td class="r">${fm.pct(a.weight)}</td><td class="r">${fm.won(a.noi)}</td><td class="r">${fm.pct(a.yield)}</td></tr>`));
      return App.warnList(res.reit.warn) + kp + `<div class="cols-2">${h.card('FFO · AFFO 브리지', ffoT + `<div class="muted sm">${esc(p.reit.ffoBasis || '')}</div>`)}${h.card('자산별 투자 비중', Charts.donut({ items: as.map((a) => ({ label: a.name, value: a.value })), fmt: (v) => fm.won(v) }) + asT)}</div>`;
    },
    after(p, res) {
      const el = document.getElementById('out-fund');
      if (!el) return;
      const w = res.fund;
      if (!w.ok) { el.innerHTML = (w.missing ? App.missBox(w.missing, '워터폴') : '') + App.warnList(w.warn); return; }
      const rows = w.rows.map((r) => `<tr><td>${r.year}년차</td><td class="r">${fm.won(r.amount)}</td><td class="r">${fm.won(r.roc)}</td><td class="r">${fm.won(r.prefAccr)}</td><td class="r">${fm.won(r.pref)}</td><td class="r">${fm.won(r.catchup)}</td><td class="r">${fm.won(r.lpSplit)}</td><td class="r">${fm.won(r.gpSplit)}</td><td class="r"><b>${fm.won(r.lp)}</b></td><td class="r"><b>${fm.won(r.gp)}</b></td></tr>`);
      const inv = App.tbl(['투자자', '구분', '#출자금', '#지분율', '#분배금 합계', '#수익', '#배수', '#IRR'], w.inv.map((i) => `<tr><td>${esc(i.name)}</td><td>${esc(i.cls)}</td><td class="r">${fm.won(i.commit)}</td><td class="r">${fm.pct(i.share)}</td><td class="r">${fm.won(i.dist)}</td><td class="r ${i.profit < 0 ? 'neg' : 'pos'}">${fm.won(i.profit)}</td><td class="r">${fm.x(i.multiple)}</td><td class="r">${fm.pct(i.irr)}</td></tr>`));
      el.innerHTML = App.warnList(w.warn) + `<div class="kpis">${App.kpiCustom('총 출자금', 'Total Commitment', w.C, 'won', '')}${App.kpiCustom('총 분배액', 'Total Distributions', w.total, 'won', '')}${App.kpiCustom('LP 분배 합계', 'LP Distributions', w.lpTot, 'won', '')}${App.kpiCustom('GP 성과보수', 'GP Carry', w.gpTot, 'won', 'Catch-up + 성과 분배')}${App.kpiCustom('펀드 IRR (보수 전)', 'Gross Fund IRR', w.fundIrr, 'pct', '')}</div>` +
        h.card('워터폴 분배 내역', `<div class="tbl-wrap"><table class="tbl sm"><thead><tr><th>연차</th><th class="r">분배가능 현금</th><th class="r">① 출자금 반환</th><th class="r">우선수익 발생</th><th class="r">② 우선수익</th><th class="r">③ GP Catch-up</th><th class="r">④ LP 분배</th><th class="r">④ GP 성과보수</th><th class="r">LP 합계</th><th class="r">GP 합계</th></tr></thead><tbody>${rows.join('')}</tbody></table></div><div class="muted sm">분배 순서: ① 출자금 전액 반환 → ② 우선수익(${p.fund.pref || 0}% 연복리, 미반환 출자금+미지급 우선수익 기준) → ③ ${p.fund.catchUp ? 'GP Catch-up(누적 분배이익의 ' + (p.fund.carry || 0) + '%까지 GP 100%)' : 'Catch-up 없음'} → ④ 잔여 LP ${100 - (p.fund.carry || 0)}% : GP ${p.fund.carry || 0}%</div>`) +
        `<div class="cols-2">${h.card('투자자별 분배 결과', inv)}${h.card('연도별 LP / GP 분배', Charts.xy({ labels: w.rows.map((r) => r.year + '년'), series: [{ name: 'LP', values: w.rows.map((r) => r.lp || 0) }, { name: 'GP', values: w.rows.map((r) => r.gp || 0), color: '#E0A93B' }], stacked: true, fmt: mA, height: 220 }))}</div>`;
    },
  };
  App.acts['fund-from-inv'] = () => {
    const p = App.project(), c = R.invCalc(p);
    if (!c.ok) return App.toast('투자분석 필수 입력을 먼저 완료하세요', 'err');
    p.fund.dists = c.model.cfL.slice(1).map((v, i) => ({ year: i + 1, amount: Math.round(v) }));
    if (!p.fund.investors.length) p.fund.investors = [{ name: 'LP (투자분석 자기자본)', cls: 'LP', commit: Math.round(c.model.equity) }];
    App.touch(p); App.render(); App.toast('자기자본 현금흐름을 분배가능 현금으로 불러왔습니다');
  };

  /* ================= 가치평가 ================= */
  V.val = {
    render(p, res) {
      const dis = h.note('<b>투자검토용 추정치</b> — 본 결과는 공식 감정평가액(「감정평가 및 감정평가사에 관한 법률」에 따른 감정평가)이 아니며, 담보·회계·법적 목적에 사용할 수 없습니다.', 'warn');
      const cap = h.card('① 수익환원법 (직접환원)', h.grid(F(p, 'val.noi', '안정화 NOI (연)', 'money', { req: true }) + F(p, 'val.cap', 'Cap Rate (환원율)', 'pct', { req: true }), 4) + `<div class="row-btns">${h.btn('투자분석 1년차 NOI 불러오기', 'val-from-inv', '', 'sm ghost')}</div>`);
      const dcf = h.card('② DCF 분석', h.grid(F(p, 'val.dcf.noi1', '1년차 NOI', 'money', { req: true }) + F(p, 'val.dcf.growth', 'NOI 상승률(연)', 'pct', { req: true }) + F(p, 'val.dcf.hold', '보유기간', 'yr', { req: true }) + F(p, 'val.dcf.disc', '할인율', 'pct', { req: true }) +
        F(p, 'val.dcf.exitCap', 'Exit Cap Rate', 'pct', { req: true }) + F(p, 'val.dcf.saleCost', '매각비용률', 'pct') + F(p, 'val.dcf.capex', '연 CAPEX', 'money'), 4));
      const comp = h.card('③ 거래사례 비교 <small>실제 확인한 거래사례만 입력 · 보정률은 % (예: 시점 +2)</small>', h.grid(F(p, 'val.subjGfa', '대상 연면적', 'area', { req: true }) + F(p, 'val.subjLand', '대상 토지면적', 'area') + F(p, 'val.compBasis', '대표값', 'select', { options: [['mean', '평균'], ['median', '중위값']], blank: false }), 4) +
        App.Grid(p, 'val.comps', [{ k: 'loc', l: '소재지', w: 140 }, { k: 'date', l: '거래일', kind: 'date' }, { k: 'price', l: '거래가격', kind: 'money', w: 100 }, { k: 'landArea', l: '토지면적', kind: 'area', w: 80 }, { k: 'gfa', l: '연면적', kind: 'area', w: 80 },
          { k: 'rent', l: '월 임대료(평당)', kind: 'won', w: 90 }, { k: 'adjTime', l: '시점 보정', kind: 'pct', w: 60 }, { k: 'adjLoc', l: '위치 보정', kind: 'pct', w: 60 }, { k: 'adjInd', l: '개별 보정', kind: 'pct', w: 60 }, { k: 'source', l: '출처', w: 100 }, { k: 'status', l: '구분', kind: 'select', options: STATUS, blank: false, def: '확정' },
          { k: '_p', l: '연면적 평당가', ro: (r) => (isNum(N(r.price)) && N(r.gfa) ? fm.wonpy(N(r.price) / (N(r.gfa) / PY)) : '—') }]));
      const w = h.card('방식별 가중치 (종합 추정)', h.grid(F(p, 'val.w.cap', '수익환원법', 'num') + F(p, 'val.w.dcf', 'DCF', 'num') + F(p, 'val.w.comp', '거래사례비교', 'num'), 3));
      return dis + cap + dcf + comp + w + `<div id="out">${this.out(p, res)}</div>`;
    },
    out(p, res) {
      const v = res.val, m = v.m;
      const kp = `<div class="kpis">${K(m.vCap, { big: true })}${K(m.vDcf, { big: true })}${K(m.vComp, { big: true })}${K(m.vRecon, { big: true })}${m.impliedCap ? K(m.impliedCap) : ''}</div>`;
      const vals = [['수익환원법', m.vCap.v], ['DCF', m.vDcf.v], ['거래사례비교', m.vComp.v], ['가중 종합', m.vRecon.v]];
      const ch = Charts.xy({ labels: vals.map((x) => x[0]), series: [{ name: '추정가치', values: vals.map((x) => x[1]), colorFn: (_, i) => (i === 3 ? '#E0A93B' : '#4C8DFF') }], fmt: mA, height: 240 });
      const dcfT = v.dcfRows ? App.tbl(['연차', '#NOI', '#CF(NOI−CAPEX)', '#할인계수', '#현재가치'], v.dcfRows.map((r) => `<tr><td>${r.t}</td><td class="r">${fm.won(r.noi)}</td><td class="r">${fm.won(r.cf)}</td><td class="r">${(1 / r.df).toFixed(4)}</td><td class="r">${fm.won(r.pv)}</td></tr>`).concat([`<tr class="sub"><td>잔존가치(순매각가)</td><td></td><td class="r">${fm.won(v.tv)}</td><td class="r">${(v.pvT / v.tv).toFixed(4)}</td><td class="r">${fm.won(v.pvT)}</td></tr>`, `<tr class="tot"><td>DCF 가치</td><td colspan="3"></td><td class="r">${MV(m.vDcf)}</td></tr>`])) : '';
      const cT = v.comps.length ? App.tbl(['소재지', '거래일', '#거래가격', '#연면적 평당가', '#토지 평당가', '#보정계수', '#보정 평당가', '출처', '구분'], v.comps.map((c) => `<tr><td>${esc(c.loc)}</td><td>${esc(c.date || '')}</td><td class="r">${fm.won(c.price)}</td><td class="r">${fm.wonpy(c.ppy)}</td><td class="r">${fm.wonpy(c.lpy)}</td><td class="r">${isNum(c.adj) ? c.adj.toFixed(3) : '—'}</td><td class="r"><b>${fm.wonpy(c.appy)}</b></td><td class="sm">${esc(c.source || '')}</td><td>${c.status === '예상' ? '<span class="tag warn">예상</span>' : '<span class="tag pos">확정</span>'}</td></tr>`).concat([`<tr class="sub"><td colspan="6">보정 평당가 평균 / 중위값 / 최소~최대</td><td class="r" colspan="3">${fm.wonpy(v.compMean)} / ${fm.wonpy(v.compMedian)} / ${fm.wonpy(v.compMin)}~${fm.wonpy(v.compMax)}</td></tr>`])) : '';
      return App.warnList(v.warn) + kp + `<div class="cols-2">${h.card('방식별 추정가치 비교', ch)}${h.card('DCF 현금흐름 현재가치', dcfT || '<div class="ch-empty">DCF 입력 필요</div>')}</div>` + (cT ? h.card('거래사례 평당가 비교', cT) : '');
    },
  };
  App.acts['val-from-inv'] = () => {
    const p = App.project(), c = R.invCalc(p);
    if (!c.ok) return App.toast('투자분석 필수 입력을 먼저 완료하세요', 'err');
    const n = Math.round(c.model.years[0].noi);
    p.val.noi = n;
    p.val.dcf = Object.assign(p.val.dcf || {}, { noi1: n, growth: p.val.dcf && isNum(N(p.val.dcf.growth)) ? p.val.dcf.growth : c.r.rentGrowth, hold: c.r.hold, disc: c.r.discount, exitCap: c.r.exitMode === 'cap' ? c.r.exitCap : (p.val.dcf || {}).exitCap, saleCost: c.r.saleCostRate, capex: c.r.capex });
    App.touch(p); App.render(); App.toast('투자분석 값을 불러왔습니다 (Cap Rate는 직접 입력)');
  };
})();
