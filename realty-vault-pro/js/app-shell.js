/* REALTY VAULT PRO — 레이아웃 · 라우팅 · 이벤트 */
(function () {
  'use strict';
  const App = window.App, R = App.R, S = App.S, esc = App.esc;

  const PVIEWS = [
    ['easy', '한눈에 보기', '★'], ['wiz', '질문으로 입력', '✎'], ['overview', '프로젝트 대시보드', '◧'], ['land', '토지·건축 규모', '▦'], ['dev', '개발 사업수지', '⌂'], ['inv', '투자 분석', '↗'],
    ['am', '자산관리 (AM)', '◎'], ['pm', '임대관리 (PM)', '☰'], ['fin', '금융·PF', '⛁'], ['reit', '리츠·펀드', '◈'],
    ['val', '가치평가', '⚖'], ['sens', '민감도·시나리오', '▤'], ['rev', '역산 계산기', '⇆'], ['market', '시장·입지', '⌖'], ['report', '보고서 출력', '⎙'],
  ];
  const GVIEWS = [['dashboard', '메인 대시보드', '▣'], ['home', '내 집 계산기', '🏠'], ['money', '내 돈으로 뭐 할까', '💰'], ['quick', '30초 빠른 계산', '⚡'], ['loan', '대출 계산기', '％'], ['compare', '프로젝트 비교', '⇄'], ['glossary', '지표 사전', '§'], ['settings', '설정·백업', '⚙']];
  App.PVIEWS = PVIEWS; App.GVIEWS = GVIEWS;
  App.acts = {};

  /* ---------------- 라우팅 ---------------- */
  /* 해시 라우팅 — 해시를 바꿀 수 없는 환경(샌드박스 프레임)에서는 내부 경로로 대체 */
  App._route = null;
  App.curHash = () => App._route !== null ? App._route : location.hash;
  App.go = function (view, pid) {
    const h = pid ? `#/p/${pid}/${view}` : `#/${view}`;
    try { location.hash = h; } catch (e) { /* ignore */ }
    if (location.hash !== h) { App._route = h; parseHash(); App.render(); document.body.classList.remove('side-open'); }
    else App._route = null;
  };
  function parseHash() {
    const h = App.curHash().split('?')[0].replace(/^#\/?/, '').split('/');
    if (h[0] === 'p' && h[1]) { S.pid = h[1]; S.view = h[2] || 'overview'; }
    else { S.view = h[0] || 'dashboard'; if (!GVIEWS.some((g) => g[0] === S.view)) S.view = 'dashboard'; }
    if (S.pid && !App.project()) { S.pid = null; S.view = 'dashboard'; }
    if (!PVIEWS.some((v) => v[0] === S.view) && !GVIEWS.some((v) => v[0] === S.view)) S.view = 'overview';
    if (GVIEWS.some((g) => g[0] === S.view) && h[0] !== 'p') { /* 전역 화면 — 현재 프로젝트 유지 */ }
  }

  /* ---------------- 렌더 ---------------- */
  /* 뒤로가기: 앱 안에서 방문한 화면 기록 (샌드박스 프레임에서도 동작) */
  App.histStack = [];
  const routeKey = () => (S.pid && PVIEWS.some((v) => v[0] === S.view) ? `p/${S.pid}/${S.view}` : S.view);
  App.back = function () {
    while (App.histStack.length) {
      const r = App.histStack.pop(), m = r.match(/^p\/([^/]+)\/(.+)$/);
      if (m && !S.data.projects.some((p) => p.id === m[1])) continue;
      App._backing = true;
      if (S.view === 'wiz') S.wiz = null;
      if (m) App.go(m[2], m[1]); else App.go(r);
      return;
    }
    App.toast('더 돌아갈 화면이 없어요');
  };
  App.render = function () {
    const rk = routeKey();
    const backing = App._backing; App._backing = false;
    if (App._lastRoute && App._lastRoute !== rk && !backing) { App.histStack.push(App._lastRoute); if (App.histStack.length > 50) App.histStack.shift(); }
    App._lastRoute = rk;
    App.REG.clear();
    applyTheme();
    renderSide();
    renderTop();
    const p = App.project();
    const isProjView = PVIEWS.some((v) => v[0] === S.view);
    const V = App.views[S.view];
    const el = document.getElementById('view');
    let html = '';
    try {
      if (isProjView) {
        if (!p) { App.go('dashboard'); return; }
        const res = App.analyze(p);
        html = projectHeader(p) + (V ? V.render(p, res) : '<p>준비 중</p>');
      } else {
        html = V ? V.render() : '';
      }
    } catch (e) {
      console.error(e);
      html = `<div class="note err">화면을 그리는 중 오류가 발생했습니다: ${esc(e.message)}</div>`;
    }
    el.innerHTML = html;
    el.scrollTop = 0;
    if (V && V.after) try { V.after(p, S.res); } catch (e) { console.error(e); }
    document.title = (p && isProjView ? p.name + ' · ' : '') + 'REALTY VAULT PRO';
    markMissing();
    if (window.Charts && Charts.fit) Charts.fit(el);
    renderBottomNav();
  };
  /** 휴대폰 하단 탭 (쉬운 모드, 좁은 화면에서만 CSS로 표시) */
  function renderBottomNav() {
    let bn = document.getElementById('bnav');
    if (!App.isEasy()) { if (bn) bn.remove(); document.body.classList.remove('has-bnav'); return; }
    if (!bn) { bn = document.createElement('nav'); bn.id = 'bnav'; bn.setAttribute('aria-label', '빠른 이동'); document.body.appendChild(bn); }
    document.body.classList.add('has-bnav');
    const it = [['dashboard', '⌂', '처음'], ['home', '🏠', '내 집'], ['money', '💰', '내 돈'], ['quick', '⚡', '빠른 계산'], ['loan', '％', '대출']];
    bn.innerHTML = it.map(([v, i, l]) => `<a href="#/${v}" class="${S.view === v ? 'on' : ''}"><i>${i}</i><span>${l}</span></a>`).join('');
  }
  /** 입력 변경 후 결과 영역만 갱신 (포커스 유지) */
  App.refresh = function () {
    const p = App.project(), V = App.views[S.view];
    if (!p || !V || !V.out) return;
    const res = App.analyze(p);
    const out = document.getElementById('out');
    if (out) { try { out.innerHTML = V.out(p, res); } catch (e) { console.error(e); out.innerHTML = `<div class="note err">${esc(e.message)}</div>`; } }
    if (V.after) try { V.after(p, res, true); } catch (e) { console.error(e); }
    const st = document.getElementById('ph-status');
    if (st) st.innerHTML = statusChips(p, res);
    markMissing();
    if (window.Charts && Charts.fit) Charts.fit(document.getElementById('view'));
  };
  function markMissing() {
    document.querySelectorAll('#view [data-req]').forEach((i) => {
      const lab = i.closest('.fld');
      if (!lab) return;
      const empty = i.value === '' && !(i.placeholder || '').startsWith('연동');
      lab.classList.toggle('miss', empty);
    });
  }

  function projectHeader(p) {
    const res = S.res;
    return `<div class="ph">
      <div class="ph-l"><div class="ph-kind">${esc(p.kind)}${p.sample ? ' · <span class="tag warn">샘플(가상 데이터)</span>' : ''}</div>
      <h1>${esc(p.name)}</h1><div class="ph-meta">${esc(p.location || '소재지 미입력')} · 최종 수정 ${new Date(p.updatedAt).toLocaleString('ko-KR')}</div></div>
      <div class="ph-r">${App.isEasy() ? '' : '<div class="stagebar">'}${App.isEasy() ? '' : R.STAGES.map((s, i) => `<span class="${R.STAGES.indexOf(p.stage) >= i ? 'on' : ''}" title="${s}">${s}</span>`).join('') + '</div>'}
      <div id="ph-status" class="ph-status">${statusChips(p, res)}</div></div></div>
      <nav class="ptabs">${(App.isEasy() ? PVIEWS.filter((v) => EASY_TABS.includes(v[0])) : PVIEWS).map((v) => `<a href="#/p/${p.id}/${v[0]}" class="${S.view === v[0] ? 'on' : ''}">${v[1]}</a>`).join('')}${App.isEasy() ? '<a href="#" data-act="mode" data-mode="pro" class="ptab-pro">전문가 화면 →</a>' : ''}</nav>`;
  }
  function statusChips(p, res) {
    const hi = res.risks.filter((r) => r.lv === 'high').length, mid = res.risks.filter((r) => r.lv === 'mid').length;
    return `<span class="chip ${hi ? 'neg' : 'pos'}">위험 ${hi}</span><span class="chip ${mid ? 'warn' : ''}">주의 ${mid}</span>`;
  }

  const EASY_TABS = ['easy', 'wiz', 'report'];
  function renderSide() {
    const p = App.project();
    const side = document.getElementById('side');
    if (App.isEasy()) {
      const cur = (v) => (S.view === v ? 'on' : '');
      const plist = S.data.projects.slice(0, 12).map((x) => `<a href="#/p/${x.id}/easy" class="${p && p.id === x.id && PVIEWS.some((v) => v[0] === S.view) ? 'on' : ''}"><i>${x.kind === '개발' ? '🏗' : x.kind === '투자' ? '🏢' : '◈'}</i>${esc(x.name)}</a>`).join('');
      const sub = p && PVIEWS.some((v) => v[0] === S.view) ? `<div class="nav-sub">${PVIEWS.filter((v) => EASY_TABS.includes(v[0])).map((v) => `<a href="#/p/${p.id}/${v[0]}" class="${cur(v[0])}"><i>${v[2]}</i>${v[1]}</a>`).join('')}</div>` : '';
      side.innerHTML = `<div class="brand" data-act="nav" data-view="dashboard">${App.logo(38)}<div><b>REALTY VAULT</b><span>쉬운 모드 · 부동산 계산</span></div></div>
        <nav class="nav"><a href="#/dashboard" class="${cur('dashboard')}"><i>⌂</i>처음 화면</a>${App.h.btn('+ 새로 계산하기', 'nav', 'data-view="dashboard"', 'primary block')}
        <a href="#/home" class="${cur('home')}"><i>🏠</i>내 집 계산기 (전세·월세·매매)</a><a href="#/money" class="${cur('money')}"><i>💰</i>내 돈으로 뭐 할까</a><a href="#/quick" class="${cur('quick')}"><i>⚡</i>30초 빠른 계산</a>        <a href="#/loan" class="${cur('loan')}"><i>％</i>대출 이자 계산기</a>
        <div class="nav-sec">내 프로젝트</div>${plist || '<div class="nav-empty">아직 없어요</div>'}${sub}
        <div class="nav-sec">기타</div><a href="#/glossary" class="${cur('glossary')}"><i>§</i>용어 사전</a><a href="#/settings" class="${cur('settings')}"><i>⚙</i>설정·백업</a></nav>
        <div class="side-foot"><button type="button" class="btn ghost block sm" data-act="mode" data-mode="pro">전문가 모드로 전환</button><span>모든 분석 화면(AM·PM·PF·리츠 등)이 나와요</span></div>`;
      return;
    }
    const projItems = p ? `<div class="nav-sec">현재 프로젝트</div><div class="nav-proj" title="${esc(p.name)}">${esc(p.name)}</div>` + PVIEWS.map((v) => `<a href="#/p/${p.id}/${v[0]}" class="${S.view === v[0] ? 'on' : ''}"><i>${v[2]}</i>${v[1]}</a>`).join('') : `<div class="nav-sec">프로젝트</div><div class="nav-empty">대시보드에서 프로젝트를 선택하거나 새로 만드세요.</div>`;
    side.innerHTML = `<div class="brand" data-act="nav" data-view="dashboard">${App.logo(38)}<div><b>REALTY VAULT</b><span>PRO · 부동산 통합 분석</span></div></div>
      <nav class="nav">${GVIEWS.slice(0, 1).map(gl).join('')}${App.h.btn('+ 새 프로젝트', 'new-project', '', 'primary block')}${projItems}<div class="nav-sec">도구</div>${GVIEWS.slice(1).map(gl).join('')}</nav>
      <div class="side-foot"><button type="button" class="btn ghost block sm" data-act="mode" data-mode="easy">쉬운 모드로 전환</button>데이터는 이 브라우저에 자동 저장됩니다.<br>정기적으로 <a href="#/settings">백업</a>하세요.</div>`;
    function gl(v) { return `<a href="${v[0] === 'dashboard' ? '#/dashboard' : '#/' + v[0]}" class="${S.view === v[0] ? 'on' : ''}"><i>${v[2]}</i>${v[1]}</a>`; }
  }

  function renderTop() {
    const st = S.data.settings;
    const p = App.project();
    const top = document.getElementById('top');
    top.innerHTML = `<button class="ic burger" data-act="toggle-side" aria-label="메뉴">☰</button>
      <button type="button" class="btn sm ghost back-btn" data-act="back" title="이전 화면으로 (Alt+←)"${App.histStack.length ? '' : ' disabled'}>← 뒤로</button>
      <div class="search"><input id="q" type="search" placeholder="프로젝트·메뉴·지표 검색 (예: IRR, 오피스, 사업수지)" autocomplete="off"><div id="q-res" class="q-res" hidden></div></div>
      ${App.isEasy() ? '' : `<select id="proj-switch" title="프로젝트 전환"><option value="">프로젝트 선택…</option>${S.data.projects.map((x) => `<option value="${x.id}"${p && p.id === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`}
      <div class="units"><label title="금액 단위">₩<select data-unit="money">${Object.keys(App.MONEY).map((u) => `<option${st.money === u ? ' selected' : ''}>${u}</option>`).join('')}</select></label>
      ${App.isEasy() ? '' : `<label title="면적 단위">▱<select data-unit="area">${['㎡', '평'].map((u) => `<option${st.area === u ? ' selected' : ''}>${u}</option>`).join('')}</select></label>`}</div>
      ${App.isEasy() ? `<button type="button" class="btn sm ghost mode-btn" data-act="mode" data-mode="pro" title="모든 분석 화면 보기">전문가 모드</button>` : `<div class="legend-chips"><span class="lg-in">입력값</span><span class="lg-as">가정값</span><span class="lg-calc">계산값</span><span class="lg-miss">누락</span></div><button type="button" class="btn sm ghost mode-btn" data-act="mode" data-mode="easy" title="질문형 입력과 쉬운 결과">쉬운 모드</button>`}
      <button type="button" class="btn sm ghost" data-act="theme" title="화면 색상 바꾸기">🎨 색상</button>
      <span id="save-status" class="save">${S.lastSaved ? '자동 저장됨 ' + S.lastSaved.toLocaleTimeString('ko-KR') : '자동 저장 대기'}</span>`;
  }

  /* ---------------- 검색 ---------------- */
  function doSearch(q) {
    const box = document.getElementById('q-res');
    q = q.trim().toLowerCase();
    if (!q) { box.hidden = true; return; }
    const out = [];
    S.data.projects.forEach((p) => {
      const hay = [p.name, p.location, p.kind, p.dev && p.dev.type, p.memo, p.land && p.land.address].join(' ').toLowerCase();
      if (hay.includes(q)) out.push({ t: p.name, s: `${p.kind} · ${p.stage} · ${p.location || ''}`, href: `#/p/${p.id}/overview` });
      PVIEWS.forEach((v) => { if (v[1].toLowerCase().includes(q)) out.push({ t: `${p.name} › ${v[1]}`, s: '프로젝트 화면', href: `#/p/${p.id}/${v[0]}` }); });
    });
    GVIEWS.forEach((v) => { if (v[1].toLowerCase().includes(q)) out.push({ t: v[1], s: '메뉴', href: '#/' + v[0] }); });
    Object.entries(R.DEF).forEach(([k, d]) => { if ([d.ko, d.en, d.abbr].join(' ').toLowerCase().includes(q)) out.push({ t: `${d.ko}${d.abbr ? ' (' + d.abbr + ')' : ''}`, s: '지표 사전 · ' + (d.en || ''), href: '#/glossary?' + k }); });
    const seen = new Set();
    const list = out.filter((x) => (seen.has(x.t) ? false : seen.add(x.t))).slice(0, 14);
    box.innerHTML = list.length ? list.map((x) => `<a href="${x.href}"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></a>`).join('') : '<div class="q-none">검색 결과가 없습니다</div>';
    box.hidden = false;
  }

  /* ---------------- 입력 처리 ---------------- */
  App.target = target;
  function target(path) {
    if (path.startsWith('$s.')) return [S.data.settings, path.slice(3)];
    return [App.project(), path];
  }
  function readInput(el) {
    const kind = el.dataset.kind;
    if (el.type === 'checkbox') return el.checked;
    if (App.NUMERIC.has(kind)) {
      const v = App.fromDisp(el.value, kind);
      if (Number.isNaN(v)) { el.classList.add('bad'); return undefined; }
      el.classList.remove('bad');
      if (kind === 'int' && v !== null) return Math.round(v);
      return v;
    }
    return el.value;
  }
  function onInput(el, isChange) {
    const path = el.dataset.path;
    if (!path) return;
    const [obj, pth] = target(path);
    if (!obj) return;
    const v = readInput(el);
    if (v === undefined) return;
    App.setPath(obj, pth, v === '' && el.tagName === 'SELECT' ? '' : v);
    if (el.dataset.req) { const lab = el.closest('.fld'); if (lab) lab.classList.toggle('miss', el.value === ''); }
    if (path.startsWith('$s.')) { App.save(); if (isChange && el.dataset.rr) App.render(); return; }
    const p = App.project();
    if (pth === 'name' || pth === 'stage' || pth === 'kind') { /* 헤더 갱신 */ }
    App.touch(p);
    if (isChange && el.dataset.rr) { App.render(); return; }
    clearTimeout(S.calcTimer);
    S.calcTimer = setTimeout(App.refresh, isChange ? 0 : 220);
  }

  function gridPaste(el, ev) {
    const text = (ev.clipboardData || window.clipboardData).getData('text');
    if (!text || (!text.includes('\t') && !text.includes('\n'))) return;
    ev.preventDefault();
    const gpath = el.dataset.grid, r0 = +el.dataset.r, c0 = +el.dataset.c;
    const p = App.project();
    const cols = App.gridCols[gpath];
    if (!cols) return;
    const lines = text.replace(/\r/g, '').split('\n');
    if (lines[lines.length - 1] === '') lines.pop();
    const rows = App.getPath(p, gpath) || [];
    lines.forEach((ln, i) => {
      const cells = ln.split('\t');
      const ri = r0 + i;
      if (!rows[ri]) rows[ri] = {};
      cells.forEach((cv, j) => {
        const col = cols[c0 + j];
        if (!col || col.ro) return;
        let v = cv.trim();
        if (App.NUMERIC.has(col.kind)) { v = App.fromDisp(v.replace(/[%원₩평㎡]/g, ''), col.kind); if (Number.isNaN(v)) v = null; }
        else if (col.kind === 'bool') v = !/^(false|0|n|아니오|x)$/i.test(v);
        else if (col.kind === 'date' && /^\d{4}[./]\d{1,2}[./]\d{1,2}$/.test(v)) { const [a, b, c] = v.split(/[./]/); v = `${a}-${b.padStart(2, '0')}-${c.padStart(2, '0')}`; }
        rows[ri][col.k] = v;
      });
    });
    App.setPath(p, gpath, rows);
    App.touch(p);
    App.toast(`${lines.length}행 붙여넣기 완료`);
    App.render();
  }

  /* ---------------- 공통 액션 ---------------- */
  Object.assign(App.acts, {
    'modal-close': () => App.closeModal(),
    'confirm-ok': () => { const f = App._confirm; App._confirm = null; App.closeModal(); if (f) f(); },
    'toggle-side': () => document.body.classList.toggle('side-open'),
    nav: (el) => App.go(el.dataset.view),
    theme: () => {
      const cur = S.data.settings.theme;
      App.modal('화면 색상 고르기', `<div class="theme-picks">${App.THEMES.map(([k, n, d, c]) => `<button type="button" class="theme-pick${cur === k ? ' on' : ''}" data-act="set-theme" data-t="${k}"><div class="sw" style="background:${c[1]}"><i style="background:${c[0]}"></i><div><span style="background:${c[2]};width:70%"></span><span style="background:${c[3]};width:45%"></span><span style="background:${c[2]};opacity:.35;width:85%"></span></div></div><b>${n}</b><small>${d}</small></button>`).join('')}</div><p class="muted sm">고른 색상은 자동 저장돼요. 설정 화면에서도 바꿀 수 있습니다.</p>`);
    },
    'set-theme': (el) => { S.data.settings.theme = el.dataset.t; applyTheme(); App.save(); App.closeModal(); App.render(); },
    back: () => App.back(),
    'row-add': (el) => {
      const path = el.dataset.path;
      const [p, pth] = target(path);
      const rows = App.getPath(p, pth) || [];
      const o = {};
      JSON.parse(el.dataset.cols).forEach(([k, kind, def]) => (o[k] = def !== null && def !== undefined ? def : kind === 'bool' ? true : null));
      rows.push(o);
      App.setPath(p, pth, rows);
      if (path.startsWith('$s.')) App.save(); else App.touch(p);
      App.render();
      setTimeout(() => { const inputs = document.querySelectorAll(`[data-grid="${path}"][data-r="${rows.length - 1}"]`); if (inputs[0]) inputs[0].focus(); }, 20);
    },
    'row-del': (el) => { const [p, pth] = target(el.dataset.path); const rows = App.getPath(p, pth) || []; rows.splice(+el.dataset.i, 1); if (el.dataset.path.startsWith('$s.')) App.save(); else App.touch(p); App.render(); },
    'row-dup': (el) => { const [p, pth] = target(el.dataset.path); const rows = App.getPath(p, pth) || []; rows.splice(+el.dataset.i + 1, 0, R.clone(rows[+el.dataset.i])); if (el.dataset.path.startsWith('$s.')) App.save(); else App.touch(p); App.render(); },
    'new-project': () => newProjectDialog(),
    'create-project': () => {
      const name = document.getElementById('np-name').value.trim() || '새 프로젝트';
      const kind = document.getElementById('np-kind').value;
      const p = R.newProject(name, kind, S.data.settings.assume);
      p.dev.type = document.getElementById('np-type').value;
      p.location = document.getElementById('np-loc').value.trim();
      p.land.address = p.location;
      p.scen.model = kind === '개발' ? 'dev' : 'inv';
      S.data.projects.unshift(p);
      App.log(p, '생성', 'overview');
      App.save(true); App.closeModal();
      App.go(kind === '개발' ? 'land' : kind === '투자' ? 'inv' : kind === '운용' ? 'pm' : kind === '리츠·펀드' ? 'reit' : 'overview', p.id);
      App.toast('프로젝트를 만들었습니다');
    },
    'open-project': (el) => App.go('overview', el.dataset.id),
    'dup-project': (el) => {
      const src = S.data.projects.find((x) => x.id === el.dataset.id);
      if (!src) return;
      const c = R.clone(src); c.id = R.uid(); c.name = src.name + ' (복제)'; c.createdAt = c.updatedAt = new Date().toISOString();
      S.data.projects.splice(S.data.projects.indexOf(src) + 1, 0, c);
      App.log(c, '복제', 'overview'); App.save(true); App.render(); App.toast('프로젝트를 복제했습니다');
    },
    'del-project': (el) => {
      const src = S.data.projects.find((x) => x.id === el.dataset.id);
      if (!src) return;
      App.confirm(`<b>${esc(src.name)}</b> 프로젝트를 삭제할까요?<br><span class="muted sm">입력한 값과 분석 결과가 모두 지워집니다. 삭제 후 10초 안에는 "되돌리기"로 복구할 수 있어요.</span>`, () => {
        const idx = S.data.projects.indexOf(src);
        S.data.projects = S.data.projects.filter((x) => x.id !== src.id);
        App._trash = { list: [[src, idx]], t: Date.now() };
        App.log(src, '삭제', 'dashboard');
        if (S.pid === src.id) { S.pid = null; S.wiz = null; }
        App.histStack = App.histStack.filter((r) => !r.includes(src.id));
        App.save(true); App.go('dashboard'); App.render();
        App.toastAct(`"${src.name}" 삭제했어요`, '되돌리기', 'undo-del');
      }, '삭제');
    },
    'undo-del': (el) => {
      const T = App._trash; App._trash = null;
      const tt = el.closest('.toast'); if (tt) tt.remove();
      if (!T || Date.now() - T.t > 15000) return App.toast('되돌릴 수 있는 시간이 지났어요');
      T.list.slice().sort((a, b) => a[1] - b[1]).forEach(([p, i]) => { if (!S.data.projects.some((x) => x.id === p.id)) S.data.projects.splice(Math.min(i, S.data.projects.length), 0, p); });
      App.log(T.list[0][0], '삭제 취소', 'dashboard'); App.save(true); App.render(); App.toast('되돌렸어요');
    },
    'del-samples': () => {
      const sm = S.data.projects.filter((x) => x.sample);
      if (!sm.length) return;
      App.confirm(`예시(가상) 프로젝트 ${sm.length}개를 모두 삭제할까요?<br><span class="muted sm">직접 만든 프로젝트는 그대로 남아요. 10초 안에 되돌릴 수 있어요.</span>`, () => {
        App._trash = { list: sm.map((p) => [p, S.data.projects.indexOf(p)]), t: Date.now() };
        S.data.projects = S.data.projects.filter((x) => !x.sample);
        if (S.pid && !App.project()) S.pid = null;
        App.save(true); App.go('dashboard'); App.render();
        App.toastAct(`예시 ${sm.length}개를 삭제했어요`, '되돌리기', 'undo-del');
      }, '모두 삭제');
    },
    'load-samples': () => {
      const ss = window.RVP_SAMPLES.all();
      ss.forEach((p) => { p.assume = Object.assign(R.clone(S.data.settings.assume), { payDeposit: p.assume.payDeposit, payMiddle: p.assume.payMiddle, payBalance: p.assume.payBalance }); S.data.projects.push(p); App.log(p, '샘플 추가', 'overview'); });
      App.save(true); App.render(); App.toast('샘플(가상) 프로젝트 3건을 추가했습니다');
    },
    'acq-tax': (el) => {
      const p = App.project(); const mod = el.dataset.mod;
      const base = mod === 'dev' ? R.devResolve(p).landPrice : R.N(p.inv.price);
      if (!R.isNum(base)) { App.toast('먼저 매입가격(토지가)을 입력하세요', 'err'); return; }
      p[mod].acqCost = Math.round((base * R.N(p.assume.acqTaxRate)) / 100);
      App.touch(p); App.render();
      App.toast(`취득세 등 ${p.assume.acqTaxRate}% 적용 (법무·중개 등 기타비용은 별도로 더하세요)`);
    },
    'reset-assume': () => { const p = App.project(); p.assume = R.clone(S.data.settings.assume); App.touch(p); App.render(); App.toast('전역 기본 가정값으로 재설정했습니다'); },
  });

  function newProjectDialog() {
    App.modal('새 프로젝트 만들기', `<div class="fgrid c2">
      <label class="fld manual wide"><span class="lb">프로젝트명<em class="rq">*</em></span><span class="in"><input id="np-name" type="text" placeholder="예: OO동 오피스텔 개발"></span></label>
      <label class="fld manual"><span class="lb">프로젝트 유형</span><span class="in"><select id="np-kind"><option>개발</option><option>투자</option><option>운용</option><option>리츠·펀드</option></select></span></label>
      <label class="fld manual"><span class="lb">개발 용도</span><span class="in"><select id="np-type">${R.DEV_TYPES.map((t) => `<option>${t}</option>`).join('')}</select></span></label>
      <label class="fld manual wide"><span class="lb">소재지</span><span class="in"><input id="np-loc" type="text" placeholder="직접 입력"></span></label></div>
      <p class="muted">모든 분석 모듈(토지·개발·투자·AM·PM·금융·리츠·가치평가 등)은 유형과 관계없이 사용할 수 있습니다. 유형은 대시보드 집계 기준과 첫 화면에만 영향을 줍니다.</p>`,
    { foot: `${App.h.btn('취소', 'modal-close', '', 'ghost')}${App.h.btn('만들기', 'create-project', '', 'primary')}` });
  }

  function applyTheme() { document.documentElement.dataset.theme = S.data.settings.theme; }

  /* ---------------- 툴팁 ---------------- */
  function tip(ev) {
    const t = ev.target.closest && ev.target.closest('[data-tip]');
    const el = document.getElementById('tip');
    if (!t) { el.hidden = true; return; }
    el.textContent = t.dataset.tip;
    el.hidden = false;
    const x = Math.min(ev.clientX + 14, window.innerWidth - el.offsetWidth - 8), y = Math.max(8, ev.clientY - el.offsetHeight - 10);
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }

  /* ---------------- 시작 ---------------- */
  App.start = function () {
    App.load();
    applyTheme();
    parseHash();
    App.render();
    let fitT; window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => Charts.fit(document.getElementById('view')), 150); });
    window.addEventListener('hashchange', () => { App._route = null; parseHash(); App.render(); document.body.classList.remove('side-open'); });
    const root = document.body;
    // 내부 링크(#/...)는 라우터로 처리 — 해시를 쓸 수 없는 프레임에서도 동작
    root.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#/"]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const m = a.getAttribute('href').match(/^#\/(?:p\/([^/]+)\/)?([^/?]+)(\?.*)?$/);
      if (!m) return;
      if (m[3]) { App._route = '#/' + (m[1] ? 'p/' + m[1] + '/' : '') + m[2] + m[3]; try { location.hash = App._route; } catch (x) { /* ignore */ } if (location.hash === App._route) App._route = null; parseHash(); App.render(); return; }
      App.go(m[2], m[1]);
    }, true);
    root.addEventListener('input', (e) => {
      if (e.target.id === 'q') return doSearch(e.target.value);
      if (e.target.matches('[data-path]') && !['checkbox', 'date', 'month'].includes(e.target.type) && e.target.tagName !== 'SELECT') onInput(e.target, false);
      if (e.target.matches('[data-filter]')) App.acts['filter'] && App.acts.filter(e.target);
    });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.unit) { S.data.settings[t.dataset.unit] = t.value; App.save(); App.render(); return; }
      if (t.id === 'proj-switch') { if (t.value) App.go(PVIEWS.some((v) => v[0] === S.view) ? S.view : 'overview', t.value); return; }
      if (t.matches('[data-path]')) {
        if (t.type === 'checkbox' || t.tagName === 'SELECT' || t.type === 'date' || t.type === 'month') onInput(t, true);
        else if (t.dataset.rr) onInput(t, true);
      }
      if (t.dataset.change && App.acts[t.dataset.change]) App.acts[t.dataset.change](t, e);
    });
    root.addEventListener('focusout', (e) => {
      const t = e.target;
      if (t.matches && t.matches('input[data-path]') && App.NUMERIC.has(t.dataset.kind) && !t.classList.contains('bad')) {
        const [obj, pth] = target(t.dataset.path);
        if (obj) t.value = App.toDisp(App.getPath(obj, pth), t.dataset.kind);
      }
    });
    root.addEventListener('click', (e) => {
      const m = e.target.closest('[data-m]');
      if (m && App.REG.has(m.dataset.m)) { App.showMetric(App.REG.get(m.dataset.m)); return; }
      const lg = e.target.closest('.lg[data-chart]');
      if (lg) { const c = document.getElementById(lg.dataset.chart); c.classList.toggle('hide-' + lg.dataset.ser); lg.classList.toggle('off'); return; }
      const a = e.target.closest('[data-act]');
      if (a && App.acts[a.dataset.act]) { e.preventDefault(); App.acts[a.dataset.act](a, e); return; }
      if (!e.target.closest('.search')) { const q = document.getElementById('q-res'); if (q) q.hidden = true; }
      if (e.target.closest('.q-res a')) { document.getElementById('q-res').hidden = true; document.getElementById('q').value = ''; }
    });
    root.addEventListener('keydown', (e) => {
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); App.back(); return; }
      if (e.key === 'Escape') { App.closeModal(); const q = document.getElementById('q-res'); if (q) q.hidden = true; }
      const t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('[data-m]')) { e.preventDefault(); t.click(); }
      if (e.key === 'Enter' && t.dataset && t.dataset.grid && t.tagName === 'INPUT') {
        e.preventDefault();
        const nx = document.querySelector(`[data-grid="${t.dataset.grid}"][data-r="${+t.dataset.r + (e.shiftKey ? -1 : 1)}"][data-c="${t.dataset.c}"]`);
        if (nx) nx.focus();
      }
      if (e.key === 'Enter' && t.id === 'np-name') App.acts['create-project']();
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); const q = document.getElementById('q'); if (q) q.focus(); }
    });
    root.addEventListener('paste', (e) => { if (e.target.dataset && e.target.dataset.grid) gridPaste(e.target, e); });
    root.addEventListener('mousemove', tip);
    window.addEventListener('beforeunload', () => { try { localStorage.setItem('rvp.data.v1', JSON.stringify(S.data)); } catch (e) { /* ignore */ } });
  };
})();
