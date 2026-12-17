/* REALTY VAULT — 앱 설치(PWA): 오프라인 지원 등록 · "앱으로 설치" 버튼 · 아이폰 안내
 * claude.ai 미리보기처럼 다른 페이지 안(iframe)에서 열리거나 파일로 열면 아무것도 하지 않음. */
(function () {
  'use strict';
  const App = window.App, h = App.h;
  const P = (App.pwa = { prompt: null, can: false });
  const embedded = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  const hosted = /^https?:$/.test(location.protocol) && !embedded;
  P.standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  P.ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  P.hosted = hosted;

  if (hosted && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* 지원 안 하면 그냥 온라인 전용 */ }); });
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); P.prompt = e; P.can = true; if (App.render) App.render(); });
  window.addEventListener('appinstalled', () => { P.prompt = null; P.can = false; App.toast('앱을 설치했어요. 홈 화면에서 열 수 있어요'); App.render(); });

  /** 설치 안내 카드 (설치할 수 없는 환경이면 빈 문자열) */
  P.card = function (compact) {
    if (!hosted || P.standalone()) return '';
    if (P.can) return `<div class="pwa-card"><span>📲</span><div><b>앱으로 설치하기</b><small>홈 화면에 아이콘이 생기고, 인터넷이 없어도 열려요.</small></div>${h.btn('설치', 'pwa-install', '', 'primary')}</div>`;
    if (P.ios) return `<div class="pwa-card"><span>📲</span><div><b>아이폰에 앱으로 설치하기</b><small>사파리 아래쪽 <b>공유 버튼(□↑)</b> → <b>"홈 화면에 추가"</b>를 누르세요.</small></div></div>`;
    return compact ? '' : `<div class="pwa-card"><span>📲</span><div><b>앱으로 설치하기</b><small>크롬·엣지 주소창 오른쪽의 설치 아이콘(⊕) 또는 메뉴 ⋮ → "앱 설치/홈 화면에 추가"를 누르세요.</small></div></div>`;
  };
  App.acts['pwa-install'] = async () => {
    if (!P.prompt) return;
    P.prompt.prompt();
    try { await P.prompt.userChoice; } catch (e) { /* ignore */ }
    P.prompt = null; P.can = false; App.render();
  };

  // 처음 화면(쉬운 모드)과 설정 화면에 카드 끼워 넣기
  const home = App.easyHome;
  if (home) App.easyHome = function () { const s = home.apply(this, arguments), c = P.card(true); return c ? s.replace('<a class="ez-home-hero"', c + '<a class="ez-home-hero"') : s; };
  const st = App.views.settings, stR = st.render;
  st.render = function () { const s = stR.apply(this, arguments), c = P.card(false); return c ? s.replace('</div></div>', '</div></div>' + c) : s; };
})();
