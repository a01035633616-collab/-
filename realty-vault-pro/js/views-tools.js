/* REALTY VAULT PRO — 민감도·시나리오 / 역산 계산기 / 시장·입지 화면 */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, fm = App.fmt, h = App.h, F = App.F;
  const isNum = R.isNum, N = R.N, PY = R.PY;
  const V = App.views;

  /* ================= 민감도 · 시나리오 ================= */
  const unitOf = (kind) => (kind === 'pct' ? '%' : kind === 'pp' ? '%p' : '개월');
  function mfmt(model, key) {
    const u = (R.SENS_METRICS[model].find((x) => x[0] === key) || [])[2];
    return u === 'won' ? (v) => fm.won(v) : u === 'x' ? (v) => fm.x(v) : (v) => fm.pct(v);
  }
  V.sens = {
    render(p, res) {
      const sc = p.scen;
      const model = sc.model === 'inv' ? 'inv' : 'dev';
      const vars = R.SENS_VARS[model], mets = R.SENS_METRICS[model];
      if (!mets.some((x) => x[0] === sc.metric)) sc.metric = mets[0][0];
      if (!vars.some((x) => x.k === sc.x)) sc.x = vars[model === 'dev' ? 3 : 1].k;
      if (!vars.some((x) => x.k === sc.y) || sc.y === sc.x) sc.y = vars.find((v) => v.k !== sc.x && (model === 'dev' ? v.k === 'constPerPy' : v.k === 'exitCap')).k;
      const ok = model === 'dev' ? res.dev.ok : res.inv.ok;
      const setup = h.card('분석 설정', h.grid(
        F(p, 'scen.model', '분석 모델', 'select', { options: [['dev', '개발 사업수지'], ['inv', '투자분석(매입·보유·매각)']], blank: false, rr: true }) +
        F(p, 'scen.metric', '결과 지표', 'select', { options: mets.map((x) => [x[0], x[1]]), blank: false, rr: true }), 4) +
        (ok ? '' : App.missBox((model === 'dev' ? res.dev.r.missing : res.inv.r.missing) || ['기본 모델 입력'], (model === 'dev' ? '개발 사업수지' : '투자분석') + ' 기준 모델')));
      if (!ok) return setup;
      const rng = h.card('1변수 민감도 변동 폭 (토네이도)', h.grid(vars.map((v) => F(p, `scen.ranges.${v.k}`, `${v.l} ±`, v.kind === 'mo' ? 'mo' : 'num', { ph: v.kind === 'pct' ? '10 (%)' : v.kind === 'pp' ? '1 (%p)' : '3 (개월)', hint: unitOf(v.kind) })).join(''), 4));
      const two = h.card('2변수 민감도 분석표 (히트맵)', h.grid(
        F(p, 'scen.x', '가로축 변수', 'select', { options: vars.map((v) => [v.k, v.l]), blank: false, rr: true }) + F(p, 'scen.xStep', '가로 간격', 'num', { ph: vars.find((v) => v.k === sc.x).kind === 'pct' ? '5' : vars.find((v) => v.k === sc.x).kind === 'pp' ? '0.5' : '3', hint: unitOf(vars.find((v) => v.k === sc.x).kind) }) +
        F(p, 'scen.y', '세로축 변수', 'select', { options: vars.filter((v) => v.k !== sc.x).map((v) => [v.k, v.l]), blank: false, rr: true }) + F(p, 'scen.yStep', '세로 간격', 'num', { ph: vars.find((v) => v.k === sc.y).kind === 'pct' ? '5' : vars.find((v) => v.k === sc.y).kind === 'pp' ? '0.5' : '3', hint: unitOf(vars.find((v) => v.k === sc.y).kind) }), 4) + '<div id="out-two"></div>');
      const scen = h.card('시나리오 설정 <small>기준 대비 변동값 (% / %p / 개월)</small>', `<div class="tbl-wrap"><table class="tbl xl-like"><thead><tr><th>변수</th><th class="r">낙관적</th><th class="r">기준</th><th class="r">비관적</th></tr></thead><tbody>${vars.map((v) => `<tr><td>${v.l} <small class="muted">(${unitOf(v.kind)})</small></td>${['opt', 'base', 'pes'].map((c) => `<td><input type="text" inputmode="decimal" class="num manual-in" data-path="scen.cases.${c}.${v.k}" data-kind="num" value="${esc(App.toDisp((sc.cases[c] || {})[v.k], 'num'))}" placeholder="0"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      return setup + rng + `<div id="out">${this.out(p, res)}</div>` + two + scen + '<div id="out-scen"></div>';
    },
    out(p) {
      const sc = p.scen, model = sc.model === 'inv' ? 'inv' : 'dev', key = sc.metric;
      const f = mfmt(model, key);
      const tor = R.tornado(p, model, key, sc.ranges);
      const torT = App.tbl(['변수', '변동 폭', '#감소 시', '#기준', '#증가 시', '#변동 범위'], tor.map((t) => `<tr><td>${t.l}</td><td>±${t.rg}${unitOf(t.kind)}</td><td class="r ${t.lo < t.base ? 'neg' : 'pos'}">${f(t.lo)}</td><td class="r">${f(t.base)}</td><td class="r ${t.hi < t.base ? 'neg' : 'pos'}">${f(t.hi)}</td><td class="r">${isNum(t.swing) ? f(t.swing).replace('-', '') : '—'}</td></tr>`));
      // 1변수 선그래프 (상위 4개 변수, -2~+2 단계)
      const top = tor.slice(0, 4);
      const steps = [-2, -1, 0, 1, 2];
      const line = Charts.xy({ labels: steps.map((s) => (s > 0 ? '+' : '') + s + '단계'), series: top.map((t) => ({ name: `${t.l} (1단계=${t.rg / 2}${unitOf(t.kind)})`, type: 'line', values: R.sensOne(p, model, key, t.k, steps.map((s) => (s * t.rg) / 2)).map((x) => x.y) })), fmt: (v) => f(v), height: 260, zero: false });
      return `<div class="cols-2">${h.card('토네이도 차트 — 변수별 영향도', Charts.tornado({ rows: tor, fmt: f }))}${h.card('변수 변화에 따른 결과 추이', line)}</div>` + h.card('1변수 민감도 표', torT);
    },
    after(p) {
      const sc = p.scen, model = sc.model === 'inv' ? 'inv' : 'dev', key = sc.metric;
      const okModel = model === 'dev' ? R.devCalc(p).ok : R.invCalc(p).ok;
      if (!okModel) return;
      const f = mfmt(model, key);
      const vx = R.SENS_VARS[model].find((v) => v.k === sc.x), vy = R.SENS_VARS[model].find((v) => v.k === sc.y);
      const def = (v) => (v.kind === 'pct' ? 5 : v.kind === 'pp' ? 0.5 : 3);
      const xs = N(sc.xStep) || def(vx), ys = N(sc.yStep) || def(vy);
      const X = [-3, -2, -1, 0, 1, 2, 3].map((k) => +(k * xs).toFixed(6)), Y = [-3, -2, -1, 0, 1, 2, 3].map((k) => +(k * ys).toFixed(6));
      const g = R.sensTwo(p, model, key, sc.x, X, sc.y, Y);
      const all = g.flat().filter(isNum), mn = Math.min(...all), mx = Math.max(...all), base = g[3][3];
      const el = document.getElementById('out-two');
      if (el) el.innerHTML = `<div class="tbl-wrap"><table class="tbl heat"><thead><tr><th>${esc(vy.l)} ＼ ${esc(vx.l)}</th>${X.map((x) => `<th class="r">${x > 0 ? '+' : ''}${x}${unitOf(vx.kind)}</th>`).join('')}</tr></thead><tbody>${Y.map((y, i) => `<tr><th>${y > 0 ? '+' : ''}${y}${unitOf(vy.kind)}</th>${g[i].map((v, j) => `<td class="r" style="${App.heat(v, mn, mx, base)}" data-tip="${esc(vx.l)} ${X[j]}${unitOf(vx.kind)}, ${esc(vy.l)} ${y}${unitOf(vy.kind)} → ${f(v)}">${isNum(v) ? f(v) : '계산 불가'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="muted sm">기준(테두리) 대비 변동. 초록=유리, 빨강=불리. 각 칸은 해당 변수 조합으로 전체 모델(금융비용·대출 포함)을 다시 계산한 결과입니다.</div>`;
      const sEl = document.getElementById('out-scen');
      if (sEl) {
        const r = R.scenarios(p, model, sc.cases);
        const mets = R.SENS_METRICS[model];
        const rows = mets.map(([k, l]) => { const ff = mfmt(model, k); return `<tr><td>${l}</td>${['opt', 'base', 'pes'].map((c) => `<td class="r ${c === 'opt' ? 'pos' : c === 'pes' ? 'neg' : ''}">${isNum(r[c][k]) ? ff(r[c][k]) : '계산 불가'}</td>`).join('')}</tr>`; });
        sEl.innerHTML = h.card('시나리오 분석 결과', `<div class="cols-2">${App.tbl(['지표', '#낙관적', '#기준', '#비관적'], rows)}${Charts.xy({ labels: ['낙관적', '기준', '비관적'], series: [{ name: (mets.find((x) => x[0] === key) || [])[1], values: [r.opt[key], r.base[key], r.pes[key]], colorFn: (_, i) => ['#53B96A', '#4C8DFF', '#E5675C'][i] }], fmt: f, height: 220 })}</div>`);
      }
    },
  };

  /* ================= 역산 계산기 ================= */
  V.rev = {
    render(p, res) {
      const inp = h.card('목표 조건', h.grid(
        F(p, 'rev.targetIrr', '목표 IRR', 'pct') + F(p, 'rev.irrBasis', 'IRR 기준', 'select', { options: [['levered', 'Levered (자기자본)'], ['unlevered', 'Unlevered (총투자)']], blank: false }) +
        F(p, 'rev.targetMargin', '목표 사업이익률 (최대 토지가)', 'pct', { hint: '매출액 대비' }) + F(p, 'rev.targetCap', '목표 Cap Rate', 'pct') +
        F(p, 'rev.targetNoi', '목표 NOI (연)', 'money') + F(p, 'rev.targetDevMargin', '목표 매출이익률 (필요 분양가)', 'pct') + F(p, 'rev.targetDscr', '목표 DSCR', 'x'), 4) +
        h.note('역산은 투자분석·개발 사업수지 모듈의 현재 입력(금융 조건 포함)을 그대로 사용하고, 대상 변수만 바꿔 목표를 만족하는 값을 이분법으로 찾습니다. 해가 없거나 복수의 해가 있으면 사유를 표시합니다.', 'sm'));
      return inp + `<div id="out">${this.out(p, res)}</div>`;
    },
    out(p) {
      const list = R.reverseCalc(p);
      return `<div class="rev-grid">${list.map((x) => {
        const unit = x.unit;
        const m = { id: x.key, ko: x.label, en: x.en, abbr: '', unit, v: isNum(x.v) ? x.v : null, f: x.f, used: (x.used || []).map((u) => ({ label: u[0], v: u[1], unit: u[2] })), missing: [], err: isNum(x.v) ? null : x.err || x.reason || '해 없음', note: isNum(x.v) ? x.reason : '', def: '역산 계산 결과 (목표 달성 조건)', basis: '세전' };
        const id = App.reg(m);
        return `<div class="rev-card calc ${isNum(x.v) ? '' : 'na'}" data-m="${id}" role="button" tabindex="0"><div class="k-l">${esc(x.label)}<span class="k-en">${esc(x.en)}</span></div><div class="k-v">${App.mval(m)}</div>${isNum(x.v) ? (x.reason ? `<div class="k-note">ⓘ ${esc(x.reason)}</div>` : '') : `<div class="k-sub err">${esc(x.err || x.reason || '')}</div>`}<div class="k-f"><code>${esc(x.f || '')}</code></div></div>`;
      }).join('')}</div>`;
    },
  };

  /* ================= 시장 · 입지 ================= */
  const MK = [
    ['trades', '지역별 거래사례 (매매)', [{ k: 'region', l: '지역·소재지', w: 140 }, { k: 'date', l: '거래일', kind: 'date' }, { k: 'type', l: '유형', w: 80 }, { k: 'price', l: '거래가격', kind: 'money', w: 100 }, { k: 'area', l: '면적(연면적/전용)', kind: 'area', w: 90 }, { k: '_p', l: '평당 매매가', ro: (r) => (isNum(N(r.price)) && N(r.area) ? fm.wonpy(N(r.price) / (N(r.area) / PY)) : '—') }, { k: 'source', l: '출처', w: 120 }, { k: 'checked', l: '확인일', kind: 'date' }, { k: 'status', l: '구분', kind: 'select', options: ['확정', '예상', '미확인'], blank: false, def: '확정' }]],
    ['rents', '평당 임대료 · 공실률', [{ k: 'region', l: '지역·권역', w: 140 }, { k: 'type', l: '유형·등급', w: 90 }, { k: 'rentPy', l: '월 평당 임대료', kind: 'won', w: 100 }, { k: 'depPy', l: '평당 보증금', kind: 'won', w: 100 }, { k: 'mgmtPy', l: '월 평당 관리비', kind: 'won', w: 90 }, { k: 'vacancy', l: '공실률', kind: 'pct', w: 70 }, { k: 'source', l: '출처', w: 120 }, { k: 'checked', l: '기준일', kind: 'date' }, { k: 'status', l: '구분', kind: 'select', options: ['확정', '예상', '미확인'], blank: false, def: '확정' }]],
    ['transit', '인근 교통시설', [{ k: 'name', l: '시설명', w: 140 }, { k: 'type', l: '구분(지하철·버스·도로)', w: 120 }, { k: 'dist', l: '거리(m)/도보(분)', w: 110 }, { k: 'note', l: '비고', w: 180 }, { k: 'source', l: '출처', w: 120 }]],
    ['retail', '주요 상권', [{ k: 'name', l: '상권', w: 140 }, { k: 'desc', l: '특징', w: 260 }, { k: 'source', l: '출처', w: 120 }]],
    ['demand', '배후수요', [{ k: 'item', l: '항목(종사자·세대·유동인구 등)', w: 180 }, { k: 'value', l: '수치', kind: 'num', w: 100 }, { k: 'unit', l: '단위', w: 60 }, { k: 'source', l: '출처', w: 140 }, { k: 'checked', l: '기준일', kind: 'date' }]],
    ['plans', '인근 개발계획', [{ k: 'name', l: '계획명', w: 160 }, { k: 'desc', l: '내용', w: 220 }, { k: 'sched', l: '일정', w: 100 }, { k: 'status', l: '단계', kind: 'select', options: ['확정', '추진중', '계획(미확정)', '미확인'], blank: false, def: '미확인' }, { k: 'source', l: '출처(고시·공고번호 등)', w: 150 }]],
    ['regs', '용도지역 및 토지 규제', [{ k: 'item', l: '규제 항목', w: 150 }, { k: 'content', l: '내용', w: 220 }, { k: 'basis', l: '근거 법령·조례', w: 150 }, { k: 'source', l: '확인 출처(토지이음 등)', w: 140 }, { k: 'checked', l: '확인일', kind: 'date' }]],
    ['competitors', '경쟁 부동산 비교', [{ k: 'name', l: '건물명', w: 140 }, { k: 'loc', l: '위치', w: 110 }, { k: 'gfa', l: '연면적', kind: 'area', w: 90 }, { k: 'year', l: '준공연도', kind: 'int', w: 70 }, { k: 'rentPy', l: '월 평당 임대료', kind: 'won', w: 100 }, { k: 'vacancy', l: '공실률', kind: 'pct', w: 70 }, { k: 'dist', l: '거리', w: 70 }, { k: 'source', l: '출처', w: 110 }]],
    ['supply', '공급 예정 물량', [{ k: 'name', l: '사업명', w: 150 }, { k: 'loc', l: '위치', w: 110 }, { k: 'type', l: '용도', w: 80 }, { k: 'gfa', l: '연면적', kind: 'area', w: 90 }, { k: 'units', l: '세대·실 수', kind: 'int', w: 70 }, { k: 'year', l: '준공 예정연도', kind: 'int', w: 80 }, { k: 'status', l: '구분', kind: 'select', options: ['확정', '예상', '미확인'], blank: false, def: '예상' }, { k: 'source', l: '출처', w: 110 }]],
  ];
  V.market = {
    render(p) {
      const api = p.market.api || (p.market.api = {});
      const apiCard = h.card('공식 데이터 API 연동 — 국토교통부 실거래가 (공공데이터포털)', `
        ${h.note('본인 명의로 공공데이터포털(data.go.kr)에서 발급받은 <b>서비스키</b>가 필요합니다. 조회된 자료에는 출처·조회일이 자동 기록됩니다. 브라우저 보안정책(CORS)이나 키 승인 상태에 따라 직접 조회가 차단될 수 있으며, 이 경우 오류를 그대로 표시합니다. 이 앱은 시세·거래 정보를 임의로 만들지 않습니다.', 'sm')}
        ${h.grid(F(p, 'market.api.key', '서비스키 (Decoding 키)', 'text', { ph: '공공데이터포털 인증키' }) + F(p, 'market.api.lawd', '법정동 시군구코드 (5자리)', 'text', { ph: '예: 11680' }) + F(p, 'market.api.ym', '계약년월', 'month') +
          F(p, 'market.api.kind', '자료 종류', 'select', { options: [['nrg', '상업업무용 부동산 매매'], ['apt', '아파트 매매'], ['offi', '오피스텔 매매']], blank: false }), 4)}
        <div class="row-btns">${h.btn('실거래가 조회', 'mk-fetch', '', 'primary sm')}<span class="muted sm">서비스키는 이 브라우저의 프로젝트 데이터에만 저장됩니다(백업 파일에 포함되니 공유 시 주의).</span></div><div id="mk-api-out"></div>`);
      const cards = MK.map(([k, t, cols]) => h.card(t, App.Grid(p, 'market.' + k, cols))).join('');
      return h.note('<b>직접 입력 원칙</b> — 실제로 조회·확인한 자료만 입력하세요. 각 행에 출처와 확인일, 확정/예상 구분을 기록하면 보고서에 그대로 표시됩니다. 앱은 시세·법적 규제·개발계획·거래 정보를 생성하지 않습니다.', 'warn') + apiCard + `<div id="out">${this.out(p)}</div>` + cards;
    },
    out(p) {
      const M = p.market;
      const ppy = (M.trades || []).filter((r) => isNum(N(r.price)) && N(r.area) > 0).map((r) => N(r.price) / (N(r.area) / PY));
      const rents = (M.rents || []).filter((r) => isNum(N(r.rentPy))).map((r) => N(r.rentPy));
      const vacs = (M.rents || []).filter((r) => isNum(N(r.vacancy))).map((r) => N(r.vacancy));
      const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
      const avg = (a) => (a.length ? R.sum(a) / a.length : null);
      const sup = {};
      (M.supply || []).forEach((r) => { const y = N(r.year); if (!isNum(y)) return; sup[y] = (sup[y] || 0) + R.Z(r.gfa); });
      const sy = Object.keys(sup).sort();
      const n = MK.reduce((s, [k]) => s + (M[k] || []).length, 0);
      if (!n) return h.note('입력된 시장 자료가 없습니다. 아래 표에 직접 입력하거나 API로 조회하세요.');
      return `<div class="kpis">${App.kpiCustom('평당 매매가 평균', 'Avg. Price per Pyeong', avg(ppy), 'wonpy', `입력 거래사례 ${ppy.length}건`)}${App.kpiCustom('평당 매매가 중위값', 'Median Price per Pyeong', med(ppy), 'wonpy', '')}${App.kpiCustom('월 평당 임대료 평균', 'Avg. Rent per Pyeong', avg(rents), 'won', `${rents.length}건 · 원/평(월)`)}${App.kpiCustom('공실률 평균', 'Avg. Vacancy', avg(vacs), 'pct', `${vacs.length}건`)}${App.kpiCustom('공급 예정 연면적', 'Pipeline GFA', sy.length ? R.sum(Object.values(sup)) : null, 'm2', sy.join(', '))}</div>` +
        (sy.length ? h.card('연도별 공급 예정 물량', Charts.xy({ labels: sy, series: [{ name: '연면적(㎡)', values: sy.map((y) => sup[y]) }], fmt: (v) => App.numFmt(v, 0), height: 200 })) : '');
    },
  };
  App.MK = MK;
  App.acts['mk-fetch'] = async () => {
    const p = App.project(), a = p.market.api || {};
    const out = document.getElementById('mk-api-out');
    if (!a.key || !/^\d{5}$/.test(a.lawd || '') || !/^\d{4}-\d{2}$/.test(a.ym || '')) { out.innerHTML = App.missBox(['서비스키', '시군구코드(5자리)', '계약년월'].filter((_, i) => [!a.key, !/^\d{5}$/.test(a.lawd || ''), !/^\d{4}-\d{2}$/.test(a.ym || '')][i]), 'API 조회'); return; }
    const svc = { nrg: 'RTMSDataSvcNrgTrade/getRTMSDataSvcNrgTrade', apt: 'RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade', offi: 'RTMSDataSvcOffiTrade/getRTMSDataSvcOffiTrade' }[a.kind || 'nrg'];
    const url = `https://apis.data.go.kr/1613000/${svc}?serviceKey=${encodeURIComponent(a.key)}&LAWD_CD=${a.lawd}&DEAL_YMD=${a.ym.replace('-', '')}&numOfRows=200&pageNo=1`;
    out.innerHTML = '<div class="muted">조회 중…</div>';
    try {
      const resp = await fetch(url);
      const text = await resp.text();
      if (!resp.ok) throw new Error(`HTTP ${resp.status} — ${text.slice(0, 200)}`);
      const doc = new DOMParser().parseFromString(text, 'text/xml');
      const code = (doc.querySelector('resultCode') || {}).textContent;
      const msg = (doc.querySelector('resultMsg') || {}).textContent;
      if (code && !/^0+$/.test(code)) throw new Error(`API 응답 오류 ${code}: ${msg}`);
      const items = [...doc.querySelectorAll('item')].map((it) => { const o = {}; [...it.children].forEach((c) => (o[c.tagName] = c.textContent.trim())); return o; });
      const pick = (o, ks) => { for (const k of ks) if (o[k] !== undefined && o[k] !== '') return o[k]; return ''; };
      const rows = items.map((o) => {
        const amt = N(pick(o, ['dealAmount', '거래금액']).replace(/,/g, ''));
        const area = N(pick(o, ['buildingAr', 'excluUseAr', '건물면적', '전용면적']));
        const y = pick(o, ['dealYear', '년']), m = pick(o, ['dealMonth', '월']), d = pick(o, ['dealDay', '일']);
        return { region: [pick(o, ['sggNm']), pick(o, ['umdNm', '법정동']), pick(o, ['jibun', '지번'])].filter(Boolean).join(' '), date: y && m && d ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '', type: pick(o, ['buildingUse', 'buildingType', 'aptNm', 'offiNm', '건물주용도']) || '', price: isNum(amt) ? amt * 1e4 : null, area, source: '국토교통부 실거래가 API', checked: App.today(), status: '확정' };
      });
      App._mkRows = rows;
      out.innerHTML = rows.length ? `<p>${rows.length}건 조회됨 (거래금액 만원 → 원 환산, 면적은 API 제공 기준)</p>${App.tbl(['지역', '거래일', '유형', '#거래가격', '#면적'], rows.slice(0, 50).map((r) => `<tr><td>${esc(r.region)}</td><td>${esc(r.date)}</td><td>${esc(r.type)}</td><td class="r">${fm.won(r.price)}</td><td class="r">${fm.m2(r.area)}</td></tr>`))}<div class="row-btns">${h.btn('거래사례 표에 모두 추가', 'mk-add', '', 'sm')}</div>` : h.note('조회 결과가 없습니다 (해당 월·지역 거래 없음 또는 응답 형식 변경).');
    } catch (e) {
      out.innerHTML = h.note(`조회 실패: ${esc(e.message)}<br><span class="sm">브라우저에서 공공 API를 직접 호출하면 CORS 정책으로 차단될 수 있습니다. 이 경우 공공데이터포털·국토부 실거래가 공개시스템에서 내려받은 자료를 엑셀에서 복사해 아래 표에 붙여넣으세요.</span>`, 'err');
    }
  };
  App.acts['mk-add'] = () => { const p = App.project(); (p.market.trades = p.market.trades || []).push(...(App._mkRows || [])); App.touch(p); App.render(); App.toast('거래사례에 추가했습니다'); };
})();
