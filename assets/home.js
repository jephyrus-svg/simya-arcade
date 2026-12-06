/* ============================================================
   심야오락실 — 홈 대문 스크립트 (index.html 전용)
   games.json 을 실제로 fetch 해서 히어로 지표·캐비닛 슬라이드·티커·
   추천 레일·게임 진열장(장르 필터)을 모두 채웁니다. 하드코딩 없음.
   다국어: 화면 글자는 I18N(assets/i18n/lang.js), 게임 제목·설명은
   assets/i18n/games.js 사전을 쓰고 없으면 games.json 한국어로 폴백.
   언어가 바뀌면 "simya:langchange" 를 받아 다시 그립니다.
   ============================================================ */
(function () {
  "use strict";

  var LAST_KEY = "simya-arcade-last";
  var DEFAULT_COVER = "assets/covers/_default.svg";
  var FALLBACK_IMG = "this.onerror=null;this.src='" + DEFAULT_COVER + "'";
  var DATA = null;
  var timer = null;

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
  function lang() { return (window.I18N && I18N.lang) || "ko"; }
  /* 사전 문자열 or 한국어 원문 */
  function L(key, fallback, vars) {
    if (window.I18N && I18N.tOr) return I18N.tOr(key, fallback, vars);
    return String(fallback == null ? key : fallback);
  }
  function playUrl(id) {
    var l = lang();
    return "play.html?id=" + encodeURIComponent(id) + (l && l !== "ko" ? "&lang=" + l : "");
  }
  function lastPlayed() {
    try { return localStorage.getItem(LAST_KEY); } catch (e) { return null; }
  }

  /* ---- 게임 메타데이터 번역 ---- */
  function gmeta(g) {
    var d = window.SIMYA_I18N_GAMES;
    var l = lang();
    if (d && d[l] && d[l][g.id]) return d[l][g.id];
    return null;
  }
  function gtitle(g) { var m = gmeta(g); return (m && m.title) || g.title; }
  function gblurb(g) { var m = gmeta(g); return (m && m.blurb) || g.blurb; }
  function ggenre(g) { return L("genre." + g.genre, g.genre); }
  function gplayers(g) {
    var map = { "1인": "players.one", "1~2인": "players.two", "1인 (4인 협동 준비)": "players.coop" };
    var k = map[String(g.players || "")];
    return k ? L(k, g.players) : g.players;
  }
  /* 신작 표시 — games.json 의 isNew: true 인 게임에만 붙는다 */
  function isNew(g) { return !!g.isNew; }
  function newLabel() { return L("card.new", "신작"); }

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

  /* --- 언어 고르기 (헤더) --- */
  (function langUi() {
    if (!window.I18N) return;
    var host = $("#langHost");
    if (host) I18N.mountSelect(host);
    I18N.onChange(function () { if (DATA) render(DATA); });
  })();

  function fail(msg) {
    var shelf = $("#shelf"), rail = $("#featRail");
    var box = '<p class="shelf-msg">' + esc(msg) + "</p>";
    if (shelf) { shelf.innerHTML = box; shelf.setAttribute("aria-busy", "false"); }
    if (rail) rail.innerHTML = box;
  }

  var pre = window.__gamesJsonPromise || Promise.resolve(null);
  pre.then(function (data) {
    if (data) return data;
    return fetch("games.json", { cache: "default" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  })
  .then(function (data) { DATA = data; render(data); })
  .catch(function (err) {
    fail(L("err.catalog", "게임 목록을 불러오지 못했습니다. 폴더를 더블클릭해 연 경우에는 로컬 서버나 공개 주소로 열어 주세요.") +
         " (" + esc(err && err.message ? err.message : "오류") + ")");
  });

  function render(data) {
    var games = (data && data.games) || [];
    if (!games.length) {
      fail(L("err.empty", "등록된 게임이 아직 없습니다."));
      return;
    }

    var genres = [];
    games.forEach(function (g) {
      if (g.genre && genres.indexOf(g.genre) === -1) genres.push(g.genre);
    });

    /* 화면 곳곳의 숫자 자리표시자({n} {g})를 채운다.
       자리표시자가 든 문단(about.p2 등)은 여기서 한 번 다시 칠해 준다. */
    if (window.I18N && I18N.setVars) {
      I18N.setVars({ n: games.length, g: genres.length });
      if (I18N.apply) I18N.apply(document);
    }

    var featured = games.filter(function (g) { return !!g.featured; });
    var picks = (featured.length ? featured : games).slice(0, 5);

    /* ---- 히어로 지표 / 헤더 ---- */
    var stGames = $("#stGames"), stGenres = $("#stGenres");
    if (stGames) stGames.textContent = games.length;
    if (stGenres) stGenres.textContent = genres.length;
    var topCount = $("#topCount");
    if (topCount) topCount.textContent = games.length + " GAMES";
    var featAll = $("#featAllLink");
    if (featAll) featAll.textContent = L("sec1.more", "전체 {n}종 보기 →", { n: games.length });
    var note = $("#shelfNote");
    if (note) {
      note.textContent = L("shelf.note",
        "총 {n}종 · {g}개 장르 · 추천 배지는 지금 먼저 권하는 게임입니다. 새 게임이 등록되면 이 목록이 자동으로 늘어납니다.",
        { n: games.length, g: genres.length });
    }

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
      /* 언어를 바꿔 다시 그릴 때 이전 슬라이드가 겹치지 않게 지운다 */
      var old = box.querySelectorAll(".shot");
      for (var d = 0; d < old.length; d++) old[d].parentNode.removeChild(old[d]);
      if (timer) { clearInterval(timer); timer = null; }

      var cabNew = $("#cabNew");
      if (cabNew) cabNew.textContent = newLabel();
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
        title.textContent = gtitle(picks[n]);
        cab.setAttribute("href", playUrl(picks[n].id));
        var mark = isNew(picks[n]) ? " · " + newLabel() : "";
        cab.setAttribute("aria-label", gtitle(picks[n]) + mark + " · " + L("card.play", "PLAY ▶"));
        if (cabNew) cabNew.classList.toggle("on", isNew(picks[n]));
      }
      show(0);
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce && shots.length > 1) {
        timer = setInterval(function () { i = (i + 1) % shots.length; show(i); }, 3200);
      }
    })();

    /* ---- 어트랙트 티커 (같은 목록을 두 번 이어 붙여 끊김 없이) ---- */
    (function ticker() {
      var run = $("#ticker");
      if (!run) return;
      var one = games.map(function (g) {
        return '<a href="' + playUrl(g.id) + '">' + esc(gtitle(g)) + "</a>";
      }).join("");
      run.innerHTML = one + one;
    })();

    /* ---- 추천 캐비닛 레일 ---- */
    (function rail() {
      var box = $("#featRail");
      if (!box) return;
      box.innerHTML = picks.map(function (g, i) {
        var cover = safePath(g.cover, ["assets/", "game/"]) || DEFAULT_COVER;
        var tag = L("rail.tag", "추천 {n}", { n: String(i + 1).padStart(2, "0") });
        return '<a class="feat" href="' + playUrl(g.id) + '">' +
          '<img src="' + esc(cover) + '" alt="' + esc(L("card.coveralt", "{title} 커버", { title: gtitle(g) })) + '" ' +
            (i === 0 ? "" : 'loading="lazy" ') + 'onerror="' + FALLBACK_IMG + '">' +
          '<div class="veil"></div>' +
          (isNew(g) ? '<span class="new">' + esc(newLabel()) + "</span>" : "") +
          '<div class="go" aria-hidden="true">↗</div>' +
          '<div class="txt">' +
            '<span class="tag">' + esc(tag) + "</span>" +
            "<h3>" + esc(gtitle(g)) + "</h3>" +
            '<p class="desc">' + esc(gblurb(g)) + "</p>" +
          "</div></a>";
      }).join("");
    })();

    /* ---- 진열장 + 장르 필터 ---- */
    var chips = $("#chips"), shelf = $("#shelf");
    var cCount = $("#cCount"), cTotal = $("#cTotal");
    var ALL = L("chips.all", "전체");
    var current = ALL;
    var last = lastPlayed();

    if (cTotal) cTotal.textContent = games.length;
    if (shelf) shelf.setAttribute("aria-busy", "false");

    function paint() {
      var list = current === ALL ? games : games.filter(function (g) { return ggenre(g) === current; });
      if (cCount) cCount.textContent = list.length;
      if (!shelf) return;
      if (!list.length) {
        shelf.innerHTML = '<p class="shelf-msg">' + esc(L("shelf.empty", "이 장르 게임이 아직 없습니다. 다른 장르를 골라 보세요.")) + "</p>";
        return;
      }
      shelf.innerHTML = list.map(function (g) {
        var cover = safePath(g.cover, ["assets/", "game/"]) || DEFAULT_COVER;
        /* 레일에서 먼저 권하는 다섯 대에만 '추천' 배지를 붙인다(나머지 featured 는 그대로 데이터에 남아 있음) */
        var isPick = picks.some(function (p) { return p.id === g.id; });
        /* 신작이 가장 먼저 보이게 하고, 그다음 이어서·추천 순서로 배지를 하나만 붙인다 */
        var badge = isNew(g)
          ? '<span class="badge new">' + esc(newLabel()) + "</span>"
          : g.id === last
            ? '<span class="badge resume">' + esc(L("card.resume", "이어서")) + "</span>"
            : isPick ? '<span class="badge">' + esc(L("card.pick", "추천")) + "</span>" : "";
        return '<a class="card" href="' + playUrl(g.id) + '"' + (isNew(g) ? ' data-new="1"' : '') + '>' +
          '<div class="thumb">' +
            '<img src="' + esc(cover) + '" alt="' + esc(L("card.coveralt", "{title} 커버", { title: gtitle(g) })) + '" loading="lazy" onerror="' + FALLBACK_IMG + '">' +
            badge +
          "</div>" +
          '<div class="info">' +
            '<div class="ttl"><h3>' + esc(gtitle(g)) + '</h3><span class="g">' + esc(ggenre(g)) + "</span></div>" +
            "<p>" + esc(gblurb(g)) + "</p>" +
            '<div class="foot"><span>' + esc(gplayers(g)) + "</span>" +
              '<span class="pl">' + esc(L("card.play", "PLAY ▶")) + "</span></div>" +
          "</div></a>";
      }).join("");
    }

    if (chips) {
      var names = [ALL].concat(genres.map(function (g) { return ggenre({ genre: g }); }));
      chips.innerHTML = names.map(function (name, i) {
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

    /* 테스트·디버깅용 (화면에는 영향 없음) */
    window.SimyaHome = {
      games: games, genres: genres, picks: picks,
      currentGenre: function () { return current; }
    };
  }
})();
