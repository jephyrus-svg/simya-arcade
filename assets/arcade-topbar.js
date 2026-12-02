/*!
 * 심야오락실 공통 상단 버튼 (좌측 상단) — [⌂ 오락실] + [⛶ 전체화면]
 * ---------------------------------------------------------------
 * 각 게임 HTML에서 한 줄로 붙인다:
 *   <script src="../../assets/arcade-topbar.js"></script>
 *
 * 선택 옵션 (스크립트 태그 속성)
 *   data-y="34"   위쪽 여백 추가(px). 게임 자체 HUD가 좌상단을 쓰면 아래로 밀기.
 *   data-x="8"    왼쪽 여백(px).
 *
 * 동작
 *   - 오락실 버튼: 사이트 루트 index.html로 이동(play.html iframe 안이면 최상위 창에서 이동).
 *   - 게임 소개 버튼: 페이지에 <section id="arcade-about"> 가 있을 때만 나타나고,
 *     그 패널(#arcade-about.is-open)을 열고 닫는다. 글은 HTML에 정적으로 들어 있다.
 *   - 전체화면 버튼: Fullscreen API 토글. 지원하지 않는 브라우저에서는 버튼을 숨긴다.
 *   - 게임 조작(탭/키)과 겹치지 않도록 이벤트를 전파 차단하고, 클릭 뒤 포커스를 해제한다.
 */
(function () {
  'use strict';
  if (window.__simyaTopbar) return;
  window.__simyaTopbar = true;

  var me = document.currentScript;
  if (!me) {
    var all = document.getElementsByTagName('script');
    for (var i = 0; i < all.length; i++) {
      if (all[i].src && /arcade-topbar\.js(\?|$)/.test(all[i].src)) { me = all[i]; break; }
    }
  }
  function optNum(name, dflt) {
    var v = me && me.getAttribute(name);
    var n = parseFloat(v);
    return isFinite(n) ? n : dflt;
  }
  var OFF_X = optNum('data-x', 8);
  var OFF_Y = optNum('data-y', 8);

  var BASE;
  try {
    BASE = me && me.src ? me.src.replace(/assets\/arcade-topbar\.js(\?.*)?$/, '') : '';
  } catch (e) { BASE = ''; }
  if (!BASE) {
    try { BASE = new URL('../../', location.href).href; } catch (e2) { BASE = '../../'; }
  }
  var HOME = BASE + 'index.html';

  var fsRoot = document.documentElement;
  var reqFs = fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen || fsRoot.msRequestFullscreen;
  var CAN_FS = !!reqFs;

  var CSS = ''
    + '#satb{position:fixed!important;z-index:2147483000;'
    + 'left:calc(env(safe-area-inset-left,0px) + ' + OFF_X + 'px)!important;'
    + 'top:calc(env(safe-area-inset-top,0px) + ' + OFF_Y + 'px)!important;'
    + 'right:auto!important;bottom:auto!important;'
    + 'display:flex!important;flex-direction:row!important;align-items:center!important;gap:6px!important;'
    + 'width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;'
    + 'margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;'
    + 'transform:none!important;-webkit-transform:none!important;opacity:1!important;'
    + "font-family:'Pretendard','Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif;"
    + 'line-height:1;pointer-events:none!important;}'
    + '#satb>a,#satb>button{pointer-events:auto!important;appearance:none!important;-webkit-appearance:none!important;box-sizing:border-box!important;'
    + 'position:relative!important;inset:auto!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;'
    + 'float:none!important;transform-origin:center!important;'
    + 'display:inline-flex!important;flex:0 0 auto!important;align-items:center!important;justify-content:center!important;gap:4px!important;'
    + 'text-decoration:none!important;text-align:center!important;'
    + "font-family:inherit;font-weight:800;letter-spacing:.01em;white-space:nowrap;font-size:11.5px;line-height:1;"
    + 'color:#d6ecff!important;height:27px!important;min-height:0!important;max-height:none!important;'
    + 'width:auto!important;max-width:none!important;padding:0 9px!important;margin:0!important;'
    + 'background:rgba(10,9,16,.62)!important;border:1px solid rgba(64,232,255,.42)!important;border-radius:8px!important;'
    + 'box-shadow:0 2px 10px rgba(0,0,0,.45)!important;outline:none!important;'
    + 'backdrop-filter:blur(3px) saturate(1.2);-webkit-backdrop-filter:blur(3px) saturate(1.2);'
    + 'touch-action:manipulation;cursor:pointer;opacity:.86;'
    + 'text-shadow:0 0 8px rgba(64,232,255,.35);'
    + 'transition:opacity .18s,border-color .18s,background .18s,transform .08s;}'
    + '#satb>a:hover,#satb>button:hover{opacity:1;border-color:rgba(64,232,255,.85)!important;background:rgba(16,14,26,.84)!important;}'
    + '#satb>a:active,#satb>button:active{transform:scale(.95);}'
    + '#satb>a:focus-visible,#satb>button:focus-visible{outline:2px solid rgba(64,232,255,.9)!important;outline-offset:1px;}'
    + '#satb .i{font-size:12px;line-height:1;display:inline-block!important;}'
    + '#satb>#satb-fs{padding:0 7px!important;min-width:27px!important;}'
    + '#satb>#satb-fs[hidden]{display:none!important;}'
    + '#satb>#satb-about[hidden]{display:none!important;}';


  function fsNow() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
  }

  function mount() {
    if (!document.body || document.getElementById('satb')) return;

    var st = document.createElement('style');
    st.id = 'satb-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);

    var bar = document.createElement('div');
    bar.id = 'satb';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '심야오락실 메뉴');

    var home = document.createElement('a');
    home.id = 'satb-home';
    home.href = HOME;
    home.target = (window.top && window.top !== window.self) ? '_top' : '_self';
    home.title = '심야오락실로 돌아가기';
    home.setAttribute('aria-label', '심야오락실(아케이드 홈)로 돌아가기');
    var ih = document.createElement('span');
    ih.className = 'i';
    ih.textContent = '\u2302'; // ⌂
    var th = document.createElement('span');
    th.textContent = '오락실';
    home.appendChild(ih);
    home.appendChild(th);

    var fs = document.createElement('button');
    fs.id = 'satb-fs';
    fs.type = 'button';
    fs.hidden = !CAN_FS;
    var ifs = document.createElement('span');
    ifs.className = 'i';
    ifs.textContent = '\u26F6'; // ⛶
    fs.appendChild(ifs);
    fs.title = '전체화면으로 보기';
    fs.setAttribute('aria-label', '전체화면으로 보기');

    function sync() {
      var on = !!fsNow();
      ifs.textContent = on ? '\u2715' : '\u26F6';
      fs.title = on ? '전체화면 나가기' : '전체화면으로 보기';
      fs.setAttribute('aria-label', fs.title);
    }

    function pokeResize() {
      setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 120);
      setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 380);
    }

    fs.addEventListener('click', function (e) {
      e.preventDefault();
      try {
        if (!fsNow()) {
          if (reqFs) {
            var p = reqFs.call(fsRoot, { navigationUI: 'hide' });
            if (p && p.catch) p.catch(function () {});
          }
        } else {
          var ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
          if (ex) {
            var q = ex.call(document);
            if (q && q.catch) q.catch(function () {});
          }
        }
      } catch (err) {}
      pokeResize();
      fs.blur();
    });

    // 게임의 전역 탭/클릭 핸들러로 이벤트가 새지 않게 막는다(버튼 자신의 동작은 유지).
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu']
      .forEach(function (t) {
        bar.addEventListener(t, function (e) { e.stopPropagation(); }, false);
      });
    home.addEventListener('click', function () { home.blur(); });

    bar.appendChild(home);

    /* 게임 소개 패널이 있는 페이지에서만 세 번째 버튼을 붙인다 */
    var aboutPanel = document.getElementById('arcade-about');
    var about = document.createElement('button');
    about.id = 'satb-about';
    about.type = 'button';
    about.hidden = !aboutPanel;
    var ia = document.createElement('span');
    ia.className = 'i';
    ia.textContent = '\u2139'; // ℹ
    var ta = document.createElement('span');
    ta.textContent = '게임 소개';
    about.appendChild(ia);
    about.appendChild(ta);

    function syncAbout() {
      var on = !!(aboutPanel && aboutPanel.classList.contains('is-open'));
      ta.textContent = on ? '닫기' : '게임 소개';
      about.title = on ? '게임 소개 닫기' : '이 게임의 소개·조작법·팁 보기';
      about.setAttribute('aria-label', about.title);
      about.setAttribute('aria-expanded', on ? 'true' : 'false');
    }

    about.addEventListener('click', function (e) {
      e.preventDefault();
      if (!aboutPanel) return;
      if (window.SimyaAbout && window.SimyaAbout.open) window.SimyaAbout.open();
      else {
        var on = !aboutPanel.classList.contains('is-open');
        aboutPanel.classList.toggle('is-open', on);
        aboutPanel.setAttribute('aria-hidden', on ? 'false' : 'true');
      }
      syncAbout();
      about.blur();
    });
    document.addEventListener('simya:about', syncAbout, false);
    syncAbout();

    bar.appendChild(about);
    bar.appendChild(fs);
    document.body.appendChild(bar);

    document.addEventListener('fullscreenchange', sync, false);
    document.addEventListener('webkitfullscreenchange', sync, false);
    document.addEventListener('MSFullscreenChange', sync, false);
    sync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, false);
  } else {
    mount();
  }
})();
