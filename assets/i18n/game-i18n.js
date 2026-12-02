/* =========================================================
   심야오락실 게임용 다국어 런타임 (ko/en/ja/zh-Hans/hi) · 단일 파일 · 외부 CDN 없음
   I18N.load('simya-fight')  assets/i18n/simya-fight/{ko,en,ja,zh-Hans,hi}.json 로드
   I18N.load(['_common','neon2048'])  공통 사전 + 게임 사전(뒤가 우선)
   I18N.load({ko:{},en:{}})  인라인 사전
   I18N.t(key, vars) / I18N.tOr(key, '한국어 원문', vars) / I18N.font(14)
   I18N.drawText(ctx,s,x,y,maxW,opt)  언어별 길이 차이를 자동 축소·줄바꿈으로 흡수
   I18N.fitText(el, opt)              DOM 텍스트 자동 축소
   I18N.apply(document) → [data-i18n] 반영 · I18N.onChange(fn)
   언어 결정: URL ?lang= > localStorage > navigator.language > ko
   ========================================================= */
(function (g) {
  "use strict";
  var KEY = "simya-arcade-lang", LANGS = ["ko", "en", "ja", "zh-Hans", "hi"], DEF = "ko";
  var HERE = (function () { var s = document.currentScript; return s && s.src ? s.src.replace(/[^/]*$/, "") : "./"; })();
  var dict = {}, lang = DEF, warned = {}, listeners = [], loaded = false;

  function norm(v) {
    var s = String(v || "").toLowerCase().replace(/_/g, "-");
    if (!s) return "";
    if (s.indexOf("zh") === 0) return "zh-Hans";
    var two = s.slice(0, 2);
    if (two === "hi") return "hi";
    return LANGS.indexOf(two) >= 0 ? two : "";
  }
  function detect() {
    var q = ""; try { q = norm(new URLSearchParams(location.search).get("lang")); } catch (e) {}
    if (q) return q;
    var s = ""; try { s = norm(localStorage.getItem(KEY)); } catch (e) {}
    if (s) return s;
    var L = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ""];
    for (var i = 0; i < L.length; i++) { var n = norm(L[i]); if (n) return n; }
    return DEF;
  }
  function warn(k, fb) { if (warned[k]) return; warned[k] = 1; if (g.console && console.warn) console.warn("[i18n] " + (fb ? "ko fallback" : "missing key") + ": " + k); }
  function fmt(s, v) {
    if (!v || s == null) return s;
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v.hasOwnProperty(k) ? String(v[k]) : m; });
  }
  function lookup(k) {
    if (!loaded) return null;             /* 사전 로드 전에는 조용히 한국어 원문 사용 */
    var d = dict[lang] || {};
    if (d.hasOwnProperty(k)) return d[k];
    var f = dict[DEF] || {};
    if (f.hasOwnProperty(k)) { if (lang !== DEF) warn(k, true); return f[k]; }
    warn(k, false); return null;
  }
  function t(k, v) { var s = lookup(k); return s == null ? k : fmt(s, v); }
  function tOr(k, fb, v) { var s = lookup(k); return fmt(s == null ? fb : s, v); }

  /* 영문·숫자는 픽셀 폰트(latin 지정 시), 한글·일본어·중국어·힌디어는 시스템 폰트 폴백 */
  var fonts = {
    latin: null,
    cjk: "\"Noto Sans KR\",\"Noto Sans SC\",\"Noto Sans TC\",\"Noto Sans Devanagari\",\"Malgun Gothic\",\"Microsoft YaHei\",\"PingFang SC\",\"Hiragino Sans\",\"Yu Gothic\",\"Nirmala UI\",Meiryo,sans-serif"
  };
  function font(size, l, weight) {
    l = norm(l) || lang;
    var stack = fonts.cjk;
    if (l === "en" && fonts.latin) stack = fonts.latin + "," + fonts.cjk;
    return (weight ? weight + " " : "") + Math.round(size) + "px " + stack;
  }

  /* ---------- 자동 줄바꿈/축소 ---------- */
  function wrapLines(ctx, text, maxW) {
    var out = [], paras = String(text == null ? "" : text).split("\n");
    for (var p = 0; p < paras.length; p++) {
      var words = paras[p].split(/(\s+)/), line = "";
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (!w) continue;
        if (!line) line = w.replace(/^\s+/, "");
        else if (ctx.measureText(line + w).width <= maxW) line += w;
        else { out.push(line.replace(/\s+$/, "")); line = w.replace(/^\s+/, ""); }
        /* 한 단어가 폭을 넘으면 글자 단위로 쪼갠다(중국어·긴 영단어) */
        while (line && ctx.measureText(line).width > maxW) {
          var cut = line.length;
          while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxW) cut--;
          out.push(line.slice(0, cut)); line = line.slice(cut);
        }
      }
      out.push(line.replace(/\s+$/, ""));
    }
    return out;
  }
  /* ctx에 맞춰 크기를 줄이고 줄을 나눠 그린다. 반환 {size, lines, font} */
  function drawText(ctx, s, x, y, maxW, o) {
    o = o || {};
    var size = o.size || 14, min = o.min || Math.max(7, Math.round(size * 0.55));
    var lh = o.lineH || 1.2, align = o.align || "center", lines, cur = size, f;
    for (;;) {
      f = font(cur, o.lang, o.weight);
      ctx.font = f;
      lines = wrapLines(ctx, s, maxW);
      var ok = lines.length <= (o.maxLines || 3);
      for (var i = 0; ok && i < lines.length; i++) if (ctx.measureText(lines[i]).width > maxW + 0.5) ok = false;
      if (ok || cur <= min) break;
      cur = Math.max(min, cur - 1);
    }
    ctx.textAlign = align;
    ctx.textBaseline = o.baseline || "alphabetic";
    var top = o.middle ? y - (lines.length - 1) * cur * lh / 2 : y;
    for (var j = 0; j < lines.length; j++) {
      if (o.shadow !== false) { ctx.fillStyle = o.shadowColor || "rgba(0,0,0,.65)"; ctx.fillText(lines[j], x + (o.shadowX == null ? 1 : o.shadowX), top + j * cur * lh + (o.shadowY == null ? 1 : o.shadowY)); }
      ctx.fillStyle = o.color || "#fff";
      ctx.fillText(lines[j], x, top + j * cur * lh);
    }
    return { size: cur, lines: lines, font: f, width: maxW };
  }
  /* DOM 텍스트가 넘치면 font-size를 줄여 맞춘다(최소 min px). */
  function fitText(el, o) {
    o = o || {};
    if (!el) return 0;
    var max = o.max || parseFloat((g.getComputedStyle(el).fontSize) || 16), min = o.min || 9, cur = max;
    el.style.fontSize = max + "px";
    var guard = 0;
    while (guard++ < 40 && cur > min) {
      var overW = el.scrollWidth > el.clientWidth + 1;
      var overH = o.maxH ? el.scrollHeight > o.maxH + 1 : false;
      if (!overW && !overH) break;
      cur = Math.max(min, cur - 1);
      el.style.fontSize = cur + "px";
    }
    return cur;
  }

  function apply(root) {
    root = root || document;
    var i, n = root.querySelectorAll("[data-i18n]");
    for (i = 0; i < n.length; i++) n[i].textContent = t(n[i].getAttribute("data-i18n"));
    n = root.querySelectorAll("[data-i18n-html]");
    for (i = 0; i < n.length; i++) { var s = lookup(n[i].getAttribute("data-i18n-html")); if (s != null) n[i].innerHTML = fmt(s); }
    n = root.querySelectorAll("[data-i18n-attr]");
    for (i = 0; i < n.length; i++) {
      var spec = (n[i].getAttribute("data-i18n-attr") || "").split(","), b;
      for (b = 0; b < spec.length; b++) { var p = spec[b].split("="); if (p.length === 2) n[i].setAttribute(p[0].trim(), t(p[1].trim())); }
    }
    n = root.querySelectorAll("[data-i18n-doc]");
    for (i = 0; i < n.length; i++) document.title = t(n[i].getAttribute("data-i18n-doc"));
    document.documentElement.setAttribute("lang", lang);
  }
  function ready() {
    loaded = true;
    apply(document);
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](lang); } catch (e) { console.error(e); } }
    document.dispatchEvent(new CustomEvent("i18n:ready", { detail: { lang: lang } }));
  }
  function load(src, cb) {
    var p;
    if (typeof src === "object" && src && !Array.isArray(src)) { dict = src; p = Promise.resolve(); }
    else {
      var ids = Array.isArray(src) ? src : [src];
      dict = {};
      p = Promise.all(ids.map(function (id) {
        var base = /\/$/.test(String(id)) ? String(id) : HERE + id + "/";
        return Promise.all(LANGS.map(function (l) {
          return fetch(base + l + ".json", { cache: "no-store" })
            .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (d) { dict[l] = Object.assign(dict[l] || {}, d); })   /* 뒤에 온 사전이 우선 */
            .catch(function () {});   /* 없는 언어는 ko 로 폴백 */
        }));
      }));
    }
    return p.then(function () { ready(); if (cb) cb(I18N); return I18N; });
  }
  function setLang(v) {
    var n = norm(v) || DEF;
    if (n === lang) return lang;
    lang = n; warned = {};
    try { localStorage.setItem(KEY, n); } catch (e) {}
    ready(); return lang;
  }

  lang = detect();
  g.I18N = {
    LANGS: LANGS, STORE_KEY: KEY,
    get lang() { return lang; },
    setLang: setLang, t: t, tOr: tOr, font: font, apply: apply, load: load,
    wrapLines: wrapLines, drawText: drawText, fitText: fitText,
    onChange: function (fn) { if (typeof fn === "function") listeners.push(fn); },
    setFonts: function (o) { if (o && o.latin) fonts.latin = o.latin; if (o && o.cjk) fonts.cjk = o.cjk; },
    get dict() { return dict; }
  };
})(window);
