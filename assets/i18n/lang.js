/* =========================================================
   심야오락실 (All Night Arcade) — 사이트 공통 다국어 런타임
   ko / en / ja / zh-Hans / hi / es / pt / id
   ---------------------------------------------------------
   · 사전은 assets/i18n/site.js (window.SIMYA_I18N_SITE) 에 있다.
     이 파일보다 먼저 불러야 한다. 없으면 한국어 원문 그대로 둔다.
   · 언어 결정: URL ?lang=  >  언어 스위처로 직접 고른 값(localStorage)  >  이 탭에서 ?lang= 로 정해진 값  >  브라우저 언어  >  ko
     단, 검색·AI 크롤러(User-Agent 로 판별)에게는 '브라우저 언어' 단계를 건너뛰고 HTML 에 적힌
     한국어 기본값을 그대로 준다. 크롤러는 보통 en-US 로 접속해 이 페이지를 영어로 렌더링해
     가져가는데, 그러면 '심야오락실' 한국어 검색에서 메인 페이지가 대표 페이지로 잡히지 않는다.
     다른 언어판은 ?lang= 주소와 hreflang 으로 그대로 열려 있다.
     (?lang=zh, ?lang=zh-CN, ?lang=zh-Hans 는 모두 zh-Hans 로 정규화,
      ?lang=pt-BR, ?lang=pt-PT 는 pt, ?lang=in 은 id 로 정규화)
   · 브라우저가 지원하지 않는 언어(fr·de·vi 등)면 en 으로 연다. 브라우저 언어를
     하나도 읽지 못할 때만 ko.
   · 자동 감지 결과는 저장하지 않는다 — 남기는 건 언어 스위처로 직접 고른 값(PICK_KEY)뿐이다.
     자동 감지 값을 저장해 두면 그 값이 다음 방문에서 브라우저 언어를 덮어써 버린다.
   · ?lang= 로 들어온 탭은 그 안에서 오락실을 돌아다녀도 같은 언어로 열린다(sessionStorage).
     탭을 닫으면 사라져 다음 방문은 다시 브라우저 언어부터 본다.
   · 게임 iframe 이 물려받을 '마지막으로 쓴 언어'는 STORE_KEY 에 따로 남긴다.
   · 화면 반영: [data-i18n] [data-i18n-html] [data-i18n-attr] [data-i18n-doc]
   · 값 안의 {n} {g} 같은 자리표시자는 I18N.setVars({...}) 로 채운다.
   · 언어 바뀌면 document 에 "simya:langchange" 이벤트가 뜬다(화면 다시 그리기용).
   · 게임에 언어 넘기기: I18N.gameUrl(url) → url?lang=xx
   ========================================================= */
(function (global) {
  "use strict";

  var STORE_KEY = "simya-arcade-lang";        /* 마지막으로 연 언어 — 게임 iframe 이 물려받는다 */
  var PICK_KEY = "simya-arcade-lang-pick";    /* 방문자가 언어 스위처에서 직접 고른 언어 */
  var TAB_KEY = "simya-arcade-lang-tab";      /* 이 탭에서 ?lang= 로 정해진 언어(탭을 닫으면 사라진다) */
  var LANGS = ["ko", "en", "ja", "zh-Hans", "hi", "es", "pt", "id"];
  var LABEL = { ko: "한국어", en: "EN", ja: "日本語", "zh-Hans": "中文", hi: "हिन्दी", es: "Español", pt: "Português", id: "Bahasa Indonesia" };
  var FULLNAME = { ko: "한국어", en: "English", ja: "日本語", "zh-Hans": "简体中文", hi: "हिन्दी", es: "Español", pt: "Português", id: "Bahasa Indonesia" };
  var OLOCALE = { ko: "ko_KR", en: "en_US", ja: "ja_JP", "zh-Hans": "zh_CN", hi: "hi_IN", es: "es_ES", pt: "pt_BR", id: "id_ID" };
  var DEFAULT = "ko";       /* 감지할 정보가 하나도 없을 때 */
  var FOREIGN = "en";       /* 지원하지 않는 외국어(fr·de·vi 등)일 때 */

  var DICT = global.SIMYA_I18N_SITE || {};
  var state = { lang: DEFAULT, vars: {}, listeners: [], warned: {}, missing: {} };

  function normalize(v) {
    var s = String(v == null ? "" : v).toLowerCase().replace(/_/g, "-");
    if (!s) return "";
    if (s.indexOf("zh") === 0) return "zh-Hans";
    if (s.indexOf("in") === 0) return "id";   /* 예전 인도네시아어 코드 */
    var two = s.slice(0, 2);
    if (two === "hi") return "hi";
    return LANGS.indexOf(two) >= 0 ? two : "";
  }
  /* fr, de-DE, vi-VN 처럼 '언어 코드' 꼴인가. (빈 값·C·POSIX 같은 쓰레기 값은 아님) */
  function isLangCode(v) {
    return /^[a-z]{2,3}([-_]|$)/i.test(String(v == null ? "" : v).trim());
  }

  /* 1순위 — 주소의 ?lang=. 지원하지 않는 언어를 콕 집어 달라고 했으면 en 으로. */
  function fromUrl() {
    var raw;
    try { raw = new URLSearchParams(location.search).get("lang"); } catch (e) { return ""; }
    if (!raw) return "";
    var n = normalize(raw);
    if (n) return n;
    return isLangCode(raw) ? FOREIGN : "";
  }

  /* 2순위 — 방문자가 스위처에서 직접 고른 값만. 자동 감지 값은 저장하지 않으므로 여기 없다.
     (예전 버전이 남긴 STORE_KEY 는 자동 감지 결과일 수 있어 일부러 읽지 않는다.) */
  function fromStore() {
    try { return normalize(localStorage.getItem(PICK_KEY)); } catch (e) { return ""; }
  }

  /* 홍보 링크(?lang=en)로 들어온 탭은 그 안에서 오락실을 돌아다녀도 같은 언어로 열린다.
     단, 탭을 닫으면 사라지고 다음 방문은 다시 브라우저 언어부터 본다(고정되지 않는다). */
  function fromTab() {
    try { return normalize(sessionStorage.getItem(TAB_KEY)); } catch (e) { return ""; }
  }

  /* 3순위 — 브라우저 언어. navigator.languages 를 순서대로 보고 지원하는 첫 언어를 쓴다.
     하나도 걸리지 않는 외국어 브라우저면 en, 언어 정보가 아예 없으면 ""(= ko). */
  function fromBrowser() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ""];
    var foreign = false;
    for (var i = 0; i < list.length; i++) {
      var raw = String(list[i] == null ? "" : list[i]).trim();
      if (!raw) continue;
      var n = normalize(raw);
      if (n) return n;
      if (isLangCode(raw)) foreign = true;
    }
    return foreign ? FOREIGN : "";
  }

  /* 검색엔진·AI 크롤러인가. 이들에게는 브라우저 언어 자동 감지를 쓰지 않는다(위 주석 참고).
     실제 방문자 UA 에는 이런 이름이 없으므로, 사람이 보는 화면 동작은 그대로다. */
  var CRAWLER_RE = /googlebot|google-inspectiontool|googleother|storebot-google|adsbot|mediapartners-google|bingbot|bingpreview|yandex|baiduspider|duckduckbot|slurp|yeti\/|naverbot|daumoa|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-searchbot|claude-user|perplexitybot|applebot|facebookexternalhit|kakaotalk-scrap|slackbot|telegrambot|discordbot|linkedinbot|twitterbot|embedly|iframely|lighthouse|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|seznambot/i;
  function isCrawler() {
    try { return CRAWLER_RE.test(navigator.userAgent || ""); } catch (e) { return false; }
  }

  /* 지금 언어가 어디서 왔는지 — "url" | "manual" | "tab" | "browser" | "default" */
  function source() {
    if (fromUrl()) return "url";
    if (fromStore()) return "manual";
    if (fromTab()) return "tab";
    if (isCrawler()) return "default";
    if (fromBrowser()) return "browser";
    return "default";
  }

  function resolve() {
    return fromUrl() || fromStore() || fromTab() || (isCrawler() ? "" : fromBrowser()) || DEFAULT;
  }

  function interpolate(s, vars) {
    var v = vars || state.vars;
    if (!s || !v) return s;
    return String(s).replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(v, k) ? String(v[k]) : m;
    });
  }

  /* 사전에서 문자열 하나. 없으면 null (화면은 원래 글자를 유지). */
  function pick(key) {
    var d = DICT[state.lang];
    if (d && Object.prototype.hasOwnProperty.call(d, key)) return d[key];
    var ko = DICT[DEFAULT];
    if (ko && Object.prototype.hasOwnProperty.call(ko, key)) {
      if (state.lang !== DEFAULT && !state.missing[key]) {
        state.missing[key] = 1;
        if (global.console && console.warn) console.warn("[i18n] ko fallback: " + key);
      }
      return ko[key];
    }
    if (!state.missing[key]) {
      state.missing[key] = 1;
      if (global.console && console.warn) console.warn("[i18n] missing key: " + key);
    }
    return null;
  }

  function t(key, vars) {
    var s = pick(key);
    return s == null ? key : interpolate(s, vars);
  }
  function tOr(key, fallback, vars) {
    var s = pick(key);
    return interpolate(s == null ? fallback : s, vars);
  }

  function setMeta() {
    var loc = OLOCALE[state.lang] || OLOCALE[DEFAULT];
    var m = document.querySelector('meta[property="og:locale"]');
    if (m) m.setAttribute("content", loc);
    document.documentElement.setAttribute("lang", state.lang);
  }

  function apply(root) {
    root = root || document;
    var i, n = root.querySelectorAll("[data-i18n]");
    for (i = 0; i < n.length; i++) {
      var s = pick(n[i].getAttribute("data-i18n"));
      if (s != null) n[i].textContent = interpolate(s);
    }
    n = root.querySelectorAll("[data-i18n-html]");
    for (i = 0; i < n.length; i++) {
      var h = pick(n[i].getAttribute("data-i18n-html"));
      if (h != null) n[i].innerHTML = interpolate(h);
    }
    n = root.querySelectorAll("[data-i18n-attr]");
    for (i = 0; i < n.length; i++) {
      var spec = (n[i].getAttribute("data-i18n-attr") || "").split(",");
      for (var b = 0; b < spec.length; b++) {
        var pair = spec[b].split("=");
        if (pair.length < 2) continue;
        var val = pick(pair[1].trim());
        if (val != null) n[i].setAttribute(pair[0].trim(), interpolate(val));
      }
    }
    n = root.querySelectorAll("[data-i18n-doc]");
    for (i = 0; i < n.length; i++) {
      var d = pick(n[i].getAttribute("data-i18n-doc"));
      if (d != null) document.title = interpolate(d);
    }
    /* 게임별 정적 페이지(/play/{id}/)는 제목·설명이 게임마다 다르므로 사이트 공통 문구로 덮지 않는다. */
    var docLock = !!(document.body && document.body.hasAttribute("data-doc-lock"));
    /* 제목이 <title data-i18n-doc> 로만 처리되므로, 없으면 doc.title 로 한 번 더 */
    if (!docLock && !root.querySelector("[data-i18n-doc]")) {
      var dt = pick("doc.title");
      if (dt) document.title = interpolate(dt);
    }
    /* 화면에 직접 쓰는 제목/설명(공유 카드) — 정적 meta 도 언어에 맞춘다 */
    var md = pick("doc.desc");
    var mdesc = document.querySelector('meta[name="description"]');
    if (!docLock && md && mdesc && !mdesc.hasAttribute("data-i18n-attr")) mdesc.setAttribute("content", interpolate(md));
    setMeta();
  }

  function syncSelects() {
    var sel = document.querySelectorAll("select[data-lang-pick]");
    for (var i = 0; i < sel.length; i++) {
      sel[i].value = state.lang;
      var lab = pick("lang.label");
      if (lab) sel[i].setAttribute("aria-label", interpolate(lab));
    }
  }

  function setVars(vars) {
    state.vars = vars || {};
  }

  function setLang(lang, opts) {
    opts = opts || {};
    var next = normalize(lang) || DEFAULT;
    if (!DICT[next]) next = DEFAULT;
    if (opts.persist !== false) {
      /* STORE_KEY = 마지막으로 쓴 언어(게임 iframe 이 물려받는다).
         PICK_KEY = 방문자가 직접 고른 언어 — 다음 방문에서 브라우저 언어보다 먼저다. */
      try { localStorage.setItem(STORE_KEY, next); } catch (e) {}
      if (opts.manual) { try { localStorage.setItem(PICK_KEY, next); } catch (e) {} }
    }
    var changed = next !== state.lang;
    state.lang = next;
    state.missing = {};
    /* 주소에도 언어를 남긴다 — 새로고침·링크 공유해도 같은 언어로 열린다. */
    syncUrl(next);
    apply(document);
    syncSelects();
    if (changed || opts.force) {
      for (var i = 0; i < state.listeners.length; i++) {
        try { state.listeners[i](next); } catch (e) { if (global.console) console.error(e); }
      }
      try {
        document.dispatchEvent(new CustomEvent("simya:langchange", { detail: { lang: next } }));
      } catch (e) {}
    }
    return next;
  }

  function onChange(fn) { if (typeof fn === "function") state.listeners.push(fn); }

  /* 현재 주소의 ?lang= 을 고른 언어로 맞춘다(히스토리는 늘리지 않는다). */
  function syncUrl(lang) {
    try {
      if (!/^https?:/.test(location.protocol) || !global.history || !history.replaceState) return;
      var u = new URL(location.href);
      if (u.searchParams.get("lang") === lang) return;
      u.searchParams.set("lang", lang);
      history.replaceState(null, "", u.pathname + "?" + u.searchParams.toString() + u.hash);
    } catch (e) {}
  }

  /* 언어 고르기 UI: select 하나로 데스크톱·모바일 모두 안전하게 */
  function mountSelect(host) {
    var el = typeof host === "string" ? document.querySelector(host) : host;
    if (!el) return null;
    el.innerHTML = "";
    var wrap = document.createElement("span");
    wrap.className = "langpick";
    var globe = document.createElement("span");
    globe.className = "globe";
    globe.setAttribute("aria-hidden", "true");
    globe.textContent = "🌐";
    var sel = document.createElement("select");
    sel.setAttribute("data-lang-pick", "");
    sel.className = "langsel";
    for (var i = 0; i < LANGS.length; i++) {
      var code = LANGS[i];
      if (!DICT[code]) continue;
      var o = document.createElement("option");
      o.value = code;
      o.setAttribute("lang", code);
      o.textContent = LABEL[code];
      o.title = FULLNAME[code];
      sel.appendChild(o);
    }
    sel.value = state.lang;
    var lab = pick("lang.label");
    sel.setAttribute("aria-label", lab ? interpolate(lab) : "Language");
    sel.addEventListener("change", function () { setLang(sel.value, { persist: true, manual: true }); });
    wrap.appendChild(globe);
    wrap.appendChild(sel);
    el.appendChild(wrap);
    el.classList.add("langpick-host");
    return sel;
  }

  function gameUrl(url, lang) {
    var l = normalize(lang) || state.lang;
    var u = String(url || "");
    if (!l) return u;
    if (/[?&]lang=/.test(u)) return u.replace(/([?&])lang=[^&]*/i, "$1lang=" + l);
    return u + (u.indexOf("?") >= 0 ? "&" : "?") + "lang=" + l;
  }

  /* ---- 초기화 ---- */
  state.lang = resolve();
  if (!DICT[state.lang]) state.lang = DEFAULT;
  /* URL 로 들어온 언어는 이 탭에만 남기고(오락실 안에서 이동해도 유지),
     '마지막으로 쓴 언어'로만 저장한다 — 다음 방문의 우선순위에는 쓰지 않는다. */
  if (fromUrl()) { try { sessionStorage.setItem(TAB_KEY, state.lang); } catch (e) {} }
  try { localStorage.setItem(STORE_KEY, state.lang); } catch (e) {}
  document.documentElement.setAttribute("lang", state.lang);

  function boot() {
    apply(document);
    syncSelects();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  global.I18N = {
    LANGS: LANGS, LABEL: LABEL, FULLNAME: FULLNAME, STORE_KEY: STORE_KEY, PICK_KEY: PICK_KEY,
    DEFAULT: DEFAULT, FOREIGN: FOREIGN,
    get lang() { return state.lang; },
    resolve: resolve,
    source: source,
    setLang: setLang, onChange: onChange, setVars: setVars,
    t: t, tOr: tOr, apply: apply, mountSelect: mountSelect, gameUrl: gameUrl,
    get dict() { return DICT; }
  };
})(window);
