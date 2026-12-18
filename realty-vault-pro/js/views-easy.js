/* REALTY VAULT PRO — 쉬운 모드: 질문형 입력 · 한눈에 보는 결과 · 대출 계산기 · 쉬운 홈 */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc, fm = App.fmt, h = App.h;
  const isNum = R.isNum, N = R.N, PY = R.PY;
  const V = App.views;

  App.isEasy = () => (S.data.settings.mode || 'easy') === 'easy';

  /* ---------------- 단위 변환 (질문 화면은 쉬운 고정 단위 사용) ---------------- */
  const UNIT = { 억원: 1e8, 만원: 1e4, '만원/월': 1e4, '만원/년': 1e4, '만원/평': 1e4 };
  const rnd = (v, d) => (isNum(v) ? +v.toFixed(d) : '');
  const toU = (v, u, d) => (isNum(v) ? rnd(v / (UNIT[u] || 1), d === undefined ? 4 : d) : '');
  const fromU = (v, u) => (isNum(N(v)) ? (UNIT[u] ? Math.round(N(v) * UNIT[u]) : N(v)) : null);
  /** "12억 5천", "5000만", "1.2억", "3,000만원" 같은 한국식 금액 → 해당 칸 단위 숫자 문자열 */
  function parseKo(str, unit) {
    const raw = String(str ?? '').trim();
    if (!/[억만천원]/.test(raw) || !UNIT[unit]) return raw;
    const s = raw.replace(/[,\s]/g, '');
    let won = 0, rest = s, ok = false;
    const e = s.match(/^([\d.]+)억(.*)$/);
    if (e) { won += +e[1] * 1e8; rest = e[2]; ok = true; }
    const m = rest.match(/^([\d.]+)(천만|백만|천|만)?원?$/);
    if (m && m[1]) {
      const v = +m[1], u = m[2];
      won += u === '천만' ? v * 1e7 : u === '백만' ? v * 1e6 : u === '만' ? v * 1e4 : u === '천' ? (ok ? v * 1e7 : v * 1e3) : ok ? v * 1e4 : v;
      ok = true;
    } else if (rest && rest !== '원') return raw;
    if (!ok || !isFinite(won)) return raw;
    return String(+(won / UNIT[unit]).toFixed(6));
  }
  App.parseKo = parseKo;
  const n1 = (v) => (isNum(v) ? App.numFmt(v, Math.abs(v) < 10 && v % 1 ? 2 : v % 1 ? 1 : 0) : '');
  const eok = (v) => (isNum(v) ? App.numFmt(v / 1e8, Math.abs(v) < 1e9 ? 2 : 1) + '억원' : '—');
  const man = (v) => (isNum(v) ? App.numFmt(v / 1e4, 0) + '만원' : '—');
  const pct = (v, d) => (isNum(v) ? App.numFmt(v, d === undefined ? 1 : d) + '%' : '—');
  const DEV_TYPES = R.DEV_TYPES.map((t) => (Array.isArray(t) ? t[0] : t.name || t));

  /* ---------------- 질문 목록 ----------------
   * f: 입력칸 [{k, u(단위), t(type: num|text|choice), opts, opt(선택 항목), ph}]
   */
  const STEPS = {
    dev: [
      { q: '프로젝트 이름을 정해주세요', help: '나중에 알아보기 쉬운 이름이면 됩니다.', f: [{ k: 'name', t: 'text', ph: '예: 성수동 오피스텔 신축' }] },
      { q: '무엇을 지어서 팔 계획인가요?', help: '건물 종류를 고르세요. 결과 계산 방식은 같고, 보고서와 목록에 표시됩니다.', f: [{ k: 'type', t: 'choice', opts: DEV_TYPES }] },
      { x: true, q: '땅은 어디에 있나요?', help: '주소나 동네 이름. 비워둬도 계산에는 지장이 없습니다.', f: [{ k: 'location', t: 'text', opt: true, ph: '예: 서울 성동구 성수동' }] },
      { q: '땅을 사는 데 얼마가 드나요?', help: '토지 매매가격(계약서 금액)입니다. 세금·등기비는 다음 질문에서 따로 넣습니다.', f: [{ k: 'land', u: '억원' }] },
      { q: '땅을 살 때 내는 세금·부대비용은요?', help: '취득세, 등기비, 중개수수료 등. 잘 모르면 아래 버튼으로 취득세만 자동 계산할 수 있습니다(가정값).', f: [{ k: 'acq', u: '억원', opt: true }],
        helper: { label: (A) => `땅값 × 취득세 ${A.acqTaxRate}%로 계산`, run: (a, A) => (isNum(N(a.land)) ? { acq: rnd((N(a.land) * A.acqTaxRate) / 100, 4) } : null), need: '먼저 땅값을 입력하세요' } },
      { q: '건물 전체 크기(연면적)는 몇 평인가요?', help: '지하·주차장을 포함한 모든 층 바닥면적의 합입니다. 설계사무소의 규모 검토서에 나옵니다.', f: [{ k: 'gfaPy', u: '평' }] },
      { q: '1평 짓는 데 공사비가 얼마인가요?', help: '평당 건축공사비입니다. 시공사 견적서 기준으로 넣으세요.', f: [{ k: 'constPy', u: '만원/평' }] },
      { x: true, q: '설계·감리·인허가 같은 기타 비용은요?', help: '설계비, 감리비, 각종 부담금, 인허가 비용을 합친 금액. 모르면 비워두세요 — 결과에 "0으로 처리됨"이라고 표시됩니다.', f: [{ k: 'other', u: '억원', opt: true }] },
      { q: '몇 평을, 평당 얼마에 팔 계획인가요?', help: '분양할 면적(계약면적 합계)과 평균 평당 분양가입니다.', f: [{ k: 'sellPy', u: '평', l: '분양 면적' }, { k: 'sellPrice', u: '만원/평', l: '평당 분양가' }] },
      { q: '전체 중 몇 %나 팔릴 것 같나요?', help: '예상 분양률입니다. 100%는 전부 팔린다는 뜻이에요. 보수적으로 잡을수록 안전합니다.', f: [{ k: 'salesRate', u: '%' }] },
      { x: true, q: '분양대행 수수료는 매출의 몇 %인가요?', help: '분양 대행사에 주는 수수료율. 직접 분양하거나 모르면 비워두세요.', f: [{ k: 'salesFee', u: '%', opt: true }] },
      { q: '내 돈(자기자본)은 얼마나 넣나요?', help: '대출 없이 내가 직접 투입하는 금액입니다.', f: [{ k: 'equity', u: '억원' }] },
      { q: '땅 살 때 빌리는 돈(브릿지론)은요?', help: '착공 전에 땅값 등을 내려고 빌리는 단기 대출입니다. 한도와 연 금리를 넣으세요. 없으면 비워두세요.', f: [{ k: 'bridge', u: '억원', opt: true, l: '대출 한도' }, { k: 'bridgeRate', u: '%', opt: true, l: '연 금리' }] },
      { q: '공사할 때 빌리는 돈(PF 대출)은요?', help: '착공 때 받는 본 대출입니다. 땅 대출을 갚고 공사비로 씁니다. 한도와 연 금리를 넣으세요.', f: [{ k: 'pf', u: '억원', opt: true, l: '대출 한도' }, { k: 'pfRate', u: '%', opt: true, l: '연 금리' }] },
      { q: '일정은 어떻게 되나요?', help: '땅을 산 달을 0개월로 봅니다.', f: [{ k: 'constStart', u: '개월', l: '땅 산 뒤 착공까지' }, { k: 'constMonths', u: '개월', l: '공사 기간' }] },
      { q: '분양은 언제, 얼마 동안 하나요?', help: '착공과 함께 분양하면 계약금·중도금이 공사 중에 들어옵니다(선분양).', f: [{ k: 'salesWhen', t: 'choice', opts: [['with', '착공과 함께 (선분양)'], ['after', '다 지은 뒤 (후분양)']] }, { k: 'salesMonths', u: '개월', l: '다 파는 데 걸리는 기간' }] },
      { x: true, q: '세금(법인세)까지 빼고 볼까요?', help: '"예"를 고르면 법인세·지방소득세를 뺀 세후 이익도 보여줍니다. 세율은 설정의 가정값(누진세율)을 씁니다.', f: [{ k: 'tax', t: 'choice', opts: [['yes', '예, 세후도 볼래요'], ['no', '아니요, 세전만']] }] },
    ],
    inv: [
      { q: '프로젝트 이름을 정해주세요', help: '나중에 알아보기 쉬운 이름이면 됩니다.', f: [{ k: 'name', t: 'text', ph: '예: 강남 꼬마빌딩 매입' }] },
      { x: true, q: '어떤 건물인가요?', help: '목록과 보고서에 표시됩니다.', f: [{ k: 'bkind', t: 'choice', opts: ['오피스', '상가·근린생활', '물류·창고', '주거(임대)', '호텔', '기타'] }] },
      { x: true, q: '건물은 어디에 있나요?', help: '비워둬도 계산에는 지장이 없습니다.', f: [{ k: 'location', t: 'text', opt: true, ph: '예: 서울 강남구 역삼동' }] },
      { q: '건물을 얼마에 사나요?', help: '매매 계약 금액입니다.', f: [{ k: 'price', u: '억원' }] },
      { q: '살 때 드는 세금·부대비용은요?', help: '취득세, 중개수수료, 법무·실사비 등. 아래 버튼으로 취득세만 자동 계산할 수 있습니다(가정값).', f: [{ k: 'acq', u: '억원', opt: true }],
        helper: { label: (A) => `매입가 × 취득세 ${A.acqTaxRate}%로 계산`, run: (a, A) => (isNum(N(a.price)) ? { acq: rnd((N(a.price) * A.acqTaxRate) / 100, 4) } : null), need: '먼저 매입가를 입력하세요' } },
      { q: '한 달 월세가 모두 얼마 들어오나요?', help: '모든 임차인의 월 임대료 합계(관리비 제외)입니다. 공실이 없다고 가정한 금액을 넣으세요.', f: [{ k: 'rent', u: '만원/월' }] },
      { q: '임대 보증금은 모두 얼마인가요?', help: '임차인들에게 받는 보증금 합계. 매입할 때 돈 부담을 줄여주고, 팔 때 돌려줍니다.', f: [{ k: 'deposit', u: '억원', opt: true }] },
      { q: '1년 중 비어 있을 것 같은 비율은요?', help: '공실률입니다. 임차인이 바뀌는 사이 비는 기간, 못 받는 월세까지 생각해서 넣으세요.', f: [{ k: 'vacancy', u: '%' }] },
      { q: '건물주가 1년에 내는 운영비는요?', help: '관리 위탁비, 보험료, 재산세, 수선비 등 임차인에게 받지 못하고 내가 내는 비용의 1년 합계입니다.', f: [{ k: 'opex', u: '만원/년' }] },
      { q: '대출은 얼마를, 몇 % 금리로 받나요?', help: '대출이 없으면 비워두세요.', f: [{ k: 'loan', u: '억원', opt: true, l: '대출금' }, { k: 'loanRate', u: '%', opt: true, l: '연 금리' }] },
      { x: true, q: '대출은 어떻게 갚나요?', help: '이자만 내다가 팔 때 한 번에 갚는 방식이 상업용 부동산에서 흔합니다.', f: [{ k: 'amort', t: 'choice', opts: [['bullet', '이자만 내고 마지막에 한 번에'], ['annuity', '매달 같은 금액(원리금균등)'], ['equal', '원금을 매달 똑같이(원금균등)']] }] },
      { q: '몇 년 동안 갖고 있을 건가요?', help: '보유기간입니다. 이 기간이 끝나면 판다고 보고 계산합니다.', f: [{ k: 'hold', u: '년' }] },
      { q: '팔 때 얼마에 팔 수 있을까요?', help: '예상 매각가격. 잘 모르면 산 가격과 같다고 보고 시작해도 됩니다(버튼).', f: [{ k: 'exitPrice', u: '억원' }],
        helper: { label: () => '산 가격과 같게', run: (a) => (isNum(N(a.price)) ? { exitPrice: N(a.price) } : null), need: '먼저 매입가를 입력하세요' } },
      { q: '최소 몇 %는 벌어야 투자할 만한가요?', help: '목표 수익률(할인율)입니다. 예금 금리나 다른 투자처를 생각해서, 이 정도는 나와야 한다고 생각하는 연 수익률을 넣으세요.', f: [{ k: 'discount', u: '%' }] },
    ],
  };
  /** 화면에 보일 질문: 기본은 핵심 질문만, '모든 질문 보기'를 켜면 전부 */
  const vis = (key) => (S.data.settings.wizAll ? STEPS[key] : STEPS[key].filter((s) => !s.x));
  const kindKey = (p) => (p.kind === '개발' ? 'dev' : p.kind === '투자' || p.kind === '운용' ? 'inv' : null);

  /* ---------------- 프로젝트 → 답변 ---------------- */
  function fromProject(key, p, res) {
    if (key === 'dev') {
      const d = p.dev, r = res.dev.r || {};
      const sales = (d.sales || []).filter((s) => isNum(N(s.area)) && isNum(N(s.price)));
      const area = R.sum(sales.map((s) => N(s.area)));
      const rev = R.sum(sales.map((s) => (N(s.area) / PY) * N(s.price)));
      const others = ['design', 'supervision', 'levies', 'permit'].map((k) => N(d[k]));
      const cs = N(d.constStart), cm = N(d.constMonths), ss = N(d.salesStart);
      return {
        name: p.name, type: d.type || '', location: p.location || '',
        land: toU(isNum(r.landPrice) ? r.landPrice : N(d.landPrice), '억원'), acq: toU(N(d.acqCost), '억원'),
        gfaPy: isNum(r.gfa) ? rnd(r.gfa / PY, 2) : '', constPy: toU(N(d.constPerPy), '만원/평', 2),
        other: others.some(isNum) ? toU(R.sum(others.filter(isNum)), '억원') : '',
        sellPy: sales.length ? rnd(area / PY, 2) : '', sellPrice: sales.length && area ? rnd(rev / (area / PY) / 1e4, 2) : '',
        salesRate: N(d.salesRate) ?? '', salesFee: N(d.salesFeeRate) ?? '', equity: toU(N(d.equity), '억원'),
        bridge: toU(N(d.bridgeAmt), '억원'), bridgeRate: N(d.bridgeRate) ?? '', pf: toU(N(d.pfAmt), '억원'), pfRate: N(d.pfRate) ?? '',
        constStart: cs ?? '', constMonths: cm ?? '', salesWhen: isNum(ss) && isNum(cs) && isNum(cm) ? (ss >= cs + cm ? 'after' : 'with') : '',
        salesMonths: N(d.salesMonths) ?? '', tax: d.taxOn ? 'yes' : (p.easy && p.easy.taxSet) ? 'no' : '',
      };
    }
    const I = p.inv, ri = res.inv;
    const loan = I.loanMode === 'ltv' ? (isNum(N(I.ltv)) && isNum(N(I.price)) ? (N(I.price) * N(I.ltv)) / 100 : null) : N(I.loanAmt);
    const exitP = I.exitMode === 'price' ? N(I.exitPrice) : ri.ok ? ri.model.salePrice : null;
    return {
      name: p.name, bkind: I.bkind || '', location: p.location || '',
      price: toU(N(I.price), '억원'), acq: toU(N(I.acqCost), '억원'), rent: toU(N(I.rent), '만원/월', 2), deposit: toU(N(I.deposit), '억원'),
      vacancy: N(I.vacancy) ?? '', opex: toU(N(I.opex), '만원/년', 2), loan: toU(loan, '억원'), loanRate: N(I.loanRate) ?? '',
      amort: I.amort || '', hold: N(I.hold) ?? '', exitPrice: toU(exitP, '억원'), discount: N(I.discount) ?? '',
    };
  }

  /* ---------------- 답변 → 프로젝트 (바뀐 값만 반영: 전문가 화면의 세부 입력 보존) ---------------- */
  function applyAns(key, p, a, base) {
    const ch = (k) => String(a[k] ?? '') !== String(base[k] ?? '');
    const setU = (obj, field, k, u) => { if (ch(k)) obj[field] = fromU(a[k], u); };
    const setN = (obj, field, k) => { if (ch(k)) obj[field] = isNum(N(a[k])) ? N(a[k]) : null; };
    if (ch('name')) p.name = String(a.name || '').trim() || '새 프로젝트';
    if (ch('location')) p.location = a.location || '';
    if (key === 'dev') {
      const d = p.dev;
      if (ch('type')) { d.type = a.type; if ((d.sales || []).length === 1) d.sales[0].use = a.type; }
      setU(d, 'landPrice', 'land', '억원'); setU(d, 'acqCost', 'acq', '억원');
      if (ch('gfaPy')) d.gfa = isNum(N(a.gfaPy)) ? N(a.gfaPy) * PY : null;
      setU(d, 'constPerPy', 'constPy', '만원/평');
      if (ch('other')) {
        const tot = fromU(a.other, '억원');
        const rest = ['supervision', 'levies', 'permit'].map((k) => N(d[k])).filter(isNum).reduce((s, x) => s + x, 0);
        if (!isNum(tot)) ['design', 'supervision', 'levies', 'permit'].forEach((k) => (d[k] = null));
        else if (tot >= rest) d.design = tot - rest;
        else { d.design = tot; d.supervision = null; d.levies = null; d.permit = null; }
      }
      if ((ch('sellPy') || ch('sellPrice')) && isNum(N(a.sellPy)) && isNum(N(a.sellPrice))) d.sales = [{ use: d.type || '분양', area: N(a.sellPy) * PY, price: N(a.sellPrice) * 1e4 }];
      setN(d, 'salesRate', 'salesRate'); setN(d, 'salesFeeRate', 'salesFee');
      setU(d, 'equity', 'equity', '억원'); setU(d, 'bridgeAmt', 'bridge', '억원'); setN(d, 'bridgeRate', 'bridgeRate');
      setU(d, 'pfAmt', 'pf', '억원'); setN(d, 'pfRate', 'pfRate');
      if (['constStart', 'constMonths', 'salesWhen', 'salesMonths'].some(ch)) {
        setN(d, 'constStart', 'constStart'); setN(d, 'constMonths', 'constMonths'); setN(d, 'salesMonths', 'salesMonths');
        const cs = N(d.constStart), cm = N(d.constMonths), sm = N(d.salesMonths);
        if (isNum(cs) && isNum(cm) && a.salesWhen) d.salesStart = a.salesWhen === 'after' ? cs + cm : cs;
        if (isNum(cs) && isNum(cm) && isNum(N(d.salesStart)) && isNum(sm)) d.totalMonths = Math.max(cs + cm, N(d.salesStart) + sm - 1);
      }
      if (ch('tax') && a.tax) { d.taxOn = a.tax === 'yes'; p.easy = Object.assign(p.easy || {}, { taxSet: true }); }
    } else {
      const I = p.inv;
      if (ch('bkind')) I.bkind = a.bkind;
      setU(I, 'price', 'price', '억원'); setU(I, 'acqCost', 'acq', '억원'); setU(I, 'rent', 'rent', '만원/월');
      setU(I, 'deposit', 'deposit', '억원'); setN(I, 'vacancy', 'vacancy'); setU(I, 'opex', 'opex', '만원/년');
      if (ch('loan')) { I.loanMode = 'amount'; I.loanAmt = fromU(a.loan, '억원'); }
      setN(I, 'loanRate', 'loanRate');
      if (ch('amort') && a.amort) I.amort = a.amort;
      setN(I, 'hold', 'hold');
      if (ch('exitPrice')) { I.exitMode = 'price'; I.exitPrice = fromU(a.exitPrice, '억원'); }
      setN(I, 'discount', 'discount');
    }
  }

  /* ---------------- 질문 화면 상태 ---------------- */
  function wiz(p) {
    const key = kindKey(p);
    if (!S.wiz || S.wiz.pid !== p.id) {
      const res = App.analyze(p);
      const base = fromProject(key, p, res);
      S.wiz = { pid: p.id, key, step: Math.min((p.easy && p.easy.step) || 0, vis(key).length - 1), base, ans: Object.assign({}, base), msg: '' };
    }
    return S.wiz;
  }
  function commit(p) {
    const W = S.wiz; if (!W || W.pid !== p.id) return;
    applyAns(W.key, p, W.ans, W.base);
    W.base = Object.assign({}, W.ans);
    p.easy = Object.assign(p.easy || {}, { step: W.step });
    App.touch(p, 'wiz');
  }
  const assume = (p) => Object.assign({}, R.DEFAULT_ASSUMPTIONS, p.assume || {});

  function fieldHtml(f, W) {
    const v = W.ans[f.k];
    if (f.t === 'choice') {
      const opts = f.opts.map((o) => (Array.isArray(o) ? o : [o, o]));
      return `<div class="ez-choices">${opts.map(([val, t]) => `<button type="button" class="ez-choice${String(v) === String(val) ? ' on' : ''}" data-act="wiz-choose" data-k="${f.k}" data-v="${esc(val)}">${esc(t)}</button>`).join('')}</div>`;
    }
    const isText = f.t === 'text';
    return `<label class="ez-in">${f.l ? `<span class="ez-l">${esc(f.l)}${f.opt ? ' <small>(선택)</small>' : ''}</span>` : ''}
      <span class="ez-box"><input data-wk="${f.k}" ${isText ? 'type="text"' : 'type="text" inputmode="decimal"'} value="${esc(v ?? '')}" placeholder="${esc(f.ph || (f.opt ? '모르면 비워두세요' : '숫자 입력'))}" autocomplete="off">${f.u ? `<em>${esc(f.u)}</em>` : ''}</span>
      ${!isText && f.u ? `<span class="ez-echo" data-echo="${f.k}">${echo(f, v)}</span>` : ''}</label>`;
  }
  function echo(f, v) {
    const x = N(v);
    if (!isNum(x)) return '';
    if (f.u === '억원') return '= ' + App.numFmt(x * 1e8, 0) + '원';
    if (f.u === '만원/월') return '= 연 ' + eok(x * 1e4 * 12);
    if (f.u === '만원/년') return '= 월 ' + man((x * 1e4) / 12);
    if (f.u === '평') return '= ' + App.numFmt(x * PY, 1) + '㎡';
    if (f.u === '만원/평') return '= ' + App.numFmt((x * 1e4) / PY / 1e4, 1) + '만원/㎡';
    if (f.u === '%' && (x < 0 || x > 100)) return '<b class="neg">0~100 사이인지 확인하세요</b>';
    return '';
  }

  V.wiz = {
    render(p) {
      const key = kindKey(p);
      if (!key) return h.note(`"${esc(p.kind)}" 유형은 질문형 입력을 지원하지 않습니다. 전문가 화면에서 입력하세요. ${h.btn('전문가 화면 열기', 'easy-pro', `data-view="${p.kind === '리츠·펀드' ? 'reit' : 'overview'}"`, 'sm')}`);
      const W = wiz(p), steps = vis(key), st = steps[W.step], A = assume(p);
      const last = W.step === steps.length - 1;
      const dots = steps.map((s, i) => {
        const done = s.f.every((f) => f.opt || String(W.ans[f.k] ?? '') !== '');
        return `<button type="button" class="ez-dot${i === W.step ? ' cur' : ''}${done ? ' done' : ''}" data-act="wiz-go" data-i="${i}" title="${esc(s.q)}">${i + 1}</button>`;
      }).join('');
      const helper = st.helper ? `<div class="ez-help-btn">${h.btn(esc(st.helper.label(A)), 'wiz-helper', '', 'ghost sm')}<span class="muted sm"> 가정값 — 실제 금액과 다를 수 있어요</span></div>` : '';
      const req = st.f.some((f) => !f.opt && f.t !== 'text');
      return `<div class="ez-wrap">
        <div class="ez-prog"><label class="ez-short"><input type="checkbox" data-act="wiz-all"${S.data.settings.wizAll ? ' checked' : ''}> 선택 질문까지 모두 보기</label></div>
        <div class="ez-prog"><div class="ez-bar"><i style="width:${Math.round(((W.step + 1) / steps.length) * 100)}%"></i></div><span>${W.step + 1} / ${steps.length}</span></div>
        <div class="ez-dots">${dots}</div>
        <div class="ez-main">
          <section class="ez-q">
            <h2>${esc(st.q)}</h2>
            <p class="ez-help">${esc(st.help)}</p>
            <div class="ez-fields">${st.f.map((f) => fieldHtml(f, W)).join('')}</div>
            ${helper}
            <div id="wiz-msg" class="ez-msg">${W.msg || ''}</div>
            <p class="muted sm">${req ? '이 값이 없으면 결과를 계산할 수 없어요. 모르면 일단 넘어가고 나중에 채워도 됩니다.' : '선택 항목이에요. 모르면 비워두고 넘어가세요.'}</p>
            <div class="ez-nav">
              ${W.step > 0 ? h.btn('← 이전', 'wiz-prev', '', 'ghost') : '<span></span>'}
              ${last ? h.btn('결과 보기 →', 'wiz-done', '', 'primary big') : h.btn('다음 →', 'wiz-next', '', 'primary big')}
            </div>
            <p class="muted xs">Enter 키를 눌러도 다음으로 넘어갑니다. 금액은 "12억 5천", "3000만"처럼 써도 돼요. 입력한 값은 자동 저장돼요.</p>
          </section>
          <aside class="ez-side" id="wiz-side">${wizSide(p)}</aside>
        </div></div>`;
    },
  };
  function wizSide(p) {
    const res = App.analyze(p), key = kindKey(p);
    let live = '';
    if (key === 'dev' && res.dev.ok) {
      const pr = res.dev.sim.profit;
      live = `<div class="ez-live ${pr >= 0 ? 'pos' : 'neg'}"><span>지금까지 기준 예상 이익(세전)</span><b>${eok(pr)}</b><small>매출 대비 ${pct(res.dev.m.marginRev.v)}</small></div>`;
    } else if (key === 'inv' && res.inv.ok) {
      const irr = res.inv.m.irrL.v;
      live = `<div class="ez-live ${isNum(irr) && irr >= 0 ? 'pos' : 'neg'}"><span>지금까지 기준 연 수익률(IRR)</span><b>${pct(irr, 2)}</b><small>내 돈 기준 · 세전</small></div>`;
    } else {
      const miss = key === 'dev' ? res.dev.r.missing : res.inv.r.missing;
      live = `<div class="ez-live"><span>결과를 보려면 아직 필요한 값</span><b class="sm">${(miss || []).length}개</b><small>${esc((miss || []).slice(0, 4).join(', '))}${(miss || []).length > 4 ? ' …' : ''}</small></div>`;
    }
    const W = S.wiz, steps = vis(key);
    const list = steps.map((s, i) => s.f.filter((f) => f.k !== 'name').map((f) => {
      const v = W.ans[f.k];
      if (String(v ?? '') === '') return '';
      const opts = (f.opts || []).map((o) => (Array.isArray(o) ? o : [o, o]));
      const t = f.t === 'choice' ? (opts.find((o) => String(o[0]) === String(v)) || [, v])[1] : f.t === 'text' ? v : n1(N(v)) + ' ' + (f.u || '');
      return `<li data-act="wiz-go" data-i="${i}"><span>${esc(f.l || s.q.replace(/[?？].*$/, ''))}</span><b>${esc(t)}</b></li>`;
    }).join('')).join('');
    return `${live}<h4>입력한 내용</h4><ul class="ez-sum">${list || '<li class="muted">아직 없어요</li>'}</ul>`;
  }

  function readWizInputs() {
    const W = S.wiz; if (!W) return;
    const fs = vis(W.key)[W.step].f;
    document.querySelectorAll('#view [data-wk]').forEach((i) => { const f = fs.find((x) => x.k === i.dataset.wk); W.ans[i.dataset.wk] = f && f.u ? parseKo(i.value, f.u) : i.value.trim(); });
  }
  function stepCheck() {
    const W = S.wiz, st = vis(W.key)[W.step];
    const bad = [];
    st.f.forEach((f) => {
      if (f.t === 'text' || f.t === 'choice') return;
      const s = String(W.ans[f.k] ?? '').replace(/,/g, '');
      if (s === '') return;
      const x = N(s);
      if (!isNum(x)) bad.push(`"${s}"는 숫자가 아니에요`);
      else if (x < 0) bad.push('음수는 넣을 수 없어요');
      else if (f.u === '%' && x > 100 && f.k !== 'discount') bad.push('비율은 100% 이하여야 해요');
      else if ((f.u === '개월' || f.u === '년') && x % 1) bad.push('기간은 정수로 넣어주세요');
    });
    return bad;
  }
  function move(to) {
    const p = App.project(); if (!p || !S.wiz) return;
    readWizInputs();
    const bad = stepCheck();
    if (bad.length && to > S.wiz.step) { S.wiz.msg = `<span class="neg">${esc(bad[0])}</span>`; App.render(); return; }
    S.wiz.msg = '';
    commit(p);
    S.wiz.step = Math.max(0, Math.min(to, vis(S.wiz.key).length - 1));
    p.easy.step = S.wiz.step;
    App.render();
    const first = document.querySelector('#view [data-wk]');
    if (first) first.focus();
  }
  Object.assign(App.acts, {
    'wiz-all': (el) => {
      readWizInputs();
      const W = S.wiz, cur = vis(W.key)[W.step];
      S.data.settings.wizAll = !S.data.settings.wizAll; App.save();
      const nv = vis(W.key), i = nv.indexOf(cur);
      W.step = i >= 0 ? i : Math.min(W.step, nv.length - 1);
      commit(App.project()); App.render();
    },
    'wiz-next': () => move(S.wiz.step + 1),
    'wiz-prev': () => move(S.wiz.step - 1),
    'wiz-go': (el) => move(+el.dataset.i),
    'wiz-choose': (el) => { readWizInputs(); S.wiz.ans[el.dataset.k] = el.dataset.v; commit(App.project()); const st = vis(S.wiz.key)[S.wiz.step]; if (st.f.length === 1) move(S.wiz.step + 1); else App.render(); },
    'wiz-helper': () => {
      readWizInputs();
      const p = App.project(), st = vis(S.wiz.key)[S.wiz.step], out = st.helper.run(S.wiz.ans, assume(p));
      if (!out) { S.wiz.msg = `<span class="neg">${esc(st.helper.need)}</span>`; App.render(); return; }
      Object.assign(S.wiz.ans, out); S.wiz.msg = '<span class="warn-t">가정값으로 채웠어요. 실제 금액을 알면 고쳐주세요.</span>'; commit(p); App.render();
    },
    'wiz-done': () => {
      readWizInputs();
      const bad = stepCheck();
      if (bad.length) { S.wiz.msg = `<span class="neg">${esc(bad[0])}</span>`; App.render(); return; }
      const p = App.project(); commit(p); S.wiz = null; App.go('easy', p.id);
    },
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.wk || !S.wiz) return;
    const st = vis(S.wiz.key)[S.wiz.step], f = st.f.find((x) => x.k === t.dataset.wk);
    const val = f && f.u ? parseKo(t.value, f.u) : t.value.trim();
    S.wiz.ans[t.dataset.wk] = val;
    const ec = document.querySelector(`[data-echo="${t.dataset.wk}"]`);
    if (ec && f) ec.innerHTML = (val !== t.value.trim() && isNum(N(val)) ? `<b>${esc(n1(N(val)))} ${esc(f.u)}</b> ` : '') + echo(f, val);
    clearTimeout(S.wizTimer);
    S.wizTimer = setTimeout(() => {
      const p = App.project(); if (!p || !S.wiz || stepCheck().length) return;
      commit(p);
      const side = document.getElementById('wiz-side'); if (side) side.innerHTML = wizSide(p);
    }, 300);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.wk && !e.isComposing) {
      e.preventDefault();
      const last = S.wiz && S.wiz.step === vis(S.wiz.key).length - 1;
      App.acts[last ? 'wiz-done' : 'wiz-next']();
    }
  });

  /* ---------------- 한눈에 보는 결과 ---------------- */
  const light = (lv, title, sub) => `<div class="ez-verdict ${lv}"><span class="ez-lamp"></span><div><b>${title}</b><p>${sub}</p></div></div>`;
  const bars = (rows, total) => `<div class="ez-bars">${rows.filter((r) => isNum(r[1]) && Math.abs(r[1]) > 0.5).map(([l, v, c, note]) => `<div class="ez-brow"><span class="ez-bl">${esc(l)}${note ? `<small>${esc(note)}</small>` : ''}</span><span class="ez-bt"><i class="${c || ''}" style="width:${Math.max(1.5, Math.min(100, (Math.abs(v) / total) * 100))}%"></i></span><b>${eok(v)}</b></div>`).join('')}</div>`;
  const tip = (icon, title, body, lv) => `<div class="ez-tip ${lv || ''}"><span class="ez-ti">${icon}</span><div><b>${title}</b><p>${body}</p></div></div>`;
  const missBox = (p, list) => `<section class="ez-card"><h3>결과를 보려면 몇 가지가 더 필요해요</h3>
    <p>아래 값이 아직 비어 있어요. 앱은 모르는 값을 임의로 채워 넣지 않습니다.</p>
    <div class="ez-tags">${list.map((x) => `<span class="tag miss">${esc(x)}</span>`).join(' ')}</div>
    <div class="ez-nav">${h.btn('질문에 답하러 가기 →', 'easy-wiz', '', 'primary big')}</div></section>`;

  V.easy = {
    render(p, res) {
      const key = kindKey(p);
      const head = `<div class="ez-actions">${key ? h.btn('✎ 질문으로 입력·수정', 'easy-wiz', '', 'ghost') : ''}${h.btn('📋 결과 복사(카톡 공유용)', 'easy-copy', '', 'ghost')}${h.btn('⧉ 복사해서 다르게 해보기', 'easy-dup', '', 'ghost')}${h.btn('이름 바꾸기', 'easy-rename', '', 'ghost')}${h.btn('⎙ 보고서 만들기', 'easy-pro', 'data-view="report"', 'ghost')}${h.btn('🗑 삭제', 'del-project', `data-id="${p.id}"`, 'danger-ghost')}${h.btn('자세한 분석(전문가 화면) →', 'easy-pro', `data-view="${key === 'dev' ? 'dev' : key === 'inv' ? 'inv' : p.kind === '리츠·펀드' ? 'reit' : 'overview'}"`, 'ghost')}</div>`;
      if (key === 'dev') return head + easyDev(p, res);
      if (key === 'inv') return head + easyInv(p, res);
      const s = R.summary(p, res);
      return head + `<section class="ez-card"><h3>${esc(p.kind)} 프로젝트 요약</h3>
        <div class="ez-big3"><div><span>투자 규모 (${esc(s.basis || '—')})</span><b>${eok(s.invest)}</b></div><div><span>자산 가치 (${esc(s.valueBasis || '—')})</span><b>${eok(s.value)}</b></div><div><span>위험 신호</span><b>${res.risks.filter((r) => r.lv === 'high').length}건</b></div></div>
        <p class="muted">리츠·펀드와 운용 자산의 세부 지표는 전문가 화면에서 확인하세요.</p></section>${risksEasy(res)}`;
    },
  };
  function risksEasy(res) {
    if (!res.risks.length) return '';
    return `<section class="ez-card"><h3>확인이 필요한 점 ${res.risks.length}개</h3><ul class="risks">${res.risks.slice(0, 8).map((r) => `<li>${App.lvTag(r.lv)}${esc(r.msg)}</li>`).join('')}</ul></section>`;
  }

  function easyDev(p, res) {
    const D = res.dev;
    if (!D.ok) return missBox(p, D.r.missing.length ? D.r.missing : (D.r.errors || []).concat(D.warn.filter((w) => w.lv === 'high').map((w) => w.msg)));
    const s = D.sim, m = D.m, r = D.r;
    const profit = s.profit, margin = m.marginRev.v;
    const post = r.taxOn && isNum(m.profitPost.v) ? m.profitPost.v : null;
    const short = s.shortfall > 1;
    let lv = profit < 0 ? 'neg' : margin < 5 ? 'warn' : margin < 10 ? 'mid' : 'pos';
    let word = profit < 0 ? '손해가 예상돼요' : margin < 5 ? '이익은 나지만 여유가 거의 없어요' : margin < 10 ? '이익이 나는 보통 수준이에요' : '이익이 넉넉한 편이에요';
    if (short && profit >= 0) { lv = 'warn'; word += ' — 단, 중간에 돈이 ' + eok(s.shortfall) + ' 모자라요'; }
    const total = Math.max(s.sold, s.totalCost);
    const avgPy = r.salesArea ? r.revenueGross / (r.salesArea / PY) : null;
    const tips = [];
    if (s.shortfall > 1) tips.push(tip('!', `돈이 ${eok(s.shortfall)} 모자라요`, `내 돈(${eok(r.equity)})과 대출 한도만으로는 사업 중간에 돈이 부족한 달이 있어요. 내 돈을 늘리거나 대출 한도를 키워야 합니다. 부족분은 이자 없이 계산했어요.`, 'neg'));
    if (isNum(m.bepPrice.v) && isNum(avgPy)) tips.push(tip('↓', `평당 분양가가 ${man(m.bepPrice.v)} 아래로 내려가면 손해`, `지금 평균 평당 분양가는 ${man(avgPy)}. 손해 없이 버틸 수 있는 가격 여유는 약 ${pct(((avgPy - m.bepPrice.v) / avgPy) * 100)}입니다.`, m.bepPrice.v > avgPy ? 'neg' : (avgPy - m.bepPrice.v) / avgPy < 0.05 ? 'warn' : ''));
    if (isNum(m.bepRate.v)) tips.push(tip('%', `${pct(m.bepRate.v)} 이상 팔려야 본전`, `예상 분양률 ${pct(r.salesRate)} 중 이만큼은 팔려야 손해를 피해요. 숫자가 높을수록 위험합니다.`, m.bepRate.v > 90 ? 'warn' : ''));
    if (isNum(m.eqIrrDev.v)) tips.push(tip('↗', `내 돈 기준 연 수익률(IRR) ${pct(m.eqIrrDev.v)}`, `내가 넣은 돈이 1년에 평균 몇 %씩 불어나는지 보여주는 숫자예요(세전, 추가 부족분 포함).`, ''));
    tips.push(tip('⛁', `대출이 가장 많을 때 ${eok(s.peakDebt)}`, `이자와 수수료로 모두 ${eok(s.finCost)}가 나가요. 금리가 오르면 이 금액이 커집니다.`, ''));
    return `<section class="ez-hero">
        ${light(lv, word, `세전 기준 · 판단 기준: 매출 대비 이익률 0% / 5% / 10% (이 앱의 단순 참고 기준이며 업계 공통 기준이 아닙니다)`)}
        <div class="ez-big3">
          <div><span>팔아서 들어오는 돈</span><b>${eok(s.sold)}</b><small>분양률 ${pct(r.salesRate, 0)} 반영</small></div>
          <div><span>나가는 돈 합계</span><b>${eok(s.totalCost)}</b><small>땅·공사·이자·세금 전 비용</small></div>
          <div class="${profit >= 0 ? 'pos' : 'neg'}"><span>남는 돈 (세전)</span><b>${eok(profit)}</b><small>매출의 ${pct(margin)}${isNum(post) ? ` · 세후 ${eok(post)}` : ''}</small></div>
        </div></section>
      <div class="ez-2">
        <section class="ez-card"><h3>돈이 어디로 가나요?</h3>
          ${bars([['분양으로 들어오는 돈', s.sold, 'in'], ['땅값·취득비', s.landTotal, 'out'], ['공사비', s.hard + s.cont, 'out', s.cont > 0 ? '예비비 포함' : ''], ['설계·인허가 등', s.soft, 'out'], ['분양 수수료·광고', s.salesCost, 'out'], ['시행사 운영비', s.opex, 'out'], ['대출 이자·수수료', s.finCost, 'out'], ['남는 돈', profit, profit >= 0 ? 'pos' : 'neg']], total)}
          ${D.r.zeroed.length ? `<p class="muted sm">비워둔 항목(0원으로 계산): ${esc(D.r.zeroed.join(', '))}</p>` : ''}
        </section>
        <section class="ez-card"><h3>꼭 알아두세요</h3>${tips.join('')}</section>
      </div>${whatIf(p, 'dev')}${improve(p, res, 'dev')}${risksEasy(res)}`;
  }

  function easyInv(p, res) {
    const I = res.inv;
    if (!I.ok) return missBox(p, I.r.missing.length ? I.r.missing : (I.r.errors || []).concat(I.warn.filter((w) => w.lv === 'high').map((w) => w.msg)));
    const M = I.model, m = I.m, r = I.r, y1 = M.years[0];
    const irr = m.irrL.v, target = r.discount;
    const lv = !isNum(irr) || irr < 0 ? 'neg' : irr < target ? 'warn' : 'pos';
    const word = !isNum(irr) ? '수익률을 계산할 수 없어요' : irr < 0 ? '손해가 예상돼요' : irr < target ? '이익은 나지만 목표 수익률에는 못 미쳐요' : '목표 수익률을 넘어요';
    const total = Math.max(y1.gpi, 1);
    const tips = [];
    tips.push(tip('₩', `1년 순수입(NOI) ${eok(y1.noi)} → 매입가의 ${pct(m.capIn.v, 2)}`, '월세에서 공실과 운영비를 뺀 1년 순수입이에요. 이 비율을 Cap Rate라고 부르고, 높을수록 산 가격 대비 수입이 좋은 거예요.', ''));
    if (r.loan > 0) {
      const d = m.dscr1.v;
      tips.push(tip('⛁', `순수입으로 대출 상환액의 ${isNum(d) ? App.numFmt(d, 2) + '배' : '—'}를 감당`, d < 1 ? '순수입으로 대출 이자·원금을 다 못 갚아요. 내 돈을 더 넣거나 대출을 줄여야 합니다.' : d < 1.2 ? '버틸 수는 있지만 여유가 적어요. 은행은 보통 1.2배 안팎 이상을 요구합니다(조건은 은행마다 다름).' : '대출 상환 여력은 있는 편이에요.', d < 1 ? 'neg' : d < 1.2 ? 'warn' : ''));
    }
    tips.push(tip('↗', `팔 때 내 손에 돌아오는 돈 ${eok(M.exitEq)}`, `매각가 ${eok(M.salePrice)}에서 매각비용·대출 잔액${M.depFin ? '·보증금 반환' : ''}을 뺀 금액이에요.`, M.exitEq < 0 ? 'neg' : ''));
    tips.push(tip('×', `내 돈이 ${isNum(m.em.v) ? App.numFmt(m.em.v, 2) + '배' : '—'}가 돼요`, `${r.hold}년 동안 받은 돈과 판 돈을 합치면 처음 넣은 내 돈(${eok(M.equity)})의 몇 배인지예요(세전).`, ''));
    return `<section class="ez-hero">
        ${light(lv, word, `내 돈 기준 연 수익률(IRR) ${pct(irr, 2)} · 목표 ${pct(target, 1)} · 세전 기준`)}
        <div class="ez-big3">
          <div><span>내 돈(자기자본)</span><b>${eok(M.equity)}</b><small>총 ${eok(M.totalInv)} 중 대출${M.depFin ? '·보증금' : ''} 제외</small></div>
          <div class="${y1.btcf >= 0 ? 'pos' : 'neg'}"><span>1년차에 손에 남는 돈</span><b>${eok(y1.btcf)}</b><small>내 돈 대비 ${pct(m.coc.v, 2)} (이자 낸 뒤)</small></div>
          <div class="${lv === 'neg' ? 'neg' : 'pos'}"><span>${r.hold}년 뒤 매각까지 연 수익률</span><b>${pct(irr, 2)}</b><small>${isNum(m.npvL.v) ? (m.npvL.v >= 0 ? '목표보다 ' + eok(m.npvL.v) + ' 더 벌어요' : '목표보다 ' + eok(-m.npvL.v) + ' 덜 벌어요') : ''}</small></div>
        </div></section>
      <div class="ez-2">
        <section class="ez-card"><h3>1년차 돈의 흐름</h3>
          ${bars([['월세 등 들어올 돈(1년)', y1.gpi, 'in'], ['비어서 못 받는 돈', y1.vacLoss, 'out'], ['운영비', y1.opex, 'out'], ['CAPEX(시설투자)', y1.capex, 'out'], ['대출 이자·원금', y1.ds, 'out'], ['손에 남는 돈', y1.btcf, y1.btcf >= 0 ? 'pos' : 'neg']], total)}
          ${r.zeroed.length ? `<p class="muted sm">비워둔 항목(0으로 계산): ${esc(r.zeroed.join(', '))}</p>` : ''}
        </section>
        <section class="ez-card"><h3>꼭 알아두세요</h3>${tips.join('')}</section>
      </div>${whatIf(p, 'inv')}${improve(p, res, 'inv')}${risksEasy(res)}`;
  }

  /* ---------------- 만약에? (슬라이더로 바로 다시 계산) ---------------- */
  const WI = {
    dev: [['salesPrice', '분양가', -30, 30, 1, '%'], ['salesRate', '분양률', -30, 5, 1, '%p'], ['constPerPy', '공사비', -20, 30, 1, '%'], ['rate', '대출 금리', -2, 3, 0.25, '%p']],
    inv: [['rent', '월세', -30, 30, 1, '%'], ['vacancy', '공실률', -5, 20, 1, '%p'], ['loanRate', '대출 금리', -2, 3, 0.25, '%p'], ['salePrice', '팔 때 가격', -30, 30, 1, '%']],
  };
  const wiState = (p) => { if (!S.wi || S.wi.pid !== p.id) S.wi = { pid: p.id, d: {} }; return S.wi.d; };
  function whatIf(p, key) {
    const d = wiState(p);
    const sl = WI[key].map(([k, l, mn, mx, st, u]) => `<label class="wi-row"><span>${l}</span><input type="range" data-wi="${k}" min="${mn}" max="${mx}" step="${st}" value="${d[k] || 0}" aria-label="${l} 변화"><b id="wi-v-${k}">${fmtD(d[k] || 0, u)}</b></label>`).join('');
    return `<section class="ez-card"><h3>만약에? <small>막대를 움직이면 바로 다시 계산해요 (저장 전까지 원래 값은 그대로)</small></h3>
      <div class="wi-grid"><div class="wi-sl">${sl}<div class="row-btns">${h.btn('처음으로', 'wi-reset', '', 'ghost sm')}${h.btn('이 값으로 바꾸기', 'wi-apply', '', 'primary sm')}</div></div><div id="wi-out" class="wi-out">${wiOut(p, key)}</div></div></section>`;
  }
  const fmtD = (x, u) => (x > 0 ? '+' : '') + App.numFmt(x, x % 1 ? 2 : 0) + u + (x === 0 ? ' (그대로)' : '');
  function wiOut(p, key) {
    const d = wiState(p), q = R.applyDeltas(p, key, d);
    if (key === 'dev') {
      const a = R.devCalc(p), b = R.devCalc(q);
      if (!a.ok || !b.ok) return '<p class="muted">계산할 수 없는 조합이에요.</p>';
      const pa = a.sim.profit, pb = b.sim.profit, df = pb - pa;
      return `<div class="ez-big3"><div class="${pb >= 0 ? 'pos' : 'neg'}"><span>남는 돈 (세전)</span><b>${eok(pb)}</b><small>${Math.abs(df) < 1e4 ? '지금과 같아요' : (df > 0 ? '▲ ' : '▼ ') + eok(Math.abs(df)) + (df > 0 ? ' 늘어요' : ' 줄어요')}</small></div>
        <div><span>매출 대비 이익률</span><b>${pct(b.m.marginRev.v)}</b><small>지금 ${pct(a.m.marginRev.v)}</small></div>
        <div class="${b.sim.shortfall > 1 ? 'neg' : ''}"><span>모자라는 돈</span><b>${b.sim.shortfall > 1 ? eok(b.sim.shortfall) : '없음'}</b><small>지금 ${a.sim.shortfall > 1 ? eok(a.sim.shortfall) : '없음'}</small></div></div>`;
    }
    const a = R.invCalc(p), b = R.invCalc(q);
    if (!a.ok || !b.ok) return '<p class="muted">계산할 수 없는 조합이에요.</p>';
    const ia = a.m.irrL.v, ib = b.m.irrL.v, t = a.r.discount;
    return `<div class="ez-big3"><div class="${isNum(ib) && ib >= t ? 'pos' : 'neg'}"><span>연 수익률(IRR)</span><b>${pct(ib, 2)}</b><small>지금 ${pct(ia, 2)} · 목표 ${pct(t)}</small></div>
      <div class="${b.model.years[0].btcf >= 0 ? 'pos' : 'neg'}"><span>1년차 손에 남는 돈</span><b>${eok(b.model.years[0].btcf)}</b><small>지금 ${eok(a.model.years[0].btcf)}</small></div>
      <div><span>팔 때 내 손에 오는 돈</span><b>${eok(b.model.exitEq)}</b><small>지금 ${eok(a.model.exitEq)}</small></div></div>`;
  }
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.dataset || !t.dataset.wi) return;
    const p = App.project(); if (!p) return;
    const key = kindKey(p), d = wiState(p), x = +t.value;
    d[t.dataset.wi] = x;
    const def = WI[key].find((w) => w[0] === t.dataset.wi);
    const lab = document.getElementById('wi-v-' + t.dataset.wi); if (lab) lab.textContent = fmtD(x, def[5]);
    const o = document.getElementById('wi-out'); if (o) o.innerHTML = wiOut(p, key);
  });

  /* ---------------- 좋아지려면? (목표를 맞추는 값 역산) ---------------- */
  /** 목표선까지의 변화를 쉬운 말로. good: 값이 커질수록 유리하면 1, 작아질수록 유리하면 -1 */
  function gap(x, good) {
    if (Math.abs(x) < 0.05) return '<span class="muted">지금이 딱 목표선이에요</span>';
    const need = x * good > 0;
    return need ? `지금보다 ${x >= 0 ? '+' : ''}${pct(x)} 필요` : `<span class="muted">지금보다 ${pct(Math.abs(x))} ${x < 0 ? '낮아져도' : '올라도'} 괜찮아요</span>`;
  }
  function improve(p, res, key) {
    const rows = [];
    if (key === 'dev') {
      const T = isNum(N(p.dev.targetMargin)) ? N(p.dev.targetMargin) : 10;
      const mg = (q) => { const r = R.devResolve(q); if (r.missing.length || r.errors.length) return NaN; const sm = R.devSim(r); return sm.sold ? (sm.profit / sm.sold) * 100 - T : NaN; };
      const f = (x) => mg(R.applyDeltas(p, 'dev', { salesPrice: x }));
      const sp = R.solve(f, -60, 300);
      const avg = res.dev.r.salesArea ? res.dev.r.revenueGross / (res.dev.r.salesArea / PY) : null;
      if (isNum(sp.x) && isNum(avg)) rows.push(['분양가', `평당 <b>${man(avg * (1 + sp.x / 100))}</b> (${gap(sp.x, 1)})`]);
      const ml = R.devCalc(Object.assign({}, p, { dev: Object.assign({}, p.dev, { targetMargin: T }) })).m.maxLand;
      if (ml && isNum(ml.v)) rows.push(['땅값', `<b>${eok(ml.v)}</b> 이하로 사기 (지금 ${eok(res.dev.r.landPrice)})`]);
      const g = (x) => mg(R.applyDeltas(p, 'dev', { constPerPy: x }));
      const cp = R.solve(g, -95, 300);
      if (isNum(cp.x) && isNum(N(p.dev.constPerPy))) rows.push(['공사비', cp.x <= -95 ? '공사비만 줄여서는 어려워요' : `평당 <b>${man(N(p.dev.constPerPy) * (1 + cp.x / 100))}</b> (${gap(cp.x, -1)})`]);
      if (res.dev.sim.shortfall > 1) rows.push(['자금', `내 돈이나 대출 한도를 <b>${eok(res.dev.sim.shortfall)}</b> 더 마련`]);
      return rows.length ? `<section class="ez-card"><h3>매출 대비 이익률 ${pct(T, 0)}를 맞추려면 <small>하나씩만 바꿨을 때 기준</small></h3><ul class="ez-imp">${rows.map(([a, b]) => `<li><span>${a}</span><p>${b}</p></li>`).join('')}</ul></section>` : '';
    }
    const T = res.inv.r.discount;
    const f = (x) => { const c = R.invCalc(R.applyDeltas(p, 'inv', { rent: x })); return c.ok && isNum(c.m.irrL.v) ? c.m.irrL.v - T : NaN; };
    const rr = R.solve(f, -80, 400);
    if (isNum(rr.x)) rows.push(['월세', `한 달 <b>${man(N(p.inv.rent) * (1 + rr.x / 100))}</b> (${gap(rr.x, 1)})`]);
    const rv = R.reverseCalc(Object.assign({}, p, { rev: { targetIrr: T, irrBasis: 'levered' } })).find((x) => x.key === 'maxPriceIrr');
    if (rv && isNum(rv.v)) rows.push(['매입가', `<b>${eok(rv.v)}</b> 이하로 사기 (지금 ${eok(N(p.inv.price))})`]);
    const g = (x) => { const c = R.invCalc(R.applyDeltas(p, 'inv', { salePrice: x })); return c.ok && isNum(c.m.irrL.v) ? c.m.irrL.v - T : NaN; };
    const sp = R.solve(g, -90, 400);
    if (isNum(sp.x)) rows.push(['팔 때 가격', `<b>${eok(res.inv.model.salePrice * (1 + sp.x / 100))}</b> 이상에 팔기 (지금 예상 ${eok(res.inv.model.salePrice)})`]);
    return rows.length ? `<section class="ez-card"><h3>목표 수익률 ${pct(T)}를 맞추려면 <small>하나씩만 바꿨을 때 기준</small></h3><ul class="ez-imp">${rows.map(([a, b]) => `<li><span>${a}</span><p>${b}</p></li>`).join('')}</ul></section>` : '';
  }

  /* ---------------- 결과 요약 텍스트 (복사용) ---------------- */
  function summaryText(p, res) {
    const key = kindKey(p), L = [`[${p.name}] 부동산 계산 결과`];
    if (p.location) L.push('위치: ' + p.location);
    if (key === 'dev' && res.dev.ok) {
      const s = res.dev.sim, m = res.dev.m;
      L.push(`분양 매출: ${eok(s.sold)}`, `총 비용: ${eok(s.totalCost)}`, `남는 돈(세전): ${eok(s.profit)} (매출의 ${pct(m.marginRev.v)})`);
      if (res.dev.r.taxOn && isNum(m.profitPost.v)) L.push(`세후 이익: ${eok(m.profitPost.v)}`);
      if (isNum(m.bepRate.v)) L.push(`본전 분양률: ${pct(m.bepRate.v)}`);
      if (s.shortfall > 1) L.push(`자금 부족: ${eok(s.shortfall)}`);
    } else if (key === 'inv' && res.inv.ok) {
      const M = res.inv.model, m = res.inv.m;
      L.push(`매입가: ${eok(res.inv.r.price)} / 내 돈: ${eok(M.equity)}`, `1년 순수입(NOI): ${eok(M.years[0].noi)} (매입가의 ${pct(m.capIn.v, 2)})`, `1년차 손에 남는 돈: ${eok(M.years[0].btcf)}`, `${res.inv.r.hold}년 보유 후 매각 시 연 수익률(IRR): ${pct(m.irrL.v, 2)} (목표 ${pct(res.inv.r.discount)})`);
    } else L.push('아직 입력이 더 필요해요.');
    L.push('', '※ 세전·추정치이며 실제 결과와 다를 수 있습니다. (REALTY VAULT로 계산)');
    return L.join('\n');
  }

  /* ---------------- 쉬운 홈 ---------------- */
  App.easyHome = function () {
    const ps = S.data.projects, today = App.today();
    const cards = ps.map((p) => {
      const res = R.analyze(p, today), key = kindKey(p);
      let lv = '', line = '입력이 더 필요해요';
      if (key === 'dev' && res.dev.ok) { const mg = res.dev.m.marginRev.v, pr = res.dev.sim.profit, sf = res.dev.sim.shortfall > 1; lv = pr < 0 ? 'neg' : mg < 5 || sf ? 'warn' : mg < 10 ? 'mid' : 'pos'; line = `예상 이익 ${eok(pr)} · 매출의 ${pct(mg)}${sf ? ' · 자금 부족 ' + eok(res.dev.sim.shortfall) : ''}`; }
      else if (key === 'inv' && res.inv.ok) { const irr = res.inv.m.irrL.v, t = res.inv.r.discount; lv = !isNum(irr) || irr < 0 ? 'neg' : irr < t ? 'warn' : 'pos'; line = `연 수익률 ${pct(irr, 2)} · 목표 ${pct(t)}`; }
      else if (!key) { const s = R.summary(p, res); line = `${s.valueBasis || '가치'} ${eok(s.value)}`; }
      return `<div class="ez-pcard-w"><a class="ez-pcard" href="#/p/${p.id}/easy"><span class="ez-lamp ${lv}"></span><div><b>${esc(p.name)}</b><span>${esc(p.kind === '개발' ? '짓고 팔기' : p.kind === '투자' ? '사서 임대' : p.kind)}${p.sample ? ' · 샘플(가상)' : ''}</span><em>${esc(line)}</em></div></a><button type="button" class="ez-del" data-act="del-project" data-id="${p.id}" title="삭제" aria-label="${esc(p.name)} 삭제">🗑</button></div>`;
    }).join('');
    return `<div class="ez-home">
      <div class="ez-hello"><div class="ez-brandline">${App.logo(52)}<div><b>REALTY VAULT</b><span>누구나 쉽게 하는 부동산 계산</span></div></div><h1>무엇을 계산해 볼까요?</h1><p>질문에 하나씩 답하면 이익과 수익률을 바로 알려드려요. 어려운 용어는 몰라도 됩니다.</p></div>
      <a class="ez-home-hero" href="#/home"><span class="ez-ico">🏠</span><div><b>내 집 구하기 계산기</b><small>전세·월세·매매 중 뭐가 나을지 · 취득세·복비 · 전세↔월세 전환 · 전세 사기 예방 점검</small></div><em>바로 가기 →</em></a>
      <a class="ez-home-hero money" href="#/money"><span class="ez-ico">💰</span><div><b>내 돈으로 뭐 할까</b><small>가진 돈 ○억 + 질문 5개로 나한테 맞는 투자 방법 찾기 · 살 수 있는 최대 가격 · 수익 비교</small></div><em>바로 가기 →</em></a>
      <div class="ez-start">
        <button type="button" class="ez-big" data-act="easy-start" data-kind="개발"><span class="ez-ico">🏗</span><b>땅을 사서 건물을 짓고 팔기</b><small>개발·분양 사업 — 얼마 남는지, 돈이 모자라지 않은지</small></button>
        <button type="button" class="ez-big" data-act="easy-start" data-kind="투자"><span class="ez-ico">🏢</span><b>건물을 사서 임대 놓기</b><small>매입·임대 투자 — 월세로 얼마 남고, 팔면 몇 % 버는지</small></button>
        <a class="ez-big" href="#/loan"><span class="ez-ico">🧮</span><b>대출 이자 계산하기</b><small>매달 낼 돈과 총 이자를 바로 계산</small></a>
        <a class="ez-big" href="#/quick"><span class="ez-ico">⚡</span><b>30초 빠른 계산</b><small>질문 없이 숫자 몇 개만 — 월세 수익률·개발 이익</small></a>
      </div>
      <section class="ez-card"><h3>내 프로젝트 ${ps.length ? ps.length + '개' : ''}</h3>
        ${ps.length ? `<div class="ez-plist">${cards}</div>` : `<p class="muted">아직 없어요. 위에서 하나를 골라 시작하거나, 예시를 먼저 둘러보세요.</p>`}
        <div class="row-btns">${ps.some((p) => p.sample) ? h.btn('예시 모두 지우기', 'del-samples', '', 'ghost') : h.btn('예시(가상) 프로젝트 둘러보기', 'load-samples', '', 'ghost')}${h.btn('전문가 모드로 전환', 'mode', 'data-mode="pro"', 'ghost')}</div>
        <p class="muted xs">초록: 양호 · 노랑: 주의 · 빨강: 손해/위험. 판단 기준은 이 앱의 단순 참고 기준입니다. 입력한 데이터는 이 브라우저에만 저장돼요.</p>
      </section></div>`;
  };

  /* ---------------- 대출 계산기 ---------------- */
  V.loan = {
    render() {
      const L = (S.data.settings.loanCalc = S.data.settings.loanCalc || {});
      const f = (k, label, u, ph) => `<label class="ez-in"><span class="ez-l">${label}</span><span class="ez-box"><input data-lk="${k}" type="text" inputmode="decimal" value="${esc(L[k] ?? '')}" placeholder="${ph}"><em>${u}</em></span></label>`;
      return `<div class="page-h"><h1>대출 이자 계산기</h1><p class="muted">얼마를 빌리면 매달 얼마를 내야 하는지 계산해요.</p></div>
        <div class="ez-2"><section class="ez-card"><h3>대출 조건</h3><div class="ez-fields">
          ${f('amt', '빌리는 돈', '억원', '예: 5')}${f('rate', '연 금리', '%', '예: 4.5')}${f('years', '갚는 기간', '년', '예: 30')}</div>
          <span class="ez-l">갚는 방식</span><div class="ez-choices">${[['annuity', '매달 같은 금액 (원리금균등)'], ['equal', '원금을 매달 똑같이 (원금균등)'], ['bullet', '이자만 내다가 만기에 한 번에']].map(([v, t]) => `<button type="button" class="ez-choice${(L.type || 'annuity') === v ? ' on' : ''}" data-act="loan-type" data-v="${v}">${t}</button>`).join('')}</div>
        </section><section class="ez-card" id="loan-out">${loanOut()}</section></div>`;
    },
  };
  function loanOut() {
    const L = S.data.settings.loanCalc || {};
    const P = fromU(L.amt, '억원'), rate = N(L.rate), yrs = N(L.years), type = L.type || 'annuity';
    const miss = [!isNum(P) && '빌리는 돈', !isNum(rate) && '연 금리', !isNum(yrs) && '갚는 기간'].filter(Boolean);
    if (miss.length) return `<h3>결과</h3><p class="muted">${esc(miss.join(', '))}을(를) 넣으면 바로 계산돼요.</p>`;
    if (P <= 0 || rate < 0 || yrs <= 0 || yrs > 50) return '<h3>결과</h3><p class="neg">값을 확인하세요: 금액·기간은 0보다 크고, 기간은 50년 이하여야 합니다.</p>';
    const n = Math.round(yrs * 12);
    const rows = R.amortSchedule(P, rate, type, n, n, null);
    const totInt = R.sum(rows.map((x) => x.int)), first = rows[0], last = rows[rows.length - 1];
    const yr = [];
    for (let y = 0; y < Math.ceil(n / 12); y++) { const ms = rows.slice(y * 12, y * 12 + 12); yr.push([y + 1, R.sum(ms.map((x) => x.pay)), R.sum(ms.map((x) => x.int)), ms[ms.length - 1].close]); }
    const firstPay = type === 'bullet' ? first.int : first.pay;
    return `<h3>결과</h3><div class="ez-big3">
        <div><span>첫 달에 낼 돈</span><b>${man(firstPay)}</b><small>${type === 'equal' ? '매달 조금씩 줄어요' : type === 'bullet' ? '이자만 · 마지막 달에 원금 ' + eok(P) : '매달 같아요'}</small></div>
        <div><span>총 이자</span><b>${eok(totInt)}</b><small>${App.numFmt(yrs, 0)}년 동안</small></div>
        <div><span>총 갚는 돈</span><b>${eok(P + totInt)}</b><small>원금 + 이자</small></div></div>
      ${type === 'equal' ? `<p class="muted sm">마지막 달 납부액 ${man(last.pay)}</p>` : ''}
      <div class="tbl-wrap tall"><table class="tbl sm"><thead><tr><th>년차</th><th class="r">1년 동안 낸 돈</th><th class="r">그중 이자</th><th class="r">남은 대출</th></tr></thead><tbody>${yr.map((x) => `<tr><td>${x[0]}년</td><td class="r">${eok(x[1])}</td><td class="r">${eok(x[2])}</td><td class="r">${eok(x[3])}</td></tr>`).join('')}</tbody></table></div>
      <p class="muted xs">월 이자 = 남은 원금 × 연 금리 ÷ 12. 실제 대출은 수수료·중도상환수수료·변동금리에 따라 달라질 수 있어요.</p>`;
  }
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.lk) return;
    S.data.settings.loanCalc[t.dataset.lk] = t.dataset.lk === 'amt' ? parseKo(t.value, '억원') : t.value.trim();
    App.save();
    const o = document.getElementById('loan-out'); if (o) o.innerHTML = loanOut();
  });

  /* ---------------- 공통 동작 ---------------- */
  App.acts['wi-reset'] = () => { if (S.wi) S.wi.d = {}; App.render(); };
  App.acts['wi-apply'] = () => {
    const p = App.project(), key = kindKey(p), d = wiState(p);
    if (!Object.values(d).some((x) => x)) return App.toast('바뀐 값이 없어요');
    const q = R.applyDeltas(p, key, d);
    if (key === 'dev') p.dev = q.dev;
    else {
      const adj = N(q.inv.salePriceAdj) || 1;
      if (adj !== 1) { if (q.inv.exitMode === 'price' && isNum(N(q.inv.exitPrice))) q.inv.exitPrice = Math.round(N(q.inv.exitPrice) * adj); else if (isNum(N(q.inv.exitCap))) q.inv.exitCap = +(N(q.inv.exitCap) / adj).toFixed(4); q.inv.salePriceAdj = 1; }
      p.inv = q.inv;
    }
    S.wi = null; S.wiz = null; App.touch(p, 'easy'); App.render(); App.toast('바꾼 값을 저장했어요');
  };
  App.acts['easy-copy'] = () => {
    const p = App.project(), txt = summaryText(p, App.analyze(p));
    const fallback = () => { App.modal('결과 복사', `<p class="muted sm">아래 글을 길게 눌러(또는 Ctrl+C) 복사하세요.</p><textarea id="copy-ta" rows="10" style="width:100%">${esc(txt)}</textarea>`); const ta = document.getElementById('copy-ta'); if (ta) { ta.focus(); ta.select(); } };
    try { navigator.clipboard.writeText(txt).then(() => App.toast('결과를 복사했어요. 카톡이나 메모에 붙여넣으세요'), fallback); } catch (e) { fallback(); }
  };
  App.acts['easy-dup'] = () => {
    const p = App.project(), q = R.clone(p);
    q.id = R.uid(); q.name = p.name.replace(/^\[샘플\]\s*/, '') + ' (복사본)'; q.sample = false; q.createdAt = q.updatedAt = new Date().toISOString();
    S.data.projects.unshift(q); App.log(q, '복사', 'easy'); App.save(true); S.wiz = null; S.wi = null;
    App.go('easy', q.id); App.toast('복사본을 만들었어요. 여기서 값을 바꿔 비교해 보세요');
  };
  App.acts['easy-rename'] = () => {
    const p = App.project();
    App.modal('이름 바꾸기', `<label class="ez-in"><span class="ez-box"><input id="rn-in" type="text" value="${esc(p.name)}" style="text-align:left"></span></label>`, { foot: `${h.btn('취소', 'modal-close', '', 'ghost')}${h.btn('저장', 'rename-ok', '', 'primary')}` });
    const i = document.getElementById('rn-in'); if (i) { i.focus(); i.select(); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') App.acts['rename-ok'](); }); }
  };
  App.acts['rename-ok'] = () => {
    const p = App.project(), v = (document.getElementById('rn-in') || {}).value;
    if (!v || !v.trim()) return App.toast('이름을 입력하세요', 'err');
    p.name = v.trim(); S.wiz = null; App.closeModal(); App.touch(p, 'easy'); App.render(); App.toast('이름을 바꿨어요');
  };
  App.acts['qk-example'] = () => {
    const Q = qs();
    Q[Q.tab] = Q.tab === 'rent' ? { price: '10', deposit: '1', rent: '400', loan: '5', rate: '4.5', costPct: '4.6', opex: '600' } : { land: '50', gfaPy: '1500', constPy: '800', etc: '10', sellPy: '1300', sellPrice: '2000' };
    App.save(); App.render(); App.toast('예시 숫자(가상)로 채웠어요. 내 숫자로 바꿔 보세요');
  };
  const origOpen = App.acts['open-project'];
  Object.assign(App.acts, {
    'loan-type': (el) => { S.data.settings.loanCalc.type = el.dataset.v; App.save(); App.render(); },
    'easy-start': (el) => {
      const kind = el.dataset.kind;
      const p = R.newProject('', kind, S.data.settings.assume);
      p.name = kind === '개발' ? '새 개발사업' : '새 매입 투자';
      p.stage = '검토'; p.easy = { step: 0, created: true };
      if (kind === '개발') p.dev.taxOn = false;
      S.data.projects.unshift(p); App.log(p, '생성', 'wiz'); App.save(true);
      S.wiz = null; App.go('wiz', p.id);
    },
    'easy-wiz': () => { const p = App.project(); S.wiz = null; App.go('wiz', p.id); },
    'easy-pro': (el) => { const p = App.project(); S.data.settings.mode = 'pro'; App.save(); App.go(el.dataset.view || 'overview', p && p.id); App.render(); },
    mode: (el) => {
      S.data.settings.mode = el.dataset.mode || (App.isEasy() ? 'pro' : 'easy'); App.save();
      const p = App.project();
      if (App.isEasy() && p && App.PVIEWS.some((v) => v[0] === S.view) && !['easy', 'wiz', 'report'].includes(S.view)) App.go('easy', p.id);
      App.render();
      App.toast(App.isEasy() ? '쉬운 모드: 꼭 필요한 화면만 보여줘요' : '전문가 모드: 모든 분석 화면을 보여줘요');
    },
    'new-easy': () => App.go('dashboard'),
    'open-project': (el) => { if (App.isEasy()) App.go('easy', el.dataset.id); else origOpen(el); },
  });
  const origNew = App.acts['new-project'];
  App.acts['new-project'] = (el) => (App.isEasy() ? App.go('dashboard') : origNew(el));
  const D = V.dashboard, dRender = D.render, dAfter = D.after;
  D.render = function () { return App.isEasy() ? App.easyHome() : dRender.apply(this, arguments); };
  if (dAfter) D.after = function () { if (!App.isEasy()) return dAfter.apply(this, arguments); };

  /* ---------------- 30초 빠른 계산 (질문 없이 한 화면) ---------------- */
  const QK = {
    rent: { title: '월세 수익률', sub: '건물·상가·오피스텔을 사서 월세 받을 때', f: [
      ['price', '매입가', '억원'], ['deposit', '보증금 (선택)', '억원'], ['rent', '월세 합계', '만원/월'], ['opex', '1년 운영비 (선택)', '만원/년'],
      ['loan', '대출금 (선택)', '억원'], ['rate', '대출 금리', '%'], ['costPct', '취득세·중개비 등 (선택)', '%'],
    ] },
    dev: { title: '개발 이익', sub: '땅을 사서 지어 팔 때 대략 얼마 남는지', f: [
      ['land', '땅값', '억원'], ['gfaPy', '건물 연면적', '평'], ['constPy', '평당 공사비', '만원/평'], ['etc', '기타 비용 (선택)', '억원'],
      ['sellPy', '분양 면적', '평'], ['sellPrice', '평당 분양가', '만원/평'],
    ] },
  };
  const qs = () => (S.data.settings.quick = S.data.settings.quick || { tab: 'rent', rent: {}, dev: {} });
  V.quick = {
    render() {
      const Q = qs(), T = QK[Q.tab], vals = Q[Q.tab];
      const inp = ([k, l, u]) => `<label class="ez-in"><span class="ez-l">${esc(l)}</span><span class="ez-box"><input data-qk="${k}" type="text" inputmode="decimal" value="${esc(vals[k] ?? '')}" placeholder="${/선택/.test(l) ? '없으면 비워두세요' : '숫자'}"><em>${esc(u)}</em></span></label>`;
      const tax = assume({ assume: S.data.settings.assume }).acqTaxRate;
      return `<div class="page-h"><h1>30초 빠른 계산</h1><p class="muted">질문 없이 한 화면에서 숫자만 넣으면 바로 계산돼요. 더 정확히 보려면 아래 "자세히 계산하기"를 누르세요.</p></div>
        <div class="qk-tabs">${Object.entries(QK).map(([k, t]) => `<button type="button" class="ez-choice${Q.tab === k ? ' on' : ''}" data-act="qk-tab" data-t="${k}">${t.title}<small class="muted"> · ${t.sub}</small></button>`).join('')}</div>
        <div class="qk-grid"><section class="ez-card"><h3>숫자 넣기</h3><div class="qk-in">${T.f.map(inp).join('')}</div>
          ${Q.tab === 'rent' ? `<div class="ez-help-btn">${h.btn(`취득세 ${tax}%로 넣기`, 'qk-tax', '', 'ghost sm')}<span class="muted sm"> 가정값 — 중개비·법무비는 포함 안 됨</span></div>` : ''}
          <div class="row-btns">${h.btn('예시로 채워보기', 'qk-example', '', 'ghost sm')}${h.btn('모두 지우기', 'qk-clear', '', 'ghost sm')}</div>
          <p class="muted xs">금액은 "12억 5천", "3000만"처럼 써도 돼요.</p></section>
          <section class="ez-card qk-res" id="qk-out">${qkOut()}</section></div>`;
    },
  };
  function qkOut() {
    const Q = qs(), v = Q[Q.tab], n = (k) => N(v[k]);
    const has = (k) => isNum(n(k));
    if (Q.tab === 'rent') {
      const miss = [!has('price') && '매입가', !has('rent') && '월세 합계', has('loan') && n('loan') > 0 && !has('rate') && '대출 금리'].filter(Boolean);
      if (miss.length) return `<h3>결과</h3><p class="muted">${esc(miss.join(', '))}을(를) 넣으면 바로 계산돼요.</p>`;
      const price = n('price') * 1e8, dep = (n('deposit') || 0) * 1e8, loan = (n('loan') || 0) * 1e8, rate = n('rate') || 0;
      const acq = (price * (n('costPct') || 0)) / 100, incY = n('rent') * 1e4 * 12, opY = (n('opex') || 0) * 1e4, intY = (loan * rate) / 100;
      const cash = price + acq - dep - loan, netY = incY - opY - intY;
      const gross = price - dep > 0 ? (incY / (price - dep)) * 100 : null;
      const yc = cash > 0 ? (netY / cash) * 100 : null;
      const lv = !isNum(yc) ? '' : yc < 0 ? 'neg' : yc < 3 ? 'warn' : 'pos';
      return `<h3>결과</h3>
        ${isNum(yc) ? light(lv, `내 돈 대비 연 ${pct(yc, 2)}`, lv === 'neg' ? '이자·운영비가 월세보다 많아요' : lv === 'warn' ? '수익이 작아요 — 예금 금리와 비교해 보세요' : '월세 기준으로 수익이 나요') : light('warn', '실제 들어가는 내 돈이 0원 이하예요', '대출과 보증금이 매입비용보다 커서 수익률을 계산할 수 없어요')}
        <div class="ez-big3"><div><span>실제 들어가는 내 돈</span><b>${eok(cash)}</b><small>매입가+부대비용−보증금−대출</small></div>
          <div class="${netY >= 0 ? 'pos' : 'neg'}"><span>매달 손에 남는 돈</span><b>${man(netY / 12)}</b><small>1년 ${eok(netY)}</small></div>
          <div><span>표면 수익률</span><b>${pct(gross, 2)}</b><small>연 월세 ÷ (매입가−보증금)</small></div></div>
        <div class="qk-formula">
          연 월세 <b>${eok(incY)}</b> − 운영비 <b>${eok(opY)}</b> − 이자 <b>${eok(intY)}</b> = 연 순수익 <b>${eok(netY)}</b><br>
          연 순수익 ÷ 내 돈 <b>${eok(cash)}</b> = <b>${pct(yc, 2)}</b>
        </div>
        <p class="muted xs">공실, 세금, 건물값 오르내림, 대출 원금 상환은 빠져 있어요.</p>
        <div class="row-btns">${h.btn('이 숫자로 자세히 계산하기 →', 'qk-project', '', 'primary')}</div>`;
    }
    const miss = [['land', '땅값'], ['gfaPy', '연면적'], ['constPy', '평당 공사비'], ['sellPy', '분양 면적'], ['sellPrice', '평당 분양가']].filter(([k]) => !has(k)).map((x) => x[1]);
    if (miss.length) return `<h3>결과</h3><p class="muted">${esc(miss.join(', '))}을(를) 넣으면 바로 계산돼요.</p>`;
    const land = n('land') * 1e8, cons = n('gfaPy') * n('constPy') * 1e4, etc = (n('etc') || 0) * 1e8, rev = n('sellPy') * n('sellPrice') * 1e4;
    const cost = land + cons + etc, pr = rev - cost, mg = rev ? (pr / rev) * 100 : null;
    const lv = pr < 0 ? 'neg' : mg < 5 ? 'warn' : mg < 10 ? 'mid' : 'pos';
    return `<h3>결과</h3>
      ${light(lv, pr < 0 ? '손해가 예상돼요' : `매출의 ${pct(mg)}가 남아요`, '대출 이자·세금·분양률은 빠진 대략 계산이에요')}
      <div class="ez-big3"><div><span>팔아서 들어오는 돈</span><b>${eok(rev)}</b><small>전부 팔렸을 때</small></div>
        <div><span>나가는 돈</span><b>${eok(cost)}</b><small>땅값+공사비+기타</small></div>
        <div class="${pr >= 0 ? 'pos' : 'neg'}"><span>남는 돈</span><b>${eok(pr)}</b><small>매출 대비 ${pct(mg)}</small></div></div>
      <div class="qk-formula">공사비 = ${n1(n('gfaPy'))}평 × ${n1(n('constPy'))}만원 = <b>${eok(cons)}</b><br>
        분양매출 = ${n1(n('sellPy'))}평 × ${n1(n('sellPrice'))}만원 = <b>${eok(rev)}</b><br>
        남는 돈 = <b>${eok(rev)}</b> − (${eok(land)} + ${eok(cons)} + ${eok(etc)}) = <b>${eok(pr)}</b></div>
      <p class="muted xs">대출 이자, 분양 수수료, 세금, 다 안 팔릴 위험은 빠져 있어요. 자세히 계산하면 이런 비용까지 반영돼요.</p>
      <div class="row-btns">${h.btn('이 숫자로 자세히 계산하기 →', 'qk-project', '', 'primary')}</div>`;
  }
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.qk) return;
    const Q = qs(), fd = QK[Q.tab].f.find((x) => x[0] === t.dataset.qk); Q[Q.tab][t.dataset.qk] = fd ? parseKo(t.value, fd[2]) : t.value.trim(); App.save();
    const o = document.getElementById('qk-out'); if (o) o.innerHTML = qkOut();
  });
  Object.assign(App.acts, {
    'qk-tab': (el) => { qs().tab = el.dataset.t; App.save(); App.render(); },
    'qk-clear': () => { const Q = qs(); Q[Q.tab] = {}; App.save(); App.render(); },
    'qk-tax': () => { const Q = qs(); Q.rent.costPct = String(assume({ assume: S.data.settings.assume }).acqTaxRate); App.save(); App.render(); },
    'qk-project': () => {
      const Q = qs(), v = Q[Q.tab], n = (k) => N(v[k]);
      const isDev = Q.tab === 'dev';
      const p = R.newProject(isDev ? '빠른 계산 개발사업' : '빠른 계산 임대 투자', isDev ? '개발' : '투자', S.data.settings.assume);
      p.easy = { step: 0, created: true };
      if (isDev) {
        Object.assign(p.dev, { landPrice: fromU(n('land'), '억원'), gfa: n('gfaPy') * PY, constPerPy: fromU(n('constPy'), '만원/평'), design: isNum(n('etc')) ? fromU(n('etc'), '억원') : null, taxOn: false,
          sales: [{ use: p.dev.type, area: n('sellPy') * PY, price: fromU(n('sellPrice'), '만원/평') }] });
      } else {
        Object.assign(p.inv, { price: fromU(n('price'), '억원'), deposit: fromU(n('deposit'), '억원'), rent: fromU(n('rent'), '만원/월'), opex: fromU(n('opex'), '만원/년'),
          loanMode: 'amount', loanAmt: fromU(n('loan'), '억원'), loanRate: n('rate'), acqCost: isNum(n('costPct')) && isNum(n('price')) ? Math.round((n('price') * 1e8 * n('costPct')) / 100) : null });
      }
      S.data.projects.unshift(p); App.log(p, '빠른 계산에서 생성', 'wiz'); App.save(true);
      S.wiz = null; App.go('wiz', p.id);
      App.toast('넣은 숫자를 옮겨 왔어요. 남은 질문만 답하면 돼요');
    },
  });
})();
