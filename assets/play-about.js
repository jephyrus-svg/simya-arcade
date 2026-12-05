/*!
 * 심야오락실 — 플레이 화면의 게임 설명(play.html)
 * ------------------------------------------------
 * games.json 의 about/howto/tips 를 읽어 게임 아래에 글로 풀어 준다.
 * 서버가 주는 HTML이 아니라 같은 출처의 정적 카탈로그이므로 textContent 로만 넣는다.
 * 각 게임 페이지(game/<id>/index.html)에는 같은 글이 HTML로 직접 들어 있다.
 */
(function () {
  'use strict';

  var BASE = 'https://allnightarcade.com/';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function meta(sel, attr, value) {
    var n = document.querySelector(sel);
    if (n) n.setAttribute(attr, value);
  }

  function render(box, game) {
    box.textContent = '';
    box.appendChild(el('p', 'aa-kicker', 'SIMYA ARCADE · GAME NOTE'));
    box.appendChild(el('h1', null, game.title + ' — 게임 소개'));

    var bits = [];
    if (game.genre) bits.push(game.genre);
    if (game.players) bits.push(game.players);
    bits.push(game.record ? '최고 기록 저장' : '기록 저장 없음');
    box.appendChild(el('p', 'aa-meta', bits.join(' · ')));

    String(game.about || '').split(/\n{2,}/).forEach(function (para) {
      var t = para.trim();
      if (t) box.appendChild(el('p', null, t));
    });

    if (game.howto) {
      box.appendChild(el('h2', null, '조작법'));
      box.appendChild(el('p', null, game.howto));
      if (game.controls) box.appendChild(el('p', null, '키보드 기준: ' + game.controls));
    }

    if (game.tips && game.tips.length) {
      box.appendChild(el('h2', null, '공략 팁'));
      var ul = el('ul');
      game.tips.forEach(function (t) { ul.appendChild(el('li', null, t)); });
      box.appendChild(ul);
    }

    var links = el('p', 'aa-links');
    var list = [
      ['오락실 홈', 'index.html'],
      [game.title + ' 소개 페이지', 'game/' + encodeURI(game.entry.replace(/^game\//, ''))],
      ['게임 이용 안내', 'guide/'],
      ['사이트 소개', 'about/'],
      ['이용약관', 'terms/'],
      ['개인정보처리방침', 'privacy/'],
      ['문의', 'contact/']
    ];
    list.forEach(function (pair, i) {
      if (i) links.appendChild(el('span', 'aa-dot', '·'));
      var a = el('a', null, pair[0]);
      a.href = pair[1];
      links.appendChild(a);
    });
    /* 피드백은 페이지 이동이 아니라 assets/feedback.js 의 모달을 연다 */
    links.appendChild(el('span', 'aa-dot', '·'));
    var fb = el('a');
    fb.href = '#';
    fb.setAttribute('data-feedback-open', '');
    fb.appendChild(document.createTextNode('💬 '));
    fb.appendChild(el('span', 'fb-txt', '피드백'));
    links.appendChild(fb);
    box.appendChild(links);
  }

  fetch('games.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      var box = document.getElementById('arcade-about');
      if (!box || !data || !data.games) return;
      var id = new URLSearchParams(location.search).get('id');
      var game = data.games.filter(function (g) { return g.id === id; })[0];
      if (!game) return;

      render(box, game);

      var url = BASE + 'play.html?id=' + encodeURIComponent(game.id);
      var desc = String(game.about || game.blurb || '').replace(/\s+/g, ' ').slice(0, 150);
      document.title = game.title + ' — 무료 ' + game.genre + ' 게임 · 심야오락실';
      meta('link[rel="canonical"]', 'href', url);
      meta('meta[name="description"]', 'content', desc);
      meta('meta[property="og:title"]', 'content', game.title + ' · 심야오락실');
      meta('meta[property="og:description"]', 'content', desc);
      meta('meta[property="og:url"]', 'content', url);
      meta('meta[name="twitter:title"]', 'content', game.title + ' · 심야오락실');
      meta('meta[name="twitter:description"]', 'content', desc);
    })
    .catch(function () { /* 카탈로그를 못 읽으면 미리 적어 둔 기본 안내문을 그대로 둔다 */ });
})();
