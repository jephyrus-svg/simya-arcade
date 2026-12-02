/* =========================================================
   심야오락실 인게임 광고판 로더  (AdBoard)
   ---------------------------------------------------------
   게임은 광고를 하드코딩하지 않는다. 이 파일이 assets/ads/ads.json 을 읽어
   슬롯에 맞는 광고를 골라 주고, 게임은 그리기만 한다.

   · 광고 데이터가 없거나(404·오프라인) 실패하면 init() 은 false 로 끝나고
     pick()·draw() 가 모두 no-op 이 된다. → 게임은 자기 원래 그래픽으로 그린다.
   · 광고 표기 'AD' 는 이 로더가 광고판 좌상단에 그린다. 표기를 넣을 만큼
     자리가 작으면 광고를 그리지 않고 false 를 돌려준다(대체 그래픽 유도).
   · 클릭은 mountStrip() 으로 만드는 DOM 띠에서만 일어난다(새 창).
     게임 진행 중 캔버스 광고판은 장식이며 입력을 가로채지 않는다.

   사용법(게임 HTML 안, 인라인 게임 스크립트보다 먼저):
     <script src="../../assets/ads/ads.js"></script>

   게임 코드:
     AdBoard.init({ genres:['슈팅'], slots:['shoot.sky','title.strip'] });
     var ad = AdBoard.pick('shoot.sky');           // 없으면 null
     AdBoard.draw(ctx, ad, x, y, w, h, {alpha:0.9}); // 성공하면 true
     AdBoard.mountStrip(overlayEl, 'title.strip'); // 광고 없으면 null

   점검용 스위치: 주소에 ?ads=off 를 붙이면 광고를 끈 상태(폴백)로 본다.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = '1.0.0';
  var DEFAULT_ROTATION_SEC = 18;

  /* 이 파일이 놓인 폴더를 기준으로 ads.json 과 크리에이티브를 찾는다.
     (게임 HTML 안에서 서로 다른 깊이로 불러도 경로가 어긋나지 않는다)
     예) .../assets/ads/ads.js → base = .../assets/ads/ */
  var SELF_SRC = (function () {
    try {
      var d = global.document;
      if (d && d.currentScript && d.currentScript.src) return d.currentScript.src;
      var ss = d ? d.getElementsByTagName('script') : [];
      for (var i = 0; i < ss.length; i++) {
        if (/ads\.js(\?|#|$)/.test(ss[i].src || '')) return ss[i].src;
      }
    } catch (e) {}
    return '';
  })();
  function selfBase() {
    return SELF_SRC ? SELF_SRC.replace(/[^/]*$/, '') : '';
  }

  var state = {
    ready: false,        // ads.json 을 읽었는가
    disabled: false,     // ?ads=off
    failed: false,
    error: '',
    base: '',
    genres: [],
    slotsWanted: [],
    ads: [],
    bySlot: {},
    images: {},          // id -> {el, ok, err}
    rotationSec: DEFAULT_ROTATION_SEC,
    loadedAt: 0
  };

  var rot = {};          // slotId -> {idx, at}

  function nowMs() { return (new Date()).getTime(); }
  function qaOff() {
    try { return /[?&]ads=off\b/.test(global.location.search); } catch (e) { return false; }
  }
  function log(msg) {
    try { if (global.console && console.info) console.info('[AdBoard] ' + msg); } catch (e) {}
  }
  function warnFallback(reason) {
    log('광고 없이 기본 그래픽으로 표시합니다 (' + reason + ')');
  }
  function resolveUrl(p, base) {
    if (!p) return '';
    if (/^(https?:)?\/\//.test(p) || /^data:/.test(p)) return p;
    base = base || '';
    if (p.charAt(0) === '/') return p;
    return base + p.replace(/^\.\//, '');
  }
  function parseDay(v) {
    var s = String(v);
    // 'YYYY-MM-DD' 는 사용자 지역 자정으로 해석한다 (UTC 로 해석하면 하루가 어긋난다)
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s + 'T00:00:00');
    return Date.parse(s);
  }
  function dateStart(v) {
    if (!v) return null;
    var t = parseDay(v);
    return isNaN(t) ? null : t;
  }
  function dateEnd(v) {
    if (!v) return null;
    var t = parseDay(v);
    if (isNaN(t)) return null;
    if (String(v).length <= 10) t += 24 * 3600 * 1000;   // 'YYYY-MM-DD' 는 그날 끝까지 포함
    return t;
  }
  function inWindow(ad, t) {
    var s = dateStart(ad.start), e = dateEnd(ad.end);
    if (s !== null && t < s) return false;
    if (e !== null && t >= e) return false;
    return true;
  }
  function genreOk(ad) {
    if (!ad.genres || !ad.genres.length) return true;
    if (!state.genres.length) return true;
    for (var i = 0; i < ad.genres.length; i++) {
      var g = ad.genres[i];
      if (g === 'all' || state.genres.indexOf(g) >= 0) return true;
    }
    return false;
  }
  function slotOk(ad, slotId) {
    if (!ad.slots || !ad.slots.length) return true;      // 슬롯 지정 없으면 아무 슬롯에나
    return ad.slots.indexOf(slotId) >= 0;
  }
  function eligible(slotId) {
    var out = [], ads = state.ads, t = nowMs();
    for (var i = 0; i < ads.length; i++) {
      var ad = ads[i];
      if (!ad || ad.enabled === false) continue;
      if (!ad.image) continue;
      if (!slotOk(ad, slotId)) continue;
      if (!genreOk(ad)) continue;
      if (!inWindow(ad, t)) continue;
      out.push(ad);
    }
    out.sort(function (a, b) { return (b.weight || 1) - (a.weight || 1); });
    return out;
  }
  function imageOf(ad) {
    var rec = ad && state.images[ad.id];
    return rec && rec.ok ? rec.el : null;
  }
  function preload(ad) {
    if (state.images[ad.id]) return;
    var rec = { el: null, ok: false, err: '' };
    state.images[ad.id] = rec;
    try {
      var im = new global.Image();
      rec.el = im;
      im.onload = function () { rec.ok = true; };
      im.onerror = function () { rec.ok = false; rec.err = 'load'; };
      im.decoding = 'async';
      im.src = resolveUrl(ad.image, state.base);
    } catch (e) {
      rec.err = String(e && e.message || e);
    }
  }

  /* ---------- 그리기: 표기 규칙 ---------- */
  var TAG_MIN_W = 46, TAG_MIN_H = 14;
  function tagMetrics(w, h) {
    var th = Math.max(9, Math.min(15, Math.round(h * 0.26)));
    return { th: th, tw: Math.round(th * 1.62), pad: Math.max(2, Math.round(th * 0.16)) };
  }
  function canTag(w, h) { return w >= TAG_MIN_W && h >= TAG_MIN_H; }
  function drawTag(ctx, x, y, w, h, opts) {
    var m = tagMetrics(w, h);
    var bx = x + m.pad, by = y + m.pad;
    var prevA = ctx.globalAlpha, prevFill = ctx.fillStyle;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (opts && opts.tagAlpha != null ? opts.tagAlpha : 1));
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillRect(bx, by, m.tw, m.th);
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, m.tw - 1, m.th - 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + Math.round(m.th * 0.66) + 'px system-ui,-apple-system,"Noto Sans KR",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AD', bx + m.tw / 2, by + m.th / 2 + 0.5);
    ctx.restore();
    ctx.globalAlpha = prevA;
    ctx.fillStyle = prevFill;
  }

  /* ---------- 공개 API ---------- */
  var AdBoard = {
    version: VERSION,

    /* ads.json 을 읽고 슬롯에 쓸 이미지를 미리 받아 둔다.
       opts: { url, base, genres:[], slots:[], rotationSec }
       → Promise<boolean> (광고를 쓸 수 있으면 true) */
    init: function (opts) {
      opts = opts || {};
      state.genres = opts.genres || [];
      state.slotsWanted = opts.slots || [];
      state.base = opts.base != null ? opts.base : selfBase();
      if (opts.rotationSec) state.rotationSec = opts.rotationSec;

      if (qaOff() || opts.enabled === false) {
        state.disabled = true;
        warnFallback('?ads=off');
        return Promise.resolve(false);
      }
      if (state.ready) {
        // 이미 읽었으면 새로 요청한 슬롯의 이미지만 더 받는다
        var more = {};
        for (var s0 = 0; s0 < state.slotsWanted.length; s0++) {
          var l0 = eligible(state.slotsWanted[s0]);
          for (var k0 = 0; k0 < l0.length; k0++) {
            var ad0 = l0[k0];
            if (!state.images[ad0.id]) { more[ad0.id] = 1; preload(ad0); }
          }
        }
        return waitImages(more, 1500).then(function () { return state.ads.length > 0; });
      }

      var url = opts.url ? resolveUrl(opts.url, state.base) : (state.base + 'ads.json');
      if (!global.fetch) {
        state.failed = true; state.error = 'fetch-unsupported';
        warnFallback('fetch 미지원');
        return Promise.resolve(false);
      }
      return global.fetch(url, { cache: 'no-cache' })
        .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
        .then(function (cfg) {
          var ads = (cfg && (cfg.ads || cfg.creatives)) || [];
          state.ads = [];
          for (var i = 0; i < ads.length; i++) {
            var ad = ads[i];
            if (!ad || !ad.id || !ad.image) continue;
            state.ads.push(ad);
          }
          if (cfg && cfg.defaults && cfg.defaults.rotationSec) state.rotationSec = cfg.defaults.rotationSec;
          state.ready = true;
          // 슬롯에 해당할 수 있는 이미지만 미리 받는다
          var seen = {};
          for (var s = 0; s < state.slotsWanted.length; s++) {
            var list = eligible(state.slotsWanted[s]);
            for (var k = 0; k < list.length; k++) {
              if (!seen[list[k].id]) { seen[list[k].id] = 1; preload(list[k]); }
            }
          }
          return waitImages(seen, 2500);
        })
        .then(function (n) {
          state.loadedAt = nowMs();
          if (!n) warnFallback('쓸 수 있는 광고 없음');
          return n > 0;
        })
        .catch(function (e) {
          state.failed = true;
          state.error = String((e && e.message) || e);
          warnFallback('데이터 없음: ' + state.error);
          return false;
        });
    },

    /* 슬롯에 맞는 광고 하나. 없으면 null.
       opts.variant 를 주면 회전 상태를 건드리지 않고 그 번호로 고른다(여러 판이 서로 다른 광고를 달 때). */
    pick: function (slotId, opts) {
      opts = opts || {};
      if (state.disabled || state.failed) return null;
      var list = eligible(slotId);
      if (!list.length) return null;
      if (opts.variant != null) return list[Math.abs(opts.variant | 0) % list.length];
      var r = rot[slotId];
      var t = nowMs();
      if (!r) { r = rot[slotId] = { idx: 0, at: t }; }
      else if (t - r.at >= state.rotationSec * 1000) {
        r.idx = (r.idx + 1) % list.length;
        r.at = t;
      }
      if (r.idx >= list.length) r.idx = 0;
      return list[r.idx];
    },

    /* 광고 이미지를 사각형에 꽉 차게(잘라서) 그린다. 그렸으면 true.
       opts: {alpha=1, tag=true, frame:'#25e7ff', radius, cover=true, tagAlpha=1} */
    draw: function (ctx, ad, x, y, w, h, opts) {
      opts = opts || {};
      if (!ctx || !ad) return false;
      if (w < 2 || h < 2) return false;
      var showTag = opts.tag !== false;
      if (showTag && !canTag(w, h)) return false;     // 표기를 넣을 수 없으면 광고를 걸지 않는다
      var img = imageOf(ad);
      if (!img) return false;

      var iw = img.naturalWidth || img.width || 1;
      var ih = img.naturalHeight || img.height || 1;
      var sx = 0, sy = 0, sw = iw, sh = ih;
      if (opts.cover !== false) {
        var ta = w / h, ia = iw / ih;
        if (ia > ta) { sw = ih * ta; sx = (iw - sw) / 2; }
        else if (ia < ta) { sh = iw / ta; sy = (ih - sh) / 2; }
      }
      var prevA = ctx.globalAlpha;
      ctx.save();
      if (opts.radius) {
        var r = Math.min(opts.radius, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.clip();
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, prevA * (opts.alpha == null ? 1 : opts.alpha)));
      try { ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h); } catch (e) { ctx.restore(); return false; }
      ctx.restore();
      ctx.globalAlpha = prevA;

      if (opts.frame) {
        ctx.save();
        ctx.strokeStyle = opts.frame;
        ctx.lineWidth = Math.max(1, Math.round(h * 0.02));
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        ctx.restore();
      }
      if (showTag) drawTag(ctx, x, y, w, h, opts);
      return true;
    },

    /* 타이틀·결과 화면처럼 게임 조작이 없는 자리에 붙이는 클릭 가능한 광고 띠.
       광고가 없거나 link 가 없으면 null 을 돌려주고 아무것도 붙이지 않는다. */
    mountStrip: function (container, slotId, opts) {
      opts = opts || {};
      if (!container) return null;
      var ad = opts.ad || this.pick(slotId);
      if (!ad) return null;
      var doc = container.ownerDocument || global.document;
      var link = opts.link === false ? '' : (ad.link || '');
      var el = doc.createElement(link ? 'a' : 'div');
      el.className = 'adboard-strip';
      if (link) {
        el.href = link;
        el.target = '_blank';
        el.rel = 'noopener noreferrer sponsored';
        // 게임 화면의 클릭 핸들러로 이벤트가 새지 않게
        el.addEventListener('click', function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); });
      }
      el.setAttribute('aria-label', '광고: ' + (ad.title || ad.id) + (link ? ' (새 창)' : ''));
      el.setAttribute('data-ad-id', ad.id);
      el.style.cssText = [
        'display:block', 'position:relative', 'width:100%',
        'max-width:' + (opts.maxWidth || 420) + 'px',
        'margin:' + (opts.margin || '8px auto 0'),
        'border-radius:8px', 'overflow:hidden', 'line-height:0',
        'text-decoration:none', 'background:#05040c',
        'border:1px solid ' + (opts.border || 'rgba(255,255,255,.18)'),
        'box-shadow:0 4px 18px rgba(0,0,0,.45)'
      ].join(';') + ';';
      var im = doc.createElement('img');
      im.src = resolveUrl(ad.image, state.base);
      im.alt = '광고: ' + (ad.title || ad.id);
      im.width = ad.w || 512;
      im.height = ad.h || 128;
      im.style.cssText = 'display:block;width:100%;height:auto;image-rendering:pixelated;';
      el.appendChild(im);
      var badge = doc.createElement('span');
      badge.textContent = 'AD';
      badge.style.cssText = [
        'position:absolute', 'left:4px', 'top:4px',
        'font:700 9px/1 system-ui,-apple-system,"Noto Sans KR",sans-serif',
        'letter-spacing:.5px', 'padding:2px 4px', 'border-radius:3px',
        'background:rgba(0,0,0,.62)', 'color:#fff',
        'border:1px solid rgba(255,255,255,.3)'
      ].join(';') + ';';
      el.appendChild(badge);
      container.appendChild(el);
      return el;
    },

    /* 캔버스 게임의 타이틀 화면 위에 겹치는 광고 띠(DOM).
       host 는 게임 프레임 요소(position 이 static 이면 relative 로 보정).
       광고가 없으면 null 을 돌려주고 아무것도 붙이지 않는다.
       반환: {el, strip, show(), hide(), remove()} — 게임은 화면 전환 때 show/hide 만 부른다. */
    mountOverlay: function (host, slotId, opts) {
      opts = opts || {};
      if (!host) return null;
      var doc = host.ownerDocument || global.document;
      if (!doc) return null;
      try {
        var cs = global.getComputedStyle ? global.getComputedStyle(host) : null;
        if (cs && cs.position === 'static') host.style.position = 'relative';
      } catch (e) {}
      var maxW = opts.maxWidth || 360;
      var wrap = doc.createElement('div');
      wrap.className = 'adboard-overlay';
      wrap.style.cssText = [
        'position:absolute', 'left:0', 'right:0',
        'bottom:' + (opts.bottom || '10px'),
        'display:flex', 'justify-content:center',
        'pointer-events:none', 'z-index:6'
      ].join(';') + ';';
      var strip = this.mountStrip(wrap, slotId, {
        ad: opts.ad, link: opts.link, maxWidth: maxW,
        margin: '0 8px', border: opts.border
      });
      if (!strip) return null;
      strip.style.pointerEvents = 'auto';
      try {
        var hw = host.getBoundingClientRect ? host.getBoundingClientRect().width : 0;
        if (hw) strip.style.maxWidth = Math.min(maxW, Math.max(160, hw - 16)) + 'px';
      } catch (e) {}
      host.appendChild(wrap);
      return {
        el: wrap,
        strip: strip,
        show: function () { wrap.style.display = 'flex'; },
        hide: function () { wrap.style.display = 'none'; },
        remove: function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
      };
    },

    /* 상태 점검용 */
    info: function () {
      var loaded = 0, ids = [];
      for (var id in state.images) if (state.images[id].ok) { loaded++; ids.push(id); }
      return {
        version: VERSION, ready: state.ready, disabled: state.disabled,
        failed: state.failed, error: state.error, ads: state.ads.length,
        imagesLoaded: loaded, loadedIds: ids,
        genres: state.genres.slice(), slots: state.slotsWanted.slice(),
        rotationSec: state.rotationSec
      };
    }
  };

  function waitImages(seen, maxMs) {
    var ids = [];
    for (var k in seen) ids.push(k);
    if (!ids.length) return Promise.resolve(0);
    var t0 = nowMs();
    return new Promise(function (resolve) {
      function check() {
        var ok = 0;
        for (var i = 0; i < ids.length; i++) {
          var rec = state.images[ids[i]];
          if (rec && (rec.ok || rec.err)) ok++;
        }
        if (ok >= ids.length || nowMs() - t0 > maxMs) {
          var good = 0;
          for (var j = 0; j < ids.length; j++) if (state.images[ids[j]] && state.images[ids[j]].ok) good++;
          resolve(good);
          return;
        }
        global.setTimeout(check, 40);
      }
      check();
    });
  }

  global.AdBoard = AdBoard;
})(typeof window !== 'undefined' ? window : this);
