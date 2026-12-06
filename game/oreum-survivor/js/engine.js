'use strict';
/* =====================================================================
   오름 서바이버 — 엔진 (필드 탑다운)
   설계서 v1 5~8장 · 10장 · 12장 반영
   ===================================================================== */
const OS = {};
(function () {
  const D = window.OSD;
  const CFG = D.CFG, HEROES = D.HEROES, UNIQ = D.UNIQ, SUBS = D.SUBS, PASC = D.PASC,
    ARCH = D.ARCH, ARCH_ORDER = D.ARCH_ORDER, STAGES = D.STAGES, ELITE_SCHEDULE = D.ELITE_SCHEDULE;

  /* ---------- 기본 유틸 ---------- */
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rndi = (a, b) => Math.floor(rnd(a, b + 1));
  const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
  const fmt = t => { t = Math.max(0, Math.floor(t)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  OS.U = { TAU, clamp, lerp, rnd, rndi, dist2, fmt };

  /* =====================================================================
     눈사람식 2원 피격 판정 (필드)
     field 스프라이트(셀 128×128, 발선 y=118, 배율 0.52 → 발선 p.y+12,
     내용 높이 ≈58px)의 실제 실루엣에 맞춰 '머리 원 + 몸통 원' 두 개로 판정한다.
        머리 원 : 중심 (p.x, p.y-21) 반경 9.0  → 스프라이트 셀 y 37~72 (얼굴)
        몸통 원 : 중심 (p.x, p.y-6)  반경 9.0  → 스프라이트 셀 y 66~101 (도포 몸통)
     두 원 모두 5장군 실루엣 안쪽에 들어가고 긴 머리·망토 끝자락은 빠진다.
     (좌표가 그림과 맞는지는 tests/hitvis_geom.py 가 픽셀로 검증한다.)
     ===================================================================== */
  const HIT_PLAYER = [
    { dy: -21, r: 9.0 },   /* 머리 */
    { dy: -6, r: 9.0 }     /* 몸통 */
  ];
  OS.HIT_PLAYER = HIT_PLAYER;
  /* (x,y,r) 원이 내 두 원(머리·몸통) 중 하나라도 닿으면 true */
  OS.hitPlayer = (x, y, r) => {
    const g = OS.G; if (!g) return false;
    const p = g.p;
    for (let i = 0; i < HIT_PLAYER.length; i++) {
      const c = HIT_PLAYER[i], rr = c.r + r;
      if (dist2(x, y, p.x, p.y + c.dy) < rr * rr) return true;
    }
    return false;
  };

  /* ---------- 화면 ---------- */
  OS.W = 390; OS.H = 844; OS.DPR = 1; OS.SA = { t: 0, b: 0, l: 0, r: 0 }; OS.GY = 500; OS.assetsReady = false;
  function readSA() {
    const el = document.getElementById('sa');
    if (!el) return;
    const s = getComputedStyle(el);
    OS.SA.t = parseFloat(s.paddingTop) || 0; OS.SA.r = parseFloat(s.paddingRight) || 0;
    OS.SA.b = parseFloat(s.paddingBottom) || 0; OS.SA.l = parseFloat(s.paddingLeft) || 0;
  }
  OS.readSA = readSA;
  OS.resize = function () {
    const vv = window.visualViewport;
    OS.W = Math.max(240, Math.round(vv ? vv.width : innerWidth));
    OS.H = Math.max(320, Math.round(vv ? vv.height : innerHeight));
    OS.DPR = Math.min(window.devicePixelRatio || 1, OS.qualityCap || 2);
    const cv = document.getElementById('cv');
    cv.width = Math.round(OS.W * OS.DPR); cv.height = Math.round(OS.H * OS.DPR);
    cv.style.width = OS.W + 'px'; cv.style.height = OS.H + 'px';
    readSA();
    OS.GY = Math.round(Math.min(OS.H * 0.64, OS.H - OS.SA.b - 200));
  };

  /* ---------- 저장 ---------- */
  const loadK = k => { try { return window.localStorage.getItem(k); } catch (e) { return null; } };
  const saveK = (k, v) => { try { window.localStorage.setItem(k, v); } catch (e) { } };
  OS.loadK = loadK; OS.saveK = saveK;

  const DEFAULT_META = () => ({
    v: 1, citrus: 0, up: { hp: 0, might: 0, spd: 0, mag: 0, wis: 0, reroll: 0, banish: 0, revive: 0 },
    clears: {}, mastery: { sara: 0, saebyeol: 0, songak: 0, biyang: 0, muljang: 0 }, preset: 1,
    settings: { vib: 1, shake: 1, dmgTxt: 1, lefty: 0, joyFixed: 0, quality: 0, muted: 0 }
  });
  OS.meta = DEFAULT_META();
  OS.loadMeta = function () {
    let m = null;
    try { m = JSON.parse(loadK('os_meta_v1') || 'null'); } catch (e) { m = null; }
    const base = DEFAULT_META();
    if (m && typeof m === 'object') {
      base.citrus = m.citrus | 0 || 0;
      if (m.up) for (const k in base.up) if (typeof m.up[k] === 'number') base.up[k] = m.up[k];
      if (m.clears) base.clears = m.clears;
      if (m.mastery) for (const k in base.mastery) base.mastery[k] = m.mastery[k] | 0;
      if (typeof m.preset === 'number') base.preset = clamp(m.preset, 0, 2);
      if (m.settings) for (const k in base.settings) if (m.settings[k] !== undefined) base.settings[k] = m.settings[k];
    }
    OS.meta = base;
    return base;
  };
  OS.saveMeta = function () { saveK('os_meta_v1', JSON.stringify(OS.meta)); };
  OS.loadMeta();
  OS.hero = loadK('os_gen') || 'sara'; if (!HEROES[OS.hero]) OS.hero = 'sara';
  OS.muted = !!OS.meta.settings.muted;

  /* ---------- 상태 ---------- */
  OS.state = 'title';   // title | hero | stage | meta | play | levelup | pause | chest | over | clear
  OS.mode = 'top';      // top | warn | trans | side
  OS.G = null; OS.S = null; OS.TR = null;
  OS.shake = 0; OS.flash = 0; OS.lowQ = 0;

  /* ---------- 입력 ---------- */
  const IN = OS.IN = {
    keys: Object.create(null),
    joy: { id: null, on: false, ox: 0, oy: 0, x: 0, y: 0, lastX: 0, lastY: 0 },
    sin: { l: 0, r: 0 }, sq: { j: 0, a: 0, d: 0, k: 0, u: 0 },
    uiLock: 0, banishMode: false
  };
  OS.clearInput = function () {
    for (const k in IN.keys) delete IN.keys[k];
    IN.joy.id = null; IN.joy.on = false; IN.joy.ox = IN.joy.oy = IN.joy.x = IN.joy.y = 0;
    IN.sin.l = 0; IN.sin.r = 0;
    for (const k in IN.sq) IN.sq[k] = 0;
    document.querySelectorAll('#sc .sb.on').forEach(b => b.classList.remove('on'));
  };
  OS.fieldVector = function () {
    let mx = 0, my = 0;
    if (IN.joy.on) {
      const dx = IN.joy.x - IN.joy.ox, dy = IN.joy.y - IN.joy.oy, d = Math.hypot(dx, dy);
      const dz = 6, hy = 10;
      if (d >= hy || (d >= dz && (IN.joy.lastX || IN.joy.lastY))) {
        const k = Math.min(1, d / 50), ux = d ? dx / d : IN.joy.lastX, uy = d ? dy / d : IN.joy.lastY;
        mx = ux * k; my = uy * k;
        if (d >= dz) { IN.joy.lastX = ux; IN.joy.lastY = uy; }
      }
    }
    const kx = (IN.keys.ArrowRight || IN.keys.KeyD ? 1 : 0) - (IN.keys.ArrowLeft || IN.keys.KeyA ? 1 : 0);
    const ky = (IN.keys.ArrowDown || IN.keys.KeyS ? 1 : 0) - (IN.keys.ArrowUp || IN.keys.KeyW ? 1 : 0);
    if (kx || ky) { const d = Math.hypot(kx, ky); mx = kx / d; my = ky / d; }
    return { mx, my };
  };

  /* ---------- 사운드 ---------- */
  let AC = null, master = null; const lastS = {};
  OS.ensureAudio = function () {
    try {
      if (!AC) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
        AC = new A(); master = AC.createGain(); master.gain.value = 0.42; master.connect(AC.destination);
      }
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { }
  };
  function tone(f, d, type, v, slide, delay) {
    if (!AC || OS.muted) return;
    const t = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v || .1, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .03);
  }
  let noiseBuf = null;
  function noise(d, v, f0, f1, delay) {
    if (!AC || OS.muted) return;
    if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const t = AC.currentTime + (delay || 0), s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d);
    g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(.05, d * .3)); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d + .05);
  }
  OS.sfx = function (name) {
    if (!AC || OS.muted) return;
    const now = performance.now(), gap = { hit: 45, xp: 55, chain: 80, fire: 90 }[name] || 0;
    if (gap && lastS[name] && now - lastS[name] < gap) return; lastS[name] = now;
    switch (name) {
      case 'hit': tone(240, .06, 'square', .04, -140); break;
      case 'xp': tone(880 + Math.random() * 200, .05, 'sine', .045, 300); break;
      case 'lvl': [523, 659, 784, 1047].forEach((f, i) => tone(f, .14, 'triangle', .11, 0, i * .07)); break;
      case 'hurt': tone(160, .18, 'sawtooth', .11, -90); noise(.12, .1, 900, 300); break;
      case 'warn': tone(110, .5, 'sawtooth', .13, 40); tone(110, .5, 'sawtooth', .13, 40, .6); tone(98, .7, 'sawtooth', .13, -30, 1.2); break;
      case 'whoosh': noise(1.1, .2, 300, 3200); tone(90, 1.0, 'sine', .13, 120); break;
      case 'whooshB': noise(1.1, .2, 3200, 300); tone(210, 1.0, 'sine', .11, -120); break;
      case 'jump': tone(330, .12, 'square', .06, 330); break;
      case 'swing': noise(.09, .13, 2400, 900); break;
      case 'heavy': noise(.14, .17, 1800, 500); tone(140, .12, 'square', .07, -60); break;
      case 'dodge': noise(.18, .11, 600, 2400); break;
      case 'slam': tone(70, .35, 'sine', .22, -30); noise(.3, .18, 500, 120); break;
      case 'bhit': tone(150, .08, 'square', .09, -70); noise(.06, .11, 1500, 700); break;
      case 'rock': tone(120, .12, 'triangle', .07, -40); break;
      case 'chain': tone(1200, .07, 'sine', .045, -700); break;
      case 'fire': noise(.08, .045, 900, 1600); break;
      case 'ult': [196, 262, 330, 392, 523, 659].forEach((f, i) => tone(f, .3, 'triangle', .12, 0, i * .06)); break;
      case 'chest': [523, 698, 880, 1175].forEach((f, i) => tone(f, .18, 'triangle', .12, 0, i * .08)); break;
      case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .12, 0, i * .11)); break;
      case 'over': [392, 330, 262, 196].forEach((f, i) => tone(f, .25, 'triangle', .11, 0, i * .16)); break;
      case 'click': tone(660, .05, 'square', .045); break;
    }
  };
  OS.vibrate = ms => { if (OS.meta.settings.vib) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } } };

  /* ---------- 능력치 ---------- */
  const G = () => OS.G;
  OS.might = () => (1 + .12 * (G().pas.might || 0)) * (1 + .02 * OS.meta.up.might) * (1 + .08 * (G().lb || 0));
  OS.cdm = () => Math.max(.6, 1 - .08 * (G().pas.cd || 0));
  OS.pspd = () => CFG.PLAYER_SPD * (1 + .1 * (G().pas.spd || 0)) * (1 + .02 * OS.meta.up.spd);
  OS.magR = () => 72 * (1 + .4 * (G().pas.mag || 0)) * (1 + .08 * OS.meta.up.mag);
  OS.xpMul = () => (1 + .08 * (G().pas.wis || 0)) * (1 + .02 * OS.meta.up.wis);
  OS.areaMul = () => 1 + .1 * (G().pas.area || 0);
  OS.armorMul = () => 1 - .06 * (G().pas.armor || 0);

  /* 시간 배율 */
  const hm = m => 1 + .40 * m + .045 * m * m;
  const dm = m => 1 + .05 * m;
  const sm = m => 1 + .025 * Math.min(m, 10);
  const xs = m => 1 + .20 * m;
  OS.hm = hm; OS.dm = dm; OS.sm = sm; OS.xs = xs;
  function rowAt(arr, m) {
    const a = clamp(m, 0, 10), i = Math.floor(a), f = a - i;
    return i >= 10 ? arr[10] : lerp(arr[i], arr[i + 1], f);
  }
  OS.rowAt = rowAt;

  /* ---------- 맵 생성 ---------- */
  OS.genMap = function (stageIdx) {
    const st = STAGES[stageIdx], W = CFG.WORLD;
    let seed = 1337 + stageIdx * 7919;
    const sr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const map = { stage: stageIdx, grass: [], rocks: [], trees: [], cracks: [], waves: [] };
    if (st.gimmick === 'pond') {
      map.pond = { x: W / 2, y: W / 2 - 150, r: 380, deep: 220 };
    }
    if (st.gimmick === 'sea') {
      map.sea = { south: W - 400, west: 400 };
    }
    for (let i = 0; i < 70; i++) {
      const x = 120 + sr() * (W - 240), y = 120 + sr() * (W - 240), r = 22 + sr() * 46, blades = [];
      for (let j = 0; j < 10; j++) { const a = sr() * TAU, d = Math.sqrt(sr()) * r * .8; blades.push([Math.cos(a) * d, Math.sin(a) * d * .7, (sr() - .5) * 6, 8 + sr() * 12]); }
      map.grass.push({ x, y, r, blades });
    }
    for (let i = 0; i < 60; i++) {
      const x = 100 + sr() * (W - 200), y = 100 + sr() * (W - 200), r = 14 + sr() * 22, pts = [];
      const n = 6 + (sr() * 3 | 0); for (let j = 0; j < n; j++) { const a = j / n * TAU, rr = r * (.75 + sr() * .35); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
      if (x < 420 && st.gimmick === 'sea') continue;
      if (y > W - 420 && st.gimmick === 'sea') continue;
      if (st.gimmick === 'pond' && Math.hypot(x - map.pond.x, y - map.pond.y) < 420) continue;
      map.rocks.push({ x, y, r, pts });
    }
    for (let i = 0; i < 46; i++) {
      map.trees.push({ x: 90 + sr() * (W - 180), y: 90 + sr() * (W - 180), r: 26 + sr() * 26, h: 40 + sr() * 50 });
    }
    for (let i = 0; i < 40; i++) map.cracks.push({ x: 100 + sr() * (W - 200), y: 100 + sr() * (W - 200), a: sr() * TAU, l: 50 + sr() * 120 });
    return map;
  };

  /* ---------- 새 판 ---------- */
  OS.newRun = function (heroId, stageIdx, preset) {
    const st = STAGES[stageIdx], U = UNIQ[HEROES[heroId].w];
    const maxhp = CFG.PLAYER_HP + 6 * OS.meta.up.hp;
    OS.hero = heroId; saveK('os_gen', heroId);
    OS.meta.preset = preset; OS.saveMeta();
    const reroll = CFG.REROLL + (OS.meta.up.reroll || 0) + (0);
    const banish = CFG.BANISH + (OS.meta.up.banish || 0);
    OS.G = {
      hero: heroId, stage: stageIdx, preset, t: 0, kills: 0, lvl: 1, xp: 0, next: CFG.XP_NEED(1), pendingLv: 0,
      /* r 은 구슬 흡수·맵 경계 클램프용 몸 반경(예전 그대로).
         실제 피격 판정은 HIT_PLAYER 의 머리·몸통 두 원으로 한다. */
      p: { x: CFG.WORLD / 2, y: CFG.WORLD / 2 + 300, r: 13, hp: maxhp, maxhp, inv: 0, fx: 0, fy: -1, dead: false, hurtT: 0, walk: 0, hurtFx: 0, hurtMax: 0 },
      en: [], orbs: [], proj: [], bullets: [], parts: [], txt: [], wind: [], mines: [], chests: [], zones: [], beams: [], waves: [],
      weapons: {}, pas: {}, awakened: {}, wt: {}, shield: 0, shieldT: 0,
      ult: 0, ultFx: [], ultT: 0,
      reroll, banish, banished: {}, levelups: 0, noWeapon: 0, cardLog: [],
      eliteIdx: 0, ringIdx: 0, ev: { swarm: 0, rush: 0, rain: 0 },
      spawnT: .4, grace: 2, finalWon: false, victoryT: 0,
      bossIdx: 0, bossKills: 0, bossTries: 0, bossTimes: [], bossStart: 0,
      dmgTaken: 0, dmgMin: [], cp: {}, hitLog: [], reviveUsed: false, deathCause: '',
      ringUnits: [], ringGroups: 0, guideT: 0, startAt: performance.now(),
      log: { stage: st.id, preset, hero: heroId, cards: [], checkpoints: {}, dmgPerMin: [], bossSec: [], cause: '' }
    };
    G().weapons[HEROES[heroId].w] = 1;
    G().map = OS.genMap(stageIdx);
    OS.mode = 'top'; OS.S = null; OS.TR = null;
    OS.clearInput();
    OS.shake = 0; OS.flash = 0;
    OS.state = 'play';
    OS.last = performance.now();
  };

  /* ---------- 적 ---------- */
  OS.enemyStats = function (archId, opts) {
    const A = ARCH[archId], g = G(), m = g.t / 60, S = CFG.STAGE[g.stage], P = CFG.PRESET[g.preset];
    const elite = !!A.elite;
    let hp = A.hp * hm(m) * S.hp * P.hp;
    if (elite) hp *= (CFG.ELITE_HP_A + CFG.ELITE_HP_B * m);
    if (opts && opts.hpMul) hp *= opts.hpMul;
    let dmg = A.dmg * dm(m) * S.dmg * P.dmg * (elite ? 1.5 : 1);
    if (A.dashDmg) dmg = Math.max(dmg, A.dashDmg * dm(m) * S.dmg * P.dmg);
    dmg = Math.min(dmg, g.p.maxhp * CFG.DMG_CAP_PCT);
    const spd = Math.min(A.spd * sm(m) * rnd(.9, 1.1), 120);
    return { hp: Math.round(hp), dmg: Math.round(dmg * 10) / 10, spd };
  };
  OS.spawnEnemy = function (archId, ang, dd, opts) {
    const g = G(), A = ARCH[archId], p = g.p;
    const a = ang !== undefined ? ang : Math.random() * TAU;
    let d = dd !== undefined ? dd : Math.hypot(OS.W, OS.H) / 2 + 40 + Math.random() * 80;
    let x = clamp(p.x + Math.cos(a) * d, 24, CFG.WORLD - 24), y = clamp(p.y + Math.sin(a) * d, 24, CFG.WORLD - 24);
    if (g.map.sea) {
      if (y > g.map.sea.south) y = g.map.sea.south - 30;
      if (x < g.map.sea.west) x = g.map.sea.west + 30;
    }
    const s = OS.enemyStats(archId, opts);
    const e = {
      id: ++OS._eid, arch: archId, x, y, r: A.r, hp: s.hp, maxhp: s.hp, spd: s.spd, dmg: s.dmg,
      xp: (A.xp || 1) * (opts && opts.xpMul || 1), col: A.col, shape: A.shape, move: A.move,
      kx: 0, ky: 0, hitT: 0, slowT: 0, slowRate: .4, stun: 0, fireT: A.fire || 0, side: Math.random() < .5 ? -1 : 1,
      ph: Math.random() * TAU, dead: false, fade: 0, elite: !!A.elite, aura: A.aura || 0,
      st: 'approach', t: 0, cool: 0, dx: 0, dy: 0, ringHold: 0, ringR: 0, ringAng: 0, ringGroup: 0,
      child: !!(opts && opts.child), vuln: 1, burn: 0, burnDps: 0, wet: 0
    };
    if (A.move === 'dash') e.st = 'approach';
    g.en.push(e);
    return e;
  };
  OS._eid = 0;

  OS.addTxt = function (x, y, s, col) {
    const g = G(); if (!g) return;
    if (typeof s === 'number' || (typeof s === 'string' && /^\d+$/.test(s))) { if (!OS.meta.settings.dmgTxt) return; }
    if (g.txt.length > CFG.CAP.txt) g.txt.shift();
    g.txt.push({ x: x + rnd(-6, 6), y, s, col: col || '#fff', life: .65 });
  };
  OS.burst = function (arr, x, y, col, n, sp) {
    if (!arr) return;
    const cap = CFG.CAP.parts * (OS.lowQ >= 1 ? .5 : 1);
    for (let i = 0; i < n; i++) {
      if (arr.length >= cap) break;
      const a = Math.random() * TAU, v = rnd(40, sp || 160);
      arr.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.25, .55), col, r: rnd(1.5, 3.5) });
    }
  };

  OS.hurtEnemy = function (e, d, kx, ky) {
    if (!e || e.dead) return 0;
    d *= (e.vuln || 1);
    e.hp -= d;
    e.hitT = .1;
    if (kx || ky) { const kk = ARCH[e.arch] && ARCH[e.arch].knockRes ? ARCH[e.arch].knockRes : 1; e.kx += kx * kk; e.ky += ky * kk; }
    if (OS.meta.settings.dmgTxt && d >= 3 && OS.lowQ < 1) OS.addTxt(e.x, e.y - e.r, Math.round(d), '#fff');
    OS.sfx('hit');
    if (e.hp <= 0) OS.killEnemy(e);
    return d;
  };

  OS.killEnemy = function (e) {
    if (e.dead) return;
    const g = G();
    e.dead = true; g.kills++;
    OS.burst(g.parts, e.x, e.y, e.col, e.elite ? 14 : 5);
    OS.dropOrb(e.x, e.y, e.xp);
    if (e.elite) {
      OS.dropOrb(e.x, e.y, 0, 30);
      g.ult = Math.min(100, g.ult + CFG.ULT_ELITE);
      OS.sfx('chain');
    } else if (g.lvl >= CFG.ULT_MIN_LVL) {
      g.ult = Math.min(100, g.ult + CFG.ULT_PER_KILL);
    }
    if (ARCH[e.arch] && ARCH[e.arch].splits && !e.child) {
      for (let i = 0; i < 2; i++) {
        const c = OS.spawnEnemy('split', ATAN2RND(), 8 + i * 14, { child: true, hpMul: .35 });
        c.x = e.x + rnd(-10, 10); c.y = e.y + rnd(-10, 10); c.r = 8; c.hp = c.maxhp = Math.max(2, Math.round(e.maxhp * .35));
        c.spd *= 1.3; c.dmg *= .7; c.xp = 1; c.col = '#7fc4ff';
      }
    }
    /* 엘리트 상자 */
    if (e.chest) {
      const lk = 1 + .15 * (g.pas.luck || 0);
      let cnt = 1;
      const r = Math.random();
      if (e.chest === '750') cnt = r < .05 * lk ? 5 : r < .05 * lk + .30 * lk ? 3 : 1;
      else if (e.chest === '80') cnt = r < .20 * lk ? 3 : 1;
      OS.dropChest(e.x, e.y, cnt, e.chest === '750');
    }
    if (e.ringGroup && g.ringUnits.indexOf(e) >= 0) g.ringUnits.splice(g.ringUnits.indexOf(e), 1);
  };
  function ATAN2RND() { return Math.random() * TAU; }

  /* ---------- 구슬 ---------- */
  OS.dropOrb = function (x, y, v, heal) {
    const g = G();
    if (heal) { if (g.orbs.length < CFG.ORB_CAP + 20) g.orbs.push({ x, y, v: 0, heal, pull: false, born: g.t }); return; }
    if (!v) return;
    const m = g.t / 60, st = CFG.STAGE[g.stage], pr = CFG.PRESET[g.preset];
    let val = v * xs(m) * (st.xp || 1) * (pr.xp || 1) * OS.xpMul() * (g.fogOn ? 1.2 : 1);
    if (g.orbs.length < CFG.ORB_CAP) {
      g.orbs.push({ x, y, v: val, heal: 0, pull: false, born: g.t });
    } else {
      let best = null, bd = 120 * 120;
      for (const o of g.orbs) { if (o.heal) continue; const d = dist2(x, y, o.x, o.y); if (d < bd) { bd = d; best = o; } }
      if (!best) best = g.orbs.find(o => !o.heal) || g.orbs[0];
      if (best) best.v += val;
    }
  };
  OS.mergeOrbs = function () {
    const g = G();
    /* 가까운 소(小) 구슬 3개 이상 → 하나로 (가치 합 보존) */
    const live = g.orbs.filter(o => !o.heal && !o.got);
    for (let i = 0; i < live.length; i++) {
      const a = live[i]; if (a.got) continue;
      let group = [a];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j]; if (b.got) continue;
        if (dist2(a.x, a.y, b.x, b.y) < 24 * 24) group.push(b);
      }
      if (group.length >= 3) {
        let sum = 0;
        for (const o of group) { sum += o.v; o.got = true; }
        a.got = false; a.v = sum; a.x = a.x; a.y = a.y;
        /* 병합된 구슬은 크기 표시 */
        a.big = sum >= 10;
      }
    }
    g.orbs = g.orbs.filter(o => !o.got);
    /* 멀리 떨어진 구슬 정리: 2초마다 */
    if (g.t - (g._lastFar || 0) > 2) {
      g._lastFar = g.t;
      const far = g.orbs.filter(o => !o.heal && dist2(o.x, o.y, g.p.x, g.p.y) > 700 * 700);
      if (far.length > 2) {
        for (let i = 1; i < far.length; i++) { far[0].v += far[i].v; far[i].got = true; }
        g.orbs = g.orbs.filter(o => !o.got);
      }
    }
  };

  /* ---------- 무기 ---------- */
  function nearest(x, y, maxD, skip) {
    let best = null, bd = maxD * maxD;
    for (const e of G().en) if (!e.dead && !(skip && skip.has(e))) { const d = dist2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  OS.nearest = nearest;
  function nearestN(x, y, maxD, n) {
    const arr = [];
    for (const e of G().en) if (!e.dead) { const d = dist2(x, y, e.x, e.y); if (d < maxD * maxD) arr.push([d, e]); }
    arr.sort((a, b) => a[0] - b[0]);
    return arr.slice(0, n).map(q => q[1]);
  }
  function inView(x, y, pad) {
    const g = G(), cx = g.p.x, cy = g.p.y, hw = OS.W / 2 + (pad || 0), hh = OS.H / 2 + (pad || 0);
    return x > cx - hw && x < cx + hw && y > cy - hh && y < cy + hh;
  }
  OS.inView = inView;
  function randInViewEnemy() {
    const list = G().en.filter(e => !e.dead && inView(e.x, e.y, 40));
    return list.length ? list[(Math.random() * list.length) | 0] : null;
  }
  function cloneList() { return G().en.slice(); }

  OS.updateWeapons = function (dt) {
    const g = G(), p = g.p, M = OS.might(), cdm = OS.cdm(), ar = OS.areaMul();
    for (const id in g.weapons) {
      const lv = g.weapons[id]; if (lv <= 0) continue;
      if (id === 'mist') updMist(dt, lv, M, ar, cdm);
      else if (id === 'fire') updFire(dt, lv, M, ar, cdm);
      else if (id === 'rock') updRock(dt, lv, M, ar, cdm);
      else if (id === 'wind') updWind(dt, lv, M, ar, cdm);
      else if (id === 'chain') updChain(dt, lv, M, ar, cdm);
      else if (SUBS[id]) updSub(id, dt, lv, M, ar, cdm);
    }
    /* 투사체 */
    for (const q of g.proj) {
      if (q.kind === 'boom') { updateBoom(q, dt); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; if (q.rot !== undefined) q.rot += dt * 9;
      if (q.bounce) {
        if (q.x < 20 || q.x > CFG.WORLD - 20) { q.vx = -q.vx; q.x = clamp(q.x, 20, CFG.WORLD - 20); q.bounce = false; }
        if (q.y < 20 || q.y > CFG.WORLD - 20) { q.vy = -q.vy; q.y = clamp(q.y, 20, CFG.WORLD - 20); q.bounce = false; }
      }
      for (const e of g.en) {
        if (e.dead) continue;
        if (q.hit.has(e)) continue;
        const rr = q.r + e.r;
        if (dist2(q.x, q.y, e.x, e.y) < rr * rr) {
          q.hit.add(e);
          const vv = Math.hypot(q.vx, q.vy) || 1;
          OS.hurtEnemy(e, q.dmg, q.vx / vv * (q.knock || 120), q.vy / vv * (q.knock || 120));
          if (q.pierce !== undefined) { q.pierce--; if (q.pierce <= 0) q.life = 0; }
          else q.life = Math.min(q.life, .12);
        }
      }
    }
    g.proj = g.proj.filter(q => q.life > 0);
    /* 회오리 */
    for (const w of g.wind) {
      w.life -= dt; w.a += dt * 7; w.tick -= dt;
      const tk = w.tick <= 0; if (tk) w.tick = .3;
      for (const e of g.en) {
        if (e.dead) continue;
        const dx = w.x - e.x, dy = w.y - e.y, dd = Math.hypot(dx, dy);
        if (dd < w.r * 1.7 && dd > 4) { const pull = (w.pull || 130); e.x += dx / dd * pull * dt; e.y += dy / dd * pull * dt; }
        if (tk && dd < w.r + e.r) OS.hurtEnemy(e, w.dps * .3, 0, 0);
      }
      if (w.life <= 0 && w.boom) {
        for (const e of g.en) if (!e.dead && dist2(w.x, w.y, e.x, e.y) < (w.boomRad + e.r) * (w.boomRad + e.r)) OS.hurtEnemy(e, w.boom, 0, 0);
        OS.burst(g.parts, w.x, w.y, '#7fe8d0', 18, 240); OS.shake = Math.max(OS.shake, .2);
      }
    }
    g.wind = g.wind.filter(w => w.life > 0);
    /* 지뢰 */
    for (const mn of g.mines) {
      mn.arm -= dt; mn.life -= dt;
      if (mn.arm <= 0) {
        let trig = mn.life <= 0;
        if (!trig) for (const e of g.en) if (!e.dead && dist2(mn.x, mn.y, e.x, e.y) < (22 + e.r) * (22 + e.r)) { trig = true; break; }
        if (trig) {
          mn.dead = true;
          for (const e of g.en) if (!e.dead && dist2(mn.x, mn.y, e.x, e.y) < (mn.rad + e.r) * (mn.rad + e.r)) OS.hurtEnemy(e, mn.dmg, 0, 0);
          OS.burst(g.parts, mn.x, mn.y, '#ffa24a', 14, 220); OS.shake = Math.max(OS.shake, .12);
          if (mn.pool) g.zones.push({ k: 'lava', x: mn.x, y: mn.y, r: mn.rad * .9, t: mn.pool, tick: 0, dmg: mn.poolDmg, friendly: true });
          OS.sfx('rock');
        }
      }
    }
    g.mines = g.mines.filter(m => !m.dead);
    /* 광선(작살) */
    for (const bm of g.beams) bm.t -= dt;
    g.beams = g.beams.filter(b => b.t > 0);
    /* 지대 */
    /* 시각 */
    for (const c of g.chains || []) c.life -= dt;
    if (g.chains) g.chains = g.chains.filter(c => c.life > 0);
  };

  /* --- 고유 무기 --- */
  function updMist(dt, lv, M, ar, cdm) {
    const g = G(), p = g.p, U = UNIQ.mist, A = g.awakened.mist;
    const tick = A ? U.awake.tick : U.tick[lv - 1];
    const rad = (A ? U.awake.rad : U.rad[lv - 1]) * ar;
    const dmg = (A ? U.awake.dmg : U.dmg[lv - 1]) * M;
    const slow = A ? U.awake.slow : U.slow[lv - 1];
    g.wt.mist = (g.wt.mist === undefined ? .2 : g.wt.mist) - dt;
    const doTick = g.wt.mist <= 0;
    if (doTick) g.wt.mist = tick;
    for (const e of g.en) {
      if (e.dead) continue;
      const rr = rad + e.r;
      if (dist2(p.x, p.y, e.x, e.y) < rr * rr) {
        e.slowT = .3; e.slowRate = slow;
        if (A) e.vuln = 1.20;
        if (doTick) OS.hurtEnemy(e, dmg, 0, 0);
      }
    }
    g.mistRad = rad;
  }
  function updFire(dt, lv, M, ar, cdm) {
    const g = G(), p = g.p, U = UNIQ.fire, A = g.awakened.fire;
    const n = A ? U.awake.n : U.n[lv - 1], R = (A ? U.awake.rad : U.rad[lv - 1]) * ar;
    const dmg = (A ? U.awake.dmg : U.dmg[lv - 1]) * M;
    const speed = lv >= 6 ? 3.8 : (2.6 + .2 * lv);
    g.fireA = (g.fireA || 0) + speed * dt;
    const cd = A ? A.cd : U.cd[lv - 1];
    for (let i = 0; i < n; i++) {
      const a = g.fireA + i / n * TAU, fx = p.x + Math.cos(a) * R, fy = p.y + Math.sin(a) * R;
      for (const e of g.en) {
        if (e.dead || (e.fcd || 0) > 0) continue;
        const rr = 13 + e.r;
        if (dist2(fx, fy, e.x, e.y) < rr * rr) {
          const dx = e.x - p.x, dy = e.y - p.y, dd = Math.hypot(dx, dy) || 1;
          OS.hurtEnemy(e, dmg, dx / dd * 70, dy / dd * 70);
          e.fcd = A ? 0.4 : U.cd[lv - 1];
          OS.sfx('fire');
        }
      }
    }
    g.fireR = R; g.fireN = n;
    if (A) {
      g.wt.fireWave = (g.wt.fireWave === undefined ? 3 : g.wt.fireWave) - dt;
      if (g.wt.fireWave <= 0) {
        g.wt.fireWave = U.awake.waveEvery;
        for (const e of g.en) if (!e.dead && dist2(p.x, p.y, e.x, e.y) < U.awake.waveRad * U.awake.waveRad) {
          OS.hurtEnemy(e, U.awake.waveDmg * M, 0, 0); e.burn = U.awake.burn; e.burnDps = U.awake.burnDps;
        }
        g.waves.push({ x: p.x, y: p.y, r: 20, max: U.awake.waveRad, t: .5, col: '255,150,60' });
        OS.shake = Math.max(OS.shake, .18);
      }
    }
  }
  function updRock(dt, lv, M, ar, cdm) {
    const g = G(), p = g.p, U = UNIQ.rock, A = g.awakened.rock;
    g.wt.rock = (g.wt.rock === undefined ? .3 : g.wt.rock) - dt;
    if (g.wt.rock > 0) return;
    g.wt.rock = (A ? .8 : U.cd[lv - 1]) * cdm;
    let fx = p.fx || 0, fy = p.fy || -1;
    const ne = nearest(p.x, p.y, 360);
    if (ne) { const dx = ne.x - p.x, dy = ne.y - p.y, dd = Math.hypot(dx, dy) || 1; fx = dx / dd; fy = dy / dd; }
    const base = Math.atan2(fy, fx);
    let dirs;
    if (A) dirs = [0, .25, -.25, .5, -.5, Math.PI];
    else if (lv >= 5) dirs = [0, .35, -.35, Math.PI];
    else if (lv === 4) dirs = [.18, -.18, Math.PI];
    else if (lv === 3) dirs = [.18, -.18];
    else dirs = [0];
    const dmg = (A ? U.awake.dmg : U.dmg[lv - 1]) * M;
    const rad = (A ? U.awake.rad : U.rad[lv - 1]) * (1 + (ar - 1) * .5);
    for (const da of dirs) {
      g.proj.push({
        x: p.x, y: p.y, vx: Math.cos(base + da) * 260, vy: Math.sin(base + da) * 260,
        r: rad, life: U.life[lv - 1] * (A ? 1.3 : 1), dmg, hit: new Set(), rot: 0, knock: A ? 330 : 220,
        bounce: !!A
      });
    }
    if (A) { g.shield = Math.max(g.shield, 1); g.shieldT = 0; }
    OS.sfx('rock');
  }
  function updWind(dt, lv, M, ar, cdm) {
    const g = G(), p = g.p, U = UNIQ.wind, A = g.awakened.wind;
    g.wt.wind = (g.wt.wind === undefined ? .6 : g.wt.wind) - dt;
    if (g.wt.wind > 0) return;
    g.wt.wind = (A ? 1.8 : U.cd[lv - 1]) * cdm;
    const rad = (A ? U.awake.rad : U.rad[lv - 1]) * ar;
    const dps = (A ? U.awake.dps : U.dps[lv - 1]) * M;
    const life = A ? U.awake.life : U.life[lv - 1];
    const cand = g.en.filter(e => !e.dead && dist2(p.x, p.y, e.x, e.y) < 300 * 300);
    let x = p.x + (p.fx || 0) * 110, y = p.y + (p.fy || -1) * 110;
    if (cand.length) { const e = cand[(Math.random() * cand.length) | 0]; x = e.x; y = e.y; }
    const mk = (xx, yy) => g.wind.push({
      x: xx, y: yy, r: rad, life, max: life, dps, tick: 0, a: 0,
      boom: A ? U.awake.boomDmg * M : 0, boomRad: U.awake.boomRad
    });
    mk(x, y);
    if (A) mk(p.x - (p.fx || 0) * 110, p.y - (p.fy || -1) * 110);
  }
  function updChain(dt, lv, M, ar, cdm) {
    const g = G(), p = g.p, U = UNIQ.chain, A = g.awakened.chain;
    if (A) {
      g.wt.ripple = (g.wt.ripple === undefined ? U.awake.rippleEvery : g.wt.ripple) - dt;
      if (g.wt.ripple <= 0) {
        g.wt.ripple = U.awake.rippleEvery;
        for (const e of g.en) if (!e.dead && dist2(p.x, p.y, e.x, e.y) < (U.awake.rippleRad + e.r) * (U.awake.rippleRad + e.r)) {
          OS.hurtEnemy(e, U.awake.rippleDmg * M, 0, 0); e.slowT = .5; e.slowRate = .5;
        }
        g.waves.push({ x: p.x, y: p.y, r: 30, max: U.awake.rippleRad, t: .55, col: '130,200,255' });
      }
    }
    g.wt.chain = (g.wt.chain === undefined ? .3 : g.wt.chain) - dt;
    if (g.wt.chain > 0) return;
    const first = nearest(p.x, p.y, U.range);
    if (!first) { g.wt.chain = .3; return; }
    g.wt.chain = (A ? U.awake.cd : U.cd[lv - 1]) * cdm;
    const hits = A ? U.awake.hits : U.hits[lv - 1];
    let d = (A ? U.awake.dmg : U.dmg[lv - 1]) * M;
    const pts = [[p.x, p.y]], seen = new Set(); let cur = first;
    for (let i = 0; i < hits && cur; i++) {
      seen.add(cur); pts.push([cur.x, cur.y]);
      OS.hurtEnemy(cur, d, 0, 0);
      d *= .9;
      cur = nearest(cur.x, cur.y, U.jump, seen);
    }
    if (!g.chains) g.chains = [];
    g.chains.push({ pts, life: .38 });
    OS.sfx('chain');
  }
  /* --- 보조 무기 --- */
  function updSub(id, dt, lv, M, ar, cdm) {
    const g = G(), p = g.p, S = SUBS[id], A = g.awakened[id];
    g.wt[id] = (g.wt[id] === undefined ? (S.cd[lv - 1] * .5) : g.wt[id]) - dt;
    if (id === 'cloth') {
      const rec = A ? S.awake.cd : S.cd[lv - 1];
      const maxSh = A ? 2 : 1;
      if (g.shield < maxSh) {
        g.shieldT += dt;
        if (g.shieldT >= rec) { g.shieldT = 0; g.shield++; OS.sfx('chain'); }
      } else g.shieldT = 0;
      return;
    }
    if (g.wt[id] > 0) return;
    const cd = (A && S.awake.cd ? S.awake.cd : S.cd[lv - 1]) * cdm;
    g.wt[id] = cd;
    if (id === 'reed') {
      const n = A ? S.awake.n : S.n[lv - 1], pierce = A ? S.awake.pierce : S.pierce[lv - 1];
      const targets = nearestN(p.x, p.y, 700, n);
      const dirs = targets.length ? targets : [{ x: p.x + (p.fx || 0) * 100, y: p.y + (p.fy || -1) * 100 }];
      for (let i = 0; i < Math.max(n, dirs.length); i++) {
        const t = dirs[i % dirs.length];
        const dx = t.x - p.x, dy = t.y - p.y, dd = Math.hypot(dx, dy) || 1;
        g.proj.push({ x: p.x, y: p.y, vx: dx / dd * 420, vy: dy / dd * 420, r: 7, life: 1.4, dmg: S.dmg[lv - 1] * M, hit: new Set(), pierce, bounce: !!(A && S.awake.bounce), rot: 0, kind: 'arrow', col: '#e9f5b0' });
      }
      OS.sfx('swing');
    } else if (id === 'boom') {
      const n = A ? S.awake.n : S.n[lv - 1], range = S.range[lv - 1] * (A ? S.awake.rangeMul : 1) * ar;
      const ne = nearest(p.x, p.y, 420);
      const base = ne ? Math.atan2(ne.y - p.y, ne.x - p.x) : Math.atan2(p.fy || -1, p.fx || 0);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * .5;
        g.proj.push({
          kind: 'boom', x: p.x, y: p.y, ox: p.x, oy: p.y, a, dist: 0, range, dir: 1,
          dmg: S.dmg[lv - 1] * M, r: 14, hit: new Set(), hitBack: new Set(), rot: 0, life: 4,
          petals: A ? S.awake.petals : 0, petalDmg: A ? S.awake.petalDmg * M : 0, spd: 260
        });
      }
      OS.sfx('swing');
    } else if (id === 'harp') {
      const n = A ? 3 : S.n[lv - 1], dmg = S.dmg[lv - 1] * M * (A ? S.awake.mul : 1);
      let base = g.aimA;
      if (base === undefined) base = Math.atan2(p.fy || -1, p.fx || 0);
      if (n > 1) base = Math.atan2(p.fy || -1, p.fx || 0);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * (A ? .28 : 0);
        const x1 = p.x + Math.cos(a) * S.len, y1 = p.y + Math.sin(a) * S.len;
        g.beams.push({ x0: p.x, y0: p.y, x1, y1, t: .42, dur: .42, col: '#bfe9ff', w: 16, spear: true, a });
        /* 작살 끝 물보라 — 궤적이 사라진 뒤에도 한동안 남는다 */
        OS.burst(g.parts, x1, y1, '#dff6ff', 10, 170);
        OS.burst(g.parts, x1, y1, '#8fd8f0', 6, 110);
        for (const e of g.en) {
          if (e.dead) continue;
          const t = clamp(((e.x - p.x) * Math.cos(a) + (e.y - p.y) * Math.sin(a)) / S.len, 0, 1);
          const px = p.x + Math.cos(a) * S.len * t, py = p.y + Math.sin(a) * S.len * t;
          if (dist2(px, py, e.x, e.y) < (22 + e.r) * (22 + e.r)) OS.hurtEnemy(e, dmg, Math.cos(a) * 160, Math.sin(a) * 160);
        }
      }
      OS.sfx('chain');
    } else if (id === 'thun') {
      const n = A ? S.awake.n : S.n[lv - 1], rad = S.rad[lv - 1] * ar;
      const cast = (g._thunCast || 0) + 1; g._thunCast = cast;
      const list = [];
      for (let i = 0; i < n; i++) {
        const e = randInViewEnemy();
        if (e) list.push([e.x, e.y]);
        else list.push([p.x + rnd(-120, 120), p.y + rnd(-120, 120)]);
      }
      for (const [x, y] of list) {
        for (const e of g.en) if (!e.dead && dist2(x, y, e.x, e.y) < (rad + e.r) * (rad + e.r)) OS.hurtEnemy(e, S.dmg[lv - 1] * M, 0, 0);
        g.beams.push({ bolt: true, x0: x + rnd(-26, 26), y0: y - 320, x1: x, y1: y, t: .5, dur: .5, col: '#fff3a0', w: 14, seed: Math.random() * 1000 });
        OS.burst(g.parts, x, y, '#fff0a0', 10, 200);
        OS.burst(g.parts, x, y, '#bfe6ff', 6, 130);
      }
      if (A && cast % S.awake.every === 0) {
        for (const e of g.en) if (!e.dead && inView(e.x, e.y, 60)) OS.hurtEnemy(e, S.awake.fullDmg * M, 0, 0);
        OS.flash = .3; OS.shake = Math.max(OS.shake, .2);
      }
      OS.sfx('heavy');
    } else if (id === 'mine') {
      const n = S.n[lv - 1];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, d = rnd(14, 40);
        g.mines.push({
          x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, arm: .25, life: 2.5,
          rad: S.rad[lv - 1] * (A ? S.awake.radMul : 1) * ar, dmg: S.dmg[lv - 1] * M,
          pool: A ? S.awake.pool : 0, poolDmg: A ? S.awake.poolDmg * M : 0, ph: Math.random() * TAU
        });
      }
      OS.sfx('rock');
    } else if (id === 'conch') {
      const rad = (A ? S.awake.rad : S.rad[lv - 1]) * ar;
      const knock = S.knock * (A ? S.awake.knockMul : 1);
      const stun = A ? S.awake.stun : (lv >= 3 ? S.stun : 0);
      for (const e of g.en) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, dd = Math.hypot(dx, dy) || 1;
        if (dd < rad + e.r) {
          OS.hurtEnemy(e, S.dmg[lv - 1] * M, dx / dd * knock, dy / dd * knock);
          if (stun) e.stun = Math.max(e.stun, stun);
        }
      }
      g.waves.push({ x: p.x, y: p.y, r: 16, max: rad, t: .45, col: '255,220,150' });
      OS.sfx('warn');
    } else if (id === 'stone') {
      const n = A ? S.awake.n : S.n[lv - 1];
      const rad = S.rad[lv - 1] * ar;
      for (let i = 0; i < n; i++) {
        const e = randInViewEnemy();
        const tx = e ? e.x + rnd(-10, 10) : p.x + rnd(-150, 150), ty = e ? e.y + rnd(-10, 10) : p.y + rnd(-150, 150);
        g.zones.push({ k: 'throw', x: tx, y: ty, r: 0, t: .42, dur: .42, tick: 0, dmg: 0, fromX: p.x, fromY: p.y - 14, rad, dmg2: S.dmg[lv - 1] * M, shards: A ? S.awake.shards : 0, shardDmg: A ? S.awake.shardDmg * M : 0, spin: rnd(0, TAU), arc: 86 + Math.min(70, Math.hypot(tx - p.x, ty - p.y) * .22) });
      }
      OS.sfx('swing');
    }
  }

  function updateBoom(q, dt) {
    const g = G();
    const sp = q.spd * dt * q.dir;
    q.dist += sp;
    q.x = q.ox + Math.cos(q.a) * q.dist;
    q.y = q.oy + Math.sin(q.a) * q.dist;
    q.rot += dt * 14;
    const hitSet = q.dir > 0 ? q.hit : q.hitBack;
    for (const e of g.en) {
      if (e.dead || hitSet.has(e)) continue;
      if (dist2(q.x, q.y, e.x, e.y) < (q.r + e.r) * (q.r + e.r)) {
        hitSet.add(e); OS.hurtEnemy(e, q.dmg, 0, 0);
      }
    }
    if (q.dir < 0 && q.petals) {
      for (let i = 0; i < q.petals; i++) {
        const a = i / q.petals * TAU;
        g.proj.push({ x: q.x, y: q.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, r: 6, life: .5, dmg: q.petalDmg, hit: new Set(), rot: 0, kind: 'petal', col: '#ffb7d5' });
      }
    }
    if (q.dist >= q.range) { q.dir = -1; q.dist = q.range; }
    if (q.dir < 0 && q.dist <= 0) q.life = 0;
  }

  /* ---------- 플레이어 피해 ---------- */
  OS.hurtPlayer = function (d, src) {
    const g = G(); if (!g || g.p.dead) return;
    const p = g.p;
    if (p.inv > 0) return;
    let dd = d * OS.armorMul();
    if (g.shield > 0) {
      g.shield--; p.inv = CFG.HURT_INV; OS.sfx('dodge');
      const S = SUBS.cloth, lv = g.weapons.cloth || 0, A = g.awakened.cloth;
      const boom = A ? S.awake.boom : (lv >= 3 ? S.boom[lv - 1] : 0);
      /* 방어막으로 막힌 순간도 '피격'임을 보이게 — 붉은 충격 링을 옅게 */
      p.hurtFx = .34; p.hurtMax = .34;
      if (boom) {
        const rad = A ? S.awake.rad : S.rad[lv - 1];
        for (const e of g.en) if (!e.dead && dist2(p.x, p.y, e.x, e.y) < (rad + e.r) * (rad + e.r)) OS.hurtEnemy(e, boom * OS.might(), 0, 0);
        g.waves.push({ x: p.x, y: p.y, r: 10, max: rad, t: .4, col: '255,240,180' });
      }
      OS.addTxt(p.x, p.y - 26, '막음', '#ffe08a');
      return;
    }
    dd = Math.max(1, dd);
    p.hp -= dd;
    p.inv = OS.mode === 'side' ? CFG.HURT_INV_SIDE : CFG.HURT_INV;
    p.hurtT = .18;
    p.hurtFx = .5; p.hurtMax = .5;          /* 붉은 충격 링 + 테두리 플래시용 타이머 */
    g.dmgTaken += dd;
    g.hitLog.push([src || OS.mode, Math.round(dd), Math.round(g.t)]);
    OS.sfx('hurt'); OS.flash = .25; OS.shake = Math.max(OS.shake, .15); OS.vibrate(30);
    /* 무엇에 맞았는지 바로 보이게 — 안 보이는 공격(불티 등)도 원인이 남는다 */
    OS.addTxt(p.x, p.y - 32, '-' + Math.round(dd) + ' ' + (src || '피격'), '#ffb0b0');
    if (p.hp <= 0) {
      p.hp = 0;
      if (OS.meta.up.revive && !g.reviveUsed) {
        g.reviveUsed = true; p.hp = p.maxhp * .5; p.inv = 1.5;
        OS.addTxt(p.x, p.y - 40, '오름의 가호!', '#ffe08a');
        g.waves.push({ x: p.x, y: p.y, r: 10, max: 260, t: .6, col: '255,220,140' });
        OS.shake = .4;
      } else {
        g.deathCause = src || '적';
        OS.gameOver();
      }
    }
  };

  /* ---------- 이벤트 ---------- */
  function ringEvent(idx) {
    const g = G(), p = g.p;
    const n = CFG.RING_N[idx], R0 = CFG.RING_R0 + (idx >= 2 ? 10 : 0) + (idx >= 3 ? 10 : 0);
    const gapStart = rndi(0, n - 1), gap2 = (gapStart + 1) % n;
    const mixes = [['imp'], ['imp', 'imp', 'bat'], ['imp', 'flank', 'split'], ['imp', 'flank', 'split', 'tank']];
    const mix = mixes[idx];
    g.ringGroups++;
    for (let i = 0; i < n; i++) {
      if (i === gapStart || i === gap2) continue;
      const ang = i / n * TAU, a = mix[i % mix.length];
      const e = OS.spawnEnemy(a, ang, R0);
      e.ringHold = CFG.RING_HOLD; e.ringR = R0; e.ringAng = ang; e.ringGroup = g.ringGroups;
      g.ringUnits.push(e);
    }
    OS.addTxt(p.x, p.y - 50, '요괴 포위!', '#ff9a9a');
    OS.sfx('warn');
    g._ringReward = true;
  }
  function ringUpdate(dt) {
    const g = G();
    if (!g.ringUnits.length) return;
    let alive = 0;
    for (const e of g.ringUnits) {
      if (e.dead) continue;
      alive++;
      if (e.ringHold > 0) { e.ringHold -= dt; continue; }
      if (e.ringR > 40) {
        e.ringR -= CFG.RING_SHRINK * dt;
        const tx = g.p.x + Math.cos(e.ringAng) * e.ringR, ty = g.p.y + Math.sin(e.ringAng) * e.ringR;
        e.x += (tx - e.x) * Math.min(1, 8 * dt); e.y += (ty - e.y) * Math.min(1, 8 * dt);
      }
    }
    g.ringUnits = g.ringUnits.filter(e => !e.dead);
    if (!alive && g._ringReward) {
      g._ringReward = false;
      OS.dropOrb(g.p.x + rnd(-20, 20), g.p.y + rnd(-20, 20), 50);
      g.ult = Math.min(100, g.ult + CFG.ULT_RING);
      OS.addTxt(g.p.x, g.p.y - 50, '포위 격파!', '#ffe08a');
    }
  }
  function swarmEvent(idx) {
    const g = G(), p = g.p;
    const n = [10, 16, 20][idx];
    if (idx === 2) {
      /* 대각선 두 줄 교차 */
      for (let row = 0; row < 2; row++) {
        const a = (row ? -1 : 1) * (.5 + Math.random() * .3) + (Math.random() < .5 ? Math.PI : 0);
        for (let i = 0; i < n / 2; i++) {
          const e = OS.spawnEnemy('bat', a, Math.hypot(OS.W, OS.H) / 2 + 80);
          const vx = -Math.cos(a) * 150, vy = -Math.sin(a) * 150;
          e.move = 'straight'; e.sx = vx; e.sy = vy; e.life = 6;
          e.x += Math.cos(a + Math.PI / 2) * (i - n / 4) * 28; e.y += Math.sin(a + Math.PI / 2) * (i - n / 4) * 28;
        }
      }
    } else {
      const side = rndi(0, 3);
      const a = side === 0 ? -Math.PI / 2 : side === 1 ? Math.PI / 2 : side === 2 ? Math.PI : 0;
      for (let i = 0; i < n; i++) {
        if (i === Math.floor(n / 2)) continue; /* 빈틈 1칸 */
        const ang = a + Math.atan2(0, 0);
        const e = OS.spawnEnemy('bat', ang, Math.hypot(OS.W, OS.H) / 2 + 60);
        const dx = Math.cos(a + Math.PI / 2), dy = Math.sin(a + Math.PI / 2);
        e.x += dx * (i - n / 2) * 28; e.y += dy * (i - n / 2) * 28;
        e.move = 'straight'; e.sx = -Math.cos(a) * 150; e.sy = -Math.sin(a) * 150; e.life = 6;
      }
    }
    OS.addTxt(p.x, p.y - 46, '박쥐 떼!', '#d8b0ff');
  }
  function rushEvent(idx) {
    const g = G(), p = g.p;
    const right = Math.random() < .5;
    const W = CFG.WORLD;
    for (let lane = 0; lane < 3; lane++) {
      const y = p.y + (lane - 1) * 90;
      for (let i = 0; i < 5; i++) {
        const x = right ? W - 30 - i * 60 : 30 + i * 60;
        const e = OS.spawnEnemy('dash', 0, 0, { hpMul: .7 });
        e.x = clamp(x, 24, W - 24); e.y = clamp(y, 24, W - 24);
        e.move = 'straight'; e.sx = right ? -220 : 220; e.sy = 0; e.life = 8; e.dmg = Math.round(10 * dm(g.t / 60) * CFG.STAGE[g.stage].dmg * CFG.PRESET[g.preset].dmg);
        e.rush = true;
      }
    }
    OS.addTxt(p.x, p.y - 46, '멧돼지 질주!', '#ffb08a');
    OS.sfx('warn');
  }
  function rainEvent() {
    const g = G(), p = g.p;
    for (let w = 0; w < 3; w++) {
      for (let i = 0; i < 8; i++) {
        const x = p.x + rnd(-200, 200), y = p.y + rnd(-200, 200);
        g.zones.push({ k: 'rain', x, y, r: 28, t: 1.0, warn: 1.0, hit: false, dmg: 8 * dm(g.t / 60) * CFG.STAGE[g.stage].dmg * CFG.PRESET[g.preset].dmg, born: g.t + w * 1.33 });
      }
    }
    OS.addTxt(p.x, p.y - 46, '도깨비불 비!', '#ffb0a0');
  }
  OS.updateZones = function (dt) {
    const g = G(); if (!g) return;
    const p = g.p;
    for (const z of g.zones) {
      if (z.k === 'rain') {
        if (g.t < z.born) continue;
        z.t -= dt;
        if (!z.hit && z.t <= 0) {
          z.hit = true;
          if (OS.hitPlayer(z.x, z.y, z.r)) OS.hurtPlayer(z.dmg, '불비');
          for (const e of g.en) if (!e.dead && dist2(z.x, z.y, e.x, e.y) < z.r * z.r) OS.hurtEnemy(e, 10, 0, 0);
          OS.burst(g.parts, z.x, z.y, '#ff9a5a', 8, 160);
        }
        if (z.t < -.35) z.dead = true;
      } else if (z.k === 'throw') {
        z.t -= dt;
        if (z.t <= 0 && !z.done) {
          z.done = true; z.dead = true;
          for (const e of g.en) if (!e.dead && dist2(z.x, z.y, e.x, e.y) < (z.rad + e.r) * (z.rad + e.r)) OS.hurtEnemy(e, z.dmg2, 0, 0);
          /* 착탄 충격파 링 + 현무암 파편이 뚜렷하게 터진다 */
          g.waves.push({ x: z.x, y: z.y, r: 10, max: z.rad, t: .35, col: '215,180,120' });
          g.waves.push({ x: z.x, y: z.y, r: 4, max: z.rad * .55, t: .22, col: '255,238,200' });
          OS.burst(g.parts, z.x, z.y, '#c0a070', 12, 200);
          OS.burst(g.parts, z.x, z.y - 4, '#8a7550', 8, 150);
          OS.burst(g.parts, z.x, z.y, '#f0dfae', 6, 240);
          if (z.shards) for (let i = 0; i < z.shards; i++) {
            const a = i / z.shards * TAU + .3;
            g.proj.push({ x: z.x, y: z.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 8, life: .6, dmg: z.shardDmg, hit: new Set(), rot: 0, kind: 'stone', col: '#d8c090' });
          }
          OS.sfx('slam');
        }
      } else if (z.k === 'lavawarn') {
        z.t -= dt;
        if (z.t <= 0 && !z.hit) {
          z.hit = true; z.k = 'lavaburst'; z.t = .6;
          if (OS.hitPlayer(z.x, z.y, z.r)) OS.hurtPlayer(z.dmg, '용암');
          for (const e of g.en) if (!e.dead && dist2(z.x, z.y, e.x, e.y) < z.r * z.r) OS.hurtEnemy(e, 40, 0, 0);
          OS.burst(g.parts, z.x, z.y, '#ff7a2a', 14, 200); OS.shake = Math.max(OS.shake, .12);
        }
      } else if (z.k === 'lavaburst') {
        z.t -= dt; if (z.t <= 0) z.dead = true;
      } else if (z.k === 'lava' || z.k === 'mistzone') {
        z.t -= dt; z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = .5;
          for (const e of g.en) if (!e.dead && dist2(z.x, z.y, e.x, e.y) < (z.r + e.r) * (z.r + e.r)) {
            OS.hurtEnemy(e, z.dmg, 0, 0);
            if (z.slow) { e.slowT = .6; e.slowRate = z.slow; }
          }
        }
        if (z.t <= 0) z.dead = true;
      }
    }
    g.zones = g.zones.filter(z => !z.dead);
  };

  /* ---------- 상자 ---------- */
  OS.dropChest = function (x, y, count, awaken) {
    const g = G();
    if (g.chests.length >= 2) return;
    g.chests.push({ x, y, count, awaken: !!awaken, ttl: 90, ph: Math.random() * TAU });
  };
  OS.openChest = function (ch) {
    const g = G(); if (!g || ch.opened) return;
    ch.opened = true;
    const results = [];
    const heroW = HEROES[g.hero].w;
    /* 각성 우선: 최대 레벨 + 짝 패시브 보유 */
    const eligible = [];
    const allW = [heroW, ...Object.keys(g.weapons).filter(k => k !== heroW)];
    for (const w of allW) {
      if (g.awakened[w]) continue;
      const max = w === heroW ? CFG.MAXL_U : CFG.MAXL_S;
      if ((g.weapons[w] || 0) < max) continue;
      const pair = (UNIQ[w] || SUBS[w]).pair;
      if ((g.pas[pair] || 0) >= 1) eligible.push(w);
    }
    let slots = ch.count;
    if (ch.awaken && eligible.length) {
      for (const w of eligible) {
        g.awakened[w] = true;
        const nm = (UNIQ[w] || SUBS[w]).awake.name;
        results.push({ t: 'awake', name: nm, desc: (UNIQ[w] || SUBS[w]).awake.desc });
        slots--;
        if (slots <= 0) break;
      }
    }
    /* 남는 칸: 보유 무기·패시브 1레벨 */
    const pool = [];
    for (const w in g.weapons) {
      const max = w === heroW ? CFG.MAXL_U : CFG.MAXL_S;
      if (g.weapons[w] < max) pool.push({ kind: 'w', id: w });
    }
    for (const p in g.pas) if (g.pas[p] < CFG.MAXL_P) pool.push({ kind: 'p', id: p });
    let guard = 0;
    while (slots > 0 && pool.length && guard++ < 40) {
      const c = pool[(Math.random() * pool.length) | 0];
      if (c.kind === 'w') {
        g.weapons[c.id]++;
        results.push({ t: 'w', name: (UNIQ[c.id] || SUBS[c.id]).name, desc: 'Lv ' + g.weapons[c.id] });
        if (g.weapons[c.id] >= (c.id === heroW ? CFG.MAXL_U : CFG.MAXL_S)) {
          const i = pool.indexOf(c); if (i >= 0) pool.splice(i, 1);
        }
      } else {
        g.pas[c.id]++;
        if (c.id === 'hp') { g.p.maxhp += 20; g.p.hp = Math.min(g.p.maxhp, g.p.hp + 30); }
        results.push({ t: 'p', name: PASC[c.id].name, desc: 'Lv ' + g.pas[c.id] });
        if (g.pas[c.id] >= CFG.MAXL_P) { const i = pool.indexOf(c); if (i >= 0) pool.splice(i, 1); }
      }
      slots--;
    }
    if (!results.length) {
      g.limitBreak = (g.limitBreak || 0);
      results.push({ t: 'gold', name: '황금 감귤', desc: '감귤 +20' });
      g.goldCitrus = (g.goldCitrus || 0) + 20;
    }
    OS.sfx('chest');
    OS.showChest(results);
  };
  OS.updateChests = function (dt) {
    const g = G();
    for (const ch of g.chests) {
      if (ch.opened) continue;
      ch.ttl -= dt; ch.ph += dt;
      if (dist2(g.p.x, g.p.y, ch.x, ch.y) < 34 * 34) { OS.openChest(ch); }
    }
    g.chests = g.chests.filter(c => !c.opened && c.ttl > 0);
  };

  /* ---------- 필드 갱신 ---------- */
  OS.updateField = function (dt) {
    const g = OS.G; if (!g) return;
    const p = g.p, st = STAGES[g.stage], m = g.t / 60;
    g.t += dt;
    /* 체크포인트 (텔레메트리) */
    for (const ct of [120, 300, 540]) if (!g.cp[ct] && g.t >= ct) {
      g.cp[ct] = { lvl: g.lvl, hp: Math.round(p.hp), kills: g.kills };
      g.log.checkpoints[ct] = g.cp[ct];
    }
    /* 이동 */
    let spd = OS.pspd();
    if (p.slowAura) { spd *= .9; p.slowAura = false; }
    if (st.gimmick === 'pond' && g.map.pond) {
      const d = Math.hypot(p.x - g.map.pond.x, p.y - g.map.pond.y);
      if (d < g.map.pond.r) spd *= .7;
    }
    if (st.gimmick === 'fog' && g.fogOn) spd *= 1;
    const v = OS.fieldVector();
    if (v.mx || v.my) { const dd = Math.hypot(v.mx, v.my); p.fx = v.mx / dd; p.fy = v.my / dd; p.walk += dt * 9; }
    else p.walk = 0;
    p.x = clamp(p.x + v.mx * spd * dt, 20, CFG.WORLD - 20);
    p.y = clamp(p.y + v.my * spd * dt, 20, CFG.WORLD - 20);
    /* 장애물 */
    for (const r of g.map.rocks) {
      const dx = p.x - r.x, dy = p.y - r.y, d = Math.hypot(dx, dy), mm = r.r + p.r - 4;
      if (d < mm && d > .1) { p.x = r.x + dx / d * mm; p.y = r.y + dy / d * mm; }
    }
    /* 바다/연못 통행 제한 */
    if (g.map.sea) {
      if (p.y > g.map.sea.south - p.r) p.y = g.map.sea.south - p.r;
      if (p.x < g.map.sea.west + p.r) p.x = g.map.sea.west + p.r;
    }
    if (g.map.pond) {
      const dx = p.x - g.map.pond.x, dy = p.y - g.map.pond.y, d = Math.hypot(dx, dy);
      const lim = g.map.pond.deep + p.r;
      if (d < lim) { p.x = g.map.pond.x + dx / (d || 1) * lim; p.y = g.map.pond.y + dy / (d || 1) * lim; }
    }
    /* 기믹 */
    OS.updateGimmick(dt);
    /* 스폰·이벤트 */
    if (g.grace > 0) g.grace -= dt;
    else if (!g.finalWon && OS.mode === 'top') OS.updateSpawns(dt);
    /* 보스 트리거 */
    if (!g.finalWon && g.grace <= 0 && OS.mode === 'top') {
      const bt = CFG.BOSS_TIMES;
      if (g.bossIdx < bt.length && g.t >= bt[g.bossIdx]) OS.startWarn(g.bossIdx);
    }
    if (OS.mode !== 'top') return;
    /* 적 */
    OS.updateEnemies(dt);
    ringUpdate(dt);
    /* 겹침 */
    OS.separate(dt);
    /* 무기 */
    OS.updateWeapons(dt);
    /* 적 탄 */
    OS.updateBullets(dt);
    /* 구슬 */
    const mr = OS.magR();
    for (const o of g.orbs) {
      const d2 = dist2(o.x, o.y, p.x, p.y);
      if (o.pull || d2 < mr * mr) { o.pull = true; const d = Math.sqrt(d2) || 1; o.x += (p.x - o.x) / d * 340 * dt; o.y += (p.y - o.y) / d * 340 * dt; }
      if (d2 < 18 * 18) {
        o.got = true;
        if (o.heal) { p.hp = Math.min(p.maxhp, p.hp + o.heal); OS.addTxt(p.x, p.y - 20, '+' + o.heal, '#ffb86b'); }
        else { g.xp += o.v; OS.sfx('xp'); }
      }
    }
    g.orbs = g.orbs.filter(o => !o.got);
    if (g.t - (g._lastMerge || 0) > 1) { g._lastMerge = g.t; OS.mergeOrbs(); }
    OS.updateZones(dt);
    OS.updateChests(dt);
    /* 연출 */
    for (const q of g.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .92; q.vy *= .92; q.life -= dt; }
    for (const t of g.txt) { t.y -= 30 * dt; t.life -= dt; }
    g.parts = g.parts.filter(q => q.life > 0);
    g.txt = g.txt.filter(t => t.life > 0);
    for (const w of g.waves) { w.t -= dt; w.r = lerp(w.r, w.max, Math.min(1, 10 * dt)); }
    g.waves = g.waves.filter(w => w.t > 0);
    /* 궁극기 효과 */
    OS.updateUltFx(dt);
    /* 체력 */
    p.inv -= dt; p.hurtT -= dt; if (p.hurtFx > 0) p.hurtFx -= dt;
    p.hp = Math.min(p.maxhp, p.hp + (.35 + .6 * (g.pas.regen || 0)) * dt);
    /* 레벨 */
    while (g.xp >= g.next) { g.xp -= g.next; g.lvl++; g.next = CFG.XP_NEED(g.lvl); g.pendingLv++; }
    if (g.pendingLv > 0 && g.grace <= 0 && !g.finalWon) { g.pendingLv--; OS.openLevelUp(); return; }
    if (g.victoryT > 0) { g.victoryT -= dt; if (g.victoryT <= 0) OS.showClear(); }
  };

  /* ---------- 기믹 ---------- */
  OS.updateGimmick = function (dt) {
    const g = G(), p = g.p, st = STAGES[g.stage];
    if (g.gim === undefined) g.gim = { t: 0, phase: 0, tm: (st.gimmick === 'sea' ? 50 : st.gimmick === 'lava' ? 6 : st.gimmick === 'pond' ? 45 : 45), dir: 0, x: 0, y: 0 };
    const gm = g.gim;
    if (st.gimmick === 'gust') {
      gm.tm -= dt;
      if (gm.phase === 0) {
        if (g.t > 60 && gm.tm <= 0) { gm.phase = 1; gm.tm = 1.5; gm.dir = rndi(0, 3); OS.addTxt(p.x, p.y - 50, '억새 바람!', '#ffe6a8'); }
      } else if (gm.phase === 1) {
        if (gm.tm <= 0) { gm.phase = 2; gm.tm = 6; OS.sfx('whoosh'); }
      } else {
        const a = gm.dir * Math.PI / 2, px = Math.cos(a) * 40, py = Math.sin(a) * 40;
        p.x = clamp(p.x + px * dt, 20, CFG.WORLD - 20); p.y = clamp(p.y + py * dt, 20, CFG.WORLD - 20);
        for (const e of g.en) if (!e.dead) { const k = e.arch === 'bat' ? 1.3 : 1; e.x += px * k * dt; e.y += py * k * dt; }
        if (gm.tm <= 0) { gm.phase = 0; gm.tm = 45; }
      }
    } else if (st.gimmick === 'fog') {
      gm.tm -= dt;
      const cyc = g.t % 60;
      g.fogOn = cyc >= 60 - 15;
      if (g.fogOn && !gm.was) { OS.addTxt(p.x, p.y - 50, '안개가 짙어집니다', '#cfe6e2'); gm.was = true; }
      if (!g.fogOn) gm.was = false;
    } else if (st.gimmick === 'sea') {
      gm.tm -= dt;
      if (!gm.waveT) gm.waveT = 50;
      if (gm.tm <= 0 && g.t > 20) {
        gm.tm = 50;
        gm.phase = 1; gm.tm = 2;
        OS.addTxt(p.x, p.y - 50, '큰 파도!', '#bfe6ff'); OS.sfx('warn');
      }
      if (gm.phase === 1) {
        gm.tm -= dt;
        if (gm.tm <= 0) {
          gm.phase = 0;
          const seaY = g.map.sea.south;
          if (p.y > seaY - 120) { p.y = Math.max(40, seaY - 150); OS.hurtPlayer(8 * CFG.STAGE[g.stage].dmg * CFG.PRESET[g.preset].dmg, '파도'); }
          for (const e of g.en) if (!e.dead && e.y > seaY - 130) OS.killEnemy(e);
          g.waves.push({ x: 0, y: 0, r: 0, max: 0, t: 0 });
        }
      }
    } else if (st.gimmick === 'lava') {
      gm.tm -= dt;
      if (gm.tm <= 0) {
        gm.tm = g.t > 300 ? 4 : 6;
        const n = 1 + (Math.random() < .3 ? 1 : 0) + (g.t > 300 && Math.random() < .3 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * TAU, d = rnd(150, 300);
          const x = clamp(p.x + Math.cos(a) * d, 30, CFG.WORLD - 30), y = clamp(p.y + Math.sin(a) * d, 30, CFG.WORLD - 30);
          g.zones.push({ k: 'lavawarn', x, y, r: 48, t: 1.2, warn: 1.2, hit: false, dmg: 12 * CFG.STAGE[g.stage].dmg * CFG.PRESET[g.preset].dmg });
        }
      }
    } else if (st.gimmick === 'pond') {
      gm.tm -= dt;
      if (gm.tm <= 0 && g.t > 30) {
        gm.tm = 45; gm.phase = 1; gm.tm = 2;
        OS.addTxt(p.x, p.y - 50, '소용돌이!', '#a8e8ff');
      }
      if (gm.phase === 1) {
        gm.tm -= dt;
        if (gm.tm <= 0) { gm.phase = 2; gm.tm = 3; }
      } else if (gm.phase === 2) {
        const dx = g.map.pond.x - p.x, dy = g.map.pond.y - p.y, d = Math.hypot(dx, dy) || 1;
        p.x += dx / d * 70 * dt; p.y += dy / d * 70 * dt;
        for (const e of g.en) if (!e.dead) { const ex = g.map.pond.x - e.x, ey = g.map.pond.y - e.y, ed = Math.hypot(ex, ey) || 1; e.x += ex / ed * 70 * dt; e.y += ey / ed * 70 * dt; }
        if (gm.tm <= 0) { gm.phase = 0; gm.tm = 45; }
      }
    }
  };

  /* ---------- 스폰 ---------- */
  OS.updateSpawns = function (dt) {
    const g = G(), m = g.t / 60, st = CFG.STAGE[g.stage], pr = CFG.PRESET[g.preset];
    const eps = rowAt(CFG.EPS, m) * st.eps * pr.eps;
    const batch = Math.round(rowAt(CFG.BATCH, m));
    const interval = Math.max(.18, batch / eps);
    const maxAlive = Math.min(CFG.MAX_ALIVE_CAP, Math.round(rowAt(CFG.MAX_ALIVE, m))) * (OS.lowQ >= 2 ? .8 : 1);
    const minAlive = rowAt(CFG.MIN_ALIVE, m);
    const alive = g.en.length;
    g.spawnT -= dt;
    if (alive < maxAlive && g.spawnT <= 0) {
      g.spawnT = interval;
      for (let i = 0; i < batch && g.en.length < maxAlive; i++) OS.spawnEnemy(pickArch());
    }
    /* 최소 유지 */
    g._fillT = (g._fillT || 0) - dt;
    if (g._fillT <= 0 && alive < minAlive) {
      g._fillT = .15;
      OS.spawnEnemy(pickArch());
    }
    /* 엘리트 */
    const es = ELITE_SCHEDULE[g.eliteIdx];
    if (es && g.t >= es.t) {
      g.eliteIdx++;
      for (const id of es.list) {
        const a = Math.random() * TAU;
        const e = OS.spawnEnemy(id, a, Math.hypot(OS.W, OS.H) / 2 + 100);
        if (es.chest) e.chest = es.chest;
      }
      OS.addTxt(g.p.x, g.p.y - 46, es.list.length > 1 ? '장수 둘!' : '장수 출현!', '#ff9ad0');
    }
    /* 이벤트 */
    const ev = g.ev;
    if (ev.swarm < 3 && g.t >= [40, 180, 360][ev.swarm]) { ev.swarm++; swarmEvent(ev.swarm - 1); }
    if (g.ringIdx < CFG.RING_AT.length && g.t >= CFG.RING_AT[g.ringIdx]) { ringEvent(g.ringIdx); g.ringIdx++; }
    if (ev.rush < 2 && g.t >= [200, 430][ev.rush]) { ev.rush++; rushEvent(ev.rush - 1); }
    if (ev.rain < 1 && g.t >= 390) { ev.rain++; rainEvent(); }
  };
  function pickArch() {
    const g = G(), m = clamp(g.t / 60, 0, Number.MAX_SAFE_INTEGER);
    const base = CFG.MIX[Math.min(10, Math.floor(m))].slice();
    /* 스테이지 구성비 보정 */
    const adj = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 4, 0, 0, 0, 6], [0, 4, 0, 6, 0, 0, 0], [0, 0, 0, 0, 6, 4, 0], [0, 0, 5, 0, 0, 0, 5]][g.stage];
    let sum = 0;
    for (let i = 0; i < 7; i++) {
      const a = ARCH_ORDER[i];
      if (g.t < ARCH[a].first) base[i] = 0;
      base[i] = Math.max(0, base[i] + (adj ? adj[i] : 0));
      sum += base[i];
    }
    let r = Math.random() * sum;
    for (let i = 0; i < 7; i++) { r -= base[i]; if (r <= 0) return ARCH_ORDER[i]; }
    return 'imp';
  }

  /* ---------- 적 갱신 ---------- */
  OS.updateEnemies = function (dt) {
    const g = G(), p = g.p, m = g.t / 60;
    const SM = sm(m), DM = dm(m);
    for (const e of g.en) {
      if (e.dead) continue;
      e.slowT -= dt; e.stun -= dt; e.hitT -= dt; e.ph += dt * 6; e.fireT -= dt; e.fcd = (e.fcd || 0) - dt;
      e.vuln = 1;
      (e.burn > 0) && (e.burn -= dt, OS.hurtEnemy(e, e.burnDps * dt, 0, 0));
      if (e.dead) continue;
      if (e.life !== undefined) { e.life -= dt; if (e.life <= 0) { e.dead = true; continue; } }
      if (e.ringHold > 0) { e.ringHold -= dt; }
      else {
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
        const sp = e.spd * SM * (e.slowT > 0 ? (1 - e.slowRate * (ARCH[e.arch] && ARCH[e.arch].slowRes ? .5 : 1)) : 1) * (e.stun > 0 ? 0 : 1);
        let vx = 0, vy = 0;
        if (e.move === 'chase') {
          vx = ux * sp; vy = uy * sp;
          if (e.aura) {
            const dd = Math.hypot(p.x - e.x, p.y - e.y);
            if (dd < e.aura) p.slowAura = true;
          }
          if (e.fireT <= 0) {
            e.fireT = e.arch === 'elite_c' ? 3.5 : 2.6;
            if (e.arch === 'elite_c') {
              for (let i = 0; i < 10; i++) {
                const a = i / 10 * TAU;
                OS.fireBullet(e, a, 8 * DM * CFG.STAGE[g.stage].dmg * CFG.PRESET[g.preset].dmg);
              }
            } else {
              const n = m >= 7 ? 3 : 1;
              for (let i = 0; i < n; i++) OS.fireBullet(e, Math.atan2(uy, ux) + (i - (n - 1) / 2) * .28, 6 * DM * CFG.STAGE[g.stage].dmg * CFG.PRESET[g.preset].dmg);
            }
            OS.sfx('fire');
          }
        } else if (e.move === 'flank') {
          const k = clamp((d - 120) / 180, 0, 1), th = e.side * (Math.PI / 2) * k, c = Math.cos(th), s = Math.sin(th);
          vx = (ux * c - uy * s) * sp; vy = (ux * s + uy * c) * sp;
        } else if (e.move === 'dash') {
          e.cool -= dt;
          switch (e.st) {
            case 'approach': vx = ux * sp; vy = uy * sp; if (d < 240 && e.cool <= 0) { e.st = 'tele'; e.t = .8; e.dx = ux; e.dy = uy; } break;
            case 'tele': vx = vy = 0; if ((e.t -= dt) <= 0) { e.st = 'dash'; e.t = .65; e.hitP = false; } break;
            case 'dash': {
              const dspd = (ARCH[e.arch] && ARCH[e.arch].dashSpd) || 340;
              vx = e.dx * dspd; vy = e.dy * dspd;
              if ((e.t -= dt) <= 0) { e.st = 'rec'; e.t = .9; }
              break;
            }
            case 'rec': vx = vy = 0; if ((e.t -= dt) <= 0) { e.st = 'approach'; e.cool = 3.0; } break;
          }
        } else if (e.move === 'ranged') {
          if (d > 250) { vx = ux * sp; vy = uy * sp; }
          else if (d < 170) { vx = -ux * sp * .6; vy = -uy * sp * .6; }
          else { const s2 = e.side * sp * .5; vx = -uy * s2; vy = ux * s2; }
          if (e.fireT <= 0 && e.arch === 'ranged') {
            const maxR = Math.round(rowAt([6, 6, 6, 6, 6, 6, 10, 10, 10, 10, 10], m));
            let cnt = 0; for (const o of g.en) if (!o.dead && o.arch === 'ranged') cnt++;
            if (cnt <= maxR) {
              e.fireT = ARCH.ranged.fire;
              const n = m >= 7 ? 3 : 1;
              for (let i = 0; i < n; i++) OS.fireBullet(e, Math.atan2(uy, ux) + (i - (n - 1) / 2) * .28, ARCH.ranged.bullet * DM * CFG.STAGE[g.stage].dmg * CFG.PRESET[g.preset].dmg);
              OS.sfx('fire');
            }
          }
        } else if (e.move === 'straight') {
          vx = e.sx; vy = e.sy;
        }
        e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt;
        const dec = Math.min(1, 8 * dt); e.kx -= e.kx * dec; e.ky -= e.ky * dec;
        /* 바다에 빠진 적 */
        if (g.map.sea && (e.y > g.map.sea.south || e.x < g.map.sea.west)) { OS.killEnemy(e); continue; }
        if (g.map.pond) {
          const dd = Math.hypot(e.x - g.map.pond.x, e.y - g.map.pond.y);
          if (dd < g.map.pond.deep - 6) { OS.killEnemy(e); continue; }
        }
      }
      e.x = clamp(e.x, 10, CFG.WORLD - 10); e.y = clamp(e.y, 10, CFG.WORLD - 10);
      /* 접촉 */
      if (OS.hitPlayer(e.x, e.y, e.r)) {
        if (e.move === 'dash' && e.st === 'dash') { if (!e.hitP) { e.hitP = true; OS.hurtPlayer(e.dmg, ARCH[e.arch].name); } }
        else OS.hurtPlayer(e.dmg, ARCH[e.arch].name);
      }
      if (dist2(e.x, e.y, p.x, p.y) > 1500 * 1500) e.dead = true;
    }
    g.en = g.en.filter(e => !e.dead);
  };

  OS.fireBullet = function (e, ang, dmg) {
    const g = G();
    if (g.bullets.length >= CFG.CAP.bullets) return;
    g.bullets.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 120, vy: Math.sin(ang) * 120, r: 6, life: 4, dmg });
  };
  OS.updateBullets = function (dt) {
    const g = G(), p = g.p;
    for (const b of g.bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (OS.hitPlayer(b.x, b.y, b.r)) { b.life = 0; OS.hurtPlayer(b.dmg, '불티'); }
    }
    g.bullets = g.bullets.filter(b => b.life > 0 && b.x > -50 && b.x < CFG.WORLD + 50 && b.y > -50 && b.y < CFG.WORLD + 50);
  };

  /* ---------- 겹침 (64px 격자) ---------- */
  OS.separate = function (dt) {
    const g = G(), L = g.en;
    if (!L.length) return;
    const CELL = 64, map = new Map();
    const key = (cx, cy) => cx * 100003 + cy;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (e.dead || e.ringHold > 0) continue;
      const k = key(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
      let a = map.get(k); if (!a) { a = []; map.set(k, a); }
      a.push(e);
    }
    const offsets = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [k, arr] of map) {
      const cx = Math.floor(k / 100003), cy = k % 100003;
      for (let oi = 0; oi < offsets.length; oi++) {
        const nb = map.get((cx + offsets[oi][0]) * 100003 + (cy + offsets[oi][1]));
        if (!nb) continue;
        for (let i = 0; i < arr.length; i++) {
          const a = arr[i];
          const j0 = (oi === 0) ? i + 1 : 0;
          for (let j = j0; j < nb.length; j++) {
            const b = nb[j];
            const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
            if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
            const d = Math.hypot(dx, dy) || .1;
            if (d < rr) {
              const push = (rr - d) / 2;
              a.x -= dx / d * push; a.y -= dy / d * push;
              b.x += dx / d * push; b.y += dy / d * push;
            }
          }
        }
      }
    }
  };

  /* ---------- 궁극기 ---------- */
  OS.canUlt = () => OS.G && OS.G.lvl >= CFG.ULT_MIN_LVL && OS.G.ult >= 100;
  OS.useUltField = function () {
    const g = G(); if (!g || !OS.canUlt() || OS.state !== 'play' || OS.mode !== 'top') return;
    g.ult = 0; g.p.inv = Math.max(g.p.inv, 1.5);
    const M = OS.might(), p = g.p;
    OS.sfx('ult'); OS.flash = .35; OS.shake = Math.max(OS.shake, .35);
    const k = HEROES[g.hero].w;
    g.ultFx.push({ k, t: 0, dur: { mist: 6, fire: 1.2, rock: 3, wind: 3, chain: 2.4 }[k] });
    OS.addTxt(p.x, p.y - 56, HEROES[g.hero].ult + '!', '#ffe08a');
  };
  OS.updateUltFx = function (dt) {
    const g = G(), p = g.p, M = OS.might();
    for (const u of g.ultFx) {
      u.t += dt;
      if (u.k === 'mist') {
        u.tick = (u.tick || 0) - dt;
        if (u.tick <= 0) {
          u.tick = .45;
          for (const e of g.en) if (!e.dead && dist2(p.x, p.y, e.x, e.y) < 520 * 520) { e.slowT = .6; e.slowRate = .7; OS.hurtEnemy(e, 40 * M, 0, 0); }
        }
      } else if (u.k === 'fire') {
        if (!u.hit) {
          u.hit = true;
          for (const e of g.en) if (!e.dead && dist2(p.x, p.y, e.x, e.y) < 420 * 420) { OS.hurtEnemy(e, 90 * M, 0, 0); e.burn = 3; e.burnDps = 12; }
          g.waves.push({ x: p.x, y: p.y, r: 20, max: 420, t: .9, col: '255,170,80' });
        }
      } else if (u.k === 'rock') {
        u.tick = (u.tick || 0) - dt;
        if (u.tick <= 0 && u.n < 12) {
          u.tick = .25; u.n = (u.n || 0) + 1;
          const e = randInViewEnemy();
          const x = e ? e.x : p.x + rnd(-200, 200), y = e ? e.y : p.y + rnd(-200, 200);
          if (e) OS.hurtEnemy(e, 70 * M, 0, 0);
          for (const o of g.en) if (!o.dead && o !== e && dist2(x, y, o.x, o.y) < 50 * 50) OS.hurtEnemy(o, 70 * M, 0, 0);
          OS.burst(g.parts, x, y, '#c0a070', 8, 200);
        }
      } else if (u.k === 'wind') {
        u.tick = (u.tick || 0) - dt;
        for (const e of g.en) {
          if (e.dead) continue;
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
          if (d < 600) { e.x += dx / d * 220 * dt; e.y += dy / d * 220 * dt; }
          if (u.tick <= 0 && d < 260) OS.hurtEnemy(e, 45 * M, 0, 0);
        }
        if (u.tick <= 0) u.tick = .3;
        if (u.t >= u.dur && !u.boom) { u.boom = true; for (const e of g.en) if (!e.dead && dist2(p.x, p.y, e.x, e.y) < 300 * 300) OS.hurtEnemy(e, 150 * M, 0, 0); g.waves.push({ x: p.x, y: p.y, r: 20, max: 300, t: .5, col: '120,240,215' }); }
      } else if (u.k === 'chain') {
        u.round = u.round === undefined ? -1 : u.round;
        u.tick = (u.tick || 0) - dt;
        if (u.tick <= 0 && u.round < 2) {
          u.tick = .8; u.round++;
          const list = g.en.filter(e => !e.dead).slice(0, 40);
          for (let i = 0; i < 12 && list.length; i++) {
            const e = list.splice((Math.random() * list.length) | 0, 1)[0];
            let cur = e, d = 60 * M, seen = new Set(), pts = [[p.x, p.y]];
            for (let h = 0; h < 5 && cur; h++) { seen.add(cur); pts.push([cur.x, cur.y]); OS.hurtEnemy(cur, d, 0, 0); d *= .8; cur = OS.nearest(cur.x, cur.y, 150, seen); }
            if (!g.chains) g.chains = [];
            g.chains.push({ pts, life: .40 });
          }
        }
      }
    }
    g.ultFx = g.ultFx.filter(u => u.t < u.dur + .6);
  };

  /* ---------- 판 종료/정산 ---------- */
  OS.citrusForRun = function (won) {
    const g = G(); if (!g) return 0;
    const st = CFG.STAGE[g.stage];
    let c = Math.floor((g.kills / 10 + g.bossKills * 40 + (g.t / 60) * 5) * st.citrus);
    if (won) c += 60;
    if (!won) c = Math.floor(c * .6);
    return Math.max(0, c + (g.goldCitrus || 0));
  };
  OS.finishRun = function (won) {
    const g = G(); if (!g) return;
    const gain = OS.citrusForRun(won);
    OS.meta.citrus += gain;
    if (won) {
      const key = STAGES[g.stage].id;
      if (!OS.meta.clears[key]) OS.meta.clears[key] = { easy: 0, normal: 0, hard: 0 };
      const pk = ['easy', 'normal', 'hard'][g.preset];
      OS.meta.clears[key][pk] = 1;
      OS.meta.mastery[g.hero] = (OS.meta.mastery[g.hero] || 0) + 1;
      if (OS.meta.preset < 2 && g.stage >= 0) { }
    }
    OS.saveMeta();
    /* 최고 기록 */
    let best = null; try { best = JSON.parse(loadK('os_best') || 'null'); } catch (e) { }
    const n = { lvl: g.lvl, t: Math.round(g.t), bk: g.bossKills };
    if (!best || n.bk > best.bk || (n.bk === best.bk && n.lvl > best.lvl)) saveK('os_best', JSON.stringify(n));
    /* 텔레메트리 */
    g.log.cause = won ? 'clear' : (g.deathCause || '사망');
    g.log.reached = Math.round(g.t);
    g.log.bossSec = g.bossTimes;
    g.log.cards = g.cardLog.slice();
    const mins = Math.max(1, Math.ceil(g.t / 60));
    g.log.dmgPerMin = [];
    for (let i = 0; i < mins; i++) g.log.dmgPerMin.push(0);
    for (const h of g.hitLog) { const mi = Math.min(mins - 1, Math.floor(h[2] / 60)); g.log.dmgPerMin[mi] += h[1]; }
    try {
      let log = []; try { log = JSON.parse(loadK('os_log') || '[]'); } catch (e) { log = []; }
      if (!Array.isArray(log)) log = [];
      log.push(g.log);
      while (log.length > 30) log.shift();
      saveK('os_log', JSON.stringify(log));
    } catch (e) { }
    return gain;
  };
})();
window.OS = OS;
