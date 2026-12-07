/* 심야 풍경 라운지 — 창문 씬 동작
   · canvas 시폰 커튼(바람·닫힘/열림) · 지역 전환 · 테마 3종 · BGM · 포춘쿠키 */
(function () {
  'use strict';

  /* ---------------------------------- 데이터 ---------------------------------- */
  var SPOTS = [
    { name: '남산·한강', id: 'ZI65qc2i0VI' },
    { name: '호미곶', id: 'r06QHbh05qM' },
    { name: '간절곶', id: 'W2KibFe2YmU' },
    { name: '성산일출봉', id: 'JQQHqgUcjrY' },
    { name: '독도', id: 'Bv-6qBEHc4w' },
    { name: '강문해변', id: 'YdIEGiAV9hU' },
    { name: '고성 해변', id: 'kMlbgbUh0s4' },
    { name: '해운대', id: 'aO1fpvSgUdc' },
    { name: '광안리', id: 'GZ8MwCX_n14' },
    { name: '광안대교', id: 'm_EmGDe_P84' },
    { name: '북한산', id: 'aFUG_0u8rgs' },
    { name: '울산바위', id: '4z3wtmlxxh0' },
    { name: '경복궁', id: 'IcTMxC_k57A' },
    { name: '전국 LIVE', id: '2Tf-vhhl64E', backup: true },
    { name: '세계 LIVE', id: 'P-STvpyu1yA', backup: true }
  ];

  var FORTUNES = [
    '미뤄 둔 시작 하나가 생각보다 잘 풀리는 해입니다.',
    '낯선 길로 한 번 돌아가 보세요. 그 길에 좋은 사람이 있습니다.',
    '작은 습관 하나가 2027년의 운을 바꿉니다. 물 한 잔부터.',
    '기다리던 소식은 2월쯤, 생각보다 따뜻한 얼굴로 옵니다.',
    '올해는 덜어내는 운입니다. 비우면 들어옵니다.',
    '용감한 척하지 않아도 됩니다. 조용한 결심이 더 오래갑니다.',
    '새해 첫 여행지에서 오래 기억할 장면을 만납니다.',
    '돈보다 사람을 먼저 웃게 하는 선택이 결국 이득이 됩니다.',
    '미룬 인사 하나가 2027년의 문을 열어 줍니다.',
    '지금 만드는 것이 1년 뒤의 간판이 됩니다. 손 놓지 마세요.',
    '새벽이 잘 맞는 해입니다. 일찍 시작한 일이 크게 됩니다.',
    '운은 재미로, 결심은 진짜로. 올해도 그렇게 갑시다.'
  ];

  /* ---------------------------------- 요소 ---------------------------------- */
  var $ = function (s) { return document.querySelector(s); };
  var el = {
    body: document.body,
    live: $('#live'),
    poster: $('#poster'),
    canvas: $('#curtains'),
    places: $('#places'),
    bgm: $('#bgm'),
    music: $('#objMusic'),
    fortune: $('#objFortune'),
    modal: $('#modal'),
    fMsg: $('#fMsg'),
    fClose: $('#fClose'),
    toast: $('#toast'),
    themes: Array.prototype.slice.call(document.querySelectorAll('.theme-btn'))
  };

  var current = SPOTS[0];
  var switching = false;
  var queued = null;

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { /* 저장이 막힌 브라우저 */ }
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------------------------------- 커튼 캔버스 ---------------------------------- */
  var ctx = el.canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var closeAmt = 1;          // 0 = 활짝, 1 = 닫힘
  var tween = null;

  var CURTAIN_TINT = {
    room: { light: '255,250,240', shade: '58,44,32' },
    office: { light: '246,251,255', shade: '30,38,48' },
    cabin: { light: '255,240,212', shade: '52,32,16' }
  };
  var tint = CURTAIN_TINT.room;

  function fit() {
    var r = el.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    el.canvas.width = Math.round(W * dpr);
    el.canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(el.canvas);
  window.addEventListener('resize', fit);

  function drawPanel(side, panelW, t) {
    // side: 1 = 왼쪽 커튼, -1 = 오른쪽 커튼. 창틀에서 천이 안쪽으로 드리워집니다.
    var gust = reduce ? 0.4 : (0.75 + 0.3 * Math.sin(t * 0.42) + 0.18 * Math.sin(t * 1.2));
    var solid = Math.pow(closeAmt, 1.8);
    var boost = 1 + 2.2 * solid;
    var hemY = H * 1.005;
    var outer = side > 0 ? 0 : W;

    function edgeX(u, yy) {
      var phase = u * Math.PI * 6.6 + (side < 0 ? 1.1 : 0);
      var sway = (Math.sin(t * 1.45 + phase * 0.9 + yy * 0.7) * 30 + Math.sin(t * 0.63 + phase * 1.7 + yy * 0.3) * 14) *
                 (0.35 + 0.65 * u) * gust * (0.1 + 0.9 * yy);
      return side > 0 ? u * panelW + sway : W - u * panelW - sway;
    }

    // 천의 윤곽 (창틀 쪽 고정 · 안쪽 자락은 바람에 흔들림)
    ctx.beginPath();
    ctx.moveTo(outer, 0);
    for (var k = 0; k <= 14; k++) ctx.lineTo(edgeX(1, k / 14), (k / 14) * hemY);
    ctx.lineTo(outer, hemY);
    ctx.closePath();

    // 닫힐 때는 천이 창을 가리도록 바탕을 채웁니다
    if (solid > 0.02) {
      ctx.fillStyle = 'rgba(' + tint.light + ',' + Math.min(0.94, 0.86 * solid).toFixed(3) + ')';
      ctx.fill();
    }

    // 1) 주름 — 천 폭을 따라 부드럽게 이어지는 밝고 어두운 결
    var gx0 = outer, gx1 = edgeX(1, 0);
    var lit = ctx.createLinearGradient(gx0, 0, gx1, 0);
    var shade = ctx.createLinearGradient(gx0, 0, gx1, 0);
    var STEPS = 40;
    var base = 0.5 + 0.5 * Math.sin(t * 0.5);
    for (var i = 0; i <= STEPS; i++) {
      var u = i / STEPS;
      var s1 = 0.5 + 0.5 * Math.sin(u * Math.PI * 5.4 + t * 0.85 + (side < 0 ? 1.5 : 0) + base);
      var s2 = 0.5 + 0.5 * Math.sin(u * Math.PI * 5.4 + t * 0.85 + (side < 0 ? 1.5 : 0) + Math.PI + base);
      var a1 = Math.min(0.95, (0.08 + 0.14 * s1) * boost);
      var a2 = Math.min(0.85, (0.03 + 0.2 * s2) * boost * (1 - 0.3 * solid));
      lit.addColorStop(u, 'rgba(' + tint.light + ',' + a1.toFixed(3) + ')');
      shade.addColorStop(u, 'rgba(' + tint.shade + ',' + a2.toFixed(3) + ')');
    }
    ctx.fillStyle = lit;
    ctx.fill();
    ctx.fillStyle = shade;
    ctx.fill();

    // 2) 천 끝단이 아래로 갈수록 무거워지는 그늘
    var vg = ctx.createLinearGradient(0, 0, 0, hemY);
    vg.addColorStop(0, 'rgba(' + tint.light + ',0)');
    vg.addColorStop(0.72, 'rgba(' + tint.light + ',0)');
    vg.addColorStop(1, 'rgba(' + tint.shade + ',' + Math.min(0.35, 0.1 * boost).toFixed(3) + ')');
    ctx.fillStyle = vg;
    ctx.fill();

    // 3) 안쪽 자락의 빛과 그림자
    ctx.beginPath();
    for (var k3 = 0; k3 <= 14; k3++) {
      var yy3 = k3 / 14;
      var ex = edgeX(1, yy3);
      if (k3 === 0) ctx.moveTo(ex, yy3 * hemY); else ctx.lineTo(ex, yy3 * hemY);
    }
    ctx.strokeStyle = 'rgba(' + tint.light + ',' + Math.min(0.9, 0.28 * boost).toFixed(3) + ')';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(' + tint.shade + ',' + (0.14 * (1 - 0.4 * closeAmt)).toFixed(3) + ')';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 4) 창틀 쪽 그늘
    ctx.fillStyle = 'rgba(' + tint.shade + ',' + (0.1 * (1 - 0.5 * closeAmt)).toFixed(3) + ')';
    ctx.fillRect(side > 0 ? 0 : W - 8, 0, 8, H);
  }

  function draw(t) {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    var openW = W * 0.235;
    var shutW = W * 0.56;
    var panelW = openW + (shutW - openW) * closeAmt;
    drawPanel(1, panelW, t);
    drawPanel(-1, panelW, t);
  }

  function tweenTo(to, dur) {
    return new Promise(function (res) {
      tween = { from: closeAmt, to: to, t0: performance.now(), dur: dur, res: res };
    });
  }

  var last = 0;
  function step(now) {
    if (tween) {
      var k = Math.min(1, (now - tween.t0) / tween.dur);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      closeAmt = tween.from + (tween.to - tween.from) * e;
      if (k >= 1) {
        var r = tween.res;
        tween = null;
        r();
      }
    }
    if (!document.hidden && now - last > 15) {
      draw(now / 1000);
      el.canvas.dataset.close = closeAmt.toFixed(3);
      last = now;
    }
    requestAnimationFrame(step);
  }

  /* ---------------------------------- 라이브 화면 ---------------------------------- */
  function embedUrl(id) {
    var url = 'https://www.youtube.com/embed/' + id +
      '?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&loop=1&playlist=' + id;
    if (location.protocol === 'https:') url += '&origin=' + encodeURIComponent(location.origin);
    return url;
  }

  function setStream(spot) {
    current = spot;
    showPoster();
    el.poster.src = 'thumbs/' + spot.id + '.jpg';
    el.live.src = embedUrl(spot.id);
    el.live.dataset.id = spot.id;
    document.title = '심야 풍경 라운지 — ' + spot.name;
    renderPlaces();
  }

  function showPoster() { el.poster.classList.remove('gone'); }
  function hidePoster() { el.poster.classList.add('gone'); }

  // 유튜브가 실제로 재생을 시작하면 마지막 장면(포스터)을 걷어 냅니다.
  // 재생이 막힌 곳에서는 포스터가 그대로 남아 창밖 풍경처럼 보입니다.
  function pingPlayer() {
    try {
      el.live.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'live' }), '*');
    } catch (err) { /* iframe 준비 전 */ }
  }
  el.live.addEventListener('load', function () {
    setTimeout(pingPlayer, 250);
    setTimeout(pingPlayer, 1400);
    setTimeout(pingPlayer, 3200);
  });
  window.addEventListener('message', function (e) {
    if (!e.origin || e.origin.indexOf('youtube.com') < 0) return;
    var d = e.data;
    if (typeof d === 'string') {
      try { d = JSON.parse(d); } catch (err) { return; }
    }
    var info = d && d.info;
    if (info && (info.playerState === 1 || info.playerState === 3)) hidePoster();
    if (d && d.event === 'onStateChange' && (d.info === 1 || d.info === 3)) hidePoster();
  });
  // 창을 한 번 누르면(재생 의도) 포스터를 걷어 플레이어가 드러나게 합니다.
  document.querySelector('.glass').addEventListener('click', function () {
    if (!el.poster.classList.contains('gone')) setTimeout(hidePoster, 900);
  });

  function liveCommand(func) {
    try {
      el.live.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: [] }), '*');
    } catch (e) { /* iframe이 아직 없을 때 */ }
  }

  async function choose(spot) {
    if (spot.id === current.id) return;
    if (switching) { queued = spot; return; }
    switching = true;

    await tweenTo(1, 900);           // 커튼이 사르르 닫히고
    setStream(spot);                 // 창밖이 바뀌고
    await sleep(900);
    await tweenTo(0, 1250);          // 바람에 젖혀지듯 열립니다
    switching = false;

    if (queued && queued.id !== current.id) {
      var next = queued;
      queued = null;
      choose(next);
    } else {
      queued = null;
    }
  }

  /* ---------------------------------- 지역 글자 ---------------------------------- */
  function renderPlaces() {
    if (!el.places.childElementCount) {
      SPOTS.forEach(function (s) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'place' + (s.backup ? ' backup' : '');
        b.textContent = s.name;
        b.dataset.id = s.id;
        b.addEventListener('click', function () { choose(s); });
        el.places.appendChild(b);
      });
    }
    Array.prototype.forEach.call(el.places.children, function (b) {
      var on = b.dataset.id === current.id;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }

  /* ---------------------------------- 테마 ---------------------------------- */
  var THEMES = ['room', 'office', 'cabin'];
  function setTheme(name, save) {
    if (THEMES.indexOf(name) < 0) return;
    THEMES.forEach(function (x) { el.body.classList.toggle('theme-' + x, x === name); });
    el.themes.forEach(function (b) {
      var on = b.dataset.theme === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    tint = CURTAIN_TINT[name] || CURTAIN_TINT.room;
    if (save) store('sunrise-view-theme', name);
  }
  el.themes.forEach(function (b) {
    b.addEventListener('click', function () { setTheme(b.dataset.theme, true); });
  });

  /* ---------------------------------- BGM ---------------------------------- */
  function setMusic(on) {
    el.music.classList.toggle('playing', on);
    el.music.setAttribute('aria-pressed', String(on));
    el.music.setAttribute('aria-label', on ? '카페 힐링 음악 끄기' : '카페 힐링 음악 켜기');
    liveCommand(on ? 'mute' : 'unMute');   // BGM을 끄면 창밖 현장 소리
  }
  el.music.addEventListener('click', function () {
    if (el.bgm.paused) {
      el.bgm.volume = 0.55;
      var p = el.bgm.play();
      if (p && p.then) {
        p.then(function () { setMusic(true); })
         .catch(function () { toast('음악을 켜지 못했어요. 한 번 더 눌러 주세요.'); });
      } else {
        setMusic(true);
      }
    } else {
      el.bgm.pause();
      setMusic(false);
    }
  });

  /* ---------------------------------- 포춘쿠키 ---------------------------------- */
  var lastFortune = -1;
  function openFortune() {
    var i = Math.floor(Math.random() * FORTUNES.length);
    if (i === lastFortune) i = (i + 1) % FORTUNES.length;
    lastFortune = i;
    el.fMsg.textContent = '“' + FORTUNES[i] + '”';
    el.modal.hidden = false;
    el.body.classList.add('locked');
    requestAnimationFrame(function () { el.modal.classList.add('open'); });
    el.fClose.focus({ preventScroll: true });
  }
  function closeFortune() {
    el.modal.classList.remove('open');
    el.body.classList.remove('locked');
    setTimeout(function () { el.modal.hidden = true; }, 380);
    el.fortune.focus({ preventScroll: true });
  }
  el.fortune.addEventListener('click', openFortune);
  el.fClose.addEventListener('click', closeFortune);
  el.modal.addEventListener('click', function (e) {
    if (e.target.hasAttribute('data-close')) closeFortune();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !el.modal.hidden) closeFortune();
  });

  /* ---------------------------------- 토스트 ---------------------------------- */
  var toastTimer = null;
  function toast(msg, ms) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 4200);
  }

  /* ---------------------------------- 시작 ---------------------------------- */
  fit();
  setTheme(store('sunrise-view-theme') || 'room', false);
  setStream(SPOTS[0]);
  closeAmt = 1;
  requestAnimationFrame(step);
  setTimeout(function () { tweenTo(0, 2100); }, 260);   // 첫 진입: 커튼이 열리며 창밖이 보임

  if (!store('sunrise-view-seen')) {
    setTimeout(function () { toast('지역 이름을 누르면 커튼이 열리며 그곳 풍경이 보여요'); }, 2600);
    store('sunrise-view-seen', '1');
  }
})();
