/* ============================================================
   심야오락실 — 오늘의 도전 & 이번 주 기록 (assets/daily.js)
   ------------------------------------------------------------
   · 서버·로그인 없음. 모든 기록은 이 브라우저의 localStorage 에만 남는다.
   · 날짜는 KST(UTC+9) 자정 기준. 오늘의 게임·목표는 날짜 문자열을 시드로
     해시해 정하는 결정론적 선택이라, 같은 날이면 누가 열어도 같은 도전이 뜬다.
   · index.html : 히어로 아래 위젯을 그리고, 연속 출석·주간 스탬프·티어·공유를 맡는다.
   · play.html  : 게임을 연 순간을 한 판으로 기록하고, 목표를 채우면 달성 표시를 남긴다.
   · 화면 글자는 assets/i18n/site.js 의 daily.* 키(ko/en/ja/zh-Hans/hi).
   ============================================================ */
(function (global) {
  "use strict";

  var STORE_KEY = "simya-weekly-v1";
  var SALT = "simya-daily-v1";
  var DAY_MS = 86400000;
  var KEEP_DAYS = 120;                 /* 저장은 최근 120일만 남긴다 */
  var XP_PER_PLAY = 10, XP_PLAY_CAP = 5, XP_CHALLENGE = 30;
  var TIERS = [
    { key: "bronze", min: 0 },
    { key: "silver", min: 100 },
    { key: "gold", min: 250 },
    { key: "master", min: 500 }
  ];
  var DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];   /* 월 → 일 */

  /* ---------- 날짜 (KST) ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function kstNow() { return new Date(Date.now() + 9 * 3600 * 1000); }
  function ymd(d) { return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function today() { return ymd(kstNow()); }
  function parts(dateStr) {
    var p = String(dateStr).split("-");
    return [Number(p[0]), Number(p[1]) - 1, Number(p[2])];
  }
  function addDays(dateStr, n) {
    var p = parts(dateStr);
    return ymd(new Date(Date.UTC(p[0], p[1], p[2]) + n * DAY_MS));
  }
  function dow(dateStr) {
    var p = parts(dateStr);
    return new Date(Date.UTC(p[0], p[1], p[2])).getUTCDay();
  }
  function weekStart(dateStr) {
    return addDays(dateStr, -((dow(dateStr) + 6) % 7));
  }

  /* ---------- 결정론적 해시 ---------- */
  function hash(s) {
    var h = 2166136261, i;
    for (i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* ---------- 저장 ---------- */
  function blank() { return { v: 1, days: {} }; }
  function load() {
    try {
      var raw = global.localStorage.getItem(STORE_KEY);
      var o = raw ? JSON.parse(raw) : null;
      if (o && typeof o === "object" && o.v === 1 && o.days && typeof o.days === "object") return o;
    } catch (e) { /* 시크릿 모드·저장 차단: 기록 없이 이번 방문만 동작 */ }
    return blank();
  }
  function save(st) {
    try { global.localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) {}
  }
  function entry(st, dateStr) {
    var e = st.days[dateStr];
    if (!e || typeof e !== "object") { e = {}; st.days[dateStr] = e; }
    if (!e.p || typeof e.p !== "object") e.p = {};
    if (!e.c) e.c = 0;
    return e;
  }
  function prune(st) {
    var limit = addDays(today(), -KEEP_DAYS), k, keys = [];
    for (k in st.days) { if (Object.prototype.hasOwnProperty.call(st.days, k) && k < limit) keys.push(k); }
    for (k = 0; k < keys.length; k++) delete st.days[keys[k]];
  }

  /* ---------- 게임 목록 ---------- */
  var GAMES = null, gamesP = null;
  function gamesPromise() {
    if (gamesP) return gamesP;
    var pre = global.__gamesJsonPromise;
    gamesP = (pre || Promise.resolve(null))
      .then(function (data) {
        if (data && data.games) return data;
        return fetch("/games.json", { cache: "default" }).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        });
      })
      .then(function (data) {
        GAMES = (data && data.games) || [];
        return GAMES;
      })
      .catch(function () { return (GAMES = GAMES || []); });
    return gamesP;
  }

  /* 오늘의 게임·목표. 같은 날짜면 언제나 같은 결과.
     게임 순서는 고정된 시드로 한 번 섞은 뒤 날짜 수만큼 돌려 쓰므로, 날마다 다른 게임이
     고르게 한 바퀴씩 돌아간다(같은 게임이 연달아 나오지 않는다). */
  var poolCache = null;
  function shuffledIndex(pool) {
    var sig = pool.length + ":" + pool.map(function (g) { return g.id; }).join(",");
    if (poolCache && poolCache.sig === sig) return poolCache.order;
    var order = [], i, j, t, s = hash(SALT + "|pool") || 1;
    function rnd() { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }
    for (i = 0; i < pool.length; i++) order.push(i);
    for (i = order.length - 1; i > 0; i--) {
      j = Math.floor(rnd() * (i + 1));
      t = order[i]; order[i] = order[j]; order[j] = t;
    }
    poolCache = { sig: sig, order: order };
    return order;
  }
  function dayNumber(dateStr) {
    var p = parts(dateStr), epoch = Date.UTC(2026, 0, 1);
    return Math.round((Date.UTC(p[0], p[1], p[2]) - epoch) / DAY_MS);
  }
  function challenge(games, dateStr) {
    var pool = games.filter(function (g) { return g.featured || g.isNew; });
    if (!pool.length) pool = games.slice();
    if (!pool.length) return null;
    var order = shuffledIndex(pool), n = dayNumber(dateStr);
    var g = pool[order[((n % order.length) + order.length) % order.length]];
    var m = ((n % 10) + 10) % 10;                    /* 6일은 1판 · 3일은 2판 · 1일은 다른 게임 */
    var type = m < 6 ? "play1" : (m < 9 ? "play2" : "explore");
    return { id: g.id, game: g, type: type, target: type === "play2" ? 2 : 1 };
  }
  function playsOf(e, id) { return (e && e.p && e.p[id]) || 0; }
  function goalDone(e, ch) {
    if (!e || !ch) return false;
    var n = playsOf(e, ch.id);
    if (ch.type === "play2") return n >= 2;
    if (ch.type === "explore") {
      if (n < 1) return false;
      return Object.keys(e.p).some(function (k) { return k !== ch.id && e.p[k] > 0; });
    }
    return n >= 1;
  }
  function challengeProgress(e, ch) {
    if (!e || !ch) return { have: 0, need: 1, done: false };
    if (ch.type === "explore") {
      var other = Object.keys(e.p).some(function (k) { return k !== ch.id && e.p[k] > 0; });
      return { have: (playsOf(e, ch.id) ? 1 : 0) + (other ? 1 : 0), need: 2, done: goalDone(e, ch) };
    }
    return { have: Math.min(playsOf(e, ch.id), ch.target), need: ch.target, done: goalDone(e, ch) };
  }

  /* ---------- 집계 ---------- */
  function dayPlays(e) {
    var n = 0, k;
    if (!e || !e.p) return 0;
    for (k in e.p) { if (Object.prototype.hasOwnProperty.call(e.p, k)) n += Number(e.p[k]) || 0; }
    return n;
  }
  function streakOf(st, dateStr) {
    var d = dateStr, n = 0;
    if (!(st.days[d] && dayPlays(st.days[d]))) d = addDays(d, -1);   /* 오늘 아직 안 했으면 어제부터 센다 */
    while (n < 400) {
      var e = st.days[d];
      if (!e || !dayPlays(e)) break;
      n++; d = addDays(d, -1);
    }
    return n;
  }
  function stats(st, dateStr) {
    var s = weekStart(dateStr), out = { start: s, end: addDays(s, 6), days: [], plays: 0, challenges: 0, xp: 0, streak: 0 };
    for (var i = 0; i < 7; i++) {
      var d = addDays(s, i), e = st.days[d], plays = dayPlays(e), done = !!(e && e.c);
      out.days.push({ date: d, plays: plays, done: done, today: d === dateStr });
      out.plays += plays;
      if (done) out.challenges++;
      out.xp += Math.min(plays, XP_PLAY_CAP) * XP_PER_PLAY + (done ? XP_CHALLENGE : 0);
    }
    out.streak = streakOf(st, dateStr);
    return out;
  }
  function tierOf(xp) {
    var t = TIERS[0], i;
    for (i = 0; i < TIERS.length; i++) { if (xp >= TIERS[i].min) t = TIERS[i]; }
    var next = null;
    for (i = 0; i < TIERS.length; i++) { if (TIERS[i].min > xp) { next = TIERS[i]; break; } }
    var span = next ? next.min - t.min : 1;
    var into = next ? xp - t.min : 1;
    return { key: t.key, next: next ? next.key : null, pct: Math.max(0, Math.min(100, Math.round(into / span * 100))) };
  }

  /* ---------- 기록 ---------- */
  function recordPlay(id) {
    if (!id) return;
    var st = load(), d = today(), e = entry(st, d);
    e.p[id] = playsOf(e, id) + 1;
    prune(st);
    save(st);
    /* 목표 달성 판정은 게임 목록이 필요하므로 비동기로 한 번 더.
       '이 게임 + 다른 게임' 목표는 도전 게임이 아닌 판에서도 완성되므로 모든 판에서 확인한다. */
    gamesPromise().then(function (games) {
      if (!games.length) return;
      var ch = challenge(games, today());
      if (!ch) return;
      var st2 = load(), d2 = today(), e2 = entry(st2, d2);
      if (goalDone(e2, ch) && !e2.c) {
        e2.c = 1;
        save(st2);
        toastDone(stats(st2, d2));
        try { global.dispatchEvent(new CustomEvent("simya:challengedone", { detail: { game: id } })); } catch (err) {}
      }
    });
  }

  /* ---------- 화면 문자열 ---------- */
  function L(key, fallback, vars) {
    if (global.I18N && I18N.tOr) return I18N.tOr(key, fallback, vars);
    return String(fallback == null ? key : fallback);
  }
  function lang() { return (global.I18N && I18N.lang) || "ko"; }
  function gtitle(g) {
    if (!g) return "";
    var d = global.SIMYA_I18N_GAMES, l = lang();
    if (d && d[l] && d[l][g.id] && d[l][g.id].title) return d[l][g.id].title;
    return g.title || g.id;
  }
  function goalText(ch) {
    var k = "daily.goal." + (ch ? ch.type : "play1");
    var ko = { play1: "1판 플레이", play2: "2판 플레이", explore: "이 게임 + 다른 게임 1판" };
    return L(k, ko[ch ? ch.type : "play1"]);
  }
  function playUrl(id) {
    var l = lang();
    return "play/" + encodeURIComponent(id) + "/" + (l && l !== "ko" ? "?lang=" + l : "");
  }
  function shortDate(dateStr) {
    var p = parts(dateStr);
    return L("daily.shortdate", "{m}/{d}", { m: p[1] + 1, d: p[2] });
  }

  /* ---------- 공유 카드 ---------- */
  function shareText(ch, st, info) {
    var stt = info.stats, tier = tierOf(stt.xp);
    var range = L("daily.week.range", "{a} ~ {b}", { a: shortDate(stt.start), b: shortDate(stt.end) });
    var tpl = L("daily.share.text",
      "심야오락실 주간 기록 · {range}\n{tier} · {xp} XP · 연속 {streak}일\n이번 주 {plays}판 · 오늘의 도전 {done}/{total}회 완료\n오늘의 도전: {game} ({goal})\n{url}");
    return tpl
      .replace(/\{range\}/g, range)
      .replace(/\{tier\}/g, L("daily.tier." + tier.key, tier.key))
      .replace(/\{xp\}/g, stt.xp)
      .replace(/\{streak\}/g, stt.streak)
      .replace(/\{plays\}/g, stt.plays)
      .replace(/\{done\}/g, stt.challenges)
      .replace(/\{total\}/g, 7)
      .replace(/\{game\}/g, ch ? gtitle(ch.game) : "-")
      .replace(/\{goal\}/g, ch ? goalText(ch) : "-")
      .replace(/\{url\}/g, "https://allnightarcade.com/");
  }
  function copyText(text) {
    if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error("copy failed"));
      } catch (e) { reject(e); }
    });
  }

  /* ---------- 달성 토스트 (play.html) ---------- */
  function toastDone(stt) {
    if (!document.body || document.getElementById("dailyToast")) return;
    var el = document.createElement("div");
    el.id = "dailyToast";
    el.className = "daily-toast";
    el.setAttribute("role", "status");
    el.textContent = L("daily.toast", "오늘의 도전 달성! 연속 {n}일", { n: stt.streak });
    document.body.appendChild(el);
    global.setTimeout(function () { el.classList.add("on"); }, 40);
    global.setTimeout(function () {
      el.classList.remove("on");
      global.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400);
    }, 4500);
  }

  /* ---------- 위젯 (index.html) ---------- */
  function render() {
    var root = document.getElementById("dailyCard");
    if (!root) return;
    gamesPromise().then(function (games) {
      var dateStr = today();
      var ch = challenge(games, dateStr);
      if (!ch) { root.setAttribute("data-state", "error"); return; }
      var st = load();
      var e = st.days[dateStr] || null;
      /* 기록은 맞는데 달성 표시가 비어 있으면(예전 기록·직링크 유입) 여기서 한 번 맞춰 둔다 */
      if (e && !e.c && goalDone(e, ch)) { e.c = 1; save(st); }
      var prog = challengeProgress(e, ch);
      var stt = stats(st, dateStr);
      var tier = tierOf(stt.xp);

      /* 날짜 */
      var dt = document.getElementById("dailyDate");
      if (dt) {
        var p = parts(dateStr);
        dt.textContent = L("daily.date", "{m}월 {d}일", { m: p[1] + 1, d: p[2] });
      }

      /* 게임 · 목표 · 버튼 */
      var game = document.getElementById("dailyGame");
      if (game) game.textContent = gtitle(ch.game);
      var goal = document.getElementById("dailyGoal");
      if (goal) {
        var g = goalText(ch);
        if (ch.type === "play2") g += " · " + prog.have + "/" + prog.need;
        if (ch.type === "explore") g += " · " + prog.have + "/" + prog.need;
        goal.textContent = L("daily.goal", "목표 · {goal}", { goal: g });
      }
      var cta = document.getElementById("dailyCta");
      if (cta) {
        cta.setAttribute("href", playUrl(ch.id));
        cta.setAttribute("aria-label", gtitle(ch.game) + " · " + goalText(ch));
      }
      var ctaTxt = document.getElementById("dailyCtaTxt");
      if (ctaTxt) {
        ctaTxt.textContent = prog.done
          ? L("daily.cta.again", "한 판 더 →")
          : L("daily.cta", "바로 도전 →");
      }
      root.setAttribute("data-state", prog.done ? "done" : "ready");
      var doneBadge = document.getElementById("dailyDone");
      if (doneBadge) doneBadge.hidden = !prog.done;

      /* 연속 출석 */
      var streak = document.getElementById("dailyStreak");
      if (streak) streak.textContent = String(stt.streak);

      /* 주간 스탬프 */
      var week = document.getElementById("dailyWeek");
      if (week) {
        var labels = String(L("daily.dow", "월,화,수,목,금,토,일")).split(",");
        var html = "";
        for (var i = 0; i < 7; i++) {
          var d = stt.days[i], lp = parts(d.date), wd = dow(d.date);
          var idx = DOW_ORDER.indexOf(wd);
          var cls = "daily-stamp" + (d.plays ? " on" : "") + (d.done ? " has-ch" : "") + (d.today ? " today" : "");
          var title = (labels[idx] || "") + " " + (lp[1] + 1) + "/" + lp[2] + " · " +
            (d.today ? L("daily.stamp.today", "오늘") + " · " : "") +
            (d.plays ? L("daily.stamp.done", "출석") : L("daily.stamp.miss", "기록 없음"));
          html += '<li class="' + cls + '" title="' + esc(title) + '">' +
            '<span class="w">' + esc(labels[idx] || "") + "</span>" +
            '<span class="d">' + lp[2] + "</span>" +
            (d.done ? '<span class="s" aria-hidden="true">★</span>' : "") +
            "</li>";
        }
        week.innerHTML = html;
      }

      /* 티어 · XP */
      var tierEl = document.getElementById("dailyTier");
      if (tierEl) tierEl.textContent = L("daily.tier." + tier.key, tier.key);
      var xpEl = document.getElementById("dailyXp");
      if (xpEl) xpEl.textContent = L("daily.xp", "{n} XP", { n: stt.xp });
      var bar = document.getElementById("dailyBar");
      if (bar) bar.style.width = (stt.xp >= 500 ? 100 : tier.pct) + "%";
      if (bar && bar.parentNode) bar.parentNode.setAttribute("aria-valuenow", String(stt.xp));

      /* 공유 */
      var share = document.getElementById("dailyShare");
      if (share && !share.getAttribute("data-bound")) {
        share.setAttribute("data-bound", "1");
        share.addEventListener("click", function () {
          var st3 = load(), now = today();
          var ch3 = challenge(GAMES || [], now);
          var text = shareText(ch3, st3, { stats: stats(st3, now) });
          copyText(text).then(function () {
            share.classList.add("copied");
            share.textContent = L("daily.copied", "복사됨 ✓");
            global.setTimeout(function () {
              share.classList.remove("copied");
              share.textContent = L("daily.share", "기록 복사");
            }, 2000);
          }).catch(function () {
            share.textContent = L("daily.copyfail", "복사 실패 — 길게 눌러 복사");
          });
        });
      }
    });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- 초기화 ---------- */
  function boot() {
    var id = null;
    try { id = new URLSearchParams(global.location.search).get("id"); } catch (e) {}
    if (!id && document.body && document.body.dataset) id = document.body.dataset.gameId || null;
    var isPlay = /(^|\/)play\.html$/.test(global.location.pathname) || !!document.getElementById("stage");
    if (isPlay) {
      if (id) recordPlay(id);
      return;
    }
    if (!document.getElementById("dailyCard")) return;
    render();
    if (global.I18N && I18N.onChange) I18N.onChange(function () { render(); });
    global.addEventListener("storage", function (ev) {
      if (ev && ev.key === STORE_KEY) render();
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) render();
    });
    /* 자정이 지나면 어제의 도전이 남아 있지 않게 주기적으로 다시 그린다 */
    var day = today();
    global.setInterval(function () {
      if (today() !== day) { day = today(); render(); }
    }, 60000);
  }

  global.SimyaDaily = {
    today: today, weekStart: weekStart, challenge: challenge, stats: stats, tierOf: tierOf,
    load: load, recordPlay: recordPlay, goalDone: goalDone, shareText: shareText, render: render
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
