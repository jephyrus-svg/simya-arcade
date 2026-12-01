/*!
 * 심야오락실 — 게임 소개 패널 동작 (게임 페이지)
 * ---------------------------------------------
 * 1) 패널 안 [✕ 닫기] 버튼
 * 2) 주소 끝이 #about 이면 자동으로 펼침 (외부에서 소개 글을 바로 가리킬 수 있게)
 * 3) Esc 키로 닫기
 * 열고 닫는 클래스는 하나뿐이다: #arcade-about.is-open
 * 좌상단 [ⓘ 게임 소개] 버튼은 assets/arcade-topbar.js 가 같은 클래스를 토글한다.
 */
(function () {
  'use strict';

  function panel() { return document.getElementById('arcade-about'); }

  function open(force) {
    var el = panel();
    if (!el) return false;
    var want = typeof force === 'boolean' ? force : !el.classList.contains('is-open');
    el.classList.toggle('is-open', want);
    el.setAttribute('aria-hidden', want ? 'false' : 'true');
    document.dispatchEvent(new CustomEvent('simya:about', { detail: { open: want } }));
    if (want) {
      try { el.scrollTop = 0; } catch (e) {}
      var closeBtn = el.querySelector('.aa-close');
      if (closeBtn && closeBtn.focus) { try { closeBtn.focus({ preventScroll: true }); } catch (e2) {} }
    }
    return want;
  }

  window.SimyaAbout = { open: open, toggle: function () { return open(); }, panel: panel };

  function mount() {
    var el = panel();
    if (!el) return;

    el.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('.aa-close')) {
        e.preventDefault();
        open(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && el.classList.contains('is-open')) {
        open(false);
      }
    });

    if (String(location.hash || '').toLowerCase() === '#about') open(true);
    window.addEventListener('hashchange', function () {
      if (String(location.hash || '').toLowerCase() === '#about') open(true);
    });

    /* 공통 상단 버튼(arcade-topbar.js)을 쓰지 않는 게임은 자체 메뉴가 있어서
       [ⓘ 게임 소개] 버튼이 없다. 그럴 때만 오른쪽 위에 작은 버튼을 하나 띄운다. */
    setTimeout(function () {
      if (document.getElementById('satb-about') || document.getElementById('aa-fab')) return;
      var fab = document.createElement('button');
      fab.id = 'aa-fab';
      fab.type = 'button';
      fab.textContent = '\u2139 게임 소개';
      fab.setAttribute('aria-expanded', 'false');
      fab.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var on = open();
        fab.setAttribute('aria-expanded', on ? 'true' : 'false');
        fab.textContent = on ? '\u2715 닫기' : '\u2139 게임 소개';
      });
      document.addEventListener('simya:about', function (ev) {
        var on = !!(ev && ev.detail && ev.detail.open);
        fab.setAttribute('aria-expanded', on ? 'true' : 'false');
        fab.textContent = on ? '\u2715 닫기' : '\u2139 게임 소개';
      });
      document.body.appendChild(fab);
    }, 500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, false);
  else mount();
})();
