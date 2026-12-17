/* REALTY VAULT PRO — UI 코어: 상태 · 저장 · 단위 · 입력 필드 · 표 · 계산근거 팝업 · 라우터 */
(function () {
  'use strict';
  const R = window.RVP;
  const PY = R.PY, isNum = R.isNum, N = R.N;
  const STORE_KEY = 'rvp.data.v1';
  const App = (window.App = { views: {}, R });
  App.THEMES = [
    ['light', '화이트·블루', '밝고 깔끔한 기본 색상', ['#FFFFFF', '#F4F7FC', '#2563EB', '#16A34A']],
    ['dark', '네이비 다크', '눈이 편한 어두운 남색', ['#0A1830', '#101D31', '#5B9BFF', '#45C88A']],
    ['ocean', '딥 오션', '어두운 청록 톤', ['#051316', '#0D2529', '#2CC5B4', '#6AD48A']],
    ['warm', '샌드·오렌지', '따뜻하고 부드러운 밝은 톤', ['#FFFDF9', '#FAF6F0', '#D9480F', '#2B8A3E']],
  ];

  /* ---------------- 상태 & 저장 ---------------- */
  const S = (App.S = { data: null, view: 'dashboard', pid: null, res: null, dirty: false, saveTimer: null, calcTimer: null, lastSaved: null, compare: [] });
  function defaults() {
    return { version: 1, projects: [], log: [], settings: { theme: 'light', themeV: 2, mode: 'easy', money: '억원', area: '㎡', assume: R.clone(R.DEFAULT_ASSUMPTIONS) } };
  }
  App.load = function () {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.projects)) d = defaults();
    d.settings = Object.assign(defaults().settings, d.settings || {});
    d.settings.assume = Object.assign(R.clone(R.DEFAULT_ASSUMPTIONS), d.settings.assume || {});
    if (!d.settings.themeV) { d.settings.theme = 'light'; d.settings.themeV = 2; } // 새 기본 색상(화이트·블루)으로 한 번 전환
    if (!App.THEMES.some((t) => t[0] === d.settings.theme)) d.settings.theme = 'light';
    d.projects = d.projects.map(R.migrate);
    d.log = d.log || [];
    S.data = d;
  };
  App.save = function (now) {
    clearTimeout(S.saveTimer);
    const run = () => {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(S.data));
        S.lastSaved = new Date();
        setSaveStatus('자동 저장됨 ' + S.lastSaved.toLocaleTimeString('ko-KR'), 'ok');
      } catch (e) {
        setSaveStatus('저장 실패: 브라우저 저장공간을 확인하세요 (백업 파일로 내보내기 권장)', 'err');
      }
    };
    setSaveStatus('저장 중…', 'busy');
    if (now) run(); else S.saveTimer = setTimeout(run, 450);
  };
  function setSaveStatus(t, cls) { const el = document.getElementById('save-status'); if (el) { el.textContent = t; el.className = 'save ' + (cls || ''); } }
  App.project = () => S.data.projects.find((p) => p.id === S.pid) || null;
  App.log = function (p, action, view) {
    const t = Date.now();
    const last = S.data.log[0];
    if (last && last.pid === (p && p.id) && last.view === view && last.action === action && t - last.t < 10 * 60000) { last.t = t; return; }
    S.data.log.unshift({ t, pid: p ? p.id : null, pname: p ? p.name : '', view, action });
    S.data.log = S.data.log.slice(0, 200);
  };
  App.touch = function (p, view) { p.updatedAt = new Date().toISOString(); App.log(p, '수정', view || S.view); App.save(); };
  App.today = () => new Date().toISOString().slice(0, 10);
  App.analyze = function (p) { S.res = R.analyze(p, App.today()); return S.res; };

  /* ---------------- 단위 & 포맷 ---------------- */
  const MONEY = { 원: 1, 만원: 1e4, 백만원: 1e6, 억원: 1e8 };
  App.MONEY = MONEY;
  const mu = () => S.data.settings.money, au = () => S.data.settings.area;
  const trim = (s) => (s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s);
  function numFmt(v, d) { const k = Math.pow(10, d || 0); if (Math.round(Math.abs(v) * k) === 0) v = 0; return Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  App.numFmt = numFmt;
  const fm = (App.fmt = {
    won(v, short) {
      if (!isNum(v)) return '—';
      const u = mu(), x = v / MONEY[u];
      const d = u === '억원' ? (Math.abs(x) < 10 ? 2 : Math.abs(x) < 1000 ? 1 : 0) : u === '백만원' ? 0 : 0;
      return numFmt(x, short ? Math.min(d, 1) : d) + (short ? '' : ' ' + u);
    },
    wonRaw: (v) => (isNum(v) ? numFmt(v, 0) + ' 원' : '—'),
    pct: (v, short) => (isNum(v) ? numFmt(v, short ? 1 : 2) + '%' : '—'),
    x: (v) => (isNum(v) ? numFmt(v, 2) + 'x' : '—'),
    yr: (v) => (isNum(v) ? numFmt(v, 2) + '년' : '—'),
    mo: (v) => (isNum(v) ? numFmt(v, 0) + '개월' : '—'),
    num: (v) => (isNum(v) ? numFmt(v, Math.abs(v) < 100 && v % 1 ? 2 : 0) : '—'),
    bp: (v) => (isNum(v) ? numFmt(v, 0) + 'bp' : '—'),
    m2(v) { if (!isNum(v)) return '—'; return au() === '평' ? numFmt(v / PY, 1) + ' 평' : numFmt(v, 1) + ' ㎡'; },
    py: (v) => (isNum(v) ? numFmt(v, 1) + ' 평' : '—'),
    wonpy(v) {
      if (!isNum(v)) return '—';
      const perM2 = au() === '㎡';
      const x = perM2 ? v / PY : v;
      const man = mu() !== '원';
      return numFmt(man ? x / 1e4 : x, man ? 0 : 0) + (man ? ' 만원' : ' 원') + (perM2 ? '/㎡' : '/평');
    },
    wonps: (v) => (isNum(v) ? numFmt(v, 0) + ' 원/주' : '—'),
    text: (v) => (v === null || v === undefined ? '—' : String(v)),
  });
  App.fv = (v, unit) => (fm[unit] || fm.num)(v);
  App.unitLabel = function (kind) {
    switch (kind) {
      case 'money': return mu();
      case 'area': return au();
      case 'ppa': return (mu() === '원' ? '원' : '만원') + '/' + au();
      case 'pct': return '%';
      case 'mo': return '개월';
      case 'yr': return '년';
      case 'x': return '배';
      case 'bp': return 'bp';
      case 'wonps': return '원/주';
      case 'won': return '원';
      default: return '';
    }
  };
  /* 저장값 ↔ 표시값 */
  function toDisp(v, kind) {
    if (!isNum(N(v))) return '';
    v = N(v);
    let x = v;
    if (kind === 'money') x = v / MONEY[mu()];
    else if (kind === 'area') x = au() === '평' ? v / PY : v;
    else if (kind === 'ppa') { x = au() === '㎡' ? v / PY : v; if (mu() !== '원') x /= 1e4; }
    const s = Math.abs(x) >= 1e15 ? String(x) : trim(x.toFixed(6));
    const [a, b] = s.split('.');
    return Number(a).toLocaleString('en-US') + (b ? '.' + b : '');
  }
  function fromDisp(s, kind) {
    if (s === null || s === undefined) return null;
    s = String(s).replace(/,/g, '').replace(/\s/g, '');
    if (s === '' || s === '-') return null;
    const x = Number(s);
    if (!isFinite(x)) return NaN;
    if (kind === 'money') return x * MONEY[mu()];
    if (kind === 'area') return au() === '평' ? x * PY : x;
    if (kind === 'ppa') { let y = mu() !== '원' ? x * 1e4 : x; return au() === '㎡' ? y * PY : y; }
    return x;
  }
  App.toDisp = toDisp; App.fromDisp = fromDisp;
  const NUMERIC = new Set(['money', 'area', 'ppa', 'pct', 'num', 'int', 'mo', 'yr', 'x', 'bp', 'wonps', 'won']);
  App.NUMERIC = NUMERIC;

  /* ---------------- 경로 접근 ---------------- */
  function getPath(o, path) { return path.split('.').reduce((a, k) => (a === null || a === undefined ? undefined : a[k]), o); }
  function setPath(o, path, v) {
    const ks = path.split('.');
    let a = o;
    for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] === undefined || a[ks[i]] === null) a[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[ks[i]]; }
    a[ks[ks.length - 1]] = v;
  }
  App.getPath = getPath; App.setPath = setPath;

  /* ---------------- HTML 헬퍼 ---------------- */
  const esc = (App.esc = (s) => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
  App.h = {
    card: (title, body, opt) => `<section class="card ${opt && opt.cls ? opt.cls : ''}"${opt && opt.id ? ` id="${opt.id}"` : ''}>${title ? `<header class="card-h"><h3>${title}</h3>${opt && opt.tools ? `<div class="tools">${opt.tools}</div>` : ''}</header>` : ''}<div class="card-b">${body}</div></section>`,
    grid: (inner, cols) => `<div class="fgrid c${cols || 3}">${inner}</div>`,
    note: (t, cls) => `<div class="note ${cls || ''}">${t}</div>`,
    btn: (label, act, attrs, cls) => `<button type="button" class="btn ${cls || ''}" data-act="${act}" ${attrs || ''}>${label}</button>`,
  };

  /** 입력 필드
   * kind: money|area|ppa|pct|num|int|mo|yr|x|bp|wonps|text|date|month|select|bool|textarea
   * o: {req, hint, en, options, assume, rr(변경 시 전체 재렌더), ph(placeholder), linked(연동 표시값), cls, wide}
   */
  App.F = function (p, path, label, kind, o) {
    o = o || {};
    const v = getPath(p, path);
    const id = 'f_' + path.replace(/\./g, '_');
    const empty = v === null || v === undefined || v === '';
    const miss = o.req && empty && !o.linked;
    const cls = ['fld', o.req ? 'req' : '', miss ? 'miss' : '', o.assume ? 'assume' : 'manual', o.wide ? 'wide' : '', o.cls || ''].join(' ');
    const lab = `<span class="lb">${esc(label)}${o.req ? '<em class="rq">*</em>' : ''}${o.en ? `<small>${esc(o.en)}</small>` : ''}</span>`;
    const da = `data-path="${esc(path)}" data-kind="${kind}"${o.rr ? ' data-rr="1"' : ''}${o.req ? ' data-req="1"' : ''} id="${id}"`;
    let input;
    if (kind === 'select') {
      const opts = (o.options || []).map((x) => (Array.isArray(x) ? x : [x, x]));
      input = `<select ${da}>${o.blank !== false ? '<option value="">— 선택 —</option>' : ''}${opts.map(([val, t]) => `<option value="${esc(val)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    } else if (kind === 'bool') {
      return `<label class="fld chk ${o.cls || ''}"><input type="checkbox" ${da}${v ? ' checked' : ''}><span>${esc(label)}</span>${o.hint ? `<i class="hint">${o.hint}</i>` : ''}</label>`;
    } else if (kind === 'textarea') {
      input = `<textarea ${da} rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(v || '')}</textarea>`;
    } else if (kind === 'text' || kind === 'date' || kind === 'month') {
      input = `<input type="${kind === 'text' ? 'text' : kind}" ${da} value="${esc(v || '')}" placeholder="${esc(o.ph || '')}">`;
    } else {
      const ph = o.linked !== undefined && o.linked !== null ? '연동: ' + toDisp(o.linked, kind) : o.ph || '';
      input = `<input type="text" inputmode="decimal" autocomplete="off" ${da} value="${esc(toDisp(v, kind))}" placeholder="${esc(ph)}"><em class="u">${esc(App.unitLabel(kind))}</em>`;
    }
    return `<label class="${cls}" for="${id}">${lab}<span class="in">${input}</span>${o.hint ? `<i class="hint">${o.hint}</i>` : ''}</label>`;
  };

  /** 엑셀형 표 입력
   * cols: [{k, l, kind, w, options, ro(fn(row)→표시값 계산열)}]
   */
  App.Grid = function (p, path, cols, o) {
    o = o || {};
    App.gridCols[path] = cols;
    const rows = (path.startsWith('$s.') ? getPath(S.data.settings, path.slice(3)) : getPath(p, path)) || [];
    const head = `<tr><th class="rn">#</th>${cols.map((c) => `<th style="${c.w ? 'min-width:' + c.w + 'px' : ''}" class="${c.ro ? 'calc-h' : ''}">${esc(c.l)}${c.kind && NUMERIC.has(c.kind) ? `<small>${esc(App.unitLabel(c.kind))}</small>` : ''}</th>`).join('')}<th></th></tr>`;
    const body = rows.map((r, i) => `<tr>${'<td class="rn">' + (i + 1) + '</td>'}${cols.map((c, ci) => {
      const pth = `${path}.${i}.${c.k}`;
      if (c.ro) return `<td class="calc">${c.ro(r, i)}</td>`;
      const v = r[c.k];
      const da = `data-path="${pth}" data-kind="${c.kind || 'text'}" data-grid="${path}" data-r="${i}" data-c="${ci}"${c.rr ? ' data-rr="1"' : ''}`;
      if (c.kind === 'select') return `<td><select ${da}>${c.blank === false ? '' : '<option value=""></option>'}${c.options.map((x) => (Array.isArray(x) ? x : [x, x])).map(([val, t]) => `<option value="${esc(val)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></td>`;
      if (c.kind === 'bool') return `<td class="ctr"><input type="checkbox" ${da}${v !== false ? ' checked' : ''}></td>`;
      if (c.kind === 'date' || c.kind === 'month') return `<td><input type="${c.kind}" ${da} value="${esc(v || '')}"></td>`;
      if (NUMERIC.has(c.kind)) return `<td><input type="text" inputmode="decimal" class="num" ${da} value="${esc(toDisp(v, c.kind))}"></td>`;
      return `<td><input type="text" ${da} value="${esc(v || '')}"></td>`;
    }).join('')}<td class="act"><button type="button" class="ic" title="행 복제" data-act="row-dup" data-path="${path}" data-i="${i}">⧉</button><button type="button" class="ic del" title="행 삭제" data-act="row-del" data-path="${path}" data-i="${i}">✕</button></td></tr>`).join('');
    const foot = o.foot ? `<tfoot>${o.foot(rows)}</tfoot>` : '';
    return `<div class="xl-wrap"><table class="xl" data-gridpath="${path}"><thead>${head}</thead><tbody>${body || `<tr><td colspan="${cols.length + 2}" class="empty">행이 없습니다. [+ 행 추가] 또는 엑셀에서 복사한 범위를 첫 칸에 붙여넣기 하세요.</td></tr>`}</tbody>${foot}</table></div>
      <div class="xl-tools">${App.h.btn('+ 행 추가', 'row-add', `data-path="${path}" data-cols='${esc(JSON.stringify(cols.filter((c) => !c.ro).map((c) => [c.k, c.kind || 'text', c.def === undefined ? null : c.def])))}'`, 'sm')}<span class="tip">엑셀 범위 복사 → 셀에 붙여넣기(Ctrl+V) 지원 · Tab/Enter 이동</span></div>`;
  };
  // 그리드 열 정의를 경로별로 보관 (붙여넣기용)
  App.gridCols = {};

  /* ---------------- 결과값 (Metric) 표시 & 계산근거 팝업 ---------------- */
  const REG = (App.REG = new Map());
  let regSeq = 0;
  function reg(m) { if (REG.size > 6000) REG.clear(); const id = 'm' + ++regSeq; REG.set(id, m); return id; }
  App.reg = reg;
  function mval(m) {
    if (!m) return '<span class="na">—</span>';
    if (m.missing && m.missing.length) return `<span class="miss-v" title="입력 필요">입력 필요</span>`;
    if (m.err) return `<span class="err-v" title="${esc(m.err)}">계산 불가</span>`;
    return esc(App.fv(m.v, m.unit === 'm2' ? 'm2' : m.unit));
  }
  App.mval = mval;
  /** KPI 카드 */
  App.K = function (m, o) {
    o = o || {};
    if (!m) return '';
    const id = reg(m);
    let tone = '';
    if (isNum(m.v) && o.sign) tone = m.v > (o.th || 0) ? 'pos' : m.v < (o.th || 0) ? 'neg' : '';
    if (isNum(m.v) && o.good !== undefined) tone = (o.lower ? m.v <= o.good : m.v >= o.good) ? 'pos' : 'neg';
    const sub = m.missing && m.missing.length ? `<div class="k-sub miss">누락: ${esc(m.missing.join(', '))}</div>` : m.err ? `<div class="k-sub err">${esc(m.err)}</div>` : o.sub ? `<div class="k-sub">${o.sub}</div>` : m.basis ? `<div class="k-sub">${esc(m.basis)}</div>` : '';
    return `<div class="kpi calc ${tone} ${o.big ? 'big' : ''}" data-m="${id}" tabindex="0" role="button" title="클릭: 계산 공식·입력값 보기">
      <div class="k-l">${esc(o.label || m.ko)}${m.abbr || m.en ? `<span class="k-en">${esc(m.abbr ? m.abbr : m.en)}</span>` : ''}</div>
      <div class="k-v">${mval(m)}</div>${sub}${m.note ? `<div class="k-note">ⓘ ${esc(m.note).slice(0, 90)}</div>` : ''}</div>`;
  };
  /** 표 안 결과값 (클릭 가능) */
  App.MV = function (m, label) { if (!m) return '—'; const id = reg(m); return `<span class="mv calc" data-m="${id}" role="button" tabindex="0" title="클릭: 계산 근거">${mval(m)}</span>`; };
  /** 단순 계산값(사용자 정의 근거) */
  App.CV = function (v, unit, info) {
    const m = Object.assign({ id: 'custom', ko: info.ko || '', en: info.en || '', abbr: info.abbr || '', unit, v: isNum(v) ? v : null, f: info.f || '', used: info.used || [], missing: [], err: isNum(v) ? null : info.err || '계산 불가', def: info.def || '', basis: info.basis || '', note: info.note || '', steps: info.steps || '' }, {});
    return App.MV(m);
  };
  App.showMetric = function (m) {
    const used = (m.used || []).map((x) => `<tr><td>${esc(x.label)}</td><td class="r">${x.unit === 'text' ? esc(x.v) : esc(App.fv(x.v, x.unit === 'm2' ? 'm2' : x.unit))}${x.unit === 'won' && isNum(x.v) ? `<small>${esc(fm.wonRaw(x.v))}</small>` : ''}</td><td>${x.opt ? '<span class="tag">선택·0 처리 가능</span>' : '<span class="tag in">필수</span>'}</td></tr>`).join('');
    const body = `
      <div class="mm-v">${mval(m)}${isNum(m.v) && m.unit === 'won' ? `<small>${esc(fm.wonRaw(m.v))}</small>` : ''}</div>
      ${m.missing && m.missing.length ? `<div class="note err">필수 입력 누락: <b>${esc(m.missing.join(', '))}</b> — 임의의 값으로 계산하지 않습니다.</div>` : ''}
      ${m.err ? `<div class="note warn">계산 불가 사유: ${esc(m.err)}</div>` : ''}
      ${m.note ? `<div class="note">${esc(m.note)}</div>` : ''}
      <dl class="mm">
        <dt>정의</dt><dd>${esc(m.def || '—')}</dd>
        <dt>계산 공식</dt><dd><code>${esc(m.f || '—')}</code></dd>
        ${m.basis ? `<dt>계산 기준</dt><dd>${esc(m.basis)}</dd>` : ''}
        <dt>데이터 구분</dt><dd><span class="tag calc">자동 계산값 · 예상(추정)</span></dd>
      </dl>
      ${used ? `<h4>사용된 입력값</h4><table class="tbl sm"><thead><tr><th>항목</th><th class="r">값</th><th>구분</th></tr></thead><tbody>${used}</tbody></table>` : ''}
      ${m.steps ? `<h4>계산 과정</h4><pre class="steps">${esc(m.steps)}</pre>` : ''}`;
    App.modal(`${esc(m.ko)} <small>${esc([m.en, m.abbr].filter(Boolean).join(' · '))}</small>`, body);
  };

  /* ---------------- 모달 / 토스트 / 툴팁 ---------------- */
  App.modal = function (title, body, opts) {
    opts = opts || {};
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="mdl-bg" data-act="modal-close"></div><div class="mdl ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true"><header><h3>${title}</h3><button class="ic" data-act="modal-close" aria-label="닫기">✕</button></header><div class="mdl-b">${body}</div>${opts.foot ? `<footer>${opts.foot}</footer>` : ''}</div>`;
    m.hidden = false;
    const f = m.querySelector('input,select,textarea,button.btn');
    if (f) setTimeout(() => f.focus(), 30);
  };
  App.closeModal = () => { const m = document.getElementById('modal'); m.hidden = true; m.innerHTML = ''; };
  /* 로고: 계단처럼 올라가는 건물 3동(= 가치 상승) + 지붕 위 화살표 */
  App.logo = function (size, opt) {
    const o = opt || {}, bg = o.bg || 'var(--accent)', fg = o.fg || '#fff';
    return `<svg class="rv-logo" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="${bg}"/>
      <rect x="9" y="26" width="8" height="13" rx="1.5" fill="${fg}" opacity=".72"/>
      <rect x="20" y="19" width="8" height="20" rx="1.5" fill="${fg}" opacity=".86"/>
      <rect x="31" y="12" width="8" height="27" rx="1.5" fill="${fg}"/>
      <g fill="${bg}" opacity=".55"><rect x="11.5" y="29" width="3" height="2.4"/><rect x="11.5" y="33.5" width="3" height="2.4"/><rect x="22.5" y="22" width="3" height="2.4"/><rect x="22.5" y="26.5" width="3" height="2.4"/><rect x="22.5" y="31" width="3" height="2.4"/><rect x="33.5" y="15.5" width="3" height="2.4"/><rect x="33.5" y="20" width="3" height="2.4"/><rect x="33.5" y="24.5" width="3" height="2.4"/><rect x="33.5" y="29" width="3" height="2.4"/></g>
      <path d="M8 21.5 L19 14.5 L25 17 L36.5 7.5" fill="none" stroke="${fg}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M31.5 7 L37 7 L37 12.5" fill="none" stroke="${fg}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="7" y="39" width="34" height="2.2" rx="1.1" fill="${fg}"/></svg>`;
  };
  /** 버튼이 있는 알림 (예: 삭제 되돌리기) */
  App.toastAct = function (t, label, act, ms) {
    const el = document.createElement('div');
    el.className = 'toast act';
    el.innerHTML = `<span></span><button type="button" class="btn sm" data-act="${act}">${label}</button>`;
    el.firstChild.textContent = t;
    document.getElementById('toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), (ms || 10000) - 600);
    setTimeout(() => el.remove(), ms || 10000);
  };
  App.toast = function (t, cls) {
    const box = document.getElementById('toasts');
    [...box.children].forEach((x) => { if (x.textContent === t) x.remove(); }); // 같은 알림은 하나만
    while (box.children.length >= 3) box.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.textContent = t;
    document.getElementById('toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3200);
  };
  App.confirm = function (msg, onOk, okLabel) {
    App.modal('확인', `<p>${msg}</p>`, { foot: `${App.h.btn('취소', 'modal-close', '', 'ghost')}${App.h.btn(okLabel || '확인', 'confirm-ok', '', 'danger')}` });
    App._confirm = onOk;
  };

  /* ---------------- 다운로드 유틸 ---------------- */
  /* 파일 저장: claude.ai 아티팩트에서는 downloads 기능, 그 외에는 일반 다운로드 */
  let dlCap = null;
  try { if (window.claude && window.claude.use) window.claude.use('downloads').then((d) => { dlCap = d; }).catch(() => {}); } catch (e) { /* ignore */ }
  App.saveBlob = function (name, blob) {
    if (dlCap) {
      return dlCap.save({ filename: name, data: blob }).then(() => App.toast('저장했습니다: ' + name)).catch(() => App.toast('저장이 취소되었거나 허용되지 않았습니다', 'err'));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  App.download = function (name, text, type) { return App.saveBlob(name, new Blob([text], { type: type || 'application/json' })); };
  App.fileStamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  App.safeFile = (s) => String(s || 'project').replace(/[\\/:*?"<>|\[\]]/g, '').trim().slice(0, 60) || 'project';
})();
