/* ============================================================
   심야오락실 — 홈 대문 스크립트 (index.html 전용)
   games.json 을 실제로 fetch 해서 히어로 지표·캐비닛 슬라이드·티커·
   추천 레일·게임 진열장(장르 필터)을 모두 채웁니다. 하드코딩 없음.
   ============================================================ */
(function () {
  "use strict";

  var LAST_KEY = "simya-arcade-last";
  var DEFAULT_COVER = "assets/covers/_default.svg";
  var FALLBACK_IMG = "this.onerror=null;this.src='" + DEFAULT_COVER + "'";

  function $(sel) { return document.querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safePath(p, allow) {
    var s = String(p || "");
    if (allow.some(function (pre) { return s.indexOf(pre) === 0; }) &&
        s.indexOf("..") === -1 && s.indexOf("://") === -1) return s;
    return "";
  }
  function playUrl(id) { return "play.html?id=" + encodeURIComponent(id); }
  function lastPlayed() {
    try { return localStorage.getItem(LAST_KEY); } catch (e) { return null; }
  }

  /* --- 별 배경 --- */
  (function stars() {
    var box = $("#stars");
    if (!box) return;
    var html = "";
    for (var i = 0; i < 46; i++) {
      var x = Math.random() * 100, y = Math.random() * 62;
      var s = (Math.random() * 1.6 + 0.6).toFixed(1), d = (Math.random() * 4).toFixed(1);
      html += '<i style="left:' + x.toFixed(1) + "%;top:" + y.toFixed(1) +
              "%;width:" + s + "px;height:" + s + "px;animation-delay:" + d + 's"></i>';
    }
    box.innerHTML = html;
  })();

  /* --- 헤더 상태 + 모바일 하단 바 --- */
  (function scrollUi() {
    var hdr = $("#hdr"), mcta = $("#mobileCta"), ctaRow = $(".cta-row");
    function onScroll() {
      if (hdr) hdr.classList.toggle("stuck", window.scrollY > 24);
      if (!mcta || !ctaRow) return;
      var passed = ctaRow.getBoundingClientRect().bottom < 0;
      mcta.classList.toggle("on", passed);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  })();

  function fail(msg) {
    var shelf = $("#shelf"), rail = $("#featRail");
    var box = '<p class="shelf-msg">' + msg + "</p>";
    if (shelf) { shelf.innerHTML = box; shelf.setAttribute("aria-busy", "false"); }
    if (rail) rail.innerHTML = box;
  }

  fetch("games.json", { cache: "no-store" })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(render)
    .catch(function (err) {
      fail("게임 목록을 불러오지 못했습니다. 폴더를 더블클릭해 연 경우에는 로컬 서버나 공개 주소로 열어 주세요. (" +
           esc(err && err.message ? err.message : "오류") + ")");
    });

  function render(data) {
    var games = (data && data.games) || [];
    if (!games.length) {
      fail("등록된 게임이 아직 없습니다.");
      return;
    }

    var genres = [];
    games.forEach(function (g) {
      if (g.genre && genres.indexOf(g.genre) === -1) genres.push(g.genre);
    });

    var featured = games.filter(function (g) { return !!g.featured; });
    var picks = (featured.length ? featured : games).slice(0, 5);

    /* ---- 히어로 지표 / 헤더 ---- */
    var stGames = $("#stGames"), stGenres = $("#stGenres");
    if (stGames) stGames.textContent = games.length;
    if (stGenres) stGenres.textContent = genres.length;
    var topCount = $("#topCount");
    if (topCount) topCount.textContent = games.length + " GAMES";
    var aboutCount = $("#aboutCount");
    if (aboutCount) aboutCount.textContent = games.length + "종";
    var featAll = $("#featAllLink");
    if (featAll) featAll.textContent = "전체 " + games.length + "종 보기 →";

    /* ---- 대표 링크 (히어로 CTA · 헤더 · 모바일 바 · 캐비닛) ---- */
    var firstId = picks[0].id;
    var heroPlay = $("#heroPlay");
    if (heroPlay) heroPlay.setAttribute("href", playUrl(firstId));
    var hdrPlay = $("#hdrPlay");
    if (hdrPlay) hdrPlay.setAttribute("href", playUrl(firstId));
    var mobPlay = $("#mobPlay");
    if (mobPlay) mobPlay.setAttribute("href", playUrl(firstId));

    /* ---- 캐비닛 스크린 슬라이드 ---- */
    (function cabinet() {
      var box = $("#cabScreen"), title = $("#cabTitle"), cab = $("#cabinet");
      if (!box || !title || !cab) return;
      var shots = picks.map(function (g) {
        var cover = safePath(g.cover, ["assets/", "game/"]) || DEFAULT_COVER;
        var el = document.createElement("div");
        el.className = "shot";
        el.innerHTML = '<img src="' + esc(cover) + '" alt="" onerror="' + FALLBACK_IMG + '">';
        box.insertBefore(el, box.firstChild);
        return el;
      });
      var i = 0;
      function show(n) {
        for (var k = 0; k < shots.length; k++) shots[k].classList.toggle("on", k === n);
        title.textContent = picks[n].title;
        cab.setAttribute("href", playUrl(picks[n].id));
        cab.setAttribute("aria-label", picks[n].title + " 바로 플레이");
      }
      show(0);
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce && shots.length > 1) {
        setInterval(function () { i = (i + 1) % shots.length; show(i); }, 3200);
      }
    })();

    /* ---- 어트랙트 티커 (같은 목록을 두 번 이어 붙여 끊김 없이) ---- */
    (function ticker() {
      var run = $("#ticker");
      if (!run) return;
      var one = games.map(function (g) {
        return '<a href="' + playUrl(g.id) + '">' + esc(g.title) + "</a>";
      }).join("");
      run.innerHTML = one + one;
    })();

    /* ---- 추천 캐비닛 레일 ---- */
    (function rail() {
      var box = $("#featRail");
      if (!box) return;
      box.innerHTML = picks.map(function (g, i) {
        var cover = safePath(g.cover, ["assets/", "game/"]) || DEFAULT_COVER;
        return '<a class="feat" href="' + playUrl(g.id) + '">' +
          '<img src="' + esc(cover) + '" alt="' + esc(g.title) + ' 커버" ' +
            (i === 0 ? "" : 'loading="lazy" ') + 'onerror="' + FALLBACK_IMG + '">' +
          '<div class="veil"></div>' +
          '<div class="go" aria-hidden="true">↗</div>' +
          '<div class="txt">' +
            '<span class="tag">추천 ' + String(i + 1).padStart(2, "0") + "</span>" +
            "<h3>" + esc(g.title) + "</h3>" +
            '<p class="desc">' + esc(g.blurb) + "</p>" +
          "</div></a>";
      }).join("");
    })();

    /* ---- 진열장 + 장르 필터 ---- */
    var chips = $("#chips"), shelf = $("#shelf");
    var cCount = $("#cCount"), cTotal = $("#cTotal");
    var ALL = "전체";
    var current = ALL;
    var last = lastPlayed();

    if (cTotal) cTotal.textContent = games.length;
    if (shelf) shelf.setAttribute("aria-busy", "false");

    function paint() {
      var list = current === ALL ? games : games.filter(function (g) { return g.genre === current; });
      if (cCount) cCount.textContent = list.length;
      if (!shelf) return;
      if (!list.length) {
        shelf.innerHTML = '<p class="shelf-msg">이 장르 게임이 아직 없습니다. 다른 장르를 골라 보세요.</p>';
        return;
      }
      shelf.innerHTML = list.map(function (g) {
        var cover = safePath(g.cover, ["assets/", "game/"]) || DEFAULT_COVER;
        /* 레일에서 먼저 권하는 다섯 대에만 '추천' 배지를 붙인다(나머지 featured 는 그대로 데이터에 남아 있음) */
        var isPick = picks.some(function (p) { return p.id === g.id; });
        var badge = g.id === last
          ? '<span class="badge resume">이어서</span>'
          : isPick ? '<span class="badge">추천</span>' : "";
        return '<a class="card" href="' + playUrl(g.id) + '">' +
          '<div class="thumb">' +
            '<img src="' + esc(cover) + '" alt="' + esc(g.title) + ' 커버" loading="lazy" onerror="' + FALLBACK_IMG + '">' +
            badge +
          "</div>" +
          '<div class="info">' +
            '<div class="ttl"><h3>' + esc(g.title) + '</h3><span class="g">' + esc(g.genre) + "</span></div>" +
            "<p>" + esc(g.blurb) + "</p>" +
            '<div class="foot"><span>' + esc(g.players) + '</span>' +
              '<span class="pl">PLAY ▶</span></div>' +
          "</div></a>";
      }).join("");
    }

    if (chips) {
      chips.innerHTML = [ALL].concat(genres).map(function (name, i) {
        return '<button class="chip" type="button" data-genre="' + esc(name) + '" aria-pressed="' +
          (i === 0 ? "true" : "false") + '">' + esc(name) + "</button>";
      }).join("");
      chips.addEventListener("click", function (e) {
        var btn = e.target.closest(".chip");
        if (!btn) return;
        current = btn.getAttribute("data-genre");
        Array.prototype.forEach.call(chips.children, function (el) {
          el.setAttribute("aria-pressed", String(el === btn));
        });
        paint();
      });
    }

    paint();

    var note = $("#shelfNote");
    if (note) {
      note.textContent = "총 " + games.length + "종 · " + genres.length +
        "개 장르 · 추천 배지는 지금 먼저 권하는 게임입니다. 새 게임이 등록되면 이 목록이 자동으로 늘어납니다.";
    }

    /* 테스트·디버깅용 (화면에는 영향 없음) */
    window.SimyaHome = { games: games, genres: genres, picks: picks, currentGenre: function () { return current; } };
  }
})();
