'use strict';
/* =====================================================================
   오름 서바이버 — 렌더링 (필드 / 전환 / 보스전 / HUD)
   ===================================================================== */
(function () {
  const C = window.OSD.CFG, STAGES = window.OSD.STAGES, HEROES = window.OSD.HEROES,
    UNIQ = window.OSD.UNIQ, SUBS = window.OSD.SUBS, PASC = window.OSD.PASC, ARCH = window.OSD.ARCH,
    ADS = window.OSD.ADS;
  const SPR = window.OSS;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const fmt = t => { t = Math.max(0, Math.floor(t)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const I18N = window.OSI18N;
  const T = (k, v, d) => I18N.t(k, v, d);

  /* ---------- 번개 · 전격 공용 그리기 ----------
     낙뢰는 프레임마다 꺾임이 흔들려야 '번개'처럼 보인다. 매 프레임 새 난수를 쓰므로
     같은 줄기가 두 번 그려지지 않고 다단 플래시처럼 깜빡인다. */
  function boltPts(x0, y0, x1, y1, jit, segs) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const k = i / segs, edge = i === 0 || i === segs;
      pts.push([lerp(x0, x1, k) + (edge ? 0 : rnd(-jit, jit)), lerp(y0, y1, k) + (edge ? 0 : rnd(-jit * .3, jit * .3))]);
    }
    return pts;
  }
  function strokePts(c, pts) {
    c.beginPath();
    for (let i = 0; i < pts.length; i++) i ? c.lineTo(pts[i][0], pts[i][1]) : c.moveTo(pts[i][0], pts[i][1]);
    c.stroke();
  }
  /* 세로 낙뢰 한 줄기 — 바깥 광채 → 네온 시안 → 흰 코어, 갈라지는 지선 2~3개 */
  function drawBolt(c, x0, y0, x1, y1, opt) {
    opt = opt || {};
    const al = clamp(opt.alpha === undefined ? 1 : opt.alpha, 0, 1);
    if (al <= .02) return;
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const jit = opt.jitter || Math.max(5, len * .05);
    const segs = opt.segs || Math.max(6, Math.min(14, Math.round(len / 44)));
    const main = boltPts(x0, y0, x1, y1, jit, segs);
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 번개는 빛이다 — 글로우는 'lighter'로 더해 밝히고, 코어는 흰색으로 또렷하게 */
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = `rgba(150,205,255,${.30 * al})`; c.lineWidth = opt.glow || 18; strokePts(c, main);
    c.strokeStyle = `rgba(185,165,255,${.34 * al})`; c.lineWidth = (opt.glow || 18) * .58; strokePts(c, main);
    c.strokeStyle = `rgba(115,240,255,${.80 * al})`; c.lineWidth = opt.mid || 7; strokePts(c, main);
    c.globalCompositeOperation = 'source-over';
    /* 코어는 플래시와 무관하게 거의 흰색을 유지해 '번개'로 읽히게 한다 */
    c.strokeStyle = `rgba(255,255,250,${Math.min(1, .5 + .5 * al)})`; c.lineWidth = opt.core || 3.8; strokePts(c, main);
    c.strokeStyle = `rgba(255,255,255,${Math.min(1, .3 + .4 * al)})`; c.lineWidth = Math.max(1.6, (opt.core || 3.8) * .42); strokePts(c, main);
    const br = opt.branch === undefined ? 3 : opt.branch;
    for (let b = 0; b < br; b++) {
      const i = 1 + Math.floor(Math.random() * Math.max(1, segs - 2));
      const p = main[i], q = main[Math.min(segs, i + 1)] || p;
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + (Math.random() < .5 ? -1 : 1) * rnd(.45, 1.1);
      const bl = rnd(len * .14, len * .32);
      const bp = boltPts(p[0], p[1], p[0] + Math.cos(ang) * bl, p[1] + Math.sin(ang) * bl, Math.max(3, jit * .55), 3);
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = `rgba(165,225,255,${.50 * al})`; c.lineWidth = (opt.mid || 8) * .62; strokePts(c, bp);
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = `rgba(255,255,255,${Math.min(1, .62 + .4 * al)})`; c.lineWidth = (opt.core || 3.8) * .52; strokePts(c, bp);
    }
    c.restore();
  }
  /* 해녀 작살 · 용왕 삼지창 — 뾰족한 창대(사각 원추) + 글로우 + 흰 촉 */
  function drawLance(c, x0, y0, x1, y1, al, w) {
    al = clamp(al, 0, 1); if (al <= .02) return;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
    const w0 = Math.max(2, w * .5), w1 = Math.max(1, w * .12);
    const quad = (k) => {
      c.beginPath();
      c.moveTo(x0 + nx * w0 * k, y0 + ny * w0 * k);
      c.lineTo(x1 + nx * w1 * k, y1 + ny * w1 * k);
      c.lineTo(x1 - nx * w1 * k, y1 - ny * w1 * k);
      c.lineTo(x0 - nx * w0 * k, y0 - ny * w0 * k);
      c.closePath();
    };
    c.save(); c.lineJoin = 'round';
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = `rgba(110,200,255,${.16 * al})`; quad(1.75); c.fill();
    c.fillStyle = `rgba(150,232,255,${.30 * al})`; quad(1.28); c.fill();
    c.globalCompositeOperation = 'source-over';
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(126,214,250,${.60 * al})`);
    g.addColorStop(.65, `rgba(196,246,255,${.90 * al})`);
    g.addColorStop(1, `rgba(255,255,255,${al})`);
    c.fillStyle = g; quad(1); c.fill();
    c.strokeStyle = `rgba(255,255,255,${.95 * al})`; c.lineWidth = Math.max(1.5, w * .17);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    /* 촉 — 뾰족한 삼각형 */
    const tipL = Math.max(10, w * .9);
    c.fillStyle = `rgba(255,255,255,${al})`;
    c.beginPath();
    c.moveTo(x1 + Math.cos(ang) * tipL, y1 + Math.sin(ang) * tipL);
    c.lineTo(x1 - nx * w1 * 1.6, y1 - ny * w1 * 1.6);
    c.lineTo(x1 + nx * w1 * 1.6, y1 + ny * w1 * 1.6);
    c.closePath(); c.fill();
    c.restore();
  }
  /* 착탄 지점 방사형 전기 스파크 + 바닥 링 */
  function boltSparks(c, x, y, k, al) {
    al = clamp(al, 0, 1); if (al <= .02) return;
    c.save(); c.lineCap = 'round';
    const n = 10 + Math.floor(k * 6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd(-.22, .22);
      const ln = (14 + k * 44) * rnd(.55, 1.2);
      c.strokeStyle = `rgba(${205 + Math.floor(Math.random() * 50)},246,255,${(.5 + .4 * Math.random()) * al})`;
      c.lineWidth = rnd(1.4, 3.4);
      c.beginPath(); c.moveTo(x, y);
      const mx = x + Math.cos(a) * ln * .55 + rnd(-4, 4), my = y + Math.sin(a) * ln * .28;
      c.lineTo(mx, my); c.lineTo(x + Math.cos(a) * ln, y + Math.sin(a) * ln * .5); c.stroke();
    }
    c.strokeStyle = `rgba(160,240,255,${.55 * al})`; c.lineWidth = 3.4;
    c.beginPath(); c.ellipse(x, y, 16 + k * 30, 6 + k * 10, 0, 0, TAU); c.stroke();
    c.strokeStyle = `rgba(255,255,255,${.75 * al})`; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(x, y, 16 + k * 30, 6 + k * 10, 0, 0, TAU); c.stroke();
    c.restore();
  }
  /* 현무암 돌멩이 — 회전하는 다각형 + 면 갈라짐 + 초승달 하이라이트 */
  function drawBasalt(c, x, y, r, rot, alpha) {
    c.save(); c.globalAlpha = clamp(alpha === undefined ? 1 : alpha, 0, 1);
    c.translate(x, y); c.rotate(rot);
    const P = [[1, 0], [.56, .74], [-.28, .96], [-.96, .30], [-.76, -.52], [-.08, -.94], [.74, -.60]];
    const path = () => {
      c.beginPath();
      for (let i = 0; i < P.length; i++) { const px = P[i][0] * r, py = P[i][1] * r * .88; i ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.closePath();
    };
    path();
    c.fillStyle = '#6d6253'; c.fill();
    /* 아래쪽을 어둡게 해 입체감 */
    c.save(); path(); c.clip();
    c.fillStyle = 'rgba(30,24,18,.42)'; c.fillRect(-r, r * .12, r * 2, r);
    c.restore();
    path();
    c.strokeStyle = 'rgba(24,19,14,.95)'; c.lineWidth = Math.max(1.6, r * .15); c.stroke();
    /* 면 갈라짐 */
    c.strokeStyle = 'rgba(34,28,22,.55)'; c.lineWidth = Math.max(1, r * .09);
    c.beginPath(); c.moveTo(-r * .55, -r * .12); c.lineTo(r * .12, r * .22); c.lineTo(r * .52, r * .10); c.stroke();
    /* 초승달 하이라이트 + 윗면 림라이트 */
    c.fillStyle = 'rgba(240,229,201,.9)';
    c.beginPath(); c.ellipse(-r * .30, -r * .34, r * .27, r * .14, -.62, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,250,236,.78)'; c.lineWidth = Math.max(1.2, r * .12);
    c.beginPath(); c.arc(0, 0, r * .93, -2.62, -1.02); c.stroke();
    c.restore();
  }

  /* 스테이지 색감 — 실제 픽셀 배경 위에 곱하기/덧씌우기로 5곳 분위기를 나눈다 */
  const FIELD_TINT = {
    saebyeol: 'rgba(255,164,84,.16)', sara: 'rgba(88,176,168,.17)', songak: 'rgba(70,132,206,.17)',
    biyang: 'rgba(255,88,40,.19)', muljang: 'rgba(56,178,178,.16)'
  };
  const FIELD_ATM = {
    saebyeol: 'rgba(255,196,120,.05)', sara: 'rgba(120,200,190,.05)', songak: 'rgba(80,150,210,.04)',
    biyang: 'rgba(255,120,60,.05)', muljang: 'rgba(70,190,190,.04)'
  };
  const SIDE_TINT = { saebyeol: '#ffe2c4', sara: '#b6d8d2', songak: '#b6cbe6', biyang: '#ffc0ac', muljang: '#b0dddd' };
  const SIDE_HUE = { saebyeol: '#ffa860', sara: '#68c8bc', songak: '#5f8fd8', biyang: '#ff5a3a', muljang: '#4fd0d0' };
  const SIDE_ATM = {
    saebyeol: 'rgba(255,150,70,.22)', sara: 'rgba(90,190,180,.26)', songak: 'rgba(70,130,200,.24)',
    biyang: 'rgba(255,70,35,.24)', muljang: 'rgba(60,190,190,.26)'
  };

  let cv, ctx, off, offC;
  OS.bindCanvas = function () {
    cv = document.getElementById('cv'); ctx = cv.getContext('2d');
  };
  OS.getCanvas = () => cv;
  function ensureOff(w, h) { if (!off || off.width !== w || off.height !== h) { off = document.createElement('canvas'); off.width = w; off.height = h; offC = off.getContext('2d'); } }
  /* 화면 전체에 까는 그라데이션(비네트·안개)은 한 번만 그려 두고 drawImage 로 얹는다 */
  function overlayCanvas(key, w, h, paint) {
    if (!OS._ovc) OS._ovc = {};
    const k = key + '|' + w + 'x' + h;
    let cv2 = OS._ovc[k];
    if (!cv2) {
      cv2 = document.createElement('canvas');
      cv2.width = Math.max(1, Math.round(w)); cv2.height = Math.max(1, Math.round(h));
      paint(cv2.getContext('2d'), cv2.width, cv2.height);
      OS._ovc[k] = cv2;
    }
    return cv2;
  }

  /* 바위 실루엣 — 꼭짓점을 중점 곡선으로 이어 둥근 덩어리로 */
  function rockPath(c, r) {
    const pts = r.pts, n = pts.length;
    const mxa = (a, b) => (a[0] + b[0]) / 2, mya = (a, b) => (a[1] + b[1]) / 2;
    c.beginPath();
    c.moveTo(r.x + mxa(pts[n - 1], pts[0]), r.y + mya(pts[n - 1], pts[0]));
    for (let i = 0; i < n; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % n];
      c.quadraticCurveTo(r.x + p1[0], r.y + p1[1], r.x + mxa(p1, p2), r.y + mya(p1, p2));
    }
    c.closePath();
  }

  function shapePath(c, shape, x, y, r) {
    c.beginPath();
    if (shape === 'circle') c.arc(x, y, r, 0, TAU);
    else if (shape === 'tri') { c.moveTo(x, y - r * 1.1); c.lineTo(x + r, y + r * .8); c.lineTo(x - r, y + r * .8); c.closePath(); }
    else if (shape === 'square') c.rect(x - r * .85, y - r * .85, r * 1.7, r * 1.7);
    else if (shape === 'diamond') { c.moveTo(x, y - r * 1.15); c.lineTo(x + r * 1.05, y); c.lineTo(x, y + r * 1.15); c.lineTo(x - r * 1.05, y); c.closePath(); }
    else if (shape === 'hex') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - Math.PI / 2; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
    else if (shape === 'hex6') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
    else if (shape === 'star') { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rr = i % 2 ? r * .48 : r; i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }
  }

  /* ===================== 피격 판정 시각화 =====================
     판정 자체는 engine.js / boss.js 의 '눈사람 2원'(머리 원 + 몸통 원)이 맡는다.
       필드   : (p.x, p.y-21, r8) 머리 · (p.x, p.y-6, r7.5) 몸통
       보스전 : (p.x, p.y+90, r28) 머리 · (p.x, p.y+36, r36) 몸통   ← v1.5 2원 보정
     그 코어 링/중심점은 **평소 화면에 그리지 않는다** — 캐릭터 그림이 그대로 보이도록.
     화면에 남기는 것은 ① 피격 순간 연출 ② 무적 보호막 ③ 위험 예고(공격 범위)뿐이다.
     개발 검증용으로만 `?dbg=1`(또는 OS.dbgHit=1) 일 때 두 원을 그려 그림과 맞는지 본다. */
  const HURT_RGB = '255,86,86';     /* 피격 — 적색 */
  const SHELL_RGB = '200,255,255';  /* 무적 보호막 — 시안/백색 */
  const DEBUG_RGB = '80,255,190';   /* 디버그 오버레이 — 청록 */
  /* 디버그 오버레이 on/off — 기본은 꺼짐(유저 화면에는 아무 판정선도 보이지 않는다) */
  const dbgHit = () => !!(OS.dbgHit || /[?&]dbg=1/.test(location.search));

  /* 디버그 전용 — 눈사람 두 원을 그림 위에 얇게 리기 (평소엔 절대 그리지 않는다) */
  function hitRingsDebug(c, circles) {
    c.save();
    c.setLineDash([4, 3]); c.lineDashOffset = -performance.now() / 60;
    for (let i = 0; i < circles.length; i++) {
      const o = circles[i];
      c.strokeStyle = `rgba(${DEBUG_RGB},.95)`; c.lineWidth = 1.4;
      c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.stroke();
      c.fillStyle = `rgba(${DEBUG_RGB},.10)`;
      c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill();
      /* 중심 → 위/아래 경계 표시 */
      c.setLineDash([]);
      c.beginPath(); c.moveTo(o.x - 3, o.y); c.lineTo(o.x + 3, o.y);
      c.moveTo(o.x, o.y - 3); c.lineTo(o.x, o.y + 3); c.stroke();
      c.setLineDash([4, 3]);
    }
    c.restore();
  }

  /* 무적 보호막 — 시안/백색 맥동 링 + 회전 호 + 남은 시간 게이지 */
  function invulnShell(c, x, y, r, inv, max, dashed) {
    const ph = performance.now() / 1000, pul = .5 + .5 * Math.sin(ph * 9);
    c.save();
    c.strokeStyle = `rgba(${SHELL_RGB},${.42 + .38 * pul})`; c.lineWidth = 2.2 + pul * 1.6;
    c.beginPath(); c.arc(x, y, r + 6 + pul * 3, 0, TAU); c.stroke();
    c.strokeStyle = `rgba(255,255,255,${.3 + .38 * pul})`; c.lineWidth = 2;
    if (dashed) c.setLineDash([5, 4]);
    for (let i = 0; i < 3; i++) {
      const a0 = ph * 3.6 + i * TAU / 3;
      c.beginPath(); c.arc(x, y, r + 9.5, a0, a0 + .62); c.stroke();
    }
    c.setLineDash([]);
    const k = clamp(inv / (max || .9), 0, 1);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.2;
    c.beginPath(); c.arc(x, y, r + 14, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke();
    c.restore();
  }

  /* 피격 순간 — 붉은 충격 링 확산 + 방사선. prog: 0(맞은 순간) → 1 */
  function hitBurst(c, x, y, r, prog, rgb) {
    if (!(prog > 0) || prog >= 1) return;
    const k = prog, fade = 1 - k, R = r + 8 + k * 54;
    rgb = rgb || HURT_RGB;
    c.save();
    c.strokeStyle = `rgba(${rgb},${fade * .92})`; c.lineWidth = 1.6 + 5 * fade;
    c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke();
    c.strokeStyle = `rgba(255,255,255,${fade * .6})`; c.lineWidth = 1.4;
    c.beginPath(); c.arc(x, y, R * .68, 0, TAU); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + .28, r0 = r + 4 + k * 24, r1 = r0 + 4 + 11 * fade;
      c.strokeStyle = `rgba(${rgb},${fade * .75})`; c.lineWidth = .8 + 2.4 * fade;
      c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke();
    }
    c.restore();
  }

  /* ===================== 보스전 타격 연출 ===================== */
  /* '#rrggbb' + 알파 → rgba 문자열 (장군 색을 여러 겹으로 겹칠 때) */
  function hexA(hex, a) {
    const s = String(hex || '#ffe08a').replace('#', '');
    const n = parseInt(s.length === 3 ? s.split('').map(ch => ch + ch).join('') : s, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* 참격 호 — 장군 속성 색으로 크게. 바깥 광휘 → 색 코어 → 흰 칼날 순으로 겹쳐
     '어디까지 닿는지'가 한눈에 보이게 한다. k: 0(발동)→1(끝) */
  function drawSlashArc(c, x, foot, face, k, col, big, reach) {
    /* v1.5 — 참격 호를 판정과 같은 단일 사거리 상수(OS.BOSS_CFG)로 그린다 (render_v15.js) */
    if (OS.drawSlashArcV15) return OS.drawSlashArcV15(c, x, foot, face, k, col, big, reach);
    const R = (reach || 96) * (big ? .9 : .78);
    const a0 = face > 0 ? -1.35 : Math.PI + 1.35;
    /* 타격 판정이 들어오는 순간(atkT≈.22, k≈.27)에 이미 150° 이상 그어져 있어야
       "어디를 벴는지"가 보인다 — 휘두름을 빠르게 끝낸다. */
    const sw = 2.55 * ease(clamp(k * 2.4, 0, 1));
    const a1 = a0 + (face > 0 ? sw : -sw);
    const fade = 1 - k * .72;
    c.save();
    c.translate(x, foot - 36);
    c.lineCap = 'round';
    /* 1) 바깥 광휘 */
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = hexA(col, .13 * fade); c.lineWidth = big ? 40 : 28;
    c.beginPath(); c.arc(0, 0, R, a0, a1, face < 0); c.stroke();
    c.strokeStyle = hexA(col, .26 * fade); c.lineWidth = big ? 25 : 17;
    c.beginPath(); c.arc(0, 0, R - 2, a0, a1, face < 0); c.stroke();
    c.globalCompositeOperation = 'source-over';
    /* 2) 채워진 초승달 — 칼이 지나간 자리 */
    c.fillStyle = hexA(col, .30 * fade);
    c.beginPath();
    c.arc(0, 0, R + (big ? 8 : 5), a0, a1, face < 0);
    c.arc(0, 0, R - (big ? 26 : 18), a1, a0, face > 0);
    c.closePath(); c.fill();
    /* 3) 색 코어 */
    c.strokeStyle = hexA(col, .85 * fade); c.lineWidth = big ? 8 : 5.5;
    c.beginPath(); c.arc(0, 0, R - 1, a0, a1, face < 0); c.stroke();
    /* 4) 흰 칼날 끝 */
    c.strokeStyle = 'rgba(255,255,248,' + (.95 * fade) + ')'; c.lineWidth = big ? 3.6 : 2.4;
    c.beginPath(); c.arc(0, 0, R, a1 - (face > 0 ? .55 : -.55), a1, face < 0); c.stroke();
    /* 5) 칼끝 잔상 — 진행 방향으로 뻗는 빛살 */
    const tx = Math.cos(a1) * R, ty = Math.sin(a1) * R;
    const nx = Math.cos(a1 + 1.57), ny = Math.sin(a1 + 1.57);
    c.fillStyle = 'rgba(255,255,255,' + (.55 * fade) + ')';
    c.beginPath(); c.moveTo(tx + nx * 4, ty + ny * 4); c.lineTo(tx + Math.cos(a1) * 26, ty + Math.sin(a1) * 26);
    c.lineTo(tx - nx * 4, ty - ny * 4); c.closePath(); c.fill();
    /* 6) 흩날리는 불티 */
    for (let i = 0; i < (big ? 7 : 4); i++) {
      const aa = a0 + (a1 - a0) * (i / 6), rr = R + (big ? 12 : 7);
      c.fillStyle = hexA(col, .55 * fade);
      c.fillRect(Math.cos(aa) * rr - 1.5, Math.sin(aa) * rr - 1.5, 3, 3);
    }
    c.restore();
  }
  /* 피격 지점 — 흰 섬광 → 장군 색 충격 링 → 방사 스파크 */
  function drawImpact(c, im) {
    /* v1.5 — 즉시 폭발·스파크 수·0.18~0.20초 수명 (render_v15.js) */
    if (OS.drawImpactV15) return OS.drawImpactV15(c, im);
    const k = 1 - im.t / im.dur;             /* 0 → 1 */
    if (k < 0 || k > 1) return;
    const fade = 1 - k, R = im.r * (.5 + k * (im.big ? 2.5 : 2.1));
    const x = im.x, y = OS.GY - im.y;
    const col = im.col || '#ffe08a';
    c.save();
    /* 섬광 */
    const gl = c.createRadialGradient(x, y, 1, x, y, R * 1.5);
    gl.addColorStop(0, 'rgba(255,255,250,' + (.85 * fade) + ')');
    gl.addColorStop(.35, hexA(col, .55 * fade));
    gl.addColorStop(1, hexA(col, 0));
    c.fillStyle = gl; c.beginPath(); c.arc(x, y, R * 1.5, 0, TAU); c.fill();
    /* 충격 링 2겹 */
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = hexA(col, .9 * fade); c.lineWidth = (im.big ? 5 : 3) * fade + 1;
    c.beginPath(); c.ellipse(x, y, R, R * .82, 0, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,' + (.8 * fade) + ')'; c.lineWidth = 2 * fade + .8;
    c.beginPath(); c.ellipse(x, y, R * .62, R * .5, 0, 0, TAU); c.stroke();
    /* 방사 스파크 — 각도는 맞은 순간 정해져 흔들리지 않는다 */
    const n = im.big ? 12 : 7;
    for (let i = 0; i < n; i++) {
      const a = im.a + i / n * TAU;
      const r0 = R * .35, r1 = R * (1.05 + (i % 3) * .22);
      c.strokeStyle = i % 2 ? 'rgba(255,255,250,' + (.85 * fade) + ')' : hexA(col, .9 * fade);
      c.lineWidth = 1.6 + 2.2 * fade;
      c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke();
    }
    c.restore();
  }

  /* 스킬 컷인 — 화면 암전(0.2~0.3초) + 상단 배너 + 장군 색 띠 */
  function drawCutin(c, cut) {
    const k = 1 - cut.t / cut.dur;            /* 0 → 1 */
    if (k < 0 || k > 1) return;
    const W = OS.W, H = OS.H, col = cut.col || '#ffe08a';
    /* 암전 — 빠르게 깔리고 마지막에 걷힌다 */
    const dim = k < .18 ? ease(k / .18) : (k > .62 ? 1 - ease((k - .62) / .38) : 1);
    c.save();
    c.fillStyle = 'rgba(2,2,6,' + (.62 * dim) + ')'; c.fillRect(0, 0, W, H);
    /* 대각선 빛살 */
    c.globalCompositeOperation = 'lighter';
    const lg = c.createLinearGradient(0, H * .22, W, H * .38);
    lg.addColorStop(0, hexA(col, 0)); lg.addColorStop(.42, hexA(col, .22 * dim)); lg.addColorStop(1, hexA(col, 0));
    c.fillStyle = lg; c.fillRect(0, H * .2, W, H * .2);
    c.globalCompositeOperation = 'source-over';
    /* 배너 — 위에서 내려오는 띠 */
    const cy = H * (cut.ult ? .34 : .36);
    const inK = ease(clamp(k / .22, 0, 1));
    const outK = k > .72 ? (k - .72) / .28 : 0;
    const slide = (1 - inK) * -W * .35 + ease(outK) * W * .35;
    const bh = cut.ult ? 86 : 68;
    c.save();
    c.translate(slide, 0);
    c.globalAlpha = 1 - ease(outK) * .85;
    /* 뒤 띠 */
    const bg = c.createLinearGradient(0, cy - bh / 2, W, cy + bh / 2);
    bg.addColorStop(0, hexA(col, 0)); bg.addColorStop(.18, hexA(col, .38)); bg.addColorStop(.5, hexA(col, .72)); bg.addColorStop(.82, hexA(col, .38)); bg.addColorStop(1, hexA(col, 0));
    c.fillStyle = bg;
    c.beginPath(); c.moveTo(-20, cy - bh * .5); c.lineTo(W + 40, cy - bh * .5 - 10); c.lineTo(W + 20, cy + bh * .5); c.lineTo(-40, cy + bh * .5 + 10); c.closePath(); c.fill();
    c.fillStyle = 'rgba(6,4,10,.58)';
    c.beginPath(); c.moveTo(-20, cy - bh * .30); c.lineTo(W + 30, cy - bh * .30 - 8); c.lineTo(W + 20, cy + bh * .30); c.lineTo(-30, cy + bh * .30 + 8); c.closePath(); c.fill();
    /* 위·아래 라인 */
    c.strokeStyle = 'rgba(255,255,245,' + (.85 * dim) + ')'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, cy - bh * .5); c.lineTo(W, cy - bh * .5 - 10); c.stroke();
    c.beginPath(); c.moveTo(0, cy + bh * .5); c.lineTo(W, cy + bh * .5 + 10); c.stroke();
    /* 글자 */
    const fs = cut.ult ? 30 : 27;
    c.textAlign = 'center';
    c.font = '900 ' + Math.round(fs * .42) + 'px "Noto Sans KR",sans-serif';
    c.fillStyle = 'rgba(255,255,240,.9)';
    c.fillText(T(cut.ult ? 'cut.ult' : 'cut.skill', null, cut.ult ? '궁극기' : '기술 발동'), W / 2, cy - bh * .14);
    c.font = '900 ' + fs + 'px "Noto Sans KR",sans-serif';
    c.fillStyle = 'rgba(0,0,0,.75)'; c.fillText(cut.name, W / 2 + 2, cy + bh * .26 + 2);
    c.fillStyle = '#fffdf2'; c.fillText(cut.name, W / 2, cy + bh * .26);
    /* 장군 색 밑줄 */
    c.strokeStyle = hexA(col, .95); c.lineWidth = 3;
    c.beginPath(); c.moveTo(W * .18, cy + bh * .42); c.lineTo(W * .82, cy + bh * .42); c.stroke();
    c.restore();
    /* 가장자리 플래시 */
    c.globalAlpha = .5 * dim;
    c.strokeStyle = hexA(col, .8); c.lineWidth = Math.min(W, H) * .02;
    c.strokeRect(0, 0, W, H);
    c.globalAlpha = 1;
    c.restore();
  }

  /* 바닥 위 판정 띠 — x0~x1, 높이 h(월드 단위), GY 기준. 실제 '점프로 넘어야 하는 높이'를 보여 준다 */
  function groundBand(c, x0, x1, h, rgb, alpha, opt) {
    const o = opt || {}, y1 = OS.GY, y0 = OS.GY - h;
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    c.save();
    if (o.fill !== false) {
      const g = c.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, `rgba(${rgb},${alpha * .55})`);
      g.addColorStop(.55, `rgba(${rgb},${alpha * .18})`);
      g.addColorStop(1, `rgba(${rgb},${alpha * .34})`);
      c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, h);
    }
    c.setLineDash([6, 5]); c.lineDashOffset = -performance.now() / 45;
    c.strokeStyle = `rgba(${rgb},${Math.min(1, alpha * 3)})`; c.lineWidth = o.w || 1.6;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.stroke();
    c.setLineDash([]);
    c.strokeStyle = `rgba(${rgb},${Math.min(1, alpha * 2.2)})`; c.lineWidth = o.w || 1.4;
    c.beginPath(); c.moveTo(x0, y0 - 3); c.lineTo(x0, y1); c.moveTo(x1, y0 - 3); c.lineTo(x1, y1); c.stroke();
    c.restore();
  }

  /* 바닥 판정 원/타원 — 반경은 실제 판정값, 세로는 원근용으로 눌러 그린다 */
  function groundRing(c, x, r, rgb, alpha, opt) {
    const o = opt || {};
    c.save();
    if (o.fill !== false) {
      c.fillStyle = `rgba(${rgb},${alpha * .42})`;
      c.beginPath(); c.ellipse(x, OS.GY + 1, r, o.ry || Math.max(6, r * .26), 0, 0, TAU); c.fill();
    }
    c.setLineDash(o.dash || [6, 5]); c.lineDashOffset = -performance.now() / 45;
    c.strokeStyle = `rgba(${rgb},${Math.min(1, alpha * 2.6)})`; c.lineWidth = o.w || 1.6;
    c.beginPath(); c.ellipse(x, OS.GY + 1, r, o.ry || Math.max(6, r * .26), 0, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.strokeStyle = `rgba(${rgb},${Math.min(1, alpha * 3)})`; c.lineWidth = o.w || 1.4;
    c.beginPath(); c.moveTo(x, OS.GY + 2); c.lineTo(x, OS.GY - (o.h || 0)); c.stroke();   /* 솟는 높이 표시 */
    c.restore();
  }

  /* ================= 필드 ================= */
  function groundPattern(c, st) {
    if (OS._gpStage === st.id) return OS._gp;
    const t = document.createElement('canvas'); t.width = 256; t.height = 256;
    const x = t.getContext('2d');
    x.fillStyle = st.field.base; x.fillRect(0, 0, 256, 256);
    let seed = 99 + st.no * 13;
    const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pal = st.field.ring;
    for (let i = 0; i < 260; i++) {
      const px = rr() * 256, py = rr() * 256, r = 1 + rr() * 4;
      x.fillStyle = pal[(rr() * pal.length) | 0];
      x.globalAlpha = .10 + rr() * .16;
      x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
    for (let i = 0; i < 26; i++) {
      const px = rr() * 256, py = rr() * 256, r = 2 + rr() * 6;
      x.fillStyle = 'rgba(0,0,0,.18)';
      x.beginPath(); x.ellipse(px, py, r, r * .6, 0, 0, TAU); x.fill();
      x.fillStyle = st.id === 'biyang' ? 'rgba(50,34,28,.5)' : 'rgba(255,255,255,.06)';
      x.beginPath(); x.ellipse(px - 1, py - 1, r * .7, r * .4, 0, 0, TAU); x.fill();
    }
    if (st.id === 'biyang') {
      x.strokeStyle = 'rgba(255,106,42,.35)'; x.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        x.beginPath(); let px = rr() * 256, py = rr() * 256; x.moveTo(px, py);
        for (let j = 0; j < 5; j++) { px += (rr() - .5) * 40; py += (rr() - .5) * 40; x.lineTo(px, py); }
        x.stroke();
      }
    }
    if (st.id === 'muljang') {
      x.strokeStyle = 'rgba(170,230,230,.16)'; x.lineWidth = 2;
      for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(rr() * 256, rr() * 256, 10 + rr() * 30, .3, 2.6); x.stroke(); }
    }
    OS._gpStage = st.id; OS._gp = c.createPattern(t, 'repeat');
    return OS._gp;
  }

  function drawFieldGround(c, vw, vh, cx, cy, sil) {
    const G = OS.G, st = STAGES[G.stage], f = st.field, W = C.WORLD;
    c.fillStyle = f.base; c.fillRect(0, 0, vw, vh);
    c.save(); c.translate(-cx, -cy);
    const bg = SPR.getImg('tile:field') || SPR.getImg('bg:field');
    if (bg && !sil) {
      /* field_seamless.jpg 는 상하좌우 이음매가 없도록 만든 타일 — 그대로 반복해 깐다.
         (구 bg_field.jpg 는 현수·대칭선이 보여 폴백으로만 쓴다)
         매 프레임 패턴을 축소해 칠하면 소프트웨어 래스터라이저에서 비싸므로,
         축소된 타일 캔버스를 한 번만 만들어 두고 1:1 패턴으로 채운다. */
      const pk = (bg === SPR.getImg('tile:field') ? 'tile' : 'bg') + ':' + st.id;
      if (!OS._pat || OS._patKey !== pk) {
        const ps = bg.naturalWidth >= 1500 ? .58 : .60;
        const tw = Math.max(8, Math.round(bg.naturalWidth * ps)), th = Math.max(8, Math.round(bg.naturalHeight * ps));
        const tc = document.createElement('canvas'); tc.width = tw; tc.height = th;
        const tx = tc.getContext('2d');
        tx.imageSmoothingQuality = 'high';
        tx.drawImage(bg, 0, 0, tw, th);
        OS._pat = c.createPattern(tc, 'repeat');
        OS._patKey = pk;
      }
      if (OS._pat) {
        /* 화면에 보이는 영역만 채운다 (월드 전체 26만² 는 낭비) */
        const bx = cx - 40, by = cy - 40, bw = vw + 80, bh = vh + 80;
        c.fillStyle = OS._pat; c.fillRect(bx, by, bw, bh);
        /* 스테이지 색감 + 공기층 */
        c.fillStyle = FIELD_TINT[st.id] || 'rgba(0,0,0,0)'; c.fillRect(bx, by, bw, bh);
        c.fillStyle = FIELD_ATM[st.id] || 'rgba(0,0,0,0)'; c.fillRect(bx, by, bw, bh);
      } else {
        c.drawImage(bg, 0, 0, W, W);
      }
    } else if (!sil) {
      const pat = groundPattern(c, st);
      if (pat) { c.fillStyle = pat; c.fillRect(0, 0, W, W); }
    }
    /* 바닥 원형 결 */
    if (st.id === 'saebyeol' || st.id === 'sara') {
      const ocx = W / 2, ocy = W / 2 - 150;
      const rings = f.ring;
      for (let i = 0; i < rings.length && !bg; i++) {
        if (bg) { c.globalAlpha = .12; }
        c.fillStyle = rings[i];
        c.beginPath(); c.ellipse(ocx + i * 18, ocy - i * 10, 1150 - i * 170, 980 - i * 150, -.15, 0, TAU); c.fill();
        c.globalAlpha = 1;
      }
      if (!bg) {
        const trail = G.map.trail || [];
        c.strokeStyle = 'rgba(170,145,95,.55)'; c.lineWidth = 22; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); trail.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); c.lineCap = 'butt';
      }
    }
    if (st.id === 'sara') {
      /* 산정호수 — 한 번만 그려 두고 매 프레임 drawImage */
      const lx = W / 2, ly = W / 2 - 120, LW = 720, LH = 600;
      const lakeCv = overlayCanvas('lake', LW, LH, (x, w, h) => {
        const cx2 = LW / 2, cy2 = LH / 2;
        x.strokeStyle = 'rgba(148,138,104,.42)'; x.lineWidth = 14;
        x.beginPath(); x.ellipse(cx2, cy2, 332, 267, -.1, 0, TAU); x.stroke();
        const lg = x.createRadialGradient(cx2, cy2 + 40, 40, cx2, cy2, 330);
        lg.addColorStop(0, '#1d4356'); lg.addColorStop(.55, '#2f5f7a'); lg.addColorStop(1, '#3d7288');
        x.fillStyle = lg; x.beginPath(); x.ellipse(cx2, cy2, 330, 265, -.1, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(190,232,240,.28)'; x.lineWidth = 3;
        for (let i = 1; i <= 3; i++) { x.beginPath(); x.ellipse(cx2, cy2, 330 * i / 4, 265 * i / 4, -.1, 0, TAU); x.stroke(); }
      });
      c.drawImage(lakeCv, lx - LW / 2, ly - LH / 2, LW, LH);
    }
    if (st.id === 'songak') {
      const sea = G.map.sea;
      const bx0 = Math.max(0, cx - 60), bx1 = Math.min(W, cx + vw + 60), by0 = Math.max(0, cy - 60), by1 = Math.min(W, cy + vh + 60);
      c.fillStyle = '#1b5f8a';
      if (by1 > sea.south) c.fillRect(bx0, Math.max(sea.south, by0), bx1 - bx0, by1 - Math.max(sea.south, by0));
      if (bx1 > 0 && bx0 < sea.west) c.fillRect(bx0, by0, Math.min(sea.west, bx1) - bx0, by1 - by0);
      c.fillStyle = '#2a2a31';
      if (by1 > sea.south - 22) c.fillRect(bx0, Math.max(sea.south - 22, by0), bx1 - bx0, 22);
      if (bx0 < sea.west + 10) c.fillRect(sea.west - 26, by0, 26, by1 - by0);
      c.strokeStyle = 'rgba(200,235,255,.35)'; c.lineWidth = 3;
      const t = performance.now() / 900;
      const wy0 = Math.max(sea.south + 20, by0), wy1 = Math.min(sea.south + 20 + 14 * 30, by1);
      for (let i = 0; i < 14; i++) {
        const yy = sea.south + 20 + i * 30;
        if (yy < wy0 - 10 || yy > wy1 + 10) continue;
        c.beginPath();
        for (let x = bx0; x < bx1; x += 40) { const yy2 = yy + Math.sin(x * .02 + t + i) * 4; x > bx0 ? c.lineTo(x, yy2) : c.moveTo(x, yy2); }
        c.stroke();
      }
    }
    if (st.id === 'biyang') {
      /* 분화구 */
      const ocx = W / 2, ocy = W / 2 - 150;
      c.fillStyle = f.crater; c.beginPath(); c.ellipse(ocx, ocy, 470, 400, -.1, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,106,42,.55)'; c.lineWidth = 4;
      c.beginPath(); c.ellipse(ocx, ocy, 300, 250, -.1, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(255,140,60,.25)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(ocx, ocy, 400, 345, -.1, 0, TAU); c.stroke();
    }
    /* 장식 */
    const vx0 = cx - 120, vx1 = cx + vw + 120, vy0 = cy - 140, vy1 = cy + vh + 140;
    for (const g of G.map.grass) {
      if (g.x < vx0 || g.x > vx1 || g.y < vy0 || g.y > vy1) continue;
      if (st.id === 'songak' && g.y > G.map.sea.south - 20) continue;
      if (st.id === 'sara' && Math.hypot(g.x - W / 2, g.y - (W / 2 - 120)) < 320) continue;
      if (G.map.pond && Math.hypot(g.x - G.map.pond.x, g.y - G.map.pond.y) < G.map.pond.r - 6) continue;
      c.fillStyle = bg ? 'rgba(214,190,128,.10)' : st.id === 'biyang' ? 'rgba(120,90,60,.25)' : st.id === 'muljang' ? 'rgba(90,150,120,.25)' : 'rgba(214,190,128,.28)';
      c.beginPath(); c.ellipse(g.x, g.y, g.r, g.r * .7, 0, 0, TAU); c.fill();
      c.strokeStyle = st.id === 'songak' ? 'rgba(225,240,200,.7)' : 'rgba(245,228,170,' + (bg ? '.14' : '.7') + ')'; c.lineWidth = 2;
      c.beginPath();
      for (const b of g.blades) { c.moveTo(g.x + b[0], g.y + b[1]); c.lineTo(g.x + b[0] + b[2], g.y + b[1] - b[3]); }
      c.stroke();
    }
    for (const r of G.map.rocks) {
      if (r.x < vx0 || r.x > vx1 || r.y < vy0 || r.y > vy1) continue;
      if (st.id === 'sara' && Math.hypot(r.x - W / 2, r.y - (W / 2 - 120)) < 330) continue;
      if (G.map.pond && Math.hypot(r.x - G.map.pond.x, r.y - G.map.pond.y) < G.map.pond.r) continue;
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(r.x + 4, r.y + 6, r.r, r.r * .6, 0, 0, TAU); c.fill();
      if (bg) {
        /* 사진 배경 위: 돌을 입체 덩어리로 얹어 충돌체로 읽히게 */
        const rg = c.createLinearGradient(r.x, r.y - r.r * 1.05, r.x, r.y + r.r);
        rg.addColorStop(0, 'rgba(124,132,144,.86)'); rg.addColorStop(.42, 'rgba(64,68,78,.9)'); rg.addColorStop(1, 'rgba(26,28,34,.94)');
        c.fillStyle = rg; rockPath(c, r); c.fill();
        /* 화산송이 구멍 */
        c.fillStyle = 'rgba(12,12,18,.32)';
        for (let k = 0; k < 5; k++) {
          const aa = k * 2.1 + r.x * .37, rr = r.r * (.16 + (k % 3) * .06);
          c.beginPath(); c.ellipse(r.x + Math.cos(aa) * r.r * .5, r.y + Math.sin(aa * 1.7) * r.r * .4, rr, rr * .62, aa, 0, TAU); c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,.11)'; c.beginPath();
        c.ellipse(r.x - r.r * .2, r.y - r.r * .52, r.r * .5, r.r * .24, -.3, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(8,8,12,.55)'; c.lineWidth = 2; rockPath(c, r); c.stroke();
      } else {
        c.fillStyle = st.id === 'biyang' ? '#3a2a24' : '#5b5e66'; c.strokeStyle = '#2e3036'; c.lineWidth = 2;
        rockPath(c, r); c.fill(); c.stroke();
      }
    }
    drawAdBoards(c, G, cx, cy, sil);   /* 배경 소품 — 적·아이템보다 아래 레이어 */
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 10; c.strokeRect(0, 0, W, W);
    c.restore();
  }

  /* ===================== 인게임 광고판 (비플레이 배경 소품) =====================
     필드 배경 레이어에서만 그린다 — 적·구슬·플레이어·판정·입력 위로 절대 올라가지 않고,
     충돌체도 아니라서 지나가며 보기만 한다. 자리는 스폰 주변 고정 좌표에서 연못·바다·바위를
     피해 한 번만 정한다(판마다 캐시). */
  function adRect(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) { c.roundRect(x, y, w, h, r); return; }
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function adSpots(G) {
    if (OS._adSpots && OS._adSpots.map === G.map) return OS._adSpots.list;
    const W = C.WORLD, list = [];
    OS._adSpots = { map: G.map, list };
    if (!ADS || !ADS.on || !ADS.world) return list;
    const spx = W / 2, spy = W / 2 + 300;
    const clear = (x, y) => {
      if (x < 170 || x > W - 170 || y < 170 || y > W - 170) return false;
      if (G.map.pond && Math.hypot(x - G.map.pond.x, y - G.map.pond.y) < G.map.pond.r + 170) return false;
      if (G.map.sea && (x < G.map.sea.west + 190 || y > G.map.sea.south - 190)) return false;
      for (const r of G.map.rocks) if (Math.hypot(x - r.x, y - r.y) < r.r + 115) return false;
      for (const t of G.map.trees) if (Math.hypot(x - t.x, y - t.y) < t.r + 85) return false;
      if (Math.hypot(x - spx, y - spy) < 140) return false;   /* 스폰 발밑은 비워 둠 */
      for (const o of list) if (Math.hypot(x - o.x, y - o.y) < 250) return false;
      return true;
    };
    for (const slot of ADS.world) {
      const bx = spx + (slot.dx || 0), by = spy + (slot.dy || 0);
      /* 원하는 자리에서 가장 가까운 빈 자리 — 40px 격자로 주변만 살핀다(판당 한 번). */
      const cand = [];
      for (let gx = -5; gx <= 5; gx++) for (let gy = -6; gy <= 6; gy++) {
        const dx = gx * 40, dy = gy * 40;
        cand.push({ x: bx + dx, y: by + dy, d: Math.hypot(dx, dy) });
      }
      cand.sort((a, b) => a.d - b.d);
      for (const c of cand) {
        if (!clear(c.x, c.y)) continue;
        list.push({ ...slot, x: clamp(c.x, 150, W - 150), y: clamp(c.y, 150, W - 150) });
        break;
      }
    }
    return list;
  }
  OS.adSpots = adSpots;
  function drawAdBoard(c, s) {
    const W = 146, H = 92;
    c.save();
    /* 좌표를 정수 CSS px 로 스냅 — DPR 2배 캔버스에서 글자·테두리가 뭉개지지 않게 */
    c.translate(Math.round(s.x), Math.round(s.y)); c.rotate(s.rot || 0);
    c.globalAlpha = .78;
    /* 바닥 그림자 · 받침 */
    c.fillStyle = 'rgba(0,0,0,.22)';
    c.beginPath(); c.ellipse(3, H * .44, W * .46, 12, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(46,49,55,.9)';
    c.beginPath(); c.ellipse(0, H * .40, W * .27, 9, 0, 0, TAU); c.fill();
    /* 돌비석 몸체 */
    const g = c.createLinearGradient(0, -H / 2, 0, H / 2);
    g.addColorStop(0, 'rgba(82,87,95,.9)'); g.addColorStop(.46, 'rgba(54,58,65,.92)'); g.addColorStop(1, 'rgba(30,32,38,.94)');
    c.fillStyle = g; adRect(c, -W / 2, -H / 2, W, H * .88, 13); c.fill();
    c.strokeStyle = 'rgba(10,12,16,.55)'; c.lineWidth = 2.2; c.stroke();
    /* 안쪽 새긴 판 */
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1;
    adRect(c, -W / 2 + 5, -H / 2 + 5, W - 10, H * .88 - 10, 10); c.stroke();
    /* 이끼 */
    c.fillStyle = 'rgba(104,142,84,.16)';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-W * .3 + i * W * .18, H * .3, 9 + i * 3, 4, i * .2, 0, TAU); c.fill(); }
    /* 새긴 글자 (배경 소품이라 대비는 낮게) — 비트맵 없이 벡터 텍스트로만 */
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 9px \'Noto Sans KR\',sans-serif';
    c.fillStyle = 'rgba(196,178,144,.85)'; c.fillText(s.head || T('ad.head', null, '오름 안내'), 0, -H * .25);
    c.font = '900 18px \'Noto Sans KR\',sans-serif';
    c.fillStyle = 'rgba(16,18,22,.5)'; c.fillText(ADS.sponsor, 0, H * .03 + 1);
    c.fillStyle = 'rgba(242,230,204,.92)'; c.fillText(ADS.sponsor, 0, H * .03);
    c.font = '700 9px \'Noto Sans KR\',sans-serif';
    c.fillStyle = 'rgba(196,178,144,.78)'; c.fillText(s.sub || '', 0, H * .26);
    /* 구석의 AD 표시 */
    c.font = '900 7px sans-serif'; c.textAlign = 'right';
    c.fillStyle = 'rgba(200,190,170,.45)'; c.fillText('AD', W / 2 - 8, -H / 2 + 10);
    c.restore();
  }
  function drawAdBoards(c, G, cx, cy, sil) {
    /* 메뉴 오버레이(일시정지·레벨업·결과)에서는 그리지 않는다 —
       반투명 패널 너머로 필드 광고판 글자가 비쳐 메뉴 배너와 겹쳐 보이기 때문. */
    if (!ADS || !ADS.on || sil || OS.state !== 'play') return;
    for (const s of adSpots(G)) {
      if (s.x < cx - 240 || s.x > cx + OS.W + 240 || s.y < cy - 240 || s.y > cy + OS.H + 240) continue;
      drawAdBoard(c, s);
    }
  }

  function drawFieldEffects(c, cx, cy, sil) {
    const G = OS.G, p = G.p, st = STAGES[G.stage];
    c.save(); c.translate(-cx, -cy);
    /* 큰 파도(송악산) — 실제 댐지 조건은 '해안선에서 120px 안쪽'(p.y > sea.south-120).
       예전에는 글자만 뜨고 물결이 없어 '안 맞았는데 피해'로 보였다. 경계를 직접 그린다. */
    if (st.gimmick === 'sea' && G.gim && G.gim.phase === 1 && G.map.sea) {
      const seaY = G.map.sea.south, top = seaY - 120, k = clamp(1 - (G.gim.tm || 0) / 2, 0, 1);
      const x0 = cx - 60, x1 = cx + OS.W + 60;
      const wg = c.createLinearGradient(0, top - 34, 0, seaY);
      wg.addColorStop(0, 'rgba(150,225,255,0)');
      wg.addColorStop(.45, `rgba(110,200,250,${.10 + .22 * k})`);
      wg.addColorStop(1, `rgba(185,240,255,${.16 + .30 * k})`);
      c.fillStyle = wg; c.fillRect(x0, top - 34, x1 - x0, seaY - top + 34);
      const wy = top + 36 * k;
      c.strokeStyle = `rgba(225,250,255,${.5 + .4 * k})`; c.lineWidth = 4;
      c.beginPath();
      for (let x = x0; x < x1; x += 16) {
        const yy = wy + Math.sin(x * .04 + performance.now() / 150) * 5;
        x > x0 ? c.lineTo(x, yy) : c.moveTo(x, yy);
      }
      c.stroke();
      c.strokeStyle = `rgba(255,255,255,${.30 + .35 * k})`; c.lineWidth = 1.6;
      c.setLineDash([7, 5]); c.lineDashOffset = -performance.now() / 50;
      c.beginPath(); c.moveTo(x0, top); c.lineTo(x1, top); c.stroke(); c.setLineDash([]);
      c.font = '900 13px sans-serif'; c.textAlign = 'center';
      const ty2 = Math.min(top - 44, p.y - 76);
      const waveMsg = T('hud.escape', null, '큰 파도! 해안에서 벗어나세요');
      c.fillStyle = 'rgba(6,14,20,.8)'; c.fillText(waveMsg, p.x + 1, ty2 + 1);
      c.fillStyle = 'rgba(235,250,255,.96)'; c.fillText(waveMsg, p.x, ty2);
    }
    /* 기믹 지대 */
    for (const z of G.zones) {
      if (z.k === 'rain') {
        if (G.t < z.born) continue;
        const k = clamp(z.t / z.warn, 0, 1);
        /* 위험 반경은 장판 자체의 z.r — 아래 밝은 테두리가 곧 맞는 범위다 */
        /* 어두운 밑선 + 밝은 테두리로 어떤 바닥에서도 도드라지게 */
        c.strokeStyle = 'rgba(50,14,6,.55)'; c.lineWidth = 4;
        c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(255,150,90,.9)'; c.lineWidth = 2;
        c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke();
        c.fillStyle = `rgba(255,110,50,${.12 + .20 * (1 - k)})`; c.beginPath(); c.arc(z.x, z.y, z.r * (1 - k * .5), 0, TAU); c.fill();
        /* 떨어지는 불똥 — 경고 시간에 맞춰 원으로 내려온다 */
        const ey = z.y - 18 - k * 92;
        const eg = c.createLinearGradient(z.x, ey - 36, z.x, ey);
        eg.addColorStop(0, 'rgba(255,180,90,0)');
        eg.addColorStop(1, 'rgba(255,236,180,.85)');
        c.fillStyle = eg; c.fillRect(z.x - 1.7, ey - 36, 3.4, 36);
        c.fillStyle = 'rgba(255,248,214,.95)'; c.beginPath(); c.arc(z.x, ey, 2.6, 0, TAU); c.fill();
      } else if (z.k === 'lavawarn') {
        const k = clamp(z.t / 1.2, 0, 1);
        c.fillStyle = 'rgba(255,106,42,.20)'; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(40,10,4,.7)'; c.lineWidth = 5;
        c.beginPath(); c.arc(z.x, z.y, z.r * (1 - k * .35), 0, TAU); c.stroke();
        c.strokeStyle = `rgba(255,150,70,${.55 + .4 * (1 - k)})`; c.lineWidth = 2.6;
        c.beginPath(); c.arc(z.x, z.y, z.r * (1 - k * .35), 0, TAU); c.stroke();
      } else if (z.k === 'lavaburst') {
        c.fillStyle = 'rgba(255,120,40,.75)'; c.beginPath(); c.arc(z.x, z.y, z.r * (1 + (0.6 - z.t) * 1.4), 0, TAU); c.fill();
      } else if (z.k === 'lava') {
        c.fillStyle = 'rgba(255,90,30,.45)'; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill();
      } else if (z.k === 'warnpillar') {
        c.strokeStyle = 'rgba(255,220,150,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(z.x, z.y, 20, 0, TAU); c.stroke();
      } else if (z.k === 'throw') {
        /* 돌 던지기 — 실제 피해 반경(z.rad)을 그대로 예고하고, 떨어질수록 그림자가 짙어진다 */
        const u = clamp(1 - z.t / (z.dur || .42), 0, 1);
        const R = z.rad || 30;
        c.save();
        c.fillStyle = 'rgba(255,214,150,.10)';
        c.beginPath(); c.arc(z.x, z.y, R, 0, TAU); c.fill();
        c.strokeStyle = `rgba(60,44,24,.5)`; c.lineWidth = 5;
        c.beginPath(); c.arc(z.x, z.y, R, 0, TAU); c.stroke();
        c.strokeStyle = `rgba(255,228,170,${.42 + .42 * u})`; c.lineWidth = 2.2;
        c.setLineDash([7, 5]); c.lineDashOffset = -performance.now() / 38;
        c.beginPath(); c.arc(z.x, z.y, R, 0, TAU); c.stroke();
        c.setLineDash([]);
        if (u < .92) {
          c.strokeStyle = `rgba(255,240,205,${.30 * (1 - u)})`; c.lineWidth = 1.4;
          c.beginPath(); c.arc(z.x, z.y, R * (1 - u * .7), 0, TAU); c.stroke();
        }
        const sh = .40 + .60 * u;
        c.fillStyle = `rgba(0,0,0,${.12 + .22 * u})`;
        c.beginPath(); c.ellipse(z.x, z.y + 2, R * .44 * sh, R * .17 * sh, 0, 0, TAU); c.fill();
        c.restore();
      }
    }
    /* 연못 */
    if (G.map.pond) {
      const pd = G.map.pond;
      c.strokeStyle = 'rgba(150,140,104,.4)'; c.lineWidth = 12;
      c.beginPath(); c.arc(pd.x, pd.y, pd.r, 0, TAU); c.stroke();
      if (!OS._pondGrad || OS._pondKey !== st.id) {
        const pg = c.createRadialGradient(pd.x, pd.y + 30, pd.deep * .2, pd.x, pd.y, pd.r);
        pg.addColorStop(0, st.field.deep); pg.addColorStop(.6, st.field.pond); pg.addColorStop(1, st.field.pond);
        OS._pondGrad = pg; OS._pondKey = st.id;
      }
      c.fillStyle = OS._pondGrad; c.beginPath(); c.arc(pd.x, pd.y, pd.r, 0, TAU); c.fill();
      c.fillStyle = st.field.deep; c.beginPath(); c.arc(pd.x, pd.y, pd.deep, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(180,230,235,.32)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(pd.x, pd.y, pd.deep + 40 + i * 40 + Math.sin(performance.now() / 700 + i) * 4, 0, TAU); c.stroke(); }
    }
    /* 구슬 · 감귤 (아이템 원화) */
    const orbImg = SPR.getImg('item:orb'), citImg = SPR.getImg('item:citrus');
    const tNow = performance.now();
    for (const o of G.orbs) {
      if (o.heal) {
        const bob = Math.sin(tNow / 280 + (o.born || 0)) * 2.5;
        if (citImg) {
          const gl = c.createRadialGradient(o.x, o.y + bob, 2, o.x, o.y + bob, 28);
          gl.addColorStop(0, 'rgba(255,196,96,.45)'); gl.addColorStop(1, 'rgba(255,140,40,0)');
          c.fillStyle = gl; c.beginPath(); c.arc(o.x, o.y + bob, 28, 0, TAU); c.fill();
          SPR.drawSprite(c, 'item:citrus', SPR.SPRITE_SPEC.item, 0, o.x, o.y + bob + 13, .46, false);
        } else {
          c.fillStyle = '#ff9f2e'; c.strokeStyle = '#fff'; c.lineWidth = 2;
          c.beginPath(); c.arc(o.x, o.y, 8, 0, TAU); c.fill(); c.stroke();
        }
        continue;
      }
      const s = o.v >= 16 ? 8 : o.v >= 8 ? 6.5 : o.v >= 4 ? 5.5 : 4.5;
      if (orbImg) {
        if (o.v >= 8) {
          const gi = o.v >= 16 ? 1 : 0;
          if (!OS._orbGlow) {
            OS._orbGlow = [0, 1].map(k => overlayCanvas('orb' + k, 56, 56, (x, w, h) => {
              const g = x.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
              g.addColorStop(0, k ? 'rgba(255,226,140,.55)' : 'rgba(140,226,255,.48)');
              g.addColorStop(1, 'rgba(120,200,255,0)');
              x.fillStyle = g; x.fillRect(0, 0, w, h);
            }));
          }
          const gsz = Math.round(s * 4.2);
          c.drawImage(OS._orbGlow[gi], o.x - gsz / 2, o.y - gsz / 2, gsz, gsz);
        }
        SPR.drawSprite(c, 'item:orb', SPR.SPRITE_SPEC.item, 0, o.x, o.y + s, s / 26, false);
      } else {
        c.fillStyle = o.v >= 16 ? '#ffd76a' : o.v >= 8 ? '#ffb84d' : o.v >= 4 ? '#5fe0ff' : '#7dff8a';
        c.beginPath(); c.moveTo(o.x, o.y - s); c.lineTo(o.x + s * .8, o.y); c.lineTo(o.x, o.y + s); c.lineTo(o.x - s * .8, o.y); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.stroke();
      }
    }
    /* 상자 */
    for (const ch of G.chests) {
      if (ch.opened) continue;
      const bob = Math.sin(ch.ph * 2) * 3;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(ch.x, ch.y + 12, 18, 6, 0, 0, TAU); c.fill();
      c.fillStyle = ch.awaken ? '#c98a2e' : '#8a5a2a'; c.strokeStyle = '#ffe08a'; c.lineWidth = 2.5;
      c.beginPath(); c.roundRect ? c.roundRect(ch.x - 17, ch.y - 22 + bob, 34, 28, 5) : c.rect(ch.x - 17, ch.y - 22 + bob, 34, 28); c.fill(); c.stroke();
      c.fillStyle = '#ffe08a'; c.fillRect(ch.x - 17, ch.y - 10 + bob, 34, 4);
      c.beginPath(); c.arc(ch.x, ch.y - 6 + bob, 3.5, 0, TAU); c.fill();
      c.fillStyle = '#ffd76a'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center';
      c.fillText(T('hud.cells', { n: ch.count }, '{n}칸'), ch.x, ch.y - 26 + bob);
    }
    /* 적 */
    for (const e of G.en) {
      const fade = e.fade || 0;
      if (fade >= 1) continue;
      c.globalAlpha = 1 - fade;
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(e.x, e.y + e.r * .8, e.r, e.r * .4, 0, 0, TAU); c.fill();
      const art = SPR.ENEMY_ART[e.arch];
      let drew = false;
      if (art) {
        const ms = art.h / art.bodyH;
        const fr = art.frames > 1 ? (Math.floor(tNow / (art.frames >= 4 ? 120 : 150) + e.ph * 2.4) % art.frames) : 0;
        const bob = e.arch === 'bat' ? Math.sin(tNow / 170 + e.ph) * 3 : 0;
        drew = SPR.drawSprite(c, 'mob:' + e.arch, art.spec, fr, e.x, e.y + e.r * .95 + bob, ms, e.x > G.p.x,
          e.hitT > 0 ? 'brightness(3.1) saturate(.2)' : null);
      }
      if (!drew) {
        shapePath(c, e.shape, e.x, e.y + (e.shape === 'tri' ? Math.sin(e.ph) * 2 : 0), e.r);
        c.fillStyle = e.hitT > 0 ? '#fff' : e.col; c.fill();
        c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#ffec9e'; c.fillRect(e.x - e.r * .45, e.y - e.r * .25, 3, 3); c.fillRect(e.x + e.r * .45 - 3, e.y - e.r * .25, 3, 3);
      }
      /* 피격 반응 — 하얀 윤곽 링 + 짧은 섬광 (적·장수 공통) */
      if (e.hitT > 0) {
        const ha = Math.min(1, e.hitT * 9);
        c.fillStyle = `rgba(255,255,255,${.26 * ha})`;
        c.beginPath(); c.arc(e.x, e.y, e.r + 5, 0, TAU); c.fill();
        c.strokeStyle = `rgba(255,255,255,${.92 * ha})`; c.lineWidth = 2.6;
        c.beginPath(); c.arc(e.x, e.y, e.r + 5, 0, TAU); c.stroke();
      }
      /* 장수는 그림이 커서 접촉 반경(e.r)이 안 보인다 — 점선 코어로 따로 표시 */
      if (e.elite && e.hitT <= 0) {
        c.setLineDash([3, 3]);
        c.strokeStyle = 'rgba(255,168,224,.42)'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(e.x, e.y, e.r, 0, TAU); c.stroke();
        c.setLineDash([]);
      }
      /* 원거리 몹 발사 예고 — 쏘기 직전 불빛이 모인다 (쏘는 순간을 알 수 있게) */
      if ((e.arch === 'ranged' || e.arch === 'elite_c') && e.fireT > 0 && e.fireT < .5) {
        const k = 1 - e.fireT / .5;
        c.fillStyle = `rgba(255,150,60,${.10 + .34 * k})`;
        c.beginPath(); c.arc(e.x, e.y - e.r * .2, e.r * (1 + k * .7), 0, TAU); c.fill();
        c.strokeStyle = `rgba(255,224,160,${.30 + .55 * k})`; c.lineWidth = 1.6;
        c.beginPath(); c.arc(e.x, e.y - e.r * .2, e.r * (1.15 + k * .8), 0, TAU); c.stroke();
      }
      if (e.elite) {
        c.fillStyle = '#300'; c.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2, 4);
        c.fillStyle = '#ff5a5a'; c.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2 * Math.max(0, e.hp / e.maxhp), 4);
        c.fillStyle = '#ffe08a'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.fillText(T('hud.elite', null, '장수'), e.x, e.y - e.r - 14);
      }
      if (e.st === 'tele') {
        c.strokeStyle = `rgba(255,70,70,${.5 + .4 * Math.sin(performance.now() / 60)})`; c.lineWidth = 4;
        c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + e.dx * 220, e.y + e.dy * 220); c.stroke();
      }
      if (e.aura) { c.strokeStyle = 'rgba(200,60,140,.3)'; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, e.aura, 0, TAU); c.stroke(); }
    }
    c.globalAlpha = 1;
    /* 적 원거리 탄('불티') — 예전에는 판정만 있고 그림이 없어서
       '안 맞았는데 피해'로 느껴지는 주범이었다. 발광·밑선·나에게 닿는 반경까지 그린다. */
    for (const b of G.bullets) {
      const bd = Math.hypot(b.x - p.x, b.y - p.y);
      const near = clamp(1 - (bd - 46) / 150, 0, 1);
      const fl = .82 + .18 * Math.sin(performance.now() / 55 + b.x * .3);
      const R = 15 + near * 9;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(b.x, b.y + 10, 5, 2.4, 0, 0, TAU); c.fill();
      const bg2 = c.createRadialGradient(b.x, b.y, 1, b.x, b.y, R);
      bg2.addColorStop(0, 'rgba(255,240,196,.95)');
      bg2.addColorStop(.34, `rgba(255,150,60,${.80 * fl})`);
      bg2.addColorStop(1, 'rgba(255,80,20,0)');
      c.fillStyle = bg2; c.beginPath(); c.arc(b.x, b.y, R, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(60,20,8,.9)'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(b.x, b.y, b.r + 1.4, 0, TAU); c.stroke();
      c.fillStyle = '#fff6d4'; c.beginPath(); c.arc(b.x, b.y, b.r * .66, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,120,50,.55)'; c.beginPath();
      c.arc(b.x - b.vx * .022, b.y - b.vy * .022, b.r * .78, 0, TAU); c.fill();
      /* 판정 경계 점선은 캐릭터 코어 링을 없애면서 함께 뺐다 — 탄 자체 발광·테두리만 깔끔하게 남긴다 */
    }
    /* 플레이어 */
    drawFieldPlayer(c, G, sil);
    /* 무기 시각 */
    if (G.weapons.mist) {
      const rad = G.mistRad || 72, pul = 1 + Math.sin(G.t * 3) * .04;
      const gr = c.createRadialGradient(p.x, p.y, rad * .2, p.x, p.y, rad * pul);
      gr.addColorStop(0, 'rgba(210,200,255,.05)'); gr.addColorStop(.75, 'rgba(200,185,250,.22)'); gr.addColorStop(1, 'rgba(200,185,250,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, rad * pul, 0, TAU); c.fill();
    }
    if (G.weapons.fire) {
      const n = G.fireN || 2, R = G.fireR || 65;
      for (let i = 0; i < n; i++) {
        const a = (G.fireA || 0) + i / n * TAU, fx = p.x + Math.cos(a) * R, fy = p.y + Math.sin(a) * R;
        for (let k = 3; k >= 0; k--) {
          c.fillStyle = k ? `rgba(255,${120 + k * 30},40,${.22 - k * .04})` : '#ffb347';
          c.beginPath(); c.arc(p.x + Math.cos(a - k * .12) * R, p.y + Math.sin(a - k * .12) * R, 11 - k * 1.5, 0, TAU); c.fill();
        }
        c.fillStyle = '#fff3c0'; c.beginPath(); c.arc(fx, fy, 4.5, 0, TAU); c.fill();
      }
    }
    /* 갈옷 방어막 — 남은 막 수만큼 천결 두름이 몸을 감싼다 */
    if (G.weapons.cloth && G.shield > 0) {
      const ph = performance.now() / 420;
      for (let i = 0; i < Math.min(3, G.shield + 1); i++) {
        const rr = 25 + i * 3.5;
        c.strokeStyle = `rgba(255,214,138,${.48 - i * .11})`; c.lineWidth = 3.2 - i * .7;
        c.beginPath(); c.ellipse(p.x, p.y - 13, rr, rr * 1.16, 0, 0, TAU); c.stroke();
      }
      c.fillStyle = `rgba(255,228,166,${.10 + .05 * Math.sin(ph)})`;
      c.beginPath(); c.arc(p.x, p.y - 15, 26, 0, TAU); c.fill();
    }
    for (const w of G.wind) {
      const al = Math.min(1, w.life / .4, (w.max - w.life) / .25 + .2);
      c.strokeStyle = `rgba(120,240,215,${.5 * al})`; c.lineWidth = 3;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w.x, w.y, w.r * (.35 + i * .3), w.a + i * 2, w.a + i * 2 + 3.4); c.stroke(); }
      c.fillStyle = `rgba(120,240,215,${.1 * al})`; c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.fill();
    }
    /* 투사체 */
    for (const q of G.proj) {
      if (q.kind === 'arrow') {
        const a = Math.atan2(q.vy, q.vx);
        const sp = Math.hypot(q.vx, q.vy) || 1;
        /* 억새 화살 — 속도 잔상 + 옅은 발광으로 작은 화살도 눈에 띄게 */
        for (let i = 3; i >= 1; i--) {
          c.fillStyle = `rgba(233,245,176,${.20 * (1 - i / 4)})`;
          c.beginPath(); c.arc(q.x - q.vx / sp * i * 11, q.y - q.vy / sp * i * 11, 4.6 - i * .7, 0, TAU); c.fill();
        }
        c.save(); c.translate(q.x, q.y);
        const ag = c.createRadialGradient(0, 0, 1, 0, 0, 22);
        ag.addColorStop(0, 'rgba(226,246,158,.26)'); ag.addColorStop(1, 'rgba(180,220,110,0)');
        c.fillStyle = ag; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill();
        c.rotate(a);
        c.fillStyle = '#e9f5b0'; c.strokeStyle = '#9bb060'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, 4); c.lineTo(-4, 0); c.lineTo(-8, -4); c.closePath(); c.fill(); c.stroke();
        c.restore();
      } else if (q.kind === 'boom') {
        /* 동백 부메랑 — 회전 궤적 잔상 + 빛 테두리 */
        const dirS = q.dir || 1;
        for (let i = 4; i >= 1; i--) {
          const d2 = q.dist - dirS * i * 16;
          if (d2 < 0) continue;
          const gx = q.ox + Math.cos(q.a) * d2, gy2 = q.oy + Math.sin(q.a) * d2;
          c.save(); c.translate(gx, gy2); c.rotate(q.rot - dirS * i * .55);
          c.fillStyle = `rgba(255,120,150,${.18 * (1 - i / 5)})`;
          c.beginPath(); c.ellipse(0, 0, 14, 9, 0, 0, TAU); c.fill();
          c.restore();
        }
        c.save(); c.translate(q.x, q.y);
        const bg = c.createRadialGradient(0, 0, 2, 0, 0, 26);
        bg.addColorStop(0, 'rgba(255,150,180,.28)'); bg.addColorStop(1, 'rgba(255,110,150,0)');
        c.fillStyle = bg; c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill();
        c.rotate(q.rot);
        c.fillStyle = '#ff6b8a'; c.strokeStyle = 'rgba(255,250,220,.95)'; c.lineWidth = 2.4;
        c.beginPath(); c.ellipse(0, 0, 16, 11, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#ffd76a'; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill();
        c.restore();
      } else if (q.kind === 'petal') {
        c.fillStyle = q.col; c.beginPath(); c.ellipse(q.x, q.y, 6, 3, q.rot || 0, 0, TAU); c.fill();
      } else if (q.kind === 'stone') {
        /* 각성 파편 — 작은 현무암 조각이 회전하며 날아간다 */
        const sp = Math.hypot(q.vx, q.vy) || 1;
        for (let i = 3; i >= 1; i--) {
          c.fillStyle = `rgba(226,206,160,${.20 * (1 - i / 4)})`;
          c.beginPath(); c.arc(q.x - q.vx / sp * i * 9, q.y - q.vy / sp * i * 9, q.r * (1 - i * .16), 0, TAU); c.fill();
        }
        drawBasalt(c, q.x, q.y, q.r * 1.15, q.rot, 1);
      } else {
        c.save(); c.translate(q.x, q.y); c.rotate(q.rot);
        c.fillStyle = '#9b7a4a'; c.strokeStyle = '#4a3418'; c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, q.r, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(-q.r * .7, 0); c.lineTo(q.r * .7, 0); c.stroke();
        c.restore();
      }
    }
    /* 광선(작살) · 낙뢰 */
    for (const bm of G.beams) {
      const dur = bm.dur || .16;
      const born = clamp(1 - bm.t / dur, 0, 1);
      const al = clamp(bm.t / Math.min(.34, dur), 0, 1);
      if (bm.bolt) {
        /* 다단 플래시 — 남은 시간에 따라 깜빡이며 굵은 번개가 꽂힌다(바닥이 보이는 최소 밝기는 보장) */
        const fl = clamp(.74 + .26 * Math.cos(born * 34), .56, 1);
        drawBolt(c, bm.x0, bm.y0, bm.x1, bm.y1, { alpha: al * fl, glow: 16, mid: 7, core: 4.2, branch: 3 });
        drawBolt(c, bm.x0 + rnd(-26, 26), bm.y0, bm.x1, bm.y1, { alpha: al * fl * .5, glow: 10, mid: 4.5, core: 2.8, branch: 1 });
        boltSparks(c, bm.x1, bm.y1, born, clamp(bm.t / dur, 0, 1));
      } else if (bm.spear) {
        /* 해녀 작살 — 굵은 물빛 관통 궤적 + 궤적 위 물방울 + 끝 물보라 */
        const ang = Math.atan2(bm.y1 - bm.y0, bm.x1 - bm.x0);
        c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
        drawLance(c, bm.x0, bm.y0, bm.x1, bm.y1, al, bm.w * 1.15);
        for (let i = 1; i <= 7; i++) {
          const f = i / 8, wob = Math.sin(born * 22 + i * 1.9) * 10 * (1 - f);
          const cx2 = bm.x0 + (bm.x1 - bm.x0) * f + Math.cos(ang + 1.57) * wob;
          const cy2 = bm.y0 + (bm.y1 - bm.y0) * f + Math.sin(ang + 1.57) * wob;
          const ln = 6 + 9 * (1 - f);
          c.strokeStyle = `rgba(232,250,255,${al * (.20 + .38 * (1 - f))})`;
          c.lineWidth = 1.6 + 1.5 * (1 - f);
          c.beginPath(); c.moveTo(cx2 - Math.cos(ang) * ln, cy2 - Math.sin(ang) * ln); c.lineTo(cx2, cy2); c.stroke();
        }
        const tipR = 9 + born * 10;
        c.fillStyle = `rgba(225,248,255,${al * .30})`;
        c.beginPath(); c.arc(bm.x1, bm.y1, tipR * .8, 0, TAU); c.fill();
        /* 물보라 — 작은 가시 여러 가닥 */
        for (let i = 0; i < 7; i++) {
          const a2 = ang + (i / 7) * TAU + born * 2.2;
          c.strokeStyle = `rgba(255,255,255,${al * (.30 + .35 * (1 - born))})`;
          c.lineWidth = 2.2 - born;
          c.beginPath(); c.moveTo(bm.x1, bm.y1);
          c.lineTo(bm.x1 + Math.cos(a2) * tipR * (1.1 + (i % 3) * .35), bm.y1 + Math.sin(a2) * tipR * (1.1 + (i % 3) * .35)); c.stroke();
        }
        c.fillStyle = `rgba(255,255,255,${al})`;
        c.beginPath(); c.arc(bm.x1, bm.y1, 3.2 + (1 - born) * 2.4, 0, TAU); c.fill();
        c.restore();
      } else {
        c.strokeStyle = `rgba(190,235,255,${al * .85})`; c.lineWidth = bm.w;
        c.beginPath(); c.moveTo(bm.x0, bm.y0); c.lineTo(bm.x1, bm.y1); c.stroke();
        c.strokeStyle = `rgba(255,255,255,${al})`; c.lineWidth = 3; c.stroke();
      }
    }
    /* 지뢰 */
    for (const mn of G.mines) {
      c.fillStyle = 'rgba(80,50,30,.9)'; c.strokeStyle = '#ffa24a'; c.lineWidth = 2;
      c.beginPath(); c.arc(mn.x, mn.y, 9 + Math.sin(mn.ph) * 1.5, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = mn.arm > 0 ? '#ff6a4a' : '#ffe08a'; c.beginPath(); c.arc(mn.x, mn.y, 3, 0, TAU); c.fill();
    }
    /* 물사슬(연쇄) — 굵은 물빛 글로우 + 흰 코어 + 노드 전기 스파크 */
    for (const ch of G.chains || []) {
      const al = clamp(ch.life / .34, 0, 1);
      const path = [];
      ch.pts.forEach((q, i) => {
        if (!i) { path.push(q); return; }
        const pq = ch.pts[i - 1];
        path.push([(pq[0] + q[0]) / 2 + rnd(-6, 6), (pq[1] + q[1]) / 2 + rnd(-6, 6)], q);
      });
      c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = `rgba(90,170,240,${al * .26})`; c.lineWidth = 18; strokePts(c, path);
      c.strokeStyle = `rgba(120,210,255,${al * .78})`; c.lineWidth = 7; strokePts(c, path);
      c.strokeStyle = `rgba(235,250,255,${al})`; c.lineWidth = 2.4; strokePts(c, path);
      for (const q of ch.pts) {
        c.fillStyle = `rgba(180,240,255,${al * .55})`;
        c.beginPath(); c.arc(q[0], q[1], 9, 0, TAU); c.fill();
        c.fillStyle = `rgba(255,255,255,${al})`;
        c.beginPath(); c.arc(q[0], q[1], 3.2, 0, TAU); c.fill();
        for (let i = 0; i < 3; i++) {
          const a = rnd(0, TAU), ln = rnd(5, 13);
          c.strokeStyle = `rgba(190,245,255,${al * .8})`; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] + Math.cos(a) * ln, q[1] + Math.sin(a) * ln); c.stroke();
        }
      }
      c.restore();
    }
    /* 파동 — 외곽 글로우 + 밝은 코어 두 겹으로 바닥에서도 도드라지고, 사라질 때까지 최소 밝기를 지킨다 */
    for (const w of G.waves) {
      const k = clamp(.28 + w.t * 1.8, .28, .96), col = w.col || '255,220,150';
      c.strokeStyle = `rgba(${col},${k * .34})`; c.lineWidth = 20;
      c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke();
      c.strokeStyle = `rgba(${col},${k * .95})`; c.lineWidth = 7;
      c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke();
      c.strokeStyle = `rgba(255,252,238,${k * .70})`; c.lineWidth = 2.2;
      c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke();
    }
    /* 날아가는 현무암 돌멩이 — 출발점에서 목표점으로 포물선을 그리며 회전한다 */
    for (const z of G.zones) {
      if (z.k !== 'throw' || z.done) continue;
      const u = clamp(1 - z.t / (z.dur || .42), 0, 1);
      const arcH = z.arc || 86;
      const posAt = k => {
        k = clamp(k, 0, 1);
        return [lerp(z.fromX, z.x, k), lerp(z.fromY, z.y, k) - arcH * 4 * k * (1 - k)];
      };
      const [px, py] = posAt(u);
      const gy = lerp(z.fromY, z.y, u);
      /* 궤적 잔상 */
      for (let i = 4; i >= 1; i--) {
        const [ax, ay] = posAt(u - i * .055);
        const [bx2, by2] = posAt(u - i * .055 + .025);
        c.save(); c.translate(ax, ay); c.rotate(Math.atan2(by2 - ay, bx2 - ax));
        c.fillStyle = `rgba(226,206,160,${.22 * (1 - i / 5)})`;
        c.beginPath(); c.ellipse(0, 0, 10 - i * 1.4, 5.4 - i * .6, 0, 0, TAU); c.fill();
        c.restore();
      }
      /* 바닥 그림자 */
      const h = Math.max(0, gy - py);
      const shk = clamp(1 - h / (arcH + 1), .3, 1);
      c.fillStyle = `rgba(0,0,0,${.18 + .14 * u})`;
      c.beginPath(); c.ellipse(px, gy + 2, 11 * shk, 4.4 * shk, 0, 0, TAU); c.fill();
      /* 돌 자체 */
      const glow = c.createRadialGradient(px, py, 1, px, py, 34);
      glow.addColorStop(0, 'rgba(255,236,190,.26)'); glow.addColorStop(1, 'rgba(255,210,140,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(px, py, 34, 0, TAU); c.fill();
      drawBasalt(c, px, py, 13.5, (z.spin || 0) + u * 9, 1);
    }
    /* 보스 등장 실루엣 */
    if (G.tboss) drawTopBoss(c, G.tboss, sil);
    /* 파티클/숫자 */
    for (const q of G.parts) {
      c.globalAlpha = Math.min(1, q.life * 3); c.fillStyle = q.col;
      c.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    }
    c.globalAlpha = 1;
    c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
    for (const t of G.txt) {
      c.globalAlpha = Math.min(1, t.life * 3);
      c.fillStyle = '#000'; c.fillText(t.s, t.x + 1, t.y + 1);
      c.fillStyle = t.col; c.fillText(t.s, t.x, t.y);
    }
    c.globalAlpha = 1;
    c.restore();
  }

  function drawFieldPlayer(c, G, sil) {
    const p = G.p, hero = HEROES[G.hero];
    const blink = p.inv > 0 && Math.floor(p.inv * 20) % 2 === 0;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(p.x, p.y + 11, 14, 5, 0, 0, TAU); c.fill();
    if (blink && !sil) c.globalAlpha = .5;
    const frName = p.hp <= 0 ? 'field_down' : (p.hurtT > 0 ? 'field_hit' : (p.walk ? 'field_walk' : 'field_idle'));
    const img = SPR.getImg(SPR.sprKey(G.hero, frName));
    if (img && !sil) {
      const frame = p.hp <= 0 ? (Math.floor(performance.now() / 220) % 2) : p.hurtT > 0 ? 0 : p.walk ? (Math.floor(p.walk) % 4) : 0;
      if (SPR.drawSprite(c, SPR.sprKey(G.hero, frName), SPR.SPRITE_SPEC.field, frame, p.x, p.y + 12, 0.52, p.fx < 0)) {
        c.globalAlpha = 1;
        fieldHitVisual(c, p);
        return;
      }
      c.globalAlpha = 1;
    }
    shapePath(c, hero.shape, p.x, p.y, 14);
    c.fillStyle = sil ? '#0a0a10' : hero.col;
    c.fill(); c.strokeStyle = sil ? 'rgba(255,240,200,.9)' : '#fff'; c.lineWidth = 2.5; c.stroke();
    if (!sil) { c.fillStyle = '#1b1b25'; c.beginPath(); c.arc(p.x + p.fx * 8, p.y + p.fy * 8, 3, 0, TAU); c.fill(); }
    fieldHitVisual(c, p);
  }

  /* 필드 — 평소에는 아무 판정선도 그리지 않는다(청록 코어 링·중심점 제거).
     남기는 것은 피격 순간 붉은 충격 링과 무적 보호막뿐이다. */
  function fieldHitVisual(c, p) {
    const H = OS.HIT_PLAYER || [{ dy: -21, r: 8 }, { dy: -6, r: 7.5 }];
    if (p.hurtFx > 0) {
      const k = 1 - p.hurtFx / (p.hurtMax || .5);
      hitBurst(c, p.x, p.y + H[1].dy, H[1].r + 2, k, HURT_RGB);
      hitBurst(c, p.x, p.y + H[0].dy, H[0].r, Math.max(0, k - .12), HURT_RGB);
    }
    if (p.inv > 0 && p.hp > 0) invulnShell(c, p.x, p.y - 17, 22, p.inv, .5);
    if (dbgHit()) hitRingsDebug(c, [{ x: p.x, y: p.y + H[0].dy, r: H[0].r }, { x: p.x, y: p.y + H[1].dy, r: H[1].r }]);
  }

  function drawTopBoss(c, b, sil) {
    const t = performance.now() / 1000, R = 46;
    c.fillStyle = 'rgba(40,20,60,.35)'; c.beginPath(); c.arc(b.x, b.y, R * 1.9 + Math.sin(t * 3) * 6, 0, TAU); c.fill();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(b.x, b.y + R * .8, R, R * .35, 0, 0, TAU); c.fill();
    const img = SPR.getImg('boss:idle');
    if (img) {
      const sc = b.final ? .58 : .46;
      c.fillStyle = 'rgba(150,90,220,.16)';
      c.beginPath(); c.ellipse(b.x, b.y - 70 * sc, 120 * sc, 150 * sc, 0, 0, TAU); c.fill();
      SPR.drawCellFiltered(c, img, SPR.SPRITE_SPEC.boss, 0, b.x, b.y + R * .9, sc, false, 'brightness(0.22) saturate(1.5)', .96);
      return;
    }
    c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, rr = R * (1 + Math.sin(a * 5 + t * 4) * .08); i ? c.lineTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr) : c.moveTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = sil ? '#050508' : '#3a2458'; c.fill();
    c.strokeStyle = sil ? 'rgba(200,160,255,.9)' : '#a77bff'; c.lineWidth = 3; c.stroke();
    if (!sil) { c.fillStyle = '#ff4a6a'; c.beginPath(); c.arc(b.x - 15, b.y + 4, 6, 0, TAU); c.arc(b.x + 15, b.y + 4, 6, 0, TAU); c.fill(); }
  }

  OS.renderTop = function (c, vw, vh, ox, oy, sil) {
    if (!OS.G) return;
    const G = OS.G, p = G.p, cx = p.x - ox, cy = p.y - oy;
    drawFieldGround(c, vw, vh, cx, cy, sil);
    drawFieldEffects(c, cx, cy, sil);
    if (!sil) {
      const vg = overlayCanvas('vig', vw, vh, (x, w, h) => {
        const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .34, w / 2, h / 2, Math.max(w, h) * .78);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
      });
      c.drawImage(vg, 0, 0, vw, vh);
    }
    /* 안개 */
    if (G.fogOn && !sil) {
      const fw2 = Math.max(1, Math.round(vw / 2)), fh2 = Math.max(1, Math.round(vh / 2));
      const fg = overlayCanvas('fog', fw2, fh2, (x, w, h) => {
        const g = x.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, 210);
        g.addColorStop(0, 'rgba(120,150,150,0)'); g.addColorStop(1, 'rgba(70,100,102,.72)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
      });
      c.drawImage(fg, 0, 0, vw, vh);
    }
  };

  /* ================= HUD (필드) ================= */
  function hpBar(c, x, y, w, h, v, col) {
    c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(x - 1, y - 1, w + 2, h + 2);
    c.fillStyle = '#3a1010'; c.fillRect(x, y, w, h);
    c.fillStyle = col; c.fillRect(x, y, w * clamp(v, 0, 1), h);
  }
  function txt(c, s, x, y, size, col, align) {
    /* ?test=1 — 화면에 그려진 글자를 모아 다국어 누수 검사에 쓴다 */
    if (OS.TEST) { if (!OS.txtLog) OS.txtLog = []; OS.txtLog.push(String(s)); if (OS.txtLog.length > 400) OS.txtLog.shift(); }
    c.font = `900 ${size}px 'Noto Sans KR',sans-serif`; c.textAlign = align || 'left';
    c.fillStyle = 'rgba(0,0,0,.72)'; c.fillText(s, x + 1, y + 1.5);
    c.fillStyle = col || '#fff'; c.fillText(s, x, y);
  }
  function iconBox(c, x, y, s, col, lv, kind) {
    c.fillStyle = col; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect ? c.roundRect(x, y, s, s, 5) : c.rect(x, y, s, s); c.fill(); c.stroke();
    c.fillStyle = '#10121a'; c.font = '900 ' + Math.round(s * .55) + 'px sans-serif'; c.textAlign = 'center';
    c.fillText(kind, x + s / 2, y + s * .64);
    c.fillStyle = '#fff'; c.font = '900 9px sans-serif'; c.fillText(lv, x + s / 2, y + s + 9);
  }
  OS.renderHudTop = function (c) {
    const G = OS.G, p = G.p, sa = OS.SA;
    const t0 = sa.t, L = sa.l + 10;
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, t0, OS.W, 9);
    c.fillStyle = '#5fe0ff'; c.fillRect(0, t0, OS.W * (G.xp / G.next), 9);
    txt(c, 'Lv ' + G.lvl, L, t0 + 31, 16, '#ffe9a8');
    hpBar(c, L + 52, t0 + 20, Math.min(120, OS.W - 250), 12, p.hp / p.maxhp, '#ff5a5a');
    txt(c, Math.ceil(p.hp) + '/' + p.maxhp, L + 52, t0 + 47, 11, '#ffd0d0');
    const left = C.BOSS_TIMES[Math.min(G.bossIdx, 1)] - G.t;
    txt(c, fmt(G.t), OS.W / 2 + 14, t0 + 34, 20, '#fff', 'center');
    let sub = '';
    if (G.finalWon) sub = T('hud.finalWon', null, '오름 정복!');
    else if (OS.mode === 'warn') sub = T('hud.warn', null, '대요괴 출현!');
    else if (G.bossIdx === 0) sub = T('hud.toMid', { t: fmt(left) }, '중간 보스까지 {t}');
    else sub = T('hud.toFinal', { t: fmt(left) }, '최종 보스까지 {t}');
    txt(c, sub, OS.W / 2 + 14, t0 + 50, 10.5, left < 30 || OS.mode === 'warn' ? '#ff9a9a' : '#e6d6bd', 'center');
    txt(c, T('hud.kills', { n: G.kills }, '처치 {n}'), L, t0 + 65, 11, '#e6d6bd');
    /* 무기·패시브 아이콘 */
    const heroW = HEROES[G.hero].w;
    const items = [heroW, ...Object.keys(G.weapons).filter(k => k !== heroW), ...Object.keys(G.pas)];
    let ix = L, iy = t0 + 74;
    for (let i = 0; i < items.length && i < 8; i++) {
      const id = items[i];
      if (G.weapons[id]) {
        const max = id === heroW ? C.MAXL_U : C.MAXL_S;
        const col = G.awakened[id] ? '#ffd76a' : (UNIQ[id] || SUBS[id]).kind === 'mist' ? '#b9a6e8' : '#7fb8d8';
        iconBox(c, ix, iy, 20, col, (G.awakened[id] ? '★' : G.weapons[id]), (UNIQ[id] || SUBS[id]).name.charAt(0));
      } else if (PASC[id]) {
        iconBox(c, ix, iy, 20, PASC[id].col, G.pas[id], PASC[id].name.charAt(0));
      }
      ix += 26;
    }
    /* 조이스틱 */
    if (OS.IN.joy.on) {
      const j = OS.IN.joy;
      c.strokeStyle = 'rgba(255,240,210,.4)'; c.lineWidth = 2; c.fillStyle = 'rgba(0,0,0,.18)';
      c.beginPath(); c.arc(j.ox, j.oy, 56, 0, TAU); c.fill(); c.stroke();
      const dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy), m = Math.min(d, 50), kx = d ? dx / d * m : 0, ky = d ? dy / d * m : 0;
      c.fillStyle = 'rgba(255,235,200,.72)'; c.beginPath(); c.arc(j.ox + kx, j.oy + ky, 25, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.stroke();
    } else if (G.t < 7 && G.levelups === 0 && OS.mode === 'top') {
      txt(c, T('hud.hint', null, '화면을 눌러 끌면 이동 · 공격은 자동'), OS.W / 2, OS.H - sa.b - 96, 12.5, '#fff3d0', 'center');
    }
    if (OS.mode === 'top' && G.chests.length) {
      const ch = G.chests.find(c2 => !c2.opened);
      if (ch) {
        const sx = ch.x - (p.x - OS.W / 2), sy = ch.y - (p.y - OS.H / 2);
        if (sx < 0 || sx > OS.W || sy < 0 || sy > OS.H) {
          const ang = Math.atan2(sy - OS.H / 2, sx - OS.W / 2);
          const ex = OS.W / 2 + Math.cos(ang) * (Math.min(OS.W, OS.H) * .38), ey = OS.H / 2 + Math.sin(ang) * (Math.min(OS.W, OS.H) * .38);
          c.save(); c.translate(ex, ey); c.rotate(ang);
          c.fillStyle = '#ffd76a'; c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, 8); c.lineTo(-8, -8); c.closePath(); c.fill(); c.restore();
        }
      }
    }
    if (G.victoryT > 0) {
      txt(c, T('hud.finalWon', null, '오름 정복!'), OS.W / 2, OS.H * .38, 38, '#ffe08a', 'center');
      txt(c, T('hud.victory', { boss: STAGES[G.stage].final }, '{boss}를 물리쳤습니다'), OS.W / 2, OS.H * .38 + 30, 13.5, '#fff', 'center');
    }
    /* 기믹 표시 */
    const st = STAGES[G.stage];
    if (st.gimmick === 'fog' && G.fogOn) txt(c, T('hud.fog', null, '안개 · 구슬 XP +20%'), OS.W / 2, OS.SA.t + 122, 11, '#cfe6e2', 'center');
    if (OS.mode === 'top' && G.gim && G.gim.phase === 1) txt(c, T('hud.gust', null, '돌풍 예고!'), OS.W / 2, OS.H * .22, 18, '#ffe6a8', 'center');
    if (st.gimmick === 'lava') { /* zones가 표시 */ }
  };

  OS.renderWarnFx = function (c) {
    const G = OS.G;
    const k = clamp(G.warnT / 1.9, 0, 1);
    const gr = c.createRadialGradient(OS.W / 2, OS.H / 2, OS.H * .2, OS.W / 2, OS.H / 2, OS.H * .78);
    gr.addColorStop(0, 'rgba(30,10,50,0)'); gr.addColorStop(1, `rgba(30,10,50,${.78 * k})`);
    c.fillStyle = gr; c.fillRect(0, 0, OS.W, OS.H);
    if (Math.floor(G.warnT * 4) % 2 === 0) {
      c.fillStyle = 'rgba(200,30,60,.88)'; c.fillRect(0, OS.H * .3 - 24, OS.W, 48);
      const nm = G.tboss && G.tboss.final ? STAGES[G.stage].final : STAGES[G.stage].mid;
      txt(c, T('hud.warnBanner', { name: nm }, '⚠ {name} 출현'), OS.W / 2, OS.H * .3 + 8, 18, '#fff', 'center');
    }
  };

  /* ================= 전환 ================= */
  const HZOFF = () => OS.H / Math.tan(1.2);
  function drawTilted(c, img, OS_, ipx, ipy, a, dpx, dpy) {
    const D = OS.H, sa = Math.sin(a), ca = Math.cos(a), OW = img.width / OS_, OH = img.height / OS_, STEP = 6;
    for (let sy = 0; sy < OH; sy += STEP) {
      const dv0 = sy - ipy, dv1 = Math.min(OH, sy + STEP) - ipy;
      const s0 = D / Math.max(D * .3, D - dv0 * sa), s1 = D / Math.max(D * .3, D - dv1 * sa);
      const y0 = dpy + dv0 * ca * s0, y1 = dpy + dv1 * ca * s1;
      if (y1 < -4 || y0 > OS.H + 4) continue;
      const s = (s0 + s1) / 2;
      let x0 = dpx - ipx * s, w = OW * s;
      if (x0 > -10 || x0 + w < OS.W + 10) { const ext = Math.max(x0 + 10, OS.W + 10 - (x0 + w)); x0 -= ext; w += ext * 2; }
      c.drawImage(img, 0, Math.round(sy * OS_), img.width, Math.max(1, Math.round(Math.min(STEP, OH - sy) * OS_)), x0, y0, w, Math.max(1, y1 - y0 + .8));
    }
    if (sa > .05) {
      const hz = dpy - D * ca / sa;
      const gr = c.createLinearGradient(0, hz - 10, 0, hz + 170);
      gr.addColorStop(0, 'rgba(217,132,90,1)'); gr.addColorStop(1, 'rgba(217,132,90,0)');
      c.fillStyle = gr; c.fillRect(0, hz - 10, OS.W, 180);
    }
  }
  OS.renderTrans = function (c) {
    const TR = OS.TR, S = OS.S;
    if (!TR) return;
    const p = TR.t / TR.dur, k = TR.dir === 1 ? p : 1 - p;
    const tk = ease(clamp(k / .62, 0, 1)), a = tk * 1.2;
    const sideP = { x: S ? S.p.x - S.cam : OS.W / 2, y: OS.GY };
    const dpx = lerp(OS.W / 2, sideP.x, tk), dpy = lerp(OS.H / 2, sideP.y, tk);
    const hz = OS.GY - HZOFF();
    const st = STAGES[OS.G.stage];
    const sky = c.createLinearGradient(0, 0, 0, OS.H);
    sky.addColorStop(0, st.side.sky[0]); sky.addColorStop(Math.max(.05, hz / OS.H * .6), st.side.sky[1]);
    sky.addColorStop(clamp(hz / OS.H, .1, 1), st.side.sky[2]); sky.addColorStop(1, st.side.sky[2]);
    c.fillStyle = sky; c.fillRect(0, 0, OS.W, OS.H);
    const SC = .5, ow = Math.round(OS.W * 3), oh = Math.round(OS.H * 2.6), ipx = ow / 2, ipy = Math.round(oh * .72);
    const key = (k > .08 ? 's' : 'n') + OS.W + 'x' + OS.H + ':' + (OS.G ? Math.floor(OS.G.p.x) + '_' + Math.floor(OS.G.p.y) : '');
    ensureOff(Math.round(ow * SC), Math.round(oh * SC));
    if (TR.offKey !== key) {
      offC.setTransform(SC, 0, 0, SC, 0, 0);
      OS.renderTop(offC, ow, oh, ipx, ipy, k > .08);
      TR.offKey = key;
    }
    drawTilted(c, off, SC, ipx, ipy, a, dpx, dpy);
    const s = clamp((k - .5) / .5, 0, 1);
    if (s > 0 && S) { c.globalAlpha = ease(s); OS.renderSide(c, s < .85); c.globalAlpha = 1; }
    const glow = Math.sin(clamp((k - .08) / .84, 0, 1) * Math.PI);
    if (glow > .01) {
      const bx = lerp(OS.W / 2, S ? S.b.x - S.cam : OS.W / 2, tk), by = lerp(OS.H / 2 - 165 * Math.cos(a), OS.GY - 55, tk);
      const r1 = 30 + 90 * glow;
      let g2 = c.createRadialGradient(dpx, dpy - 20, 2, dpx, dpy - 20, r1);
      g2.addColorStop(0, `rgba(255,255,240,${.98 * glow})`); g2.addColorStop(.35, `rgba(255,225,150,${.75 * glow})`); g2.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = g2; c.fillRect(dpx - r1, dpy - 20 - r1, r1 * 2, r1 * 2);
      if (TR.dir === 1) {
        const r2 = 50 + 90 * glow;
        g2 = c.createRadialGradient(bx, by, 4, bx, by, r2);
        g2.addColorStop(0, `rgba(235,215,255,${.9 * glow})`); g2.addColorStop(.4, `rgba(150,100,230,${.6 * glow})`); g2.addColorStop(1, 'rgba(120,80,200,0)');
        c.fillStyle = g2; c.fillRect(bx - r2, by - r2, r2 * 2, r2 * 2);
      }
      c.fillStyle = `rgba(255,250,235,${.28 * glow * glow})`; c.fillRect(0, 0, OS.W, OS.H);
      const bar = 46 * glow;
      c.fillStyle = '#000';
      c.fillRect(0, 0, OS.W, bar + OS.SA.t * glow);
      c.fillRect(0, OS.H - bar - OS.SA.b * glow, OS.W, bar + OS.SA.b * glow);
    }
  };

  /* ---------- 보스전 바닥 띠 ----------
     boss_floor_strip.jpg(1536×320)는 좌우 이음매를 크로스페어드로 지운 띠 —
     지평선(GY)부터 화면 밑엨지 덮게 맞춰 놓고 가로로만 이어 붙인다.
     배율이 정확히 높이에 맞아떨어지므로 위아래 이음매도 생기지 않는다. */
  function drawFloorStrip(c, img, st, cam) {
    const W = OS.W, H = OS.H, GY = OS.GY;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    const y0 = GY - 2, gh = H - y0;
    /* 매 프레임 축소 drawImage 는 느리므로 배율을 맞춘 띠를 한 번만 구워 1:1 로 그린다 */
    const key = 'floor:' + iw + 'x' + ih + ':' + gh;
    if (!OS._floorCv || OS._floorKey !== key) {
      const s0 = gh / ih;
      const cv = document.createElement('canvas');
      cv.width = Math.max(8, Math.round(iw * s0)); cv.height = gh;
      const x = cv.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, cv.width, cv.height);
      OS._floorCv = cv; OS._floorKey = key;
    }
    const tile = OS._floorCv;
    const tw = tile.width;
    const off = (((cam * .92) % tw) + tw) % tw;
    c.save();
    c.beginPath(); c.rect(0, y0, W, gh); c.clip();
    for (let x = -Math.round(off); x < W; x += tw) c.drawImage(tile, x, y0);
    /* 원근감: 먼 쪽(GY)은 어둡게 가라앉히고 가까운 쪽은 결을 살린다 */
    const dg = c.createLinearGradient(0, y0, 0, H);
    dg.addColorStop(0, 'rgba(9,7,16,.60)');
    dg.addColorStop(.22, 'rgba(10,8,18,.24)');
    dg.addColorStop(.62, 'rgba(4,3,8,.05)');
    dg.addColorStop(1, 'rgba(2,2,6,.30)');
    c.fillStyle = dg; c.fillRect(0, y0, W, gh);
    /* 스테이지 색조 — 하늘과 같은 계열로 (용암 균열은 살짝 남긴다) */
    c.globalCompositeOperation = 'soft-light';
    c.globalAlpha = .42;
    c.fillStyle = SIDE_HUE[st.id] || '#ffffff'; c.fillRect(0, y0, W, gh);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    /* 산 밑과 바닥이 만나는 선을 지우는 잔광 */
    const hg = c.createLinearGradient(0, y0 - 6, 0, y0 + 62);
    hg.addColorStop(0, 'rgba(255,225,190,.17)');
    hg.addColorStop(.45, 'rgba(255,205,165,.05)');
    hg.addColorStop(1, 'rgba(255,200,160,0)');
    c.fillStyle = hg; c.fillRect(0, y0 - 6, W, 68);
    c.restore();
  }

  /* ================= 보스전 =================
     화면에는 **공격 예고만** 그린다. 본체 히트박스 사각형·발밑 접촉 타원은 평소 숨긴다.
     v1.5 — 예고는 판정과 같은 함수(OS.bossAttackRect · OS.bossContactHalf)에서 나온다.
       돌진/물기 : 접촉 밀치기 반폭 (OS.bossContactHalf, 중간 84 / 최종 103)
       충격파    : ±24,  p.y < 30
       큰 파도   : ±26,  p.y < 34
       물기둥    : ±34,  p.y < 80
       화산탄    : ±30,  p.y < 45
       집게       : ±72,  p.y < 60
       물 채찍    : 앞쪽 204,  p.y < 55
       안개·용암  : |p.x-z.x| < z.r,  p.y < 60 */
  function sideDanger(c, S) {
    const b = S.b, G = OS.G; if (!G) return;
    const rgb = S.final ? '255,96,120' : '255,138,88';
    /* v1.5 — 예고 도형은 전부 OS.bossAttackRect / OS.bossContactHalf 한 곳에서 나온다.
       (예고 반경과 실제 판정 폭의 차이 0px — 집게 ±72 · 채찍 204 · 물기둥 ±34 · 화산탄 ±30) */
    const rect = (k, x, dir, extra) => OS.bossAttackRect
      ? OS.bossAttackRect(k, x, dir, extra)
      : { x0: x - 30, x1: x + 30, h: 50, r: 30 };
    const hb = OS.bossHurtBox ? OS.bossHurtBox(b) : { y0: b.y, y1: b.y + b.h };
    const half = OS.bossContactHalf ? OS.bossContactHalf(b) : b.w / 2 + 12;
    const cr = half, ch = Math.max(24, (hb.y1 - hb.y0) * .6);

    /* 본체 접촉 경계 사각형·발밑 타원은 그리지 않는다 (아트를 가리지 않도록).
       디버그(?dbg=1)에서만 drawSideBoss 가 점선 사각형을 그린다. */

    /* ── 돌진 — 지나갈 바닥 띠를 접촉 폭 그대로 ── */
    if (b.ptn && b.ptn.k === 'charge' && (b.st === 'tele' || b.st === 'charge')) {
      const dir = b.face || 1, front = b.x + dir * cr, far = dir > 0 ? S.AW : 0;
      groundBand(c, front, far, ch, '255,72,72', .30);
      /* 진행 방향 화살촉 */
      c.save();
      c.fillStyle = 'rgba(255,150,150,.85)';
      for (let i = 0; i < 3; i++) {
        const ax = front + dir * (70 + i * 90);
        if (ax < -40 || ax > S.AW + 40) continue;
        c.beginPath(); c.moveTo(ax + dir * 12, OS.GY - ch * .5);
        c.lineTo(ax - dir * 8, OS.GY - ch * .5 - 9); c.lineTo(ax - dir * 8, OS.GY - ch * .5 + 9); c.closePath(); c.fill();
      }
      c.restore();
    }

    /* ── 내려찍기 — 착지 지점 접촉 타원 + 착지 높이 ── */
    if (b.ptn && b.ptn.k === 'slam' && (b.st === 'tele' || b.st === 'leap')) {
      const tx = b.st === 'leap' ? b.tx : clamp(S.p.x, half, S.AW - half);
      c.save();
      c.setLineDash([7, 6]); c.lineDashOffset = -performance.now() / 45;
      c.strokeStyle = `rgba(255,150,90,${b.st === 'tele' ? .9 : .6})`; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(tx, OS.GY + 2, cr, 11, 0, 0, TAU); c.stroke();
      c.fillStyle = `rgba(255,120,70,${b.st === 'tele' ? .18 : .10})`;
      c.beginPath(); c.ellipse(tx, OS.GY + 2, cr, 11, 0, 0, TAU); c.fill();
      c.setLineDash([]);
      c.strokeStyle = 'rgba(255,200,150,.7)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(tx, OS.GY - ch); c.lineTo(tx, OS.GY - 6); c.stroke();
      c.restore();
    }

    /* ── 파동류 — 실제 피해야 하는 낮은 높이 (판정과 같은 사각형) ── */
    for (const w of S.waves) {
      if (w.k === 'shock') {
        const r2 = rect('shock', w.x, w.dir);
        const a = clamp(.52 - (w.age || 0) * .10, .26, .52);
        groundBand(c, r2.x0, r2.x1, r2.h, '255,214,140', a, { w: 1.8 });
      } else if (w.k === 'lowwave') {
        const r2 = rect('lowwave', w.x, w.dir);
        groundBand(c, r2.x0, r2.x1, r2.h, '130,214,255', .42, { w: 1.8 });
      }
    }

    /* ── 예고 지대 — 물기둥·화산탄·안개·용암 ── */
    for (const z of S.zones) {
      if (z.k === 'warnpillar') {
        const r2 = rect('pillar', z.x);
        groundRing(c, z.x, r2.r, '255,140,80', .40, { h: r2.h, ry: 7, w: 1.8 });
      } else if (z.k === 'warndrop') {
        const r2 = rect('drop', z.x);
        groundRing(c, z.x, r2.r, '255,160,90', .38, { h: r2.h, ry: 6, w: 1.8 });
      } else if (z.k === 'mist' || z.k === 'lava') {
        const r2 = rect(z.k, z.x, 1, z.r);
        groundRing(c, z.x, z.r, z.k === 'mist' ? '150,240,210' : '255,130,60', .20,
          { h: r2.h, fill: false, ry: Math.max(5, z.r * .2), w: 1.4 });
      }
    }

    /* ── 기술 판정 띠 — 집게·물 채찍 ── */
    for (const f of S.fx) {
      if (f.t <= 0) continue;
      if (f.k === 'claw') {
        const r2 = rect('claw', f.x, f.dir || 1);
        groundBand(c, r2.x0, r2.x1, r2.h, '255,190,150', .34);
      } else if (f.k === 'whip') {
        const r2 = rect('whip', f.x, f.dir || 1);
        groundBand(c, r2.x0, r2.x1, r2.h, '150,230,255', .30);
      }
    }
  }

  OS.renderSide = function (c, intro) {
    const S = OS.S, G = OS.G; if (!S) return;
    const st = STAGES[G.stage], cam = S.cam, hz = OS.GY - HZOFF();
    const W = OS.W, H = OS.H;
    /* ---------- 배경: 야경 하늘·산(bg_boss) + 이음매 없는 용지 바닥(boss_floor_strip) ---------- */
    const bgImg = SPR.getImg('bg:boss');
    const floorImg = SPR.getImg('tile:floor');
    const sky = c.createLinearGradient(0, 0, 0, hz + 40);
    sky.addColorStop(0, st.side.sky[0]); sky.addColorStop(.6, st.side.sky[1]); sky.addColorStop(1, st.side.sky[2]);
    c.fillStyle = sky; c.fillRect(0, 0, W, hz + 40);
    if (bgImg) {
      const sc = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
      const bw = bgImg.naturalWidth * sc, bh = bgImg.naturalHeight * sc;
      const dx = -(bw - W) / 2 - cam * .05;
      const dy = OS.GY - .734 * bh;          /* 원화 지평선(y 0.734)을 전투 지면에 맞춤 */
      /* 하늘·산만 그리고, 그 아래는 바닥 때로 간다 */
      c.save();
      c.beginPath(); c.rect(0, 0, W, Math.ceil(OS.GY + 1)); c.clip();
      c.drawImage(bgImg, dx, dy, bw, bh);
      /* 색조(color) — 스테이지별로 확실히 갈라지게 (하늘·산만) */
      c.globalCompositeOperation = 'color';
      c.globalAlpha = .5;
      c.fillStyle = SIDE_HUE[st.id] || '#ffffff'; c.fillRect(0, 0, W, OS.GY + 1);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.restore();
    }
    if (floorImg) drawFloorStrip(c, floorImg, st, cam);
    if (bgImg || floorImg) {
      /* 지면 쪽 대기 — 스테이지 기운을 아래에서 끌어올린다 */
      const atmo = c.createLinearGradient(0, H * .18, 0, H);
      atmo.addColorStop(0, 'rgba(0,0,0,0)');
      atmo.addColorStop(.62, SIDE_ATM[st.id] || 'rgba(0,0,0,0)');
      atmo.addColorStop(1, 'rgba(0,0,0,.12)');
      c.fillStyle = atmo; c.fillRect(0, H * .18, W, H * .82);
      /* 지면 그늘 — 바닥 띠가 원근을 만들므로 산 밑만 얇게 */
      const grd = c.createLinearGradient(0, OS.GY - 90, 0, OS.GY + 90);
      grd.addColorStop(0, 'rgba(6,4,10,0)'); grd.addColorStop(.5, 'rgba(6,4,10,.26)'); grd.addColorStop(1, 'rgba(4,3,8,0)');
      c.fillStyle = grd; c.fillRect(0, OS.GY - 90, W, 180);
      /* 지평선 안개 */
      const haze = c.createLinearGradient(0, hz - 10, 0, OS.GY + 40);
      haze.addColorStop(0, 'rgba(255,220,190,0)'); haze.addColorStop(.45, 'rgba(255,220,190,.055)'); haze.addColorStop(1, 'rgba(255,220,190,0)');
      c.fillStyle = haze; c.fillRect(0, hz - 10, W, OS.GY - hz + 50);
      /* 스테이지 기운 */
      if (G.stage === 3) {
        for (let i = 0; i < 12; i++) {
          const px = ((i * 97 + performance.now() * .02) % W), py = OS.GY - ((performance.now() * .05 + i * 43) % 200);
          c.fillStyle = 'rgba(255,150,60,' + (.22 + .34 * Math.abs(Math.sin(i + performance.now() / 700))) + ')';
          c.fillRect(px, py, 2.4, 2.4);
        }
      } else if (G.stage === 1) {
        const mo = .10 + .06 * Math.sin(performance.now() / 1400);
        c.fillStyle = 'rgba(150,210,210,' + mo + ')'; c.fillRect(0, OS.GY - 120, W, 150);
      } else if (G.stage === 4) {
        const mo = .08 + .05 * Math.sin(performance.now() / 1600);
        c.fillStyle = 'rgba(120,220,220,' + mo + ')'; c.fillRect(0, OS.GY - 110, W, 140);
      }
    } else {
      /* 폴백: 절차적 하늘 */
      let sd = 11;
      for (let i = 0; i < 46; i++) {
        sd = (sd * 16807) % 2147483647; const sx = (sd / 2147483647) * W;
        sd = (sd * 16807) % 2147483647; const sy = (sd / 2147483647) * hz * .8;
        c.fillStyle = `rgba(255,245,225,${(.3 + .7 * Math.abs(Math.sin(performance.now() / 900 + i))) * .55})`; c.fillRect(sx, sy, 1.4, 1.4);
      }
      c.fillStyle = st.side.far;
      for (let i = -1; i < 6; i++) { const bx = i * 260 - (cam * .15) % 260; c.beginPath(); c.moveTo(bx - 40, hz + 2); c.quadraticCurveTo(bx + 90, hz - 90 - (i & 1) * 30, bx + 230, hz + 2); c.fill(); }
      const gr = c.createLinearGradient(0, OS.GY - 120, 0, H);
      gr.addColorStop(0, st.side.ground[0]); gr.addColorStop(.35, st.side.ground[1]); gr.addColorStop(1, st.side.ground[2]);
      c.fillStyle = gr; c.fillRect(0, OS.GY - 120, W, H - OS.GY + 120);
    }

    const lit = c.createLinearGradient(0, OS.GY - 130, 0, OS.GY + 30);
    lit.addColorStop(0, 'rgba(255,240,200,.16)'); lit.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = lit; c.fillRect(0, OS.GY - 130, W, 160);
    if (!bgImg) {
    c.strokeStyle = st.side.accent; c.lineWidth = 2;
    c.beginPath(); for (let x = -((cam * .6) % 14); x < W; x += 14) { const yy = OS.GY - 40 + Math.sin(x * .07) * 4; c.moveTo(x, yy + 18); c.lineTo(x + 4, yy); } c.stroke();
    /* 잔디 결 */
    c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 1.5;
    for (let row = 0; row < 8; row++) {
      const yy = OS.GY + 8 + row * row * 2.4 + row * 8;
      const step = 22 + row * 9;
      for (let x = -(((cam * (.5 + row * .12)) % step) + step); x < W + step; x += step) {
        const sway = Math.sin((x + cam) * .05 + row) * 2;
        c.beginPath(); c.moveTo(x, yy + 5 + row); c.lineTo(x + sway, yy - 2 - row * .5); c.stroke();
      }
    }
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.5;
    for (let row = 0; row < 6; row++) {
      const yy = OS.GY + 24 + row * row * 4;
      const step = 44 + row * 14;
      for (let x = -(((cam * (.7 + row * .1)) % step) + step); x < W + step; x += step) {
        c.beginPath(); c.moveTo(x, yy); c.lineTo(x + step * .5, yy + 3); c.stroke();
      }
    }
    }
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, OS.GY, W, 3);
    /* 바닥 안개 · 비네트 */
    const vg = c.createLinearGradient(0, H - 120, 0, H);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = vg; c.fillRect(0, H - 120, W, 120);
    c.save(); c.translate(-cam, 0);
    for (const wx of [-30, S.AW - 6]) {
      const wg = c.createLinearGradient(wx, OS.GY - 110, wx, OS.GY + 6);
      wg.addColorStop(0, 'rgba(20,16,26,0)'); wg.addColorStop(.4, 'rgba(20,16,26,.85)'); wg.addColorStop(1, 'rgba(12,10,16,.95)');
      c.fillStyle = wg; c.fillRect(wx - 4, OS.GY - 110, 44, 116);
      c.fillStyle = 'rgba(255,190,140,.06)'; c.fillRect(wx + (wx < 0 ? 36 : 0), OS.GY - 110, 3, 116);
    }
    /* 지대 (바닥) */
    sideDanger(c, S);
    for (const z of S.zones) {
      if (z.k === 'mist') {
        const al = clamp(z.t / 1.2, 0, .55);
        c.fillStyle = `rgba(120,220,190,${al})`; c.beginPath(); c.ellipse(z.x, OS.GY, z.r, 18, 0, 0, TAU); c.fill();
        c.fillStyle = `rgba(160,240,210,${al * .5})`; c.beginPath(); c.ellipse(z.x, OS.GY - 30, z.r * .8, 34, 0, 0, TAU); c.fill();
      } else if (z.k === 'lava') {
        c.fillStyle = `rgba(255,110,40,${clamp(z.t / 1.5, 0, .7)})`; c.beginPath(); c.ellipse(z.x, OS.GY, z.r, 12, 0, 0, TAU); c.fill();
      } else if (z.k === 'warnpillar') {
        const k = clamp(z.t / .5, 0, 1);
        c.strokeStyle = z.col || '#ff6a2a'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(z.x, OS.GY, 28, 8, 0, 0, TAU); c.stroke();
        c.globalAlpha = .4; c.fillStyle = z.col || '#ff6a2a'; c.fillRect(z.x - 14 * (1 - k), OS.GY - 140 * (1 - k), 28 * (1 - k), 140 * (1 - k)); c.globalAlpha = 1;
      } else if (z.k === 'warndrop') {
        c.strokeStyle = 'rgba(255,120,70,.8)'; c.lineWidth = 2;
        c.beginPath(); c.arc(z.x, OS.GY, 24, 0, TAU); c.stroke();
        c.fillStyle = 'rgba(255,120,60,.25)'; c.beginPath(); c.arc(z.x, OS.GY, 24, 0, TAU); c.fill();
      }
    }
    /* 파동 */
    for (const w of S.waves) {
      if (w.k === 'shock' && drawShockWave(c, w)) continue;
      if (w.k === 'lowwave') {
        c.fillStyle = 'rgba(120,200,235,.85)';
        c.beginPath(); c.moveTo(w.x - 16, OS.GY); c.quadraticCurveTo(w.x, OS.GY - 58, w.x + 16, OS.GY); c.fill();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(w.x - 3, OS.GY - 30, 6, 28);
      } else {
        c.fillStyle = 'rgba(210,140,255,.8)'; c.beginPath(); c.moveTo(w.x - 16, OS.GY); c.quadraticCurveTo(w.x, OS.GY - 56, w.x + 16, OS.GY); c.fill();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(w.x - 2, OS.GY - 28, 4, 26);
      }
    }
    /* 기술 이펙트 (바닥) */
    for (const f of S.fx) {
      if (f.k === 'mistzone') {
        /* 사라 — 바닥에서 퍼지는 안개 바다 */
        const al = clamp(f.t / 1.4, .12, .5) * (f.big ? 1.25 : 1);
        const rr = (f.big ? 170 : 104);
        const g2 = c.createRadialGradient(f.x, OS.GY - 8, 4, f.x, OS.GY - 8, rr);
        g2.addColorStop(0, `rgba(196,236,228,${al})`);
        g2.addColorStop(.55, `rgba(140,206,196,${al * .55})`);
        g2.addColorStop(1, 'rgba(120,180,180,0)');
        c.fillStyle = g2; c.beginPath(); c.ellipse(f.x, OS.GY, rr, rr * .27, 0, 0, TAU); c.fill();
        const t = performance.now() / 260;
        c.strokeStyle = `rgba(190,240,232,${al * .8})`; c.lineWidth = 2;
        for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(f.x, OS.GY - 6, rr * (.45 + i * .18), rr * (.12 + i * .05), 0, t + i, t + i + 3.4); c.stroke(); }
      } else if (f.k === 'vortex' || f.k === 'pullvortex') {
        /* 비양 — 바닥 소용돌이 (기둥은 캐릭터 위 레이어에서 그린다) */
        const rr = f.big ? 130 : 104, t = performance.now() / 170;
        const g2 = c.createRadialGradient(f.x, OS.GY, 2, f.x, OS.GY, rr);
        g2.addColorStop(0, 'rgba(150,255,236,.34)'); g2.addColorStop(1, 'rgba(90,200,190,0)');
        c.fillStyle = g2; c.beginPath(); c.ellipse(f.x, OS.GY, rr, rr * .3, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(150,250,230,.72)'; c.lineWidth = 3;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(f.x, OS.GY - 6, 30 + i * 24, 10 + i * 7, 0, t + i * 1.3, t + i * 1.3 + 3.2); c.stroke(); }
      } else if (f.k === 'pillar') {
        c.fillStyle = `rgba(255,120,50,${clamp(f.t / .5, 0, .8)})`;
        c.fillRect(f.x - 20, OS.GY - 220 * (1 - clamp(f.t / .5, 0, 1)), 40, 220);
        c.fillStyle = 'rgba(255,240,180,.7)'; c.fillRect(f.x - 6, OS.GY - 200 * (1 - clamp(f.t / .5, 0, 1)), 12, 200);
      } else if (f.k === 'drop') {
        c.fillStyle = 'rgba(255,150,60,.8)'; c.beginPath(); c.arc(f.x, OS.GY - 6, 18, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,220,120,.8)'; c.beginPath(); c.arc(f.x, OS.GY - 6, 9, 0, TAU); c.fill();
      } else if (f.k === 'roll') {
        /* 송악 — 바닥을 가르는 먼지·그림자 (바위 본체는 캐릭터 위 레이어) */
        const trail = f.skill ? 6 : 3;
        for (let i = trail; i >= 1; i--) {
          c.fillStyle = `rgba(196,176,140,${.12 * (1 - i / (trail + 1))})`;
          c.beginPath(); c.ellipse(f.x - f.dir * i * 22, OS.GY - 14, 28 - i * 2, 9 - i, 0, 0, TAU); c.fill();
        }
        c.fillStyle = 'rgba(0,0,0,.32)';
        c.beginPath(); c.ellipse(f.x, OS.GY + 4, f.skill ? 46 : 30, 11, 0, 0, TAU); c.fill();
        if (!f.skill) drawBasalt(c, f.x, OS.GY - 24, 24, (f.t || 0) * 9, 1);
      } else if (f.k === 'whip') {
        c.strokeStyle = 'rgba(90,180,230,.45)'; c.lineWidth = 16;
        c.beginPath(); c.moveTo(f.x, OS.GY - 20); c.quadraticCurveTo(f.x + f.dir * 120, OS.GY - 30, f.x + f.dir * 200, OS.GY - 12); c.stroke();
        c.strokeStyle = 'rgba(140,230,255,.85)'; c.lineWidth = 8;
        c.beginPath(); c.moveTo(f.x, OS.GY - 20); c.quadraticCurveTo(f.x + f.dir * 120, OS.GY - 30, f.x + f.dir * 200, OS.GY - 12); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(f.x, OS.GY - 20); c.quadraticCurveTo(f.x + f.dir * 120, OS.GY - 30, f.x + f.dir * 200, OS.GY - 12); c.stroke();
      } else if (f.k === 'claw') {
        /* 판정 폭(|p.x-f.x| < 80)에 맞춰 발톱 자국도 넓게 편다 */
        c.strokeStyle = 'rgba(255,200,160,.85)'; c.lineWidth = 5;
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(f.x + i * 32, OS.GY - (i % 2 ? 96 : 108)); c.lineTo(f.x + i * 32 + 12, OS.GY); c.stroke(); }
      } else if (f.k === 'stone') {
        /* 돌 던지기 — 착지 지점 예고 링(보스전은 횡스크롤 좌표) */
        const tx = f.tx === undefined ? S.b.x : f.tx;
        c.strokeStyle = 'rgba(60,44,24,.45)'; c.lineWidth = 5;
        c.beginPath(); c.ellipse(tx, OS.GY + 2, 30, 9, 0, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(255,228,170,.8)'; c.lineWidth = 2;
        c.setLineDash([6, 5]); c.lineDashOffset = -performance.now() / 40;
        c.beginPath(); c.ellipse(tx, OS.GY + 2, 30, 9, 0, 0, TAU); c.stroke();
        c.setLineDash([]);
      } else if (f.k === 'spear') {
        const x0 = Math.min(f.x === undefined ? S.p.x : f.x, f.tx === undefined ? S.b.x : f.tx) - 20;
        const x1 = Math.max(f.x === undefined ? S.p.x : f.x, f.tx === undefined ? S.b.x : f.tx) + 20;
        groundBand(c, x0, x1, 36, '150,230,255', .22, { w: 1.4 });
      } else if (f.k === 'waves') {
        const u = clamp(1 - f.t / (f.dur || 1.6), 0, 1);
        for (let i = 0; i < 3; i++) {
          const k2 = (u + i * .28) % 1, rr = 40 + k2 * 220;
          c.strokeStyle = `rgba(255,150,60,${.5 * (1 - k2)})`; c.lineWidth = 4;
          c.beginPath(); c.ellipse(f.x === undefined ? S.p.x : f.x, OS.GY, rr, rr * .22, 0, 0, TAU); c.stroke();
        }
      }
    }
    /* 보스 */
    drawSideBoss(c, S, intro);
    /* 플레이어 */
    drawSidePlayer(c, S, intro);
    /* ── 기술 이펙트 (캐릭터 위) — 판정은 boss.js가 이미 끝냈고 여기는 순수 연출 ── */
    {
      const pY = OS.GY - (S.p.y || 0), nowS = performance.now() / 1000;
      for (const f of S.fx) {
        if (f.t <= 0) continue;
        const u = clamp(1 - f.t / (f.dur || .4), 0, 1);
        if (f.k === 'burst') {
          /* 스킬·궁극 발동 순간 — 장군 색 충격파가 화면을 때린다 */
          const col = f.col || '#ffe08a';
          const al = clamp(f.t / (f.dur || .5), 0, 1);
          const k2 = 1 - al, R0 = (f.ult ? 74 : 56) + k2 * (f.ult ? 230 : 140);
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < (f.ult ? 1 : 1) + 1; i++) {
            const rr = R0 * (1 - i * .28);
            c.strokeStyle = hexA(col, .6 * al * (1 - i * .35)); c.lineWidth = (f.ult ? 6 : 4.4) * al + 1;
            c.beginPath(); c.ellipse(f.x, OS.GY - 26, rr, rr * .40, 0, 0, TAU); c.stroke();
          }
          /* 짧은 방사 빛살 — 지면 가까이에서만 번진다 */
          for (let i = 0; i < 8; i++) {
            const aa = i / 8 * TAU + 0.3;
            c.strokeStyle = hexA(col, .42 * al); c.lineWidth = 2.2;
            c.beginPath(); c.moveTo(f.x + Math.cos(aa) * R0 * .42, OS.GY - 34 + Math.sin(aa) * R0 * .14);
            c.lineTo(f.x + Math.cos(aa) * R0 * .82, OS.GY - 34 + Math.sin(aa) * R0 * .34); c.stroke();
          }
          c.restore();
        } else if (f.k === 'roll' && f.skill) {
          /* 송악 스킬 — 캐릭터 앞으로 굴러 지나가는 거대 바위 (몸을 가리지 않게 위 레이어) */
          const al2 = clamp(f.t / (f.dur || 2), 0, 1);
          for (let i = 5; i >= 1; i--) {
            c.fillStyle = `rgba(190,170,135,${.16 * al2 * (1 - i / 6)})`;
            c.beginPath(); c.ellipse(f.x - f.dir * i * 26, OS.GY - 30, 30 - i * 3, 12 - i, 0, 0, TAU); c.fill();
          }
          const gl2 = c.createRadialGradient(f.x, OS.GY - 46, 6, f.x, OS.GY - 46, 90);
          gl2.addColorStop(0, 'rgba(255,236,190,.42)'); gl2.addColorStop(1, 'rgba(255,200,120,0)');
          c.fillStyle = gl2; c.beginPath(); c.arc(f.x, OS.GY - 46, 90, 0, TAU); c.fill();
          drawBasalt(c, f.x, OS.GY - 46, 52, (f.t || 0) * 9, 1);
          c.globalCompositeOperation = 'lighter';
          c.fillStyle = 'rgba(255,226,170,.16)';
          c.beginPath(); c.arc(f.x, OS.GY - 46, 52, 0, TAU); c.fill();
          c.globalCompositeOperation = 'source-over';
          c.fillStyle = 'rgba(224,186,124,.38)';
          c.beginPath(); c.arc(f.x - 6, OS.GY - 58, 36, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(255,232,180,.5)'; c.lineWidth = 2;
          c.beginPath(); c.arc(f.x - 6, OS.GY - 58, 36, 0, TAU); c.stroke();
          c.strokeStyle = `rgba(255,248,222,${.85 * al2})`; c.lineWidth = 3;
          c.beginPath(); c.arc(f.x, OS.GY - 46, 52, -2.55, -.95); c.stroke();
          for (let i = 0; i < 6; i++) {
            c.fillStyle = `rgba(214,196,158,${.6 * al2})`;
            c.fillRect(f.x - f.dir * (36 + i * 20), OS.GY - 6 - (i % 3) * 8, 6, 6);
          }
          /* 굴러간 자리의 갈라진 바닥 */
          c.strokeStyle = `rgba(60,44,26,${.5 * al2})`; c.lineWidth = 2;
          c.beginPath(); c.moveTo(f.x - f.dir * 30, OS.GY); c.lineTo(f.x + f.dir * 40, OS.GY + 3); c.stroke();
        } else if (f.k === 'mistzone') {
          /* 사라 — 서서히 차오르는 안개 돔(캐릭터 위) */
          const al = clamp(f.t / (f.dur || 3), 0, 1) * (f.big ? .5 : .4);
          const rr = f.big ? 150 : 96;
          const g2 = c.createRadialGradient(f.x, OS.GY - 24, 4, f.x, OS.GY - 24, rr);
          g2.addColorStop(0, `rgba(206,244,236,${al})`);
          g2.addColorStop(.6, `rgba(150,214,206,${al * .55})`);
          g2.addColorStop(1, 'rgba(140,200,200,0)');
          c.fillStyle = g2;
          c.beginPath(); c.ellipse(f.x, OS.GY - 26, rr, rr * .55, 0, 0, TAU); c.fill();
          const t2 = nowS * .9;
          c.strokeStyle = `rgba(226,255,250,${al * .9})`; c.lineWidth = 1.8;
          for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(f.x, OS.GY - 20, rr * (.5 + i * .2), rr * (.26 + i * .1), 0, t2 + i, t2 + i + 3.8); c.stroke(); }
        } else if (f.k === 'stone') {
          /* 보스에게 포물선으로 날아가는 현무암 돌 — 잔상 궤적 + 회전 */
          const x0 = f.x === undefined ? S.p.x : f.x, y0 = pY - 46;
          const x1 = f.tx === undefined ? S.b.x : f.tx, y1 = OS.GY - (f.ty || 55);
          const arcH = 92;
          const posAt = k => { k = clamp(k, 0, 1); return [lerp(x0, x1, k), lerp(y0, y1, k) - arcH * 4 * k * (1 - k)]; };
          const [px2, py2] = posAt(u);
          for (let i = 4; i >= 1; i--) {
            const [ax, ay] = posAt(u - i * .06), [bx3, by3] = posAt(u - i * .06 + .025);
            c.save(); c.translate(ax, ay); c.rotate(Math.atan2(by3 - ay, bx3 - ax));
            c.fillStyle = `rgba(226,206,160,${.22 * (1 - i / 5)})`;
            c.beginPath(); c.ellipse(0, 0, 10 - i * 1.4, 5.4 - i * .6, 0, 0, TAU); c.fill();
            c.restore();
          }
          c.fillStyle = `rgba(0,0,0,${.16 + .14 * u})`;
          c.beginPath(); c.ellipse(px2, OS.GY + 2, 12 - 4 * Math.sin(Math.PI * u), 4.2, 0, 0, TAU); c.fill();
          const gl = c.createRadialGradient(px2, py2, 1, px2, py2, 38);
          gl.addColorStop(0, 'rgba(255,236,190,.30)'); gl.addColorStop(1, 'rgba(255,210,140,0)');
          c.fillStyle = gl; c.beginPath(); c.arc(px2, py2, 38, 0, TAU); c.fill();
          drawBasalt(c, px2, py2, 17, u * 10, 1);
        } else if (f.k === 'spear') {
          /* 해녀 작살 · 용왕 삼지창 — 굵은 물빛 창대 + 물방울 + 끝 물보라 */
          const x0 = f.x === undefined ? S.p.x : f.x, y0 = pY - 44;
          const x1 = f.tx === undefined ? S.b.x : f.tx, y1 = OS.GY - 64;
          const ang = Math.atan2(y1 - y0, x1 - x0);
          const al = clamp(f.t / Math.min(.3, f.dur || .45), 0, 1);
          c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
          drawLance(c, x0, y0, x1, y1, al, 32);
          for (let i = 1; i <= 6; i++) {
            const k2 = i / 7, wob = Math.sin(u * 20 + i * 1.7) * 12 * (1 - k2);
            const cx3 = lerp(x0, x1, k2) + Math.cos(ang + 1.57) * wob, cy3 = lerp(y0, y1, k2) + Math.sin(ang + 1.57) * wob;
            const ln2 = 7 + 10 * (1 - k2);
            c.strokeStyle = `rgba(232,250,255,${al * (.20 + .40 * (1 - k2))})`;
            c.lineWidth = 1.8 + 1.6 * (1 - k2);
            c.beginPath(); c.moveTo(cx3 - Math.cos(ang) * ln2, cy3 - Math.sin(ang) * ln2); c.lineTo(cx3, cy3); c.stroke();
          }
          const tipR = 11 + u * 10;
          c.fillStyle = `rgba(215,246,255,${al * .30})`;
          c.beginPath(); c.arc(x1, y1, tipR * .8, 0, TAU); c.fill();
          for (let i = 0; i < 7; i++) {
            const a2 = ang + (i / 7) * TAU + u * 2.2;
            c.strokeStyle = `rgba(255,255,255,${al * (.30 + .35 * (1 - u))})`;
            c.lineWidth = 2.4 - u;
            c.beginPath(); c.moveTo(x1, y1);
            c.lineTo(x1 + Math.cos(a2) * tipR * (1.1 + (i % 3) * .32), y1 + Math.sin(a2) * tipR * (1.1 + (i % 3) * .32)); c.stroke();
          }
          c.fillStyle = `rgba(255,255,255,${al})`;
          c.beginPath(); c.arc(x1, y1, 3.4 + (1 - u) * 2.4, 0, TAU); c.fill();
          c.restore();
        } else if (f.k === 'boomerang') {
          /* 동백 부메랑 — 나갔다 돌아오는 회전 궤적 + 잔상 */
          const x0 = S.p.x, x1 = S.b.x + 20;
          const at = k => {
            k = clamp(k, 0, 1); const sw = k < .5 ? k * 2 : (1 - k) * 2;
            return [x0 + (x1 - x0) * sw, pY - 50 - 74 * Math.sin(Math.PI * k)];
          };
          const [bx2, by2] = at(u);
          const al = clamp(f.t / Math.min(.3, f.dur || .5), 0, 1);
          for (let i = 3; i >= 1; i--) {
            const [gx, gy] = at(u - i * .06);
            c.save(); c.translate(gx, gy); c.rotate((u - i * .06) * 18);
            c.fillStyle = `rgba(255,120,150,${.20 * (1 - i / 4) * al})`;
            c.beginPath(); c.ellipse(0, 0, 14, 9, 0, 0, TAU); c.fill();
            c.restore();
          }
          c.save(); c.translate(bx2, by2);
          const bg2 = c.createRadialGradient(0, 0, 2, 0, 0, 26);
          bg2.addColorStop(0, `rgba(255,150,180,${.3 * al})`); bg2.addColorStop(1, 'rgba(255,110,150,0)');
          c.fillStyle = bg2; c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill();
          c.rotate(u * 18);
          c.fillStyle = '#ff6b8a'; c.strokeStyle = 'rgba(255,250,220,.95)'; c.lineWidth = 2.4;
          c.beginPath(); c.ellipse(0, 0, 16, 11, 0, 0, TAU); c.fill(); c.stroke();
          c.fillStyle = '#ffd76a'; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill();
          c.restore();
        } else if (f.k === 'chain' || f.k === 'chainVis') {
          /* 물사슬 · 물장의 호수 — 굵은 물줄기 + 보스 타격점 물보라 */
          const al = clamp(f.t / Math.min(.3, f.dur || .5), 0, 1) * (f.k === 'chainVis' ? 1 : .9);
          const wide = f.skill || f.ult;
          drawBolt(c, S.p.x, pY - 52, S.b.x, OS.GY - 92, { alpha: al, glow: wide ? 26 : 16, mid: wide ? 11 : 7, core: wide ? 4.4 : 2.8, branch: wide ? 4 : 2, jitter: 20, segs: 8 });
          boltSparks(c, S.b.x, OS.GY - 34, u, al * .8);
          if (wide) {
            for (let i = 0; i < 7; i++) {
              const aa = (i / 7) * TAU + u * 2;
              c.strokeStyle = `rgba(200,246,255,${al * .55})`; c.lineWidth = 2.2;
              c.beginPath(); c.moveTo(S.b.x, OS.GY - 60);
              c.lineTo(S.b.x + Math.cos(aa) * (18 + u * 26), OS.GY - 60 + Math.sin(aa) * (10 + u * 16)); c.stroke();
            }
          }
        } else if (f.k === 'orbit') {
          /* 새별 — 몸 주위를 도는 불꽃 회오리(스킬은 크게) */
          const al = clamp(f.t / f.dur, 0, 1);
          const n = f.skill ? 8 : 5, R = f.skill ? 96 : 82;
          for (let i = 0; i < n; i++) {
            const a = (f.a || 0) + i / n * TAU;
            const ox = S.p.x + Math.cos(a) * R, oy = pY - 52 + Math.sin(a) * 30;
            const gl = c.createRadialGradient(ox, oy, 1, ox, oy, f.skill ? 28 : 18);
            gl.addColorStop(0, `rgba(255,220,140,${.55 * al})`); gl.addColorStop(1, 'rgba(255,110,30,0)');
            c.fillStyle = gl; c.beginPath(); c.arc(ox, oy, f.skill ? 28 : 18, 0, TAU); c.fill();
            c.fillStyle = `rgba(255,180,70,${.85 * al})`;
            c.beginPath(); c.arc(ox, oy, f.skill ? 11 : 8, 0, TAU); c.fill();
            c.fillStyle = `rgba(255,250,210,${.9 * al})`;
            c.beginPath(); c.arc(ox - 2, oy - 3, f.skill ? 4.4 : 3, 0, TAU); c.fill();
          }
          c.strokeStyle = `rgba(255,140,50,${.35 * al})`; c.lineWidth = 2;
          c.beginPath(); c.ellipse(S.p.x, OS.GY - 4, R, R * .28, 0, 0, TAU); c.stroke();
        } else if (f.k === 'vortex' || f.k === 'pullvortex') {
          /* 비양 — 화면을 가르는 거대 회오리 기둥 */
          const al = clamp(f.t / (f.dur || 2.5), 0, 1) * .95;
          const H2 = f.big ? OS.GY * .78 : OS.GY * .62, top = f.big ? 96 : 74, bot = f.big ? 34 : 26;
          const t = performance.now() / 120;
          c.save();
          const g2 = c.createLinearGradient(f.x, OS.GY - H2, f.x, OS.GY);
          g2.addColorStop(0, `rgba(190,255,245,${.16 * al})`);
          g2.addColorStop(.55, `rgba(120,240,225,${.44 * al})`);
          g2.addColorStop(1, `rgba(96,210,205,${.56 * al})`);
          c.fillStyle = g2; c.globalCompositeOperation = 'lighter';
          c.beginPath();
          c.moveTo(f.x - top * .55, OS.GY - H2);
          c.quadraticCurveTo(f.x - top * .9, OS.GY - H2 * .5, f.x - bot, OS.GY);
          c.lineTo(f.x + bot, OS.GY);
          c.quadraticCurveTo(f.x + top * .9, OS.GY - H2 * .5, f.x + top * .55, OS.GY - H2);
          c.closePath(); c.fill();
          c.lineWidth = 3.2; c.strokeStyle = `rgba(215,255,250,${.8 * al})`;
          for (let i = 0; i < 8; i++) {
            const k2 = i / 8, yy = OS.GY - H2 * k2;
            const rr = bot + (top - bot) * k2;
            c.beginPath(); c.ellipse(f.x, yy, rr, rr * .26, 0, t + i, t + i + 3.6); c.stroke();
          }
          /* 기둥을 감고 도는 굵은 바람줄 — 회오리로 읽히게 */
          c.lineWidth = 5; c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 5; i++) {
            c.strokeStyle = `rgba(235,255,252,${(.62 - i * .07) * al})`;
            c.beginPath();
            for (let j = 0; j <= 26; j++) {
              const k3 = j / 26, yy = OS.GY - H2 * k3, rr = bot + (top - bot) * k3;
              const aa = t * 3 + i * (TAU / 5) + k3 * 7;
              const px2 = f.x + Math.cos(aa) * rr * .82, py2 = yy + Math.sin(aa) * rr * .2;
              j ? c.lineTo(px2, py2) : c.moveTo(px2, py2);
            }
            c.stroke();
          }
          /* 기둥을 타고 오르는 물보라 */
          c.globalCompositeOperation = 'source-over';
          c.fillStyle = `rgba(230,255,252,${.8 * al})`;
          for (let i = 0; i < 10; i++) {
            const pr = (t * 60 + i * 37) % H2, rr = bot + (top - bot) * (pr / H2);
            const aa = t * 2 + i * 2.4;
            c.fillRect(f.x + Math.cos(aa) * rr * .7 - 1.5, OS.GY - pr, 3, 9);
          }
          c.globalCompositeOperation = 'source-over';
          c.restore();
        } else if (f.k === 'bolt') {
          /* 한라 천둥 — 보스 머리 위에서 굵게 꽂히는 낙뢰 */
          const fl = clamp(.74 + .26 * Math.cos(u * 34), .56, 1);
          const al = clamp(f.t / Math.min(.32, f.dur || .5), 0, 1) * fl;
          drawBolt(c, S.b.x + 18, 0, S.b.x, OS.GY - 40, { alpha: al, glow: 18, mid: 8, core: 4.4, branch: 3, jitter: 15, segs: 9 });
          drawBolt(c, S.b.x - 22, 0, S.b.x, OS.GY - 40, { alpha: al * .42, glow: 11, mid: 4.5, core: 2.6, branch: 1, jitter: 20, segs: 8 });
          boltSparks(c, S.b.x, OS.GY, u, clamp(f.t / (f.dur || .5), 0, 1));
        } else if (f.k === 'dash') {
          /* 송악 궁 — 몸이 보스를 뚫고 지나가며 남기는 바위 잔상 */
          const al = clamp(f.t / (f.dur || .5), 0, 1);
          for (let i = 1; i <= 6; i++) {
            c.fillStyle = `rgba(255,226,170,${.26 * al * (1 - i / 7)})`;
            c.fillRect(S.p.x - 16 * i * (S.p.face || 1), OS.GY - 86, 16, 84);
          }
          c.strokeStyle = `rgba(255,240,190,${.6 * al})`; c.lineWidth = 3;
          c.beginPath(); c.moveTo(S.b.x - 60, OS.GY - 8); c.lineTo(S.b.x + 60, OS.GY - 8); c.stroke();
          for (let i = 0; i < 8; i++) {
            const aa = (i / 8) * TAU, dd = 30 + al * 70;
            c.fillStyle = `rgba(190,170,140,${.55 * al})`;
            c.fillRect(S.b.x + Math.cos(aa) * dd - 3, OS.GY - 20 + Math.sin(aa) * dd * .5 - 3, 6, 6);
          }
        } else if (f.k === 'waves') {
          /* 새별 궁 — 퍼지는 불꽃 파문 + 솟는 불기둥 */
          const al = clamp(f.t / (f.dur || 1.6), 0, 1);
          const cxw = f.x === undefined ? S.p.x : f.x;
          for (let i = 0; i < 5; i++) {
            const a = nowS * 3 + i * 1.26, rr = 56 + i * 30;
            c.strokeStyle = `rgba(255,150,60,${.42 * al})`; c.lineWidth = 3.4;
            c.beginPath(); c.ellipse(cxw, OS.GY - 26, rr, rr * .38, 0, a % TAU, a % TAU + 2.2); c.stroke();
          }
          for (let i = 0; i < 5; i++) {
            const fx2 = cxw + (i - 2) * 76;
            const hh = (40 + 70 * Math.abs(Math.sin(nowS * 4 + i))) * al;
            const g3 = c.createLinearGradient(0, OS.GY - hh, 0, OS.GY);
            g3.addColorStop(0, 'rgba(255,240,170,0)'); g3.addColorStop(.45, `rgba(255,170,60,${.5 * al})`); g3.addColorStop(1, `rgba(255,110,30,${.75 * al})`);
            c.fillStyle = g3; c.fillRect(fx2 - 16, OS.GY - hh, 32, hh);
          }
        }
      }
    }
    /* 보스 탄 */
    for (const s of S.shots) {
      const sy = OS.GY - s.y;
      if (s.own === 'b') {
        if (s.kind === 'bubble') {
          c.fillStyle = 'rgba(120,210,240,.85)'; c.beginPath(); c.arc(s.x, sy, s.r, 0, TAU); c.fill();
          c.strokeStyle = '#dffaff'; c.lineWidth = 2; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(s.x - 4, sy - 4, 3, 0, TAU); c.fill();
        } else {
          /* 암흑탄 — boss_bullet.png 4프레임을 0→1→2→3→2→1로 오가게(멸치 싸이클) */
          const bimg = SPR.getImg('fx:bullet');
          let drew = false;
          if (bimg) {
            const seq = [0, 1, 2, 3, 2, 1];
            const fr = seq[Math.floor(performance.now() / 85) % seq.length];
            const sc = (s.r * 2.7) / 124;
            const gl = c.createRadialGradient(s.x, sy, 1, s.x, sy, s.r * 2.4);
            gl.addColorStop(0, 'rgba(185,135,255,.42)'); gl.addColorStop(.55, 'rgba(120,70,200,.16)'); gl.addColorStop(1, 'rgba(90,50,160,0)');
            c.fillStyle = gl; c.beginPath(); c.arc(s.x, sy, s.r * 2.4, 0, TAU); c.fill();
            drew = SPR.drawSprite(c, 'fx:bullet', SPR.SPRITE_SPEC.proj, fr, s.x, sy, sc, false, null);
          }
          if (!drew) {
            c.fillStyle = '#6f4fa8'; c.beginPath(); c.arc(s.x, sy, s.r, 0, TAU); c.fill();
            c.strokeStyle = '#d6b8ff'; c.lineWidth = 2; c.stroke();
          }
        }
        c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(s.x, OS.GY + 2, 10, 3, 0, 0, TAU); c.fill();
      } else {
        drawSig(c, s, sy);
      }
    }
    /* 파티클 */
    for (const q of S.parts) {
      c.globalAlpha = Math.min(1, q.life * 3); c.fillStyle = q.col;
      const yy = OS.GY - q.y;
      c.fillRect(q.x - q.r, yy - q.r, q.r * 2, q.r * 2);
    }
    c.globalAlpha = 1;
    /* 피격 지점 충격 링 — 캐릭터 위에 그려 '박힌' 자리를 보여 준다 */
    for (const im of (S.impacts || [])) drawImpact(c, im);
    /* 데미지 숫자 — 굵은 테두리 + 크게 튀어오르는 팝업 */
    c.textAlign = 'center';
    for (const t of S.txt) {
      const yy = OS.GY - t.y - (0.8 - t.life) * 70;
      const age = 1 - Math.max(0, t.life) / (t.life0 || (t.big ? 1.05 : .85));
      const pop = t.big ? 1 + Math.max(0, .5 - age * 3) * 1.2 : 1;
      const size = Math.round((t.big ? 30 : 20) * pop);
      c.globalAlpha = Math.min(1, t.life * 3.2);
      c.font = '900 ' + size + 'px "Noto Sans KR",sans-serif';
      c.lineWidth = t.big ? 5 : 3.4; c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineJoin = 'round';
      c.strokeText(t.s, t.x, yy);
      c.fillStyle = t.col; c.fillText(t.s, t.x, yy);
      if (t.big) { c.fillStyle = 'rgba(255,255,240,' + Math.min(1, t.life * 2) + ')'; c.font = '900 ' + Math.round(size * .55) + 'px sans-serif'; c.fillText('!', t.x + size * .55, yy - size * .32); }
    }
    c.globalAlpha = 1;
    /* ?dbg=1 — 판정 상자 3색 오버레이+범례 (v1.5) */
    if (OS.drawBossDebugOverlay) OS.drawBossDebugOverlay(c, S);
    c.restore();
    /* 스킬 컷인 — 화면 좌표(암전·배너) */
    if (S.cut) drawCutin(c, S.cut);
  };

  /* 내려찍기 충격파 — boss_shockwave.png 8프레임을 한 번만 재생하고,
     파동이 사라질 때까지는 가장 두꺼운 컷(4)을 옅게 남겨 지나는 벽처럼 보이게 한다 */
  function drawShockWave(c, w) {
    const img = SPR.getImg('fx:shockwave');
    if (!img) return false;
    const n = SPR.frameCount('boss_shockwave', 8);
    const age = w.age || 0;
    const once = n * .075;                       /* 8프레임 1회 재생 구간 */
    const fr = age < once ? Math.min(n - 1, Math.floor(age / .075)) : Math.min(n - 1, 4);
    const al = age < .9 ? 1 : Math.max(.28, 1 - (age - .9) / 1.6);
    c.save();
    c.globalAlpha = al;
    SPR.drawSprite(c, 'fx:shockwave', SPR.SPRITE_SPEC.shock, fr, w.x, OS.GY, .62, (w.dir || 1) < 0);
    c.restore();
    return true;
  }

  function drawSig(c, s, sy) {
    const k = s.kind, col = HEROES[k] ? HEROES[k].col : '#cfe8ff';
    c.save(); c.translate(s.x, sy);
    if (k === 'arrow') {
      c.rotate(Math.atan2(s.vy, s.vx)); c.fillStyle = '#e9f5b0';
      c.beginPath(); c.moveTo(s.big ? 22 : 16, 0); c.lineTo(-8, 4); c.lineTo(-4, 0); c.lineTo(-8, -4); c.closePath(); c.fill();
    } else if (HEROES[k]) {
      /* 장군 검기 — 3연타 마무리로 날아가는 큰 초승달 참격 */
      const dir = s.vx >= 0 ? 1 : -1;
      const R = s.big ? 44 : 28, th = s.big ? 17 : 10;
      c.save(); c.scale(dir, 1); c.rotate(-.34 + Math.sin(s.a) * .10);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = hexA(col, .26);
      c.beginPath(); c.arc(0, 0, R, -1.16, 1.16); c.arc(0, 0, R - th, 1.16, -1.16, true); c.closePath(); c.fill();
      c.fillStyle = hexA(col, .52);
      c.beginPath(); c.arc(0, 0, R - 3, -1.05, 1.05); c.arc(0, 0, R - th + 2, 1.02, -1.02, true); c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = 'rgba(255,255,250,.96)'; c.lineWidth = s.big ? 4 : 2.6;
      c.beginPath(); c.arc(0, 0, R - 2, -1.02, 1.02); c.stroke();
      /* 진행 반대쪽 잔상 불티 */
      for (let i = 0; i < (s.big ? 5 : 3); i++) {
        c.fillStyle = hexA(col, .5 - i * .09);
        c.fillRect(-R - 10 - i * 8, -8 + i * 4, 5, 2.4);
      }
      c.restore();
    } else {
      c.strokeStyle = col; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-28, 0); for (let i = 1; i <= 4; i++) c.lineTo(-28 + i * 14, (i % 2 ? -10 : 10)); c.stroke();
      c.strokeStyle = '#e6f4ff'; c.lineWidth = 2; c.stroke();
    }
    c.restore();
  }

  /* 보스전 플레이어 스프라이트 — 원화 셀의 '몸통 중심'(x≈134)을 p.x 에 맞춰 그린다.
     셀 규격 axis 161 은 뒤로 흐르는 머리카락·앞으로 뻗은 무기를 포함한 중심이라,
     그대로 두면 그림 몸통이 p.x 에서 약 15px 벗어나 판정 원이 몸 위에 오지 않는다.
     몸통 중심을 축으로 쓰면 뒤집어도 몸이 제자리에서 돌고 눈사람 2원이 그림과 겹친다. */
  const SIDE_SPEC = { w: 304, h: 256, feet: 236, axis: 134 };
  function drawSidePlayer(c, S, intro) {
    const G = OS.G, p = S.p, hero = HEROES[G.hero];
    const x = p.x, foot = OS.GY - p.y;
    const blink = G.p.inv > 0 && p.st !== 'dodge' && Math.floor(G.p.inv * 20) % 2 === 0;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, OS.GY + 3, 18 * (1 - Math.min(.5, p.y / 300)), 5, 0, 0, TAU); c.fill();
    if (blink) c.globalAlpha = .5;
    const sil = !!intro;
    const sName = imgForSide(p);
    const img = SPR.getImg(SPR.sprKey(G.hero, sName));
    if (img) {
      const fr = sideFrame(G, p);
      SPR.drawSprite(c, SPR.sprKey(G.hero, sName), SIDE_SPEC, fr, x, foot, .55, p.face < 0);
      c.globalAlpha = 1;
      if (!sil) {
        /* 무기 궤적 — 장군 속성 색의 큰 참격 호 (평타 3연타) */
        if (p.st === 'atk') {
          const k = 1 - p.atkT / .3, big = p.combo === 3;
          drawSlashArc(c, x, foot, p.face, k, hero.col, big);
        }
        sideHitVisual(c, p, x, foot);
      }
      return;
    }
    /* 폴백 도형 */
    if (p.st === 'dodge') { c.globalAlpha = .35; for (let i = 1; i <= 3; i++) { c.fillStyle = hero.col; c.fillRect(x - p.face * i * 14 - 13, foot - 50, 26, 40); } c.globalAlpha = .6; }
    const bob = p.y <= 0 && p.run ? Math.abs(Math.sin(p.run)) * 3 : 0, lean = p.st === 'atk' ? p.face * 4 : 0;
    c.strokeStyle = sil ? '#08080c' : '#2a2a35'; c.lineWidth = 6; c.lineCap = 'round';
    const lg = p.y > 0 ? 6 : Math.sin(p.run) * 8;
    c.beginPath(); c.moveTo(x - 5, foot - 16); c.lineTo(x - 6 + lg, foot); c.moveTo(x + 5, foot - 16); c.lineTo(x + 6 - lg, foot); c.stroke();
    c.fillStyle = sil ? '#08080c' : hero.col; c.strokeStyle = sil ? 'rgba(255,240,200,.95)' : '#fff'; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect ? c.roundRect(x - 13 + lean, foot - 52 - bob, 26, 38, 7) : c.rect(x - 13 + lean, foot - 52 - bob, 26, 38); c.fill(); c.stroke();
    shapePath(c, hero.shape, x + lean, foot - 66 - bob, 12); c.fill(); c.stroke();
    if (!sil) { c.fillStyle = '#1b1b25'; c.beginPath(); c.arc(x + lean + p.face * 5, foot - 67 - bob, 2.6, 0, TAU); c.fill(); }
    if (p.st === 'atk' && !sil) {
      const k = 1 - p.atkT / .3, big = p.combo === 3;
      drawSlashArc(c, x, foot, p.face, k, hero.col, big);
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
    if (!sil) sideHitVisual(c, p, x, foot);
  }

  /* 보스전 — 평소에는 판정선을 그리지 않는다. 피격 순간 연출·무적 보호막만 유지. */
  function sideHitVisual(c, p, x, foot) {
    const G = OS.G;
    const H = OS.SIDE_HIT || [{ dy: 90, r: 28 }, { dy: 36, r: 36 }];
    if (G.p.hurtFx > 0) {
      const k = 1 - G.p.hurtFx / (G.p.hurtMax || .5);
      hitBurst(c, x, foot - (p.y + H[1].dy), H[1].r, k, HURT_RGB);
      hitBurst(c, x, foot - (p.y + H[0].dy), H[0].r, Math.max(0, k - .12), HURT_RGB);
    }
    if (p.st === 'dodge') invulnShell(c, x, foot - (p.y + 62), 40, .35, .35, true);
    else if (G.p.inv > 0) invulnShell(c, x, foot - (p.y + 62), 40, G.p.inv, .9);
    if (dbgHit()) hitRingsDebug(c, [{ x, y: foot - (p.y + H[0].dy), r: H[0].r }, { x, y: foot - (p.y + H[1].dy), r: H[1].r }]);
  }
  function imgForSide(p) {
    if (p.st === 'dead' || OS.G.p.hp <= 0) return 'side_down';
    if (p.st === 'dodge') return 'side_roll';
    if (p.st === 'hurt') return 'side_hit';
    if (p.st === 'atk') return 'side_attack' + (p.combo || 1);
    if (p.y > 0) return 'side_jump';
    if (p.run) return 'side_run';
    return 'side_idle';
  }
  function sideFrame(G, p) {
    const f = imgForSide(p);
    if (f === 'side_attack1' || f === 'side_attack2' || f === 'side_attack3' || f === 'side_roll') return 0;
    if (f === 'side_hit') return 0;
    if (f === 'side_down') return Math.min(2, Math.floor((1.7 - Math.max(0, OS.S ? OS.S.deadT : 0)) * 2));
    if (f === 'side_run') return Math.floor(performance.now() / 70) % 6;
    if (f === 'side_idle') return Math.floor(performance.now() / 480) % 2;
    if (f === 'side_jump') return p.vy > 80 ? 0 : p.vy > -120 ? 1 : 2;
    return 0;
  }

  function bossFrameName(b, S) {
    if (b.st === 'dead') return 'dead';
    if (b.st === 'stun' || b.hitT > 0 || b.hitAnim > 0) return 'hit';
    if (b.st === 'tele') return 'prep';
    if (b.st === 'charge' || b.st === 'lunge') return 'charge';
    if (b.st === 'leap') return 'slam';
    if (b.st === 'rec') {
      const k = b.ptn && b.ptn.k;
      if (k === 'slam') return 'slam';
      if (k === 'orb' || k === 'bubble') return 'orb';
      if (k === 'burst' || k === 'volcano') return 'enrage';
      return 'idle';
    }
    if (S.final && b.enrageT > 0) return 'enrage';
    return 'idle';
  }

  /* 보스 프레임 진행 — 대기·돌진은 루프, 피격은 맞은 순간부터 4프레임 1회 */
  function bossAnimFrame(b, name, n) {
    if (n <= 1) return 0;
    const now = performance.now();
    if (name === 'hit') {
      const age = (now - (b.hitT0 || 0)) / 1000;   /* 맞은 순간을 기준으로 플레이 */
      return Math.max(0, Math.min(n - 1, Math.floor(age / .055)));
    }
    if (name === 'charge') return Math.floor(now / 130) % n;
    return Math.floor(now / 300 + (b.ph || 0) * .7) % n;
  }

  function drawSideBoss(c, S, intro) {
    const b = S.b, G = OS.G, st = STAGES[G.stage];
    const x = b.x, foot = OS.GY - b.y, t = b.ph, dir = b.face || 1;
    /* 중간 보스 0.82배 / 최종 보스 1.0배(화면 높이에 맞춰 상한) */
    const vis = Math.min(1.0, (OS.GY * .95) / 257) * (S.final ? 1 : .82);
    const bodyH = 257 * vis, bodyW = 236 * vis;
    const bFrame = bossFrameName(b, S);
    const bPre = S.final ? 'boss:' : 'bossmid:';
    const img = SPR.getImg(bPre + bFrame);
    const bnf = SPR.frameCount((S.final ? 'boss_' : 'boss_mid_') + bFrame, 1);
    const bIdx = bossAnimFrame(b, bFrame, bnf);
    const squash = (b.st === 'tele' && b.ptn && b.ptn.k === 'slam') ? 1 - Math.min(1, (b.teleMax - b.t) * 2) * .14 : 1;
    /* 그림자 */
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.beginPath(); c.ellipse(x, OS.GY + 4, bodyW * .52 * (1 - Math.min(.5, b.y / 400)), 12, 0, 0, TAU); c.fill();
    if (b.st === 'dead') c.globalAlpha = Math.max(0, S.deadT / 1.7);
    /* 예고 — 몸 전체가 붉게 달아오름 (바닥 판정 경계는 sideDanger 가 정확한 값으로 그린다) */
    if (b.st === 'tele') {
      c.fillStyle = `rgba(255,60,60,${.14 + .14 * Math.sin(t * 30)})`;
      c.beginPath(); c.ellipse(x, foot - bodyH * .5 * squash, bodyW * .58, bodyH * .52 * squash, 0, 0, TAU); c.fill();
    }
    /* 본체 */
    if (img) {
      let filter = intro ? 'brightness(.55) saturate(.9)' : '';
      if (S.final && b.hp < b.maxhp * .5 && !intro) filter = 'saturate(1.25) brightness(1.1)';
      const whiteFlash = !intro && b.flashFr > 0 && !!OS.drawFlashedCellV15;
      if (b.hitT > 0 && !whiteFlash) filter = 'brightness(3.0) saturate(.2)';
      const alpha = intro ? Math.min(1, (.9 - b.t) / .4) : 1;
      const br = Math.sin(t * 2.2) * .012;
      if (S.final && !intro) {
        const aura = c.createRadialGradient(x, foot - bodyH * .55, bodyH * .2, x, foot - bodyH * .55, bodyH * .9);
        aura.addColorStop(0, 'rgba(255,80,120,0)'); aura.addColorStop(.7, 'rgba(255,80,120,.14)'); aura.addColorStop(1, 'rgba(255,80,120,0)');
        c.fillStyle = aura; c.fillRect(x - bodyH, foot - bodyH * 1.6, bodyH * 2, bodyH * 1.7);
      }
      c.save();
      c.translate(x, foot);
      if (dir > 0) c.scale(-1, 1);
      c.scale(1 + br, (1 - br) * squash);
      if (whiteFlash) {
        /* v1.5 — 오프스크린 캐시로 순백 틴트 (매 프레임 ctx.filter 제거) */
        if (alpha !== 1) c.globalAlpha = alpha;
        OS.drawFlashedCellV15(c, img, SPR.SPRITE_SPEC.boss, bIdx, 0, 0, vis, false);
        c.globalAlpha = 1;
      } else {
        /* v1.5 — 색조 필터(분노·등장)도 미리 축소한 캔버스 캐시로 그린다 (모바일 프레임 보호) */
        if (alpha !== 1) c.globalAlpha = alpha;
        SPR.drawSprite(c, bPre + bFrame, SPR.SPRITE_SPEC.boss, bIdx, 0, 0, vis, false, filter.trim() || null);
        c.globalAlpha = 1;
      }
      c.restore();
    } else {
      /* 폴백: 도형 실루엣 */
      c.save(); c.translate(x, foot); c.scale(1, squash);
      c.fillStyle = b.hitT > 0 ? '#f4ecff' : st.bossCol2; c.strokeStyle = st.bossCol; c.lineWidth = 3;
      c.beginPath(); c.ellipse(0, -bodyH * .45, bodyW * .38, bodyH * .46, 0, 0, TAU); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-bodyW * .3, -bodyH * .8); c.lineTo(-bodyW * .42, -bodyH * 1.02); c.lineTo(-bodyW * .12, -bodyH * .86); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(bodyW * .3, -bodyH * .8); c.lineTo(bodyW * .42, -bodyH * 1.02); c.lineTo(bodyW * .12, -bodyH * .86); c.closePath(); c.fill(); c.stroke();
      if (!intro) { c.fillStyle = '#ff4a6a'; c.beginPath(); c.arc(-20, -bodyH * .62, 5, 0, TAU); c.arc(20, -bodyH * .62, 5, 0, TAU); c.fill(); }
      c.restore();
    }
    /* 본체 히트박스 사각형은 평생 숨긴다 — 보스 그림이 그대로 보이도록.
       (피격 플래시는 스프라이트 필터가 대신한다) ?dbg=1 에서만 점선으로 그린다. */
    if (dbgHit() && !intro && b.st !== 'dead' && b.st !== 'wait') {
      const top = foot - b.h;
      c.save();
      c.setLineDash([5, 5]); c.lineDashOffset = -performance.now() / 90;
      c.strokeStyle = `rgba(${DEBUG_RGB},.85)`; c.lineWidth = 1.4;
      c.strokeRect(b.x - b.w / 2, top, b.w, b.h);
      c.setLineDash([]);
      c.restore();
    }
    /* 상태 표시 */
    if (b.st === 'stun') {
      c.fillStyle = '#ffe08a'; c.font = '900 18px sans-serif'; c.textAlign = 'center';
      c.fillText('★', x - 22, foot - bodyH - 14); c.fillText('★', x + 22, foot - bodyH - 6);
    }
    if (b.burn > 0) {
      c.fillStyle = 'rgba(255,140,50,.55)';
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.sin(t * 8 + i) * bodyW * .34, foot - 16 - i * 26, 6, 0, TAU); c.fill(); }
    }
    if (b.slowT > 0) {
      c.strokeStyle = 'rgba(120,220,200,.5)'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, foot - 6, bodyW * .58, 13, 0, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
  }

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g2 = (n >> 8) & 255, b = n & 255;
    r = Math.round(r + (255 - r) * k); g2 = Math.round(g2 + (255 - g2) * k); b = Math.round(b + (255 - b) * k);
    return 'rgb(' + r + ',' + g2 + ',' + b + ')';
  }

  OS.renderHudSide = function (c) {
    const S = OS.S, G = OS.G, b = S.b, st = STAGES[G.stage];
    const t0 = OS.SA.t, L = OS.SA.l + 10;
    txt(c, T('hud.general', { hero: HEROES[G.hero].name }, '{hero} 장군'), L, t0 + 28, 14, HEROES[G.hero].col);
    hpBar(c, L, t0 + 36, Math.min(150, OS.W * .4), 12, G.p.hp / G.p.maxhp, '#ff5a5a');
    txt(c, Math.ceil(G.p.hp) + '/' + G.p.maxhp, L, t0 + 62, 10.5, '#ffd0d0');
    const bw = OS.W - OS.SA.l - OS.SA.r - 90;
    /* 체력바 흔들림 — 맞은 직후 좌우로 짧게 떨린다 */
    const shk = S.hpShake > 0 ? Math.sin(performance.now() / 24) * 16 * S.hpShake : 0;   /* v1.5 — 최대 8px */
    const bx = L + shk;
    txt(c, S.final ? S.bossName : T('hud.midBoss', { boss: S.bossName }, '{boss} · 중간 보스'), L, t0 + 80, 12.5, st.bossCol);
    c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(bx - 1, t0 + 87, bw + 2, 14);
    c.fillStyle = '#2a0b12'; c.fillRect(bx, t0 + 88, bw, 12);
    /* 잔상 — 방금 까인 만큼 밝게 남았다가 따라 줄어든다 */
    const gv = clamp((S.hpGhost === undefined ? b.hp : S.hpGhost) / b.maxhp, 0, 1);
    if (gv > b.hp / b.maxhp + .001) { c.fillStyle = 'rgba(255,226,180,.9)'; c.fillRect(bx, t0 + 88, bw * gv, 12); }
    c.fillStyle = st.bossCol; c.fillRect(bx, t0 + 88, bw * clamp(b.hp / b.maxhp, 0, 1), 12);
    if (S.hpWhiteFr > 0) { c.fillStyle = '#fff'; c.fillRect(bx, t0 + 88, bw, 12); }   /* 강타 1f 백색 */
    else if (S.hpFlash > 0) { c.globalAlpha = S.hpFlash / .2; c.fillStyle = '#fff'; c.fillRect(bx, t0 + 88, bw, 12); c.globalAlpha = 1; }
    txt(c, Math.ceil(b.hp) + '', L, t0 + 114, 11, '#e6d6bd');
    if (b.st === 'intro') { const k = b.t / .9; c.globalAlpha = Math.min(1, k * 2); txt(c, 'VS', OS.W / 2, OS.H * .3, 62, '#ffe08a', 'center'); c.globalAlpha = 1; }
    if (b.st === 'dead') txt(c, T('hud.defeated', null, '격파!'), OS.W / 2, OS.H * .3, 46, '#ffe08a', 'center');
    txt(c, T('hud.skills', { n: S.charges, m: S.maxCharges }, '기술 {n}/{m}'), L, t0 + 130, 11, '#ffe6a8');
  };

  /* ================= 프레임 ================= */
  OS.render = function () {
    if (!ctx) return;
    const c = ctx, G = OS.G;
    c.setTransform(OS.DPR, 0, 0, OS.DPR, 0, 0);
    c.imageSmoothingEnabled = true;
    if (!G) {
      const W = OS.W, H = OS.H;
      const gr = c.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#080a14'); gr.addColorStop(.38, '#1b1530'); gr.addColorStop(.62, '#4a2f4e'); gr.addColorStop(.72, '#b0603f'); gr.addColorStop(.745, '#3f6b34'); gr.addColorStop(1, '#1a2c18');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      const t = performance.now() / 1000;
      /* 별 */
      let seed = 7;
      for (let i = 0; i < 70; i++) {
        seed = (seed * 16807) % 2147483647; const sx = (seed / 2147483647) * W;
        seed = (seed * 16807) % 2147483647; const sy = (seed / 2147483647) * H * .5;
        const tw = .35 + .65 * Math.abs(Math.sin(t * .8 + i));
        c.fillStyle = `rgba(255,245,220,${tw * .7})`;
        c.fillRect(sx, sy, i % 7 === 0 ? 2 : 1.2, i % 7 === 0 ? 2 : 1.2);
      }
      /* 달 */
      c.fillStyle = 'rgba(255,240,200,.14)'; c.beginPath(); c.arc(W * .78, H * .16, 46, 0, TAU); c.fill();
      c.fillStyle = '#f6e9c8'; c.beginPath(); c.arc(W * .78, H * .16, 26, 0, TAU); c.fill();
      c.fillStyle = 'rgba(200,180,150,.35)'; c.beginPath(); c.arc(W * .78 - 8, H * .16 - 5, 5, 0, TAU); c.arc(W * .78 + 9, H * .16 + 8, 4, 0, TAU); c.fill();
      /* 먼 오름 실루엣 */
      c.fillStyle = '#241a33';
      c.beginPath(); c.moveTo(-20, H * .735);
      for (let i = 0; i <= 8; i++) { const x = -20 + (W + 40) * i / 8; const y = H * (.735 - .10 * Math.abs(Math.sin(i * 1.7 + 1))); c.quadraticCurveTo(x + W / 16, y - H * .05, x + W / 8, H * .735); }
      c.fill();
      c.fillStyle = '#2e2b24';
      c.beginPath(); c.moveTo(-20, H * .755);
      for (let i = 0; i <= 5; i++) { const x = -20 + (W + 40) * i / 5; c.quadraticCurveTo(x + W / 10, H * .70, x + W / 5, H * .755); }
      c.fill();
      /* 억새 */
      c.strokeStyle = 'rgba(225,200,140,.35)'; c.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) {
        const x = (i * 97 % W), y = H * .80 + (i * 37 % (H * .18));
        const sway = Math.sin(t * 1.2 + i) * 4;
        c.beginPath(); c.moveTo(x, y + 14); c.quadraticCurveTo(x + sway, y + 6, x + sway * 1.6, y - 6); c.stroke();
      }
      c.fillStyle = 'rgba(10,8,14,.35)'; c.fillRect(0, H * .78, W, H * .22);
      return;
    }
    c.save();
    if (OS.shake > 0) { const k = OS.shake * (OS.meta.settings.shake ? 16 : 0); c.translate(rnd(-1, 1) * k, rnd(-1, 1) * k); }
    if (OS.mode === 'top' || OS.mode === 'warn') {
      if (OS.state === 'pause' || OS.state === 'levelup' || OS.state === 'chest' || OS.state === 'over' || OS.state === 'clear') OS.renderTop(c, OS.W, OS.H, OS.W / 2, OS.H / 2, false);
      else OS.renderTop(c, OS.W, OS.H, OS.W / 2, OS.H / 2, false);
    } else if (OS.mode === 'trans') OS.renderTrans(c);
    else if (OS.mode === 'side' && OS.S) OS.renderSide(c, !!(OS.S.b.st === 'intro'));
    c.restore();
    const runState = OS.state === 'play' || OS.state === 'levelup' || OS.state === 'chest' || OS.state === 'pause' || OS.state === 'over' || OS.state === 'clear';
    if (runState && OS.mode === 'top') OS.renderHudTop(c);
    else if (runState && OS.mode === 'warn') { OS.renderHudTop(c); OS.renderWarnFx(c); }
    else if (runState && OS.mode === 'side' && OS.S) OS.renderHudSide(c);
    if (OS.flash > 0) {
      /* 피격 테두리·비네트 플래시 — 화면을 다 덮지 않고 가장자리로 번지게 */
      const vig = overlayCanvas('hitvig', OS.W, OS.H, (x, w, h) => {
        const g = x.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .26, w / 2, h * .5, Math.max(w, h) * .62);
        g.addColorStop(0, 'rgba(255,50,50,0)');
        g.addColorStop(.58, 'rgba(255,44,50,.26)');
        g.addColorStop(.86, 'rgba(255,28,38,.66)');
        g.addColorStop(1, 'rgba(255,18,28,.86)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(255,110,110,.6)';
        x.lineWidth = Math.max(5, Math.min(w, h) * .022);
        x.strokeRect(0, 0, w, h);
      });
      c.globalAlpha = Math.min(1, OS.flash * 3.6);
      c.drawImage(vig, 0, 0, OS.W, OS.H);
      c.globalAlpha = 1;
    }
  };
})();
