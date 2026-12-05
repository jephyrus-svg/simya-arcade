'use strict';
/* 탐라 500장군: 오름 서바이버
   장군 5명 중 하나를 골라 새별오름을 지키는 탑다운 서바이버.
   5분 뒤 흑안개 대요괴가 나타나면 시점이 2.5D로 기울며 옆에서 보는 1대1 보스전으로 바뀐다.
   일러스트: 써니 제작 9장 풀 에셋(전처리 완료) — 도형은 이펙트/HUD에만 사용. */
(() => {
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const ov = document.getElementById('ov'), touchEl = document.getElementById('touch');
const bPause = document.getElementById('bPause'), bBoss = document.getElementById('bBoss'), sc = document.getElementById('sc');
let W = 360, H = 780, DPR = 1;
const SA = { t: 0, b: 0, l: 0, r: 0 };
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
const HAS_FILTER = typeof ctx.filter === 'string';

/* ---------- 저장 (localStorage try/catch) ---------- */
function load(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { } }

/* ---------- 에셋: 스프라이트 메타 + 로딩 ---------- */
const SPR = {"gen-sara":{"cellw":267,"cellh":198,"n":8,"ax":134,"ay":195},"gen-saebyeol":{"cellw":239,"cellh":190,"n":8,"ax":120,"ay":187},"gen-songak":{"cellw":260,"cellh":198,"n":8,"ax":130,"ay":195},"gen-biyang":{"cellw":255,"cellh":198,"n":8,"ax":128,"ay":194},"gen-muljang":{"cellw":271,"cellh":192,"n":8,"ax":136,"ay":189},"boss":{"cellw":520,"cellh":396,"n":8,"ax":260,"ay":390},"mob-imp":{"cellw":154,"cellh":168,"n":2,"ax":77,"ay":165},"mob-bat":{"cellw":175,"cellh":144,"n":2,"ax":87,"ay":72},"mob-brute":{"cellw":209,"cellh":182,"n":1,"ax":104,"ay":179},"mob-elite":{"cellw":176,"cellh":190,"n":1,"ax":88,"ay":187},"orb":{"cellw":113,"cellh":80,"n":1,"ax":57,"ay":40},"tangerine":{"cellw":80,"cellh":75,"n":1,"ax":40,"ay":37}};
const SPR_SRC = {
  'gen-sara': 'assets/gen-sara.webp', 'gen-saebyeol': 'assets/gen-saebyeol.webp',
  'gen-songak': 'assets/gen-songak.webp', 'gen-biyang': 'assets/gen-biyang.webp',
  'gen-muljang': 'assets/gen-muljang.webp', 'boss': 'assets/boss.webp',
  'mob-imp': 'assets/mob-imp.webp', 'mob-bat': 'assets/mob-bat.webp',
  'mob-brute': 'assets/mob-brute.webp', 'mob-elite': 'assets/mob-elite.webp',
  'orb': 'assets/orb.webp', 'tangerine': 'assets/tangerine.webp',
  'bg-field': 'assets/bg-field.webp', 'bg-boss': 'assets/bg-boss.webp',
  'portrait-sara': 'assets/portrait-sara.webp', 'portrait-saebyeol': 'assets/portrait-saebyeol.webp',
  'portrait-songak': 'assets/portrait-songak.webp', 'portrait-biyang': 'assets/portrait-biyang.webp',
  'portrait-muljang': 'assets/portrait-muljang.webp'
};
const IMG = {};
let readyN = 0, readyTotal = 0;
for (const k in SPR_SRC) {
  readyTotal++;
  const im = new Image();
  im.onload = () => { readyN++; if (readyN === readyTotal) onAssetsReady(); };
  im.onerror = () => { readyN++; if (readyN === readyTotal) onAssetsReady(); };
  im.src = SPR_SRC[k];
  IMG[k] = im;
}
function imgOk(k) { const i = IMG[k]; return !!(i && i.naturalWidth > 0); }
let assetsReady = false;
function onAssetsReady() {
  assetsReady = true;
  buildFieldTiles();
  if (state === 'title') showTitle();
}

/* 스프라이트 그리기: (x,y)는 meta.ay 기준점(발바닥 또는 중심), h는 그린 높이 */
function spr(c, key, fr, x, y, h, flip, alpha, filter) {
  const m = SPR[key], im = IMG[key];
  if (!m || !im || !im.naturalWidth) return false;
  const n = m.n, cw = im.naturalWidth / n, ch = im.naturalHeight;
  const s = h / ch, w = cw * s;
  const ax = (m.ax / m.cellw) * w, ay = (m.ay / m.cellh) * h;
  const sx = (((fr % n) + n) % n) * cw;
  c.save();
  if (alpha != null && alpha < 1) c.globalAlpha *= alpha;
  if (filter && HAS_FILTER) c.filter = filter;
  if (flip) { c.translate(x, y); c.scale(-1, 1); c.drawImage(im, sx, 0, cw, ch, -ax, -ay, w, h); }
  else c.drawImage(im, sx, 0, cw, ch, x - ax, y - ay, w, h);
  c.restore();
  return true;
}

/* ---------- 화면 / safe-area / visualViewport ---------- */
const qs = new URLSearchParams(location.search);
['sat', 'sab', 'sal', 'sar'].forEach(k => { const v = qs.get(k); if (v !== null && /^\d{1,3}$/.test(v)) document.documentElement.style.setProperty('--' + k, v + 'px'); });
function readSA() {
  const s = getComputedStyle(document.getElementById('sa'));
  SA.t = parseFloat(s.paddingTop) || 0; SA.r = parseFloat(s.paddingRight) || 0;
  SA.b = parseFloat(s.paddingBottom) || 0; SA.l = parseFloat(s.paddingLeft) || 0;
}
/* 보스 배경: 바닥 윗선이 그림 높이의 76.7% 지점. 화면에 꽉 차게(cover) 깔고 그 선에 지면을 맞춘다 */
const BGW = 1536, BGH = 1024, BGG = 0.7666;
let bgS = 1, bgOx = 0, bgOy = 0, GY = 500;
function layoutBoss() {
  bgS = Math.max(W / BGW, H / BGH);
  bgOx = (W - BGW * bgS) / 2;
  bgOy = H - BGH * bgS;
  GY = Math.round(BGG * BGH * bgS + bgOy);
}
function resize() {
  const vv = window.visualViewport;
  W = Math.max(240, Math.round(vv ? vv.width : innerWidth));
  H = Math.max(320, Math.round(vv ? vv.height : innerHeight));
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  readSA();
  layoutBoss();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();

/* ---------- 효과음 (WebAudio 합성) ---------- */
let AC = null, master = null, muted = load('os_mute') === '1';
const lastS = {};
function ensureAudio() {
  try {
    if (!AC) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; AC = new A(); master = AC.createGain(); master.gain.value = 0.45; master.connect(AC.destination); }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) { }
}
function tone(f, d, type, v, slide, delay) {
  if (!AC || muted) return;
  const t = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(v || .1, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .03);
}
let noiseBuf = null;
function noise(d, v, f0, f1, delay) {
  if (!AC || muted) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + (delay || 0), s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d);
  g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(.05, d * .3)); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d + .05);
}
function sfx(name) {
  if (!AC || muted) return;
  const now = performance.now(), gap = { hit: 45, xp: 55, chain: 80, fire: 90 }[name] || 0;
  if (gap && lastS[name] && now - lastS[name] < gap) return; lastS[name] = now;
  switch (name) {
    case 'hit': tone(240, .06, 'square', .045, -140); break;
    case 'xp': tone(880 + Math.random() * 200, .05, 'sine', .05, 300); break;
    case 'lvl': [523, 659, 784, 1047].forEach((f, i) => tone(f, .14, 'triangle', .12, 0, i * .07)); break;
    case 'hurt': tone(160, .18, 'sawtooth', .12, -90); noise(.12, .12, 900, 300); break;
    case 'warn': tone(110, .5, 'sawtooth', .14, 40); tone(110, .5, 'sawtooth', .14, 40, .6); tone(98, .7, 'sawtooth', .14, -30, 1.2); break;
    case 'whoosh': noise(1.1, .22, 300, 3200); tone(90, 1.0, 'sine', .14, 120); break;
    case 'whooshB': noise(1.1, .22, 3200, 300); tone(210, 1.0, 'sine', .12, -120); break;
    case 'jump': tone(330, .12, 'square', .07, 330); break;
    case 'swing': noise(.09, .14, 2400, 900); break;
    case 'heavy': noise(.14, .18, 1800, 500); tone(140, .12, 'square', .08, -60); break;
    case 'dodge': noise(.18, .12, 600, 2400); break;
    case 'slam': tone(70, .35, 'sine', .25, -30); noise(.3, .2, 500, 120); break;
    case 'bhit': tone(150, .08, 'square', .1, -70); noise(.06, .12, 1500, 700); break;
    case 'rock': tone(120, .12, 'triangle', .08, -40); break;
    case 'chain': tone(1200, .07, 'sine', .05, -700); break;
    case 'fire': noise(.08, .05, 900, 1600); break;
    case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .13, 0, i * .11)); break;
    case 'over': [392, 330, 262, 196].forEach((f, i) => tone(f, .25, 'triangle', .12, 0, i * .16)); break;
    case 'click': tone(660, .05, 'square', .05); break;
  }
}

/* ---------- 데이터 ---------- */
const GENS = {
  sara: { name: '사라', col: '#b9a6e8', shape: 'circle', w: 'mist', desc: '안개를 깔아 주변 적을 느리게 하고 계속 깎아요', spr: 'gen-sara' },
  saebyeol: { name: '새별', col: '#ff7a3d', shape: 'tri', w: 'fire', desc: '불꽃 회오리가 몸 주위를 돌며 태워요', spr: 'gen-saebyeol' },
  songak: { name: '송악', col: '#d0a160', shape: 'square', w: 'rock', desc: '바위 방패를 굴려 앞의 적을 밀어내며 부숴요', spr: 'gen-songak' },
  biyang: { name: '비양', col: '#4fd1b5', shape: 'diamond', w: 'wind', desc: '회오리로 적을 한곳에 끌어모아 갈아요', spr: 'gen-biyang' },
  muljang: { name: '물장', col: '#4aa3ff', shape: 'hex', w: 'chain', desc: '물사슬이 적 사이를 튕기며 연달아 쳐요', spr: 'gen-muljang' }
};
const WEAP = {
  mist: { name: '사라의 안개', gen: 'sara', d: ['안개 범위·피해 증가'] },
  fire: { name: '새별의 불꽃 회오리', gen: 'saebyeol', d: ['불꽃 1개 추가·피해 증가'] },
  rock: { name: '송악의 바위 방패 돌진', gen: 'songak', d: ['바위 피해·크기 증가, 3·4·5레벨에 갈래 추가'] },
  wind: { name: '비양의 회오리 끌기', gen: 'biyang', d: ['회오리 범위·지속 증가'] },
  chain: { name: '물장의 물사슬', gen: 'muljang', d: ['튕김 1회 추가·피해 증가'] }
};
const PAS = {
  might: { name: '장군의 기백', d: '모든 공격력 +12%', col: '#ff6b6b' },
  spd: { name: '오름 바람', d: '이동 속도 +10%', col: '#9be37a' },
  hp: { name: '한라의 기운', d: '최대 체력 +20, 체력 30 회복', col: '#ff9ec7' },
  mag: { name: '억새 손길', d: '구슬 끌어오는 범위 +40%', col: '#7ee0ff' },
  cd: { name: '빠른 손', d: '기술 재사용 시간 -8%', col: '#ffd76a' },
  regen: { name: '감귤 기운', d: '초당 체력 회복 +0.6', col: '#ffa94d' }
};
const MAXL = 5, BOSS_AT = 300;

/* ---------- 맵 ---------- */
const WORLD = 2800;
const FIELD_TW = 760, FIELD_TH = FIELD_TW * 2 / 3;

/* ---------- 상태 ---------- */
let state = 'title';      // title select play levelup pause over clear
let mode = 'top';         // top warn trans side
let G = null, S = null, TR = null;
let gen = load('os_gen') || 'sara'; if (!GENS[gen]) gen = 'sara';
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, on: false };
const kb = {};
const sin = { l: 0, r: 0 }, sq = { j: 0, a: 0, d: 0 };
let shake = 0, flash = 0;

function xpNeed(l) { return Math.floor(4 + l * 3 + l * l * .9); }
function newGame(g) {
  gen = g; save('os_gen', g);
  G = {
    t: 0, kills: 0, lvl: 1, xp: 0, next: xpNeed(1), pendingLv: 0,
    p: { x: WORLD / 2, y: WORLD / 2 + 300, r: 15, hp: 100, maxhp: 100, inv: 0, fx: 0, fy: -1, walk: 0, atk: 0, hurt: 0, face: 1, moving: false },
    en: [], orbs: [], proj: [], parts: [], txt: [], wind: [], chains: [],
    weap: {}, pas: {}, wt: { mist: 0, rock: .6, wind: 1.2, chain: .4 }, fireA: 0,
    spawnT: .5, eliteT: 60, grace: 0, bossFinal: false, finalWon: false, victoryT: 0, tboss: null, warnT: 0, bossKills: 0, bossTries: 0, hitLog: [], rush1: false, rush2: false
  };
  G.weap[GENS[g].w] = 1;
  mode = 'top'; S = null; TR = null; joy.on = false; joy.id = null;
}
const might = () => 1 + .12 * (G.pas.might || 0);
const cdm = () => 1 - .08 * (G.pas.cd || 0);
const pspd = () => 128 * (1 + .1 * (G.pas.spd || 0));
const magR = () => 72 * (1 + .4 * (G.pas.mag || 0));

/* ---------- 탑다운: 적 / 구슬 / 무기 ---------- */
const ETYPE = {
  imp: { hp: 9, spd: 58, dmg: 7, r: 11, xp: 1, col: '#e0533d', spr: 'mob-imp', h: 50, air: 0 },
  bat: { hp: 6, spd: 95, dmg: 7, r: 9, xp: 1, col: '#8b5fd0', spr: 'mob-bat', h: 40, air: 26 },
  brute: { hp: 46, spd: 38, dmg: 12, r: 18, xp: 5, col: '#80838c', spr: 'mob-brute', h: 70, air: 0 },
  elite: { hp: 160, spd: 48, dmg: 16, r: 23, xp: 15, col: '#c0307a', spr: 'mob-elite', h: 84, air: 0 }
};
function spawnEnemy(type, ang, dd) {
  const T = ETYPE[type], p = G.p, a = ang !== undefined ? ang : Math.random() * TAU, d = dd || Math.hypot(W, H) / 2 + 40 + Math.random() * 60;
  const x = clamp(p.x + Math.cos(a) * d, 20, WORLD - 20), y = clamp(p.y + Math.sin(a) * d, 20, WORLD - 20);
  const m = 1 + G.t / 100;
  G.en.push({ type, x, y, r: T.r, hp: T.hp * m, maxhp: T.hp * m, spd: T.spd * rnd(.9, 1.1), dmg: T.dmg, xp: T.xp, col: T.col, kx: 0, ky: 0, hitT: 0, slow: 0, fcd: 0, dead: false, ph: Math.random() * TAU });
}
function addTxt(x, y, s, col) { if (G.txt.length > 50) G.txt.shift(); G.txt.push({ x: x + rnd(-6, 6), y, s, col: col || '#fff', life: .6 }); }
function burst(arr, x, y, col, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(40, sp || 160); if (arr.length < 260) arr.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.25, .55), col, r: rnd(1.5, 3.5) }); } }
function dmgEnemy(e, d, kx, ky) {
  if (e.dead) return;
  e.hp -= d; e.hitT = .1; if (kx || ky) { e.kx += kx; e.ky += ky; }
  G.p.atk = Math.max(G.p.atk, .3);
  addTxt(e.x, e.y - e.r, Math.round(d)); sfx('hit');
  if (e.hp <= 0) {
    e.dead = true; G.kills++; burst(G.parts, e.x, e.y, e.col, 6);
    if (e.type === 'elite') G.orbs.push({ x: e.x, y: e.y, v: 0, heal: 30, pull: false });
    if (G.orbs.length < 300) G.orbs.push({ x: e.x, y: e.y, v: e.xp, pull: false });
    else { const o = G.orbs[(Math.random() * G.orbs.length) | 0]; o.v += e.xp; }
  }
}
function nearestEnemy(x, y, maxD, skip) {
  let best = null, bd = maxD * maxD;
  for (const e of G.en) { if (e.dead || (skip && skip.has(e))) continue; const d = dist2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
  return best;
}
function updWeapons(dt) {
  const p = G.p, M = might();
  for (const k in G.weap) {
    const l = G.weap[k];
    if (k === 'mist') {
      const R = 58 + 14 * l; G.wt.mist -= dt;
      const tick = G.wt.mist <= 0; if (tick) G.wt.mist = .45;
      for (const e of G.en) { if (e.dead) continue; const rr = R + e.r; if (dist2(p.x, p.y, e.x, e.y) < rr * rr) { e.slow = .3; if (tick) dmgEnemy(e, (5 + 3 * l) * M); } }
    } else if (k === 'fire') {
      const n = Math.min(1 + l, 6), R = 60 + 5 * l; G.fireA += (2.6 + .2 * l) * dt;
      for (let i = 0; i < n; i++) {
        const a = G.fireA + i / n * TAU, fx = p.x + Math.cos(a) * R, fy = p.y + Math.sin(a) * R;
        for (const e of G.en) { if (e.dead || e.fcd > 0) continue; const rr = 13 + e.r; if (dist2(fx, fy, e.x, e.y) < rr * rr) { const dx = e.x - p.x, dy = e.y - p.y, dd = Math.hypot(dx, dy) || 1; dmgEnemy(e, (8 + 4 * l) * M, dx / dd * 70, dy / dd * 70); e.fcd = .45; sfx('fire'); } }
      }
    } else if (k === 'rock') {
      G.wt.rock -= dt;
      if (G.wt.rock <= 0) {
        G.wt.rock = (1.6 - .13 * l) * cdm();
        let fx = p.fx, fy = p.fy; const ne = nearestEnemy(p.x, p.y, 300); if (ne) { const dx = ne.x - p.x, dy = ne.y - p.y, dd = Math.hypot(dx, dy) || 1; fx = dx / dd; fy = dy / dd; }
        const base = Math.atan2(fy, fx), dirs = l >= 5 ? [0, .35, -.35] : l >= 3 ? [.18, -.18] : [0]; if (l >= 4) dirs.push(Math.PI);
        for (const da of dirs) G.proj.push({ x: p.x, y: p.y, vx: Math.cos(base + da) * 260, vy: Math.sin(base + da) * 260, r: 16 + 2 * l, life: 1.5, dmg: (16 + 7 * l) * M, hit: new Set(), rot: 0 });
        sfx('rock');
      }
    } else if (k === 'wind') {
      G.wt.wind -= dt;
      if (G.wt.wind <= 0) {
        G.wt.wind = (2.6 - .25 * l) * cdm();
        const cand = G.en.filter(e => !e.dead && dist2(p.x, p.y, e.x, e.y) < 300 * 300);
        let x = p.x + p.fx * 110, y = p.y + p.fy * 110; if (cand.length) { const e = cand[(Math.random() * cand.length) | 0]; x = e.x; y = e.y; }
        G.wind.push({ x, y, r: 64 + 10 * l, life: 2.2 + .3 * l, max: 2.2 + .3 * l, dps: (11 + 5 * l) * M, tick: 0, a: 0 });
      }
    } else if (k === 'chain') {
      G.wt.chain -= dt;
      if (G.wt.chain <= 0) {
        const first = nearestEnemy(p.x, p.y, 230);
        if (first) {
          G.wt.chain = (1.4 - .13 * l) * cdm();
          const pts = [[p.x, p.y]], seen = new Set(); let cur = first, d = (10 + 5 * l) * M;
          for (let i = 0; i < 2 + l + 1 && cur; i++) { seen.add(cur); pts.push([cur.x, cur.y]); dmgEnemy(cur, d); d *= .9; cur = nearestEnemy(cur.x, cur.y, 150, seen); }
          G.chains.push({ pts, life: .22 }); sfx('chain');
        } else G.wt.chain = .3;
      }
    }
  }
  for (const q of G.proj) {
    q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; q.rot += dt * 9;
    for (const e of G.en) { if (e.dead || q.hit.has(e)) continue; const rr = q.r + e.r; if (dist2(q.x, q.y, e.x, e.y) < rr * rr) { q.hit.add(e); const vv = Math.hypot(q.vx, q.vy) || 1; dmgEnemy(e, q.dmg, q.vx / vv * 220, q.vy / vv * 220); } }
  }
  G.proj = G.proj.filter(q => q.life > 0);
  for (const w of G.wind) {
    w.life -= dt; w.a += dt * 7; w.tick -= dt; const tk = w.tick <= 0; if (tk) w.tick = .3;
    for (const e of G.en) {
      if (e.dead) continue; const dx = w.x - e.x, dy = w.y - e.y, dd = Math.hypot(dx, dy);
      if (dd < w.r * 1.7 && dd > 4) { e.x += dx / dd * 130 * dt; e.y += dy / dd * 130 * dt; }
      if (tk && dd < w.r) dmgEnemy(e, w.dps * .3);
    }
  }
  G.wind = G.wind.filter(w => w.life > 0);
  for (const c of G.chains) c.life -= dt; G.chains = G.chains.filter(c => c.life > 0);
}
function hurtPlayer(d, src) {
  if (G.hitLog.length < 200) G.hitLog.push([src || mode, d, Math.round(G.t)]);
  G.p.hp -= d; G.p.inv = mode === 'side' ? .9 : .5; G.p.hurt = .45; sfx('hurt'); flash = .25; shake = Math.max(shake, .15);
  if (G.p.hp <= 0) { G.p.hp = 0; gameOver(); }
}
function updTop(dt) {
  const p = G.p;
  G.t += dt;
  p.atk -= dt; p.hurt -= dt;
  let mx = 0, my = 0;
  if (joy.on) { const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy); if (d > 6) { const k = Math.min(1, d / 50); mx = dx / d * k; my = dy / d * k; } }
  const kx = (kb.ArrowRight || kb.KeyD ? 1 : 0) - (kb.ArrowLeft || kb.KeyA ? 1 : 0), ky = (kb.ArrowDown || kb.KeyS ? 1 : 0) - (kb.ArrowUp || kb.KeyW ? 1 : 0);
  kb.any = !!(kx || ky);
  if (kx || ky) { const d = Math.hypot(kx, ky); mx = kx / d; my = ky / d; }
  p.moving = !!(mx || my);
  if (p.moving) { const d = Math.hypot(mx, my); p.fx = mx / d; p.fy = my / d; p.walk += dt; if (mx > .2) p.face = 1; else if (mx < -.2) p.face = -1; }
  p.x = clamp(p.x + mx * pspd() * dt, 30, WORLD - 30); p.y = clamp(p.y + my * pspd() * dt, 30, WORLD - 30);
  p.inv -= dt;
  p.hp = Math.min(p.maxhp, p.hp + (.35 + .6 * (G.pas.regen || 0)) * dt);
  if (G.grace > 0) G.grace -= dt;
  else if (!G.finalWon) {
    G.spawnT -= dt;
    const tm = G.t / 60;
    if (G.spawnT <= 0) {
      G.spawnT = Math.max(.32, .85 - tm * .13);
      const n = 1 + Math.floor(tm * 1.1);
      for (let i = 0; i < n && G.en.length < 170; i++) {
        const r = Math.random();
        spawnEnemy(G.t > 120 && r < .14 ? 'brute' : G.t > 40 && r < .4 ? 'bat' : 'imp');
      }
    }
    G.eliteT -= dt; if (G.eliteT <= 0) { G.eliteT = 45; spawnEnemy('elite'); }
    if ((!G.rush1 && G.t >= 120) || (!G.rush2 && G.t >= 240)) {
      if (G.t >= 240) G.rush2 = true; G.rush1 = true;
      const n = G.t >= 240 ? 24 : 18; for (let i = 0; i < n; i++) spawnEnemy(G.t >= 240 && i % 3 === 0 ? 'bat' : 'imp', i / n * TAU, 330);
      addTxt(G.p.x, G.p.y - 40, '요괴 포위!', '#ff9a9a');
    }
  }
  for (const e of G.en) {
    if (e.dead) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, sp = e.spd * (1 + Math.min(G.t, 300) / 2000) * (e.slow > 0 ? .6 : 1);
    e.x += (dx / d * sp + e.kx) * dt; e.y += (dy / d * sp + e.ky) * dt;
    const dec = Math.min(1, 8 * dt); e.kx -= e.kx * dec; e.ky -= e.ky * dec;
    e.slow -= dt; e.hitT -= dt; e.fcd -= dt; e.ph += dt * 6;
    if (d < e.r + p.r && p.inv <= 0) hurtPlayer(e.dmg);
    if (d > 1600) e.dead = true;
  }
  const L = G.en;
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r; if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue; const d = Math.hypot(dx, dy) || .1; if (d < rr) { const push = (rr - d) / 2; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push; } } }
  if (state !== 'play') return;
  updWeapons(dt);
  G.en = G.en.filter(e => !e.dead);
  const mr = magR();
  for (const o of G.orbs) {
    const d2 = dist2(o.x, o.y, p.x, p.y);
    if (o.pull || d2 < mr * mr) { o.pull = true; const d = Math.sqrt(d2) || 1; o.x += (p.x - o.x) / d * 340 * dt; o.y += (p.y - o.y) / d * 340 * dt; }
    if (d2 < 18 * 18) { o.got = true; G.xp += o.v; if (o.heal) { G.p.hp = Math.min(G.p.maxhp, G.p.hp + o.heal); addTxt(p.x, p.y - 24, '+' + o.heal, '#ffb86b'); } sfx('xp'); }
  }
  G.orbs = G.orbs.filter(o => !o.got);
  while (G.xp >= G.next) { G.xp -= G.next; G.lvl++; G.next = xpNeed(G.lvl); G.pendingLv++; }
  updFx(G.parts, G.txt, dt);
  if (G.pendingLv > 0 && !G.finalWon && G.grace < 2) { G.pendingLv--; openLevelUp(); return; }
  if (G.victoryT > 0) { G.victoryT -= dt; if (G.victoryT <= 0) showClear(); }
  else if (!G.bossFinal && G.t >= BOSS_AT && G.grace <= 0) startWarn(true);
}
function updFx(parts, txt, dt) {
  for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .92; q.vy *= .92; q.life -= dt; }
  for (const t of txt) { t.y -= 30 * dt; t.life -= dt; }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
  for (let i = txt.length - 1; i >= 0; i--) if (txt[i].life <= 0) txt.splice(i, 1);
}

/* ---------- 레벨업 ---------- */
function choices() {
  const pool = [];
  const owned = Object.keys(G.weap);
  for (const k in WEAP) {
    const l = G.weap[k] || 0;
    if (l >= MAXL) continue;
    if (!l && owned.length >= 3) continue;
    const w = (k === GENS[gen].w ? 3 : l ? 2 : 1);
    for (let i = 0; i < w; i++) pool.push({ kind: 'w', k });
  }
  for (const k in PAS) if ((G.pas[k] || 0) < MAXL) pool.push({ kind: 'p', k });
  const out = [], seen = new Set();
  while (out.length < 3 && pool.length) { const i = (Math.random() * pool.length) | 0, c = pool.splice(i, 1)[0]; const id = c.kind + c.k; if (!seen.has(id)) { seen.add(id); out.push(c); } }
  if (!out.length) out.push({ kind: 'h' });
  return out;
}
function shapeSvg(shape, col) {
  const s = { circle: '<circle cx="22" cy="22" r="15"/>', tri: '<polygon points="22,5 39,36 5,36"/>', square: '<rect x="8" y="8" width="28" height="28" rx="3"/>', diamond: '<polygon points="22,4 40,22 22,40 4,22"/>', hex: '<polygon points="22,5 37,13.5 37,30.5 22,39 7,30.5 7,13.5"/>', star: '<polygon points="22,4 27,17 40,17 29,25 33,39 22,31 11,39 15,25 4,17 17,17"/>' }[shape];
  return `<svg width="44" height="44" viewBox="0 0 44 44" fill="${col}" stroke="#fff" stroke-width="2.5">${s}</svg>`;
}
function portraitTag(g) { return `<img class="pf" src="${SPR_SRC['portrait-' + g]}" alt="" draggable="false">`; }
function openLevelUp() {
  state = 'levelup'; joy.on = false; joy.id = null; sfx('lvl');
  const cs = choices();
  ov.className = 'dim';
  ov.innerHTML = `<div class="panel"><h2>레벨 ${G.lvl}!</h2><div class="sub" style="margin:2px 0 6px">기술 하나를 고르세요</div><div class="cards">` + cs.map((c, i) => {
    if (c.kind === 'w') { const W2 = WEAP[c.k], l = G.weap[c.k] || 0, g = GENS[W2.gen]; return `<button class="card" data-i="${i}">${portraitTag(W2.gen)}<div><b>${W2.name}</b><i>${l ? 'Lv ' + l + ' → ' + (l + 1) : '새 기술 · 다른 장군의 기술 배우기'}</i><span>${l ? W2.d[0] : g.desc}</span></div></button>`; }
    if (c.kind === 'p') { const P = PAS[c.k], l = G.pas[c.k] || 0; return `<button class="card" data-i="${i}">${shapeSvg('star', P.col)}<div><b>${P.name}</b><i>Lv ${l} → ${l + 1}</i><span>${P.d}</span></div></button>`; }
    return `<button class="card" data-i="${i}"><img class="pf" src="assets/tangerine.webp" alt="" draggable="false"><div><b>감귤 한 상자</b><span>체력 40 회복</span></div></button>`;
  }).join('') + `</div></div>`;
  ov.querySelectorAll('.card').forEach(b => b.addEventListener('click', () => {
    const c = cs[+b.dataset.i];
    if (c.kind === 'w') G.weap[c.k] = (G.weap[c.k] || 0) + 1;
    else if (c.kind === 'p') { G.pas[c.k] = (G.pas[c.k] || 0) + 1; if (c.k === 'hp') { G.p.maxhp += 20; G.p.hp = Math.min(G.p.maxhp, G.p.hp + 30); } }
    else G.p.hp = Math.min(G.p.maxhp, G.p.hp + 40);
    sfx('click'); hideOv(); state = 'play'; last = performance.now();
  }));
}

/* ---------- 보스 등장 → 시점 전환 ---------- */
function startWarn(final) {
  if (mode !== 'top' || state !== 'play') return;
  if (final) G.bossFinal = true;
  mode = 'warn'; G.warnT = 0; G.tboss = { x: G.p.x, y: G.p.y - 330, final };
  joy.on = false; joy.id = null; sfx('warn'); updHud();
}
function updWarn(dt) {
  G.warnT += dt;
  const b = G.tboss, p = G.p;
  const ty = p.y - 175; b.y += (ty - b.y) * Math.min(1, 2.2 * dt); b.x += (p.x - b.x) * Math.min(1, 2.2 * dt);
  for (const e of G.en) { e.fade = (e.fade || 0) + dt * 1.2; if (e.fade >= 1 && !e.dead) { e.dead = true; burst(G.parts, e.x, e.y, '#6b5a8f', 3, 80); } }
  G.en = G.en.filter(e => !e.dead); G.orbs.forEach(o => o.pull = true);
  for (const o of G.orbs) { const d = Math.hypot(p.x - o.x, p.y - o.y) || 1; o.x += (p.x - o.x) / d * 500 * dt; o.y += (p.y - o.y) / d * 500 * dt; if (d < 18) { o.got = true; G.xp += o.v; } }
  G.orbs = G.orbs.filter(o => !o.got);
  updFx(G.parts, G.txt, dt);
  if (G.warnT >= 1.9) startTrans(1);
}
function startTrans(dir) {
  mode = 'trans'; TR = { dir, t: 0, dur: 1.25 };
  if (dir === 1) setupSide(); else G.tboss = null;
  sfx(dir === 1 ? 'whoosh' : 'whooshB'); updHud();
}
function updTrans(dt) {
  TR.t += dt;
  updFx(G.parts, G.txt, dt);
  if (S) updFx(S.parts, S.txt, dt);
  if (TR.t >= TR.dur) {
    if (TR.dir === 1) { mode = 'side'; S.b.st = 'intro'; S.b.t = .9; }
    else {
      mode = 'top'; G.grace = 3; G.en = []; G.tboss = null;
      if (S && S.final) { G.finalWon = true; G.victoryT = 3.5; }
      S = null;
    }
    TR = null; updHud();
  }
}

/* ---------- 횡스크롤 1대1 보스전 ---------- */
const SPH = () => clamp(H * .13, 88, 150);   // 옆 시점 장군 키
function setupSide() {
  const final = G.tboss ? G.tboss.final : false;
  const AW = Math.max(W * 1.8, 620);
  const hp = (700 + 60 * G.lvl) * (final ? 1 : .8);
  G.p.hp = Math.min(G.p.maxhp, G.p.hp + G.p.maxhp * .3);
  G.p.inv = 0;
  S = {
    AW, final, cam: 0, parts: [], txt: [], shots: [], waves: [], deadT: 0,
    p: { x: W * .3, y: 0, vx: 0, vy: 0, face: 1, st: 'idle', atkT: 0, combo: 0, comboT: 0, dodgeT: 0, dodgeCD: 0, hurtT: 0, hitDone: true, run: 0, ghost: [] },
    b: { x: W * .78, y: 0, vx: 0, face: -1, st: 'wait', t: 1, hp, maxhp: hp, w: 118, h: 190, hitT: 0, sx: 0, tx: 0, lt: 0, ph: 0, rec: 0 }
  };
  G.bossTries++;
  S.snap = { hp: G.p.hp };
}
function pdmg() { return (9 + G.lvl * 1.3) * might(); }
function sideHitBoss(d, kb2) {
  const b = S.b; if (b.st === 'dead' || b.st === 'wait' || b.st === 'intro') return;
  b.hp -= d; b.hitT = .12; sfx('bhit'); shake = Math.max(shake, .08);
  S.txt.push({ x: b.x + rnd(-20, 20), y: b.h * .8, s: Math.round(d), col: '#ffe08a', life: .7 });
  burst(S.parts, b.x - S.p.face * 30, b.h * .45, '#d9c2ff', 5, 200);
  if (b.st !== 'charge' && b.st !== 'leap') b.x += kb2;
  if (b.hp <= 0) { b.hp = 0; b.st = 'dead'; S.deadT = 1.7; sfx('win'); burst(S.parts, b.x, b.h * .45, '#b38cff', 40, 320); shake = .5; flash = .5; }
}
function updSide(dt) {
  const p = S.p, b = S.b;
  p.dodgeCD -= dt; p.comboT -= dt; G.p.inv -= dt; b.hitT -= dt; b.ph += dt;
  const mv = ((sin.r || kb.ArrowRight || kb.KeyD) ? 1 : 0) - ((sin.l || kb.ArrowLeft || kb.KeyA) ? 1 : 0);
  if (p.st === 'dodge') {
    p.dodgeT -= dt; p.x += p.face * 430 * dt;
    if (Math.random() < .7) S.parts.push({ x: p.x, y: -SPH() * .45 + rnd(-10, 10), vx: 0, vy: 0, life: .22, col: GENS[gen].col, r: 3 });
    if (p.dodgeT <= 0) p.st = 'idle';
  } else if (p.st === 'hurt') {
    p.hurtT -= dt; p.x += p.vx * dt; p.vx *= .9; if (p.hurtT <= 0) p.st = 'idle';
  } else if (b.st !== 'dead') {
    if (p.st !== 'atk' || p.y > 0) { p.x += mv * 175 * dt; if (mv) p.face = mv; }
    p.run = mv ? p.run + dt * 10 : 0;
    if (sq.j && p.y <= 0) { p.vy = 640; sfx('jump'); }
    if (sq.d && p.dodgeCD <= 0) { if (mv) p.face = mv; p.st = 'dodge'; p.dodgeT = .3; p.dodgeCD = .65; G.p.inv = Math.max(G.p.inv, .45); sfx('dodge'); }
    else if (sq.a && (p.st !== 'atk' || p.atkT < .08)) {
      if (!mv) p.face = b.x >= p.x ? 1 : -1;
      p.combo = p.comboT > 0 ? p.combo % 3 + 1 : 1; p.st = 'atk'; p.atkT = .3; p.hitDone = false; p.comboT = .6;
      sfx(p.combo === 3 ? 'heavy' : 'swing');
      if (p.combo === 3) S.shots.push({ own: 'p', x: p.x + p.face * 34, y: SPH() * .5, vx: p.face * 380, vy: 0, life: .65, r: 24, dmg: pdmg() * .8, kind: gen, hit: false, a: 0 });
    }
  }
  if (p.st === 'atk') {
    p.atkT -= dt;
    if (!p.hitDone && p.atkT < .22) {
      p.hitDone = true;
      const x0 = p.face > 0 ? p.x : p.x - 84, x1 = p.face > 0 ? p.x + 84 : p.x;
      if (x1 > b.x - b.w / 2 && x0 < b.x + b.w / 2 && p.y < b.h * .95) sideHitBoss(pdmg() * (p.combo === 3 ? 1.6 : 1), p.face * (p.combo === 3 ? 18 : 6));
    }
    if (p.atkT <= 0) p.st = 'idle';
  }
  p.vy -= 1800 * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; }
  p.x = clamp(p.x, 20, S.AW - 20);
  sq.j = sq.a = sq.d = 0;
  const enr = b.hp < b.maxhp * .5 ? 1.25 : 1;
  b.t -= dt;
  switch (b.st) {
    case 'wait': break;
    case 'intro': if (b.t <= 0) { b.st = 'idle'; b.t = .9; } break;
    case 'idle':
      b.face = p.x < b.x ? -1 : 1; b.x += b.face * 40 * dt;
      if (b.t <= 0) { const r = Math.random(), dd = Math.abs(p.x - b.x); b.st = (dd > 190 && r < .5) ? 'chargeW' : r < .5 ? 'slamW' : 'orbW'; b.t = b.st === 'chargeW' ? .75 / enr : b.st === 'slamW' ? .55 / enr : .5; }
      break;
    case 'chargeW': b.x -= b.face * 30 * dt; if (b.t <= 0) { b.st = 'charge'; b.t = 1.8; b.vx = b.face * 390 * enr; } break;
    case 'charge':
      b.x += b.vx * dt;
      if (Math.random() < .5) S.parts.push({ x: b.x - b.face * 40, y: -10, vx: -b.face * 60, vy: -40, life: .4, col: '#5a4a7a', r: 4 });
      if (b.x < b.w / 2 + 6 || b.x > S.AW - b.w / 2 - 6 || b.t <= 0) { b.st = 'recover'; b.rec = 1; b.t = .9; shake = .25; sfx('slam'); }
      break;
    case 'slamW': if (b.t <= 0) { b.st = 'leap'; b.sx = b.x; b.tx = clamp(p.x, b.w / 2, S.AW - b.w / 2); b.lt = 0; } break;
    case 'leap': {
      b.lt += dt; const k = Math.min(1, b.lt / .75); b.x = lerp(b.sx, b.tx, k); b.y = Math.sin(k * Math.PI) * 210;
      if (k >= 1) { b.y = 0; S.waves.push({ x: b.x - 50, dir: -1, life: 2.2 }, { x: b.x + 50, dir: 1, life: 2.2 }); shake = .35; sfx('slam'); b.st = 'recover'; b.rec = 3; b.t = .8; }
      break;
    }
    case 'orbW':
      if (b.t <= 0) { const n = enr > 1 ? 5 : 3; for (let i = 0; i < n; i++) { const tx = p.x + (i - (n - 1) / 2) * 72; S.shots.push({ own: 'b', x: b.x, y: b.h * .78, vx: (tx - b.x) / 1.12, vy: 560, life: 3, r: 13, a: 0 }); } b.st = 'idle'; b.t = 1.1 / enr; sfx('fire'); }
      break;
    case 'recover': if (b.t <= 0) { b.st = 'idle'; b.t = .8 / enr; } break;
    case 'dead': break;
  }
  if (b.st !== 'leap' && b.st !== 'charge') b.x = clamp(b.x, b.w / 2, S.AW - b.w / 2);
  if (b.st !== 'dead' && b.st !== 'wait' && b.st !== 'intro' && G.p.inv <= 0 && p.st !== 'dodge') {
    const bodyTop = b.y + b.h * .78, bodyBottom = b.y + b.h * .1;
    const touching = Math.abs(p.x - b.x) < b.w / 2 + 12 && p.y < bodyTop && p.y + SPH() * .6 > bodyBottom;
    if (touching && b.st !== 'charge' && b.st !== 'leap') { p.x = b.x + (p.x < b.x ? -1 : 1) * (b.w / 2 + 12); if (p.x < 20 || p.x > S.AW - 20) p.x = b.x + (p.x < b.x ? 1 : -1) * (b.w / 2 + 12); }
    else if (touching) {
      hurtPlayer(b.st === 'charge' ? 16 : b.st === 'leap' ? 14 : 6, b.st);
      let dir = p.x < b.x ? -1 : 1;
      const cornered = (dir < 0 && p.x < 90) || (dir > 0 && p.x > S.AW - 90);
      if (cornered) dir = -dir;
      p.st = 'hurt'; p.hurtT = cornered ? .55 : .3; p.vx = dir * (cornered ? 420 : 260); p.vy = cornered ? 560 : 300;
    }
  }
  for (const s of S.shots) {
    s.life -= dt; s.a += dt * 8;
    if (s.own === 'p') {
      s.x += s.vx * dt;
      if (!s.hit && Math.abs(s.x - b.x) < b.w / 2 + s.r && s.y < b.y + b.h * .85 + s.r && s.y > b.y - s.r) { s.hit = true; sideHitBoss(s.dmg, Math.sign(s.vx) * 10); s.life = Math.min(s.life, .12); }
    } else {
      s.vy -= 1000 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y <= 0) { s.life = 0; burst(S.parts, s.x, -4, '#7a5aa8', 6, 120); }
      else if (G.p.inv <= 0 && p.st !== 'dodge' && dist2(s.x, s.y, p.x, p.y + SPH() * .35) < (s.r + 16) * (s.r + 16)) { s.life = 0; hurtPlayer(10, 'orb'); }
    }
  }
  S.shots = S.shots.filter(s => s.life > 0);
  for (const w of S.waves) {
    w.x += w.dir * 300 * dt; w.life -= dt;
    if (G.p.inv <= 0 && p.st !== 'dodge' && Math.abs(w.x - p.x) < 18 && p.y < 30) { hurtPlayer(14, 'wave'); w.life = 0; }
  }
  S.waves = S.waves.filter(w => w.life > 0 && w.x > -40 && w.x < S.AW + 40);
  const tc = clamp(p.x - W * .38, 0, S.AW - W); S.cam += (tc - S.cam) * Math.min(1, 6 * dt);
  updFx(S.parts, S.txt, dt);
  if (b.st === 'dead') { S.deadT -= dt; if (S.deadT <= 0) { G.bossKills++; startTrans(-1); } }
}

/* ---------- 그리기: 공통 ---------- */
function shapePath(c, shape, x, y, r) {
  c.beginPath();
  if (shape === 'circle') c.arc(x, y, r, 0, TAU);
  else if (shape === 'tri') { c.moveTo(x, y - r * 1.1); c.lineTo(x + r, y + r * .8); c.lineTo(x - r, y + r * .8); c.closePath(); }
  else if (shape === 'square') c.rect(x - r * .85, y - r * .85, r * 1.7, r * 1.7);
  else if (shape === 'diamond') { c.moveTo(x, y - r * 1.15); c.lineTo(x + r * 1.05, y); c.lineTo(x, y + r * 1.15); c.lineTo(x - r * 1.05, y); c.closePath(); }
  else if (shape === 'hex') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - Math.PI / 2; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
}
function shadow(c, x, y, w, h, a) { c.fillStyle = `rgba(0,0,0,${a || .3})`; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, TAU); c.fill(); }

/* ---------- 그리기: 새별오름 필드 (거울 타일링) ---------- */
const FIELD_VAR = [];
function buildFieldTiles() {
  const im = IMG['bg-field'];
  if (!im || !im.naturalWidth) return;
  const w = Math.round(FIELD_TW), h = Math.round(FIELD_TH);
  for (let k = 0; k < 4; k++) {
    const cnv = document.createElement('canvas');
    cnv.width = w; cnv.height = h;
    const g = cnv.getContext('2d');
    g.save();
    g.translate(k & 1 ? w : 0, k & 2 ? h : 0);
    g.scale(k & 1 ? -1 : 1, k & 2 ? -1 : 1);
    g.drawImage(im, 0, 0, w, h);
    g.restore();
    FIELD_VAR[k] = cnv;
  }
}
function drawFieldTiles(c, cx, cy, vw, vh) {
  const TW = FIELD_TW, TH = FIELD_TH;
  if (!FIELD_VAR.length) { c.fillStyle = '#25381f'; c.fillRect(0, 0, vw, vh); }
  else {
    const i0 = Math.floor(cx / TW) - 1, i1 = Math.floor((cx + vw) / TW);
    const j0 = Math.floor(cy / TH) - 1, j1 = Math.floor((cy + vh) / TH);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = (((i % 2) + 2) % 2 ? 1 : 0) + (((j % 2) + 2) % 2 ? 2 : 0);
        c.drawImage(FIELD_VAR[k], Math.round(i * TW - cx), Math.round(j * TH - cy));
      }
    }
  }
  // 전체 톤: 밤 오름의 어두운 청록
  c.fillStyle = 'rgba(10,22,30,.20)'; c.fillRect(0, 0, vw, vh);
}

/* ---------- 그리기: 탑다운 ---------- */
function topPlayerFrame(p) {
  if (p.hurt > 0) return 7;
  if (p.atk > 0) return p.atk > .17 ? 4 : 5;
  if (p.moving) return 1 + (Math.floor(p.walk * 7) % 3);
  return 0;
}
// c: 대상 컨텍스트, vw/vh: 대상 크기, ox/oy: 플레이어가 놓일 화면 위치, sil: 전환 중 실루엣
function renderTop(c, vw, vh, ox, oy, sil) {
  const p = G.p, cx = p.x - ox, cy = p.y - oy;
  drawFieldTiles(c, cx, cy, vw, vh);
  c.save(); c.translate(-cx, -cy);
  // 월드 경계
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 26; c.strokeRect(0, 0, WORLD, WORLD);
  c.strokeStyle = 'rgba(120,180,110,.18)'; c.lineWidth = 2; c.strokeRect(14, 14, WORLD - 28, WORLD - 28);
  const vx0 = cx - 200, vx1 = cx + vw + 200, vy0 = cy - 200, vy1 = cy + vh + 200;

  // 무기(바닥)
  if (G.weap.mist) { const R = 58 + 14 * G.weap.mist, pul = 1 + Math.sin(G.t * 3) * .04, gr = c.createRadialGradient(p.x, p.y, R * .2, p.x, p.y, R * pul); gr.addColorStop(0, 'rgba(210,200,255,0)'); gr.addColorStop(.55, 'rgba(200,185,250,.10)'); gr.addColorStop(.86, 'rgba(205,190,255,.22)'); gr.addColorStop(1, 'rgba(200,185,250,0)'); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, R * pul, 0, TAU); c.fill(); }
  for (const w of G.wind) {
    const al = Math.min(1, w.life / .4, (w.max - w.life) / .25 + .2);
    c.strokeStyle = `rgba(120,240,215,${.55 * al})`; c.lineWidth = 3;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w.x, w.y, w.r * (.35 + i * .3), w.a + i * 2, w.a + i * 2 + 3.6); c.stroke(); }
    c.fillStyle = `rgba(120,240,215,${.12 * al})`; c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.fill();
  }
  // 구슬 / 감귤
  for (const o of G.orbs) {
    if (o.x < vx0 || o.x > vx1 || o.y < vy0 || o.y > vy1) continue;
    const bob = Math.sin(G.t * 4 + o.x * .05) * 2;
    if (o.heal) { spr(c, 'tangerine', 0, o.x, o.y + bob, 26, false, .95); continue; }
    const sz = o.v >= 10 ? 26 : o.v >= 4 ? 22 : 18;
    spr(c, 'orb', 0, o.x, o.y + bob, sz, false, o.v >= 10 ? 1 : .9);
  }
  // 적
  for (const e of G.en) {
    if (e.x < vx0 || e.x > vx1 || e.y < vy0 || e.y > vy1) continue;
    const T = ETYPE[e.type];
    c.globalAlpha = 1 - Math.min(1, e.fade || 0);
    const bob = T.air ? Math.sin(e.ph * 2) * 5 : Math.abs(Math.sin(e.ph * 1.2)) * 2;
    shadow(c, e.x, e.y + 2, e.r * .9, e.r * .36, T.air ? .18 : .28);
    let fr = 0;
    if (e.type === 'imp') fr = Math.floor(e.ph * 1.4) % 2;
    else if (e.type === 'bat') fr = Math.floor(e.ph * 2.6) % 2;
    const flip = (G.p.x - e.x) < 0;
    const hh = T.h;
    if (e.hitT > 0 && HAS_FILTER) c.filter = 'brightness(1.9) saturate(.4)';
    spr(c, T.spr, fr, e.x, e.y - T.air - bob, hh, flip);
    if (HAS_FILTER) c.filter = 'none';
    if (e.slow > 0) { c.strokeStyle = 'rgba(190,180,255,.5)'; c.lineWidth = 2; c.beginPath(); c.ellipse(e.x, e.y, e.r * 1.5, e.r * .55, 0, 0, TAU); c.stroke(); }
    if (e.type === 'elite' || e.type === 'brute') { const bw = e.r * 1.7; c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(e.x - bw, e.y - hh - 12, bw * 2, 5); c.fillStyle = '#ff5a5a'; c.fillRect(e.x - bw, e.y - hh - 12, bw * 2 * Math.max(0, e.hp / e.maxhp), 5); }
    c.globalAlpha = 1;
  }
  c.globalAlpha = 1;
  // 탑다운 보스 (등장 연출)
  if (G.tboss) drawTopBoss(c, G.tboss, sil);
  // 플레이어
  const gg = GENS[gen];
  shadow(c, p.x, p.y + 3, 16, 6, .34);
  if (!(p.inv > 0 && !sil && Math.floor(p.inv * 20) % 2 === 0)) {
    if (sil) { c.globalAlpha = .92; spr(c, gg.spr, topPlayerFrame(p), p.x, p.y, 68, p.face < 0, 1, 'brightness(0)'); c.globalAlpha = 1; }
    else spr(c, gg.spr, topPlayerFrame(p), p.x, p.y, 68, p.face < 0);
  }
  // 무기(위)
  if (G.weap.fire) { const l = G.weap.fire, n = Math.min(1 + l, 6), R = 60 + 5 * l; for (let i = 0; i < n; i++) { const a = G.fireA + i / n * TAU, fx = p.x + Math.cos(a) * R, fy = p.y + Math.sin(a) * R; for (let k = 3; k >= 0; k--) { const a2 = a - k * .12; c.fillStyle = k ? `rgba(255,${120 + k * 30},40,${.25 - k * .05})` : '#ffb347'; c.beginPath(); c.arc(p.x + Math.cos(a2) * R, p.y + Math.sin(a2) * R, 11 - k * 1.5, 0, TAU); c.fill(); } c.fillStyle = '#fff3c0'; c.beginPath(); c.arc(fx, fy, 4.5, 0, TAU); c.fill(); } }
  for (const q of G.proj) { c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.fillStyle = '#9b7a4a'; c.strokeStyle = '#4a3418'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, q.r, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-q.r * .7, 0); c.lineTo(q.r * .7, 0); c.stroke(); c.restore(); }
  for (const ch of G.chains) { c.strokeStyle = `rgba(110,190,255,${ch.life / .22})`; c.lineWidth = 4; c.beginPath(); ch.pts.forEach((q, i) => { if (!i) c.moveTo(q[0], q[1]); else { const pq = ch.pts[i - 1], mx = (pq[0] + q[0]) / 2 + rnd(-8, 8), my = (pq[1] + q[1]) / 2 + rnd(-8, 8); c.lineTo(mx, my); c.lineTo(q[0], q[1]); } }); c.stroke(); c.strokeStyle = `rgba(230,245,255,${ch.life / .22})`; c.lineWidth = 1.5; c.stroke(); }
  for (const q of G.parts) { c.globalAlpha = Math.min(1, q.life * 3); c.fillStyle = q.col; c.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); }
  c.globalAlpha = 1;
  c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
  for (const t of G.txt) { c.globalAlpha = Math.min(1, t.life * 3); c.fillStyle = '#000'; c.fillText(t.s, t.x + 1, t.y + 1); c.fillStyle = t.col; c.fillText(t.s, t.x, t.y); }
  c.globalAlpha = 1;
  c.restore();
}
function drawTopBoss(c, b, sil) {
  const t = performance.now() / 1000;
  const aura = c.createRadialGradient(b.x, b.y, 10, b.x, b.y, 190 + Math.sin(t * 3) * 12);
  aura.addColorStop(0, 'rgba(120,60,190,.34)'); aura.addColorStop(1, 'rgba(60,20,110,0)');
  c.fillStyle = aura; c.beginPath(); c.arc(b.x, b.y, 200, 0, TAU); c.fill();
  shadow(c, b.x, b.y + 6, 62, 20, .35);
  if (sil) { c.globalAlpha = .92; spr(c, 'boss', 0, b.x, b.y + 10, 210, false, 1, 'brightness(0)'); c.globalAlpha = 1; }
  else spr(c, 'boss', 0, b.x, b.y + 10, 210, b.x > G.p.x);
}

/* ---------- 그리기: 횡스크롤 ---------- */
function drawBossBg(c) {
  const im = IMG['bg-boss'];
  if (!im || !im.naturalWidth) { c.fillStyle = '#1b1530'; c.fillRect(0, 0, W, H); return; }
  const cam = S ? S.cam : 0;
  const slack = Math.max(0, Math.min(70, (BGW * bgS - W) / 2 - 2));
  const ox = bgOx - clamp(cam * .06, 0, slack);
  c.drawImage(im, ox, bgOy, BGW * bgS, BGH * bgS);
  // 가독성: 하늘은 어둡게, 지면은 살짝만
  const g = c.createLinearGradient(0, 0, 0, GY);
  g.addColorStop(0, 'rgba(6,2,14,.45)'); g.addColorStop(.55, 'rgba(10,4,20,.18)'); g.addColorStop(1, 'rgba(10,4,20,.06)');
  c.fillStyle = g; c.fillRect(0, 0, W, GY + 2);
  c.fillStyle = 'rgba(4,2,10,.12)'; c.fillRect(0, GY, W, H - GY);
  const v = c.createLinearGradient(0, 0, W, 0);
  v.addColorStop(0, 'rgba(2,1,6,.55)'); v.addColorStop(.18, 'rgba(2,1,6,0)'); v.addColorStop(.82, 'rgba(2,1,6,0)'); v.addColorStop(1, 'rgba(2,1,6,.55)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
}
const HZOFF = () => H * 1.0 / Math.tan(1.2);
function renderSide(c, intro) {
  const cam = S.cam;
  drawBossBg(c);
  c.save(); c.translate(-cam, 0);
  // 아레나 양끝 바위
  for (const wx of [-30, S.AW - 16]) {
    const gr2 = c.createLinearGradient(wx, 0, wx + 46, 0);
    gr2.addColorStop(0, '#120c1a'); gr2.addColorStop(.55, '#2b2136'); gr2.addColorStop(1, '#0d0813');
    c.fillStyle = gr2; c.fillRect(wx, GY - 132, 46, 132);
    c.fillStyle = 'rgba(255,120,60,.25)'; c.fillRect(wx + 20, GY - 132, 3, 132);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(wx + 23, GY + 4, 40, 8, 0, 0, TAU); c.fill();
  }
  const p = S.p, b = S.b;
  // 충격파
  for (const w of S.waves) { c.fillStyle = 'rgba(190,130,255,.85)'; c.beginPath(); c.moveTo(w.x - 18, GY); c.quadraticCurveTo(w.x, GY - 60, w.x + 18, GY); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(w.x - 2, GY - 30, 4, 28); }
  drawSideBoss(c, b, intro);
  drawSidePlayer(c, p, GENS[gen], intro);
  for (const s of S.shots) {
    const sy = GY - s.y;
    if (s.own === 'b') {
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(s.x, GY + 2, 10, 3, 0, 0, TAU); c.fill();
      c.fillStyle = '#6f4fa8'; c.beginPath(); c.arc(s.x, sy, s.r, 0, TAU); c.fill(); c.strokeStyle = '#d6b8ff'; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(240,220,255,.8)'; c.beginPath(); c.arc(s.x - 3, sy - 3, s.r * .35, 0, TAU); c.fill();
    } else drawSig(c, s, sy);
  }
  for (const q of S.parts) { c.globalAlpha = Math.min(1, q.life * 3); c.fillStyle = q.col; const yy = q.y < 0 ? GY + q.y : GY - q.y; c.fillRect(q.x - q.r, yy - q.r, q.r * 2, q.r * 2); }
  c.globalAlpha = 1;
  c.font = 'bold 15px sans-serif'; c.textAlign = 'center';
  for (const t of S.txt) { const yy = GY - t.y - (0.7 - t.life) * 70; c.globalAlpha = Math.min(1, t.life * 3); c.fillStyle = '#000'; c.fillText(t.s, t.x + 1, yy + 1); c.fillStyle = t.col; c.fillText(t.s, t.x, yy); }
  c.globalAlpha = 1;
  c.restore();
}
function drawSig(c, s, sy) {
  const k = s.kind, col = GENS[k].col; c.save(); c.translate(s.x, sy);
  if (k === 'sara') { c.fillStyle = 'rgba(210,195,255,.55)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(Math.cos(s.a + i) * 10, Math.sin(s.a * 1.3 + i) * 8, s.r * .7, 0, TAU); c.fill(); } }
  else if (k === 'saebyeol') { c.rotate(s.a); for (let i = 0; i < 3; i++) { c.fillStyle = i ? 'rgba(255,140,40,.7)' : '#ffe08a'; c.beginPath(); c.arc(Math.cos(i * 2.1) * 12, Math.sin(i * 2.1) * 12, 10, 0, TAU); c.fill(); } }
  else if (k === 'songak') { c.rotate(s.a * .6); c.fillStyle = '#9b7a4a'; c.strokeStyle = '#4a3418'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, s.r, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-s.r * .7, 0); c.lineTo(s.r * .7, 0); c.stroke(); }
  else if (k === 'biyang') { c.strokeStyle = col; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 8 + i * 8, s.a + i, s.a + i + 3.5); c.stroke(); } }
  else { c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.moveTo(-28, 0); for (let i = 1; i <= 4; i++) c.lineTo(-28 + i * 14, (i % 2 ? -10 : 10)); c.stroke(); c.strokeStyle = '#e6f4ff'; c.lineWidth = 2; c.stroke(); }
  c.restore();
}
function sidePlayerFrame(p) {
  if (p.st === 'hurt') return 7;
  if (p.st === 'dodge') return 6;
  if (p.st === 'atk') return p.atkT > .2 ? 4 : 5;
  if (p.y > 4) return 3;
  if (p.run) return 1 + (Math.floor(p.run * .6) % 3);
  return 0;
}
function drawSidePlayer(c, p, gg, silA) {
  const h = SPH(), foot = GY - p.y, x = p.x;
  const blink = G.p.inv > 0 && p.st !== 'dodge' && Math.floor(G.p.inv * 20) % 2 === 0;
  const sc = 1 - Math.min(.45, p.y / 500);
  shadow(c, x, GY + 3, 22 * sc, 6 * sc, .35);
  if (blink) return;
  const flip = p.face < 0, fr = sidePlayerFrame(p);
  if (silA > 0) { spr(c, gg.spr, fr, x, foot, h, flip, 1, 'brightness(0)'); return; }
  if (p.st === 'dodge') {
    for (let i = 3; i >= 1; i--) spr(c, gg.spr, 6, x - p.face * i * 16, foot, h, flip, .28 - i * .06);
  }
  spr(c, gg.spr, fr, x, foot, h, flip, 1, G.p.inv > 0 && p.st === 'hurt' ? 'brightness(1.5) saturate(.5)' : null);
  // 공격 궤적
  if (p.st === 'atk') {
    const k = 1 - p.atkT / .3, big = p.combo === 3;
    c.strokeStyle = big ? '#fff3c0' : gg.col; c.lineWidth = big ? 9 : 6; c.globalAlpha = .9 * (1 - k * .6);
    c.beginPath(); const R = big ? 74 : 60; const a0 = p.face > 0 ? -1.3 : Math.PI + 1.3, sw = (p.face > 0 ? 1 : -1) * 2.4 * Math.min(1, k * 1.6);
    c.arc(x, foot - h * .45, R, a0, a0 + sw, p.face < 0); c.stroke(); c.globalAlpha = 1;
  }
}
function bossFrame(b) {
  if (b.st === 'dead') return 7;
  if (b.hitT > 0) return 6;
  switch (b.st) {
    case 'intro': return 5;
    case 'chargeW': return 2;
    case 'charge': return 1;
    case 'slamW': case 'leap': return 2;
    case 'orbW': return 4;
    case 'recover': return b.rec || 3;
    default: return 0;
  }
}
const BOSS_H = () => SPH() * 2.55;
function drawSideBoss(c, b, silA) {
  const x = b.x, foot = GY - b.y, h = BOSS_H(), t = b.ph;
  const squash = b.st === 'slamW' ? 1 - Math.min(1, (.55 - b.t) * 2) * .12 : 1;
  const sc = 1 - Math.min(.4, b.y / 600);
  shadow(c, x, GY + 4, 74 * sc, 14 * sc, .4);
  const floorGlow = c.createRadialGradient(x, foot, 10, x, foot, 150);
  floorGlow.addColorStop(0, 'rgba(150,70,220,.35)'); floorGlow.addColorStop(1, 'rgba(80,20,140,0)');
  c.fillStyle = floorGlow; c.beginPath(); c.ellipse(x, foot, 160, 44, 0, 0, TAU); c.fill();
  if (b.st === 'dead') c.globalAlpha = Math.max(0, S.deadT / 1.7);
  const warn = b.st === 'chargeW' || b.st === 'slamW' || b.st === 'orbW';
  if (warn && !silA) { c.fillStyle = `rgba(255,60,60,${.16 + .12 * Math.sin(t * 30)})`; c.beginPath(); c.ellipse(x, foot - h * .45, b.w * .85, h * .5, 0, 0, TAU); c.fill(); }
  // 뒤쪽 오라
  const aura = c.createRadialGradient(x, foot - h * .5, 20, x, foot - h * .5, h * .75);
  aura.addColorStop(0, 'rgba(110,50,180,.30)'); aura.addColorStop(1, 'rgba(60,20,110,0)');
  c.fillStyle = aura; c.beginPath(); c.arc(x, foot - h * .5, h * .8, 0, TAU); c.fill();
  c.save(); c.translate(0, foot * (1 - squash)); c.scale(1, squash);
  if (silA > 0) spr(c, 'boss', bossFrame(b), x, foot - (1 - squash) * foot * 0, h, b.face > 0, 1, 'brightness(0)');
  else spr(c, 'boss', bossFrame(b), x, foot, h, b.face > 0, 1, b.hitT > 0 && HAS_FILTER ? 'brightness(1.7) saturate(.6)' : null);
  c.restore();
  c.globalAlpha = 1;
}

/* ---------- 2.5D 전환 렌더 ---------- */
let off = null, offC = null;
function ensureOff(ow, oh) { if (!off || off.width !== ow || off.height !== oh) { off = document.createElement('canvas'); off.width = ow; off.height = oh; offC = off.getContext('2d'); } }
function drawTilted(c, img, OS, ipx, ipy, a, dpx, dpy) {
  const D = H * 1.0, sa = Math.sin(a), ca = Math.cos(a), OW = img.width / OS, OH = img.height / OS, STEP = 6;
  for (let sy = 0; sy < OH; sy += STEP) {
    const dv0 = sy - ipy, dv1 = Math.min(OH, sy + STEP) - ipy;
    const s0 = D / Math.max(D * .3, D - dv0 * sa), s1 = D / Math.max(D * .3, D - dv1 * sa);
    const y0 = dpy + dv0 * ca * s0, y1 = dpy + dv1 * ca * s1;
    if (y1 < -4 || y0 > H + 4) continue;
    const s = (s0 + s1) / 2;
    let x0 = dpx - ipx * s, w = OW * s;
    if (x0 > -10 || x0 + w < W + 10) { const ext = Math.max(x0 + 10, W + 10 - (x0 + w)); x0 -= ext; w += ext * 2; }
    c.drawImage(img, 0, Math.round(sy * OS), img.width, Math.max(1, Math.round(Math.min(STEP, OH - sy) * OS)), x0, y0, w, Math.max(1, y1 - y0 + .8));
  }
  if (sa > .05) {
    const hz = dpy - D * ca / sa;
    const g = c.createLinearGradient(0, hz - 10, 0, hz + 170); g.addColorStop(0, 'rgba(217,132,90,1)'); g.addColorStop(1, 'rgba(217,132,90,0)');
    c.fillStyle = g; c.fillRect(0, hz - 10, W, 180);
  }
}
function renderTrans(c) {
  const p = TR.t / TR.dur, k = TR.dir === 1 ? p : 1 - p;
  const tk = ease(clamp(k / .62, 0, 1)), a = tk * 1.2;
  const sideP = { x: S.p.x - S.cam, y: GY };
  const dpx = lerp(W / 2, sideP.x, tk), dpy = lerp(H / 2, sideP.y, tk);
  const hz = GY - HZOFF();
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1b1530'); sky.addColorStop(Math.max(.05, hz / H * .6), '#53365e'); sky.addColorStop(clamp(hz / H, .1, 1), '#d9845a'); sky.addColorStop(1, '#d9845a');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const OS = .5, ow = Math.round(W * 3), oh = Math.round(H * 2.6), ipx = ow / 2, ipy = Math.round(oh * .72);
  const key = (k > .08 ? 's' : 'n') + W + 'x' + H;
  if (TR.offKey !== key) {
    ensureOff(Math.round(ow * OS), Math.round(oh * OS)); offC.setTransform(OS, 0, 0, OS, 0, 0);
    renderTop(offC, ow, oh, ipx, ipy, k > .08); TR.offKey = key;
  }
  drawTilted(c, off, OS, ipx, ipy, a, dpx, dpy);
  const s = clamp((k - .5) / .5, 0, 1);
  if (s > 0) { c.globalAlpha = ease(s); renderSide(c, s < .85 ? 1 : 0); c.globalAlpha = 1; }
  const glow = Math.sin(clamp((k - .08) / .84, 0, 1) * Math.PI);
  if (glow > .01) {
    const bossGlow = TR.dir === 1;
    const bx = lerp(W / 2, S.b.x - S.cam, tk), by = lerp(H / 2 - 165 * Math.cos(a), GY - 55, tk);
    const r1 = 30 + 90 * glow;
    let g = c.createRadialGradient(dpx, dpy - 20, 2, dpx, dpy - 20, r1);
    g.addColorStop(0, `rgba(255,255,240,${.98 * glow})`); g.addColorStop(.35, `rgba(255,225,150,${.75 * glow})`); g.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = g; c.fillRect(dpx - r1, dpy - 20 - r1, r1 * 2, r1 * 2);
    if (bossGlow) {
      const r2 = 50 + 90 * glow;
      g = c.createRadialGradient(bx, by, 4, bx, by, r2);
      g.addColorStop(0, `rgba(235,215,255,${.9 * glow})`); g.addColorStop(.4, `rgba(150,100,230,${.6 * glow})`); g.addColorStop(1, 'rgba(120,80,200,0)');
      c.fillStyle = g; c.fillRect(bx - r2, by - r2, r2 * 2, r2 * 2);
    }
    c.fillStyle = `rgba(255,250,235,${.28 * glow * glow})`; c.fillRect(0, 0, W, H);
    const bar = 46 * glow; c.fillStyle = '#000'; c.fillRect(0, 0, W, bar + SA.t * glow); c.fillRect(0, H - bar - SA.b * glow, W, bar + SA.b * glow);
  }
}

/* ---------- HUD ---------- */
function hpBar(c, x, y, w, h, v, col) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - 1, y - 1, w + 2, h + 2); c.fillStyle = '#3a1010'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * clamp(v, 0, 1), h); }
function txt(c, s, x, y, size, col, align) { c.font = `900 ${size}px sans-serif`; c.textAlign = align || 'left'; c.fillStyle = 'rgba(0,0,0,.7)'; c.fillText(s, x + 1, y + 1.5); c.fillStyle = col || '#fff'; c.fillText(s, x, y); }
function fmt(t) { t = Math.max(0, Math.floor(t)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
function renderHudTop(c) {
  const t0 = SA.t, L = SA.l + 10;
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, t0, W, 9); c.fillStyle = '#5fe0ff'; c.fillRect(0, t0, W * G.xp / G.next, 9);
  txt(c, 'Lv ' + G.lvl, L, t0 + 32, 16, '#ffe9a8');
  hpBar(c, L + 52, t0 + 21, Math.min(120, W - 230), 12, G.p.hp / G.p.maxhp, '#ff5a5a');
  txt(c, Math.ceil(G.p.hp) + '/' + G.p.maxhp, L + 52, t0 + 50, 11, '#ffd0d0');
  const left = BOSS_AT - G.t;
  txt(c, fmt(G.t), W / 2 + 10, t0 + 34, 20, '#fff', 'center');
  txt(c, G.finalWon ? '오름 정복!' : G.bossFinal ? '대요괴 등장' : '보스까지 ' + fmt(left), W / 2 + 10, t0 + 52, 11, left < 30 && !G.bossFinal ? '#ff9a9a' : '#e6d6bd', 'center');
  txt(c, '처치 ' + G.kills, L, t0 + 68, 11, '#e6d6bd');
  if (joy.on) {
    c.strokeStyle = 'rgba(255,240,210,.4)'; c.lineWidth = 2; c.fillStyle = 'rgba(0,0,0,.18)';
    c.beginPath(); c.arc(joy.ox, joy.oy, 56, 0, TAU); c.fill(); c.stroke();
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 50), kx = d ? dx / d * m : 0, ky = d ? dy / d * m : 0;
    c.fillStyle = 'rgba(255,235,200,.75)'; c.beginPath(); c.arc(joy.ox + kx, joy.oy + ky, 26, 0, TAU); c.fill();
  } else if (G.t < 6 && mode === 'top') txt(c, '화면 아무 곳이나 눌러 끌면 이동 · 공격은 자동', W / 2, H - SA.b - 40, 13, '#fff3d0', 'center');
  if (G.victoryT > 0) { txt(c, '오름 정복!', W / 2, H * .4, 40, '#ffe08a', 'center'); txt(c, '흑안개 대요괴를 물리쳤습니다', W / 2, H * .4 + 30, 14, '#fff', 'center'); }
}
function renderWarnFx(c) {
  const k = clamp(G.warnT / 1.9, 0, 1);
  const g = c.createRadialGradient(W / 2, H / 2, H * .2, W / 2, H / 2, H * .75); g.addColorStop(0, 'rgba(30,10,50,0)'); g.addColorStop(1, `rgba(30,10,50,${.75 * k})`);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (Math.floor(G.warnT * 4) % 2 === 0) { c.fillStyle = 'rgba(200,30,60,.85)'; c.fillRect(0, H * .3 - 22, W, 44); txt(c, '⚠ 흑안개 대요괴 출현', W / 2, H * .3 + 7, 20, '#fff', 'center'); }
}
function renderHudSide(c) {
  const t0 = SA.t, L = SA.l + 10, b = S.b;
  txt(c, GENS[gen].name + ' 장군', L, t0 + 30, 14, GENS[gen].col);
  hpBar(c, L, t0 + 38, Math.min(150, W * .4), 12, G.p.hp / G.p.maxhp, '#ff5a5a');
  const bw = W - SA.l - SA.r - 90;
  txt(c, '흑안개 대요괴' + (S.final ? '' : ' (연습)'), L, t0 + 76, 13, '#d6b8ff');
  hpBar(c, L, t0 + 84, bw, 12, b.hp / b.maxhp, '#a77bff');
  if (b.st === 'intro') { const k = b.t / .9; c.globalAlpha = Math.min(1, k * 2); txt(c, 'VS', W / 2, H * .3, 64, '#ffe08a', 'center'); c.globalAlpha = 1; }
  if (b.st === 'dead') txt(c, '격파!', W / 2, H * .3, 48, '#ffe08a', 'center');
}

/* ---------- 오버레이 / 화면 ---------- */
function hideOv() { ov.className = 'hide'; ov.innerHTML = ''; }
function showOv(html, dim) { ov.className = dim ? 'dim' : ''; ov.innerHTML = html; }
function on(sel, fn) { const e = ov.querySelector(sel); if (e) e.addEventListener('click', () => { ensureAudio(); sfx('click'); fn(); }); }
function bestStr() { try { const b = JSON.parse(load('os_best') || 'null'); if (b) return `최고 기록: Lv ${b.lvl} · ${fmt(b.t)} · 보스 ${b.bk}회 격파`; } catch (e) { } return ''; }
function saveBest() { let b = null; try { b = JSON.parse(load('os_best') || 'null'); } catch (e) { } const n = { lvl: G.lvl, t: G.t, bk: G.bossKills }; if (!b || n.bk > b.bk || (n.bk === b.bk && n.lvl > b.lvl)) save('os_best', JSON.stringify(n)); }
function showTitle() {
  state = 'title'; updHud();
  const heroes = Object.keys(GENS).map(k => `<img src="${SPR_SRC['portrait-' + k]}" alt="${GENS[k].name}" draggable="false">`).join('');
  showOv(`<div class="panel"><div class="logo"><span class="s">탐라 500장군</span><span class="m">오름 서바이버</span><span class="k">새별오름 · 5분 서바이버</span></div>
  <div class="heroes">${heroes}</div>
  <div class="sub">이동만 하면 장군이 알아서 싸워요.<br>구슬을 모아 레벨업하고, 5분 뒤 나타나는 흑안개 대요괴와<br>옆에서 보는 1대1 결투를 벌이세요.</div>
  <button class="b" data-a="start" ${assetsReady ? '' : 'disabled'}>${assetsReady ? '시작' : '그림 불러오는 중…'}</button>
  <div class="note">${bestStr()}<br>장군 5명 · 요괴 4종 · 대요괴 보스. 등장 인물과 이야기는 창작입니다.</div></div>`);
  on('[data-a=start]', showSelect);
}
function showSelect() {
  state = 'select'; updHud();
  showOv(`<div class="panel"><h2>장군 선택</h2><div class="cards">` + Object.keys(GENS).map(k => { const g = GENS[k]; return `<button class="card" data-g="${k}">${portraitTag(k)}<div><b>${g.name} 장군</b><i>${WEAP[g.w].name}</i><span>${g.desc}</span></div></button>`; }).join('') + `</div><button class="b alt" data-a="back">뒤로</button></div>`, true);
  ov.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => { ensureAudio(); sfx('click'); startGame(b.dataset.g); }));
  on('[data-a=back]', showTitle);
}
function startGame(g) { newGame(g); hideOv(); state = 'play'; last = performance.now(); updHud(); }
function pause() {
  if (state !== 'play') return;
  state = 'pause'; joy.on = false; joy.id = null; for (const k in sin) sin[k] = 0; clearSideBtns();
  try { if (AC && AC.state === 'running') AC.suspend(); } catch (e) { }
  showOv(`<div class="panel"><h2>일시정지</h2><button class="b" data-a="res">계속하기</button><button class="b alt" data-a="snd">효과음 ${muted ? '켜기' : '끄기'}</button><button class="b alt" data-a="sel">장군 선택으로</button><button class="b alt" data-a="title">처음 화면으로</button></div>`, true);
  updHud();
  on('[data-a=res]', resume);
  on('[data-a=snd]', () => { muted = !muted; save('os_mute', muted ? '1' : '0'); ov.querySelector('[data-a=snd]').textContent = '효과음 ' + (muted ? '켜기' : '끄기'); });
  on('[data-a=sel]', showSelect); on('[data-a=title]', showTitle);
}
function resume() { hideOv(); state = 'play'; last = performance.now(); ensureAudio(); updHud(); }
function gameOver() {
  state = 'over'; joy.on = false; joy.id = null; clearSideBtns(); sfx('over'); saveBest();
  const inBoss = mode === 'side';
  showOv(`<div class="panel"><h2>쓰러졌습니다</h2><div class="stat">버틴 시간 ${fmt(G.t)} · Lv ${G.lvl} · 처치 ${G.kills}</div>
  ${inBoss ? '<button class="b" data-a="retryB">보스전 다시</button>' : ''}
  <button class="b ${inBoss ? 'alt' : ''}" data-a="again">처음부터 다시</button><button class="b alt" data-a="sel">장군 선택</button></div>`, true);
  updHud();
  on('[data-a=retryB]', () => { G.p.hp = G.p.maxhp; const fin = S.final; G.tboss = { x: G.p.x, y: G.p.y - 165, final: fin }; setupSide(); G.p.hp = G.p.maxhp; mode = 'side'; S.b.st = 'intro'; S.b.t = .9; hideOv(); state = 'play'; last = performance.now(); updHud(); });
  on('[data-a=again]', () => startGame(gen)); on('[data-a=sel]', showSelect);
}
function showClear() {
  state = 'clear'; saveBest(); updHud();
  showOv(`<div class="panel"><div class="logo"><span class="m" style="font-size:34px">오름 정복!</span></div><div class="stat">${GENS[gen].name} 장군 · Lv ${G.lvl}<br>시간 ${fmt(G.t)} · 처치 ${G.kills} · 보스 격파 ${G.bossKills}</div>
  <button class="b" data-a="again">다시 하기</button><button class="b alt" data-a="sel">다른 장군으로</button><div class="note">새별오름은 하나뿐입니다. 더 높은 기록에 도전해 보세요.</div></div>`, true);
  on('[data-a=again]', () => startGame(gen)); on('[data-a=sel]', showSelect);
}
function updHud() {
  const playing = state === 'play' || state === 'levelup';
  bPause.style.display = playing && mode !== 'trans' ? 'block' : 'none';
  bBoss.style.display = state === 'play' && mode === 'top' && !G.finalWon && G.victoryT <= 0 ? 'block' : 'none';
  sc.style.display = state === 'play' && mode === 'side' ? 'block' : 'none';
}

/* ---------- 입력 ---------- */
bPause.addEventListener('click', e => { e.preventDefault(); ensureAudio(); pause(); });
bBoss.addEventListener('click', e => { e.preventDefault(); ensureAudio(); startWarn(false); });
function tStart(e) {
  ensureAudio();
  if (state !== 'play' || mode !== 'top') return;
  e.preventDefault();
  for (const t of e.changedTouches) if (joy.id === null) { joy.id = t.identifier; joy.ox = joy.x = t.clientX; joy.oy = joy.y = t.clientY; joy.on = true; }
}
function tMove(e) { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joy.id) { joy.x = t.clientX; joy.y = t.clientY; } }
function tEnd(e) { for (const t of e.changedTouches) if (t.identifier === joy.id) { joy.id = null; joy.on = false; } }
touchEl.addEventListener('touchstart', tStart, { passive: false });
touchEl.addEventListener('touchmove', tMove, { passive: false });
touchEl.addEventListener('touchend', tEnd); touchEl.addEventListener('touchcancel', tEnd);
let mouseDown = false;
touchEl.addEventListener('mousedown', e => { ensureAudio(); if (state !== 'play' || mode !== 'top') return; mouseDown = true; joy.id = 'm'; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY; joy.on = true; });
window.addEventListener('mousemove', e => { if (mouseDown) { joy.x = e.clientX; joy.y = e.clientY; } });
window.addEventListener('mouseup', () => { if (mouseDown) { mouseDown = false; joy.on = false; joy.id = null; } });
function press(k, v) { if (k === 'l' || k === 'r') sin[k] = v; else if (v) sq[k] = 1; }
function clearSideBtns() { sc.querySelectorAll('.sb').forEach(b => b.classList.remove('on')); sin.l = sin.r = 0; }
sc.querySelectorAll('.sb').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('touchstart', e => { e.preventDefault(); ensureAudio(); b.classList.add('on'); press(k, 1); }, { passive: false });
  const up = e => { e.preventDefault(); b.classList.remove('on'); press(k, 0); };
  b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
  b.addEventListener('mousedown', e => { ensureAudio(); b.classList.add('on'); press(k, 1); });
  b.addEventListener('mouseup', () => { b.classList.remove('on'); press(k, 0); });
  b.addEventListener('mouseleave', () => { b.classList.remove('on'); if (k === 'l' || k === 'r') press(k, 0); });
});
window.addEventListener('keydown', e => {
  kb[e.code] = true;
  if (state === 'play' && mode === 'side') { if (e.code === 'Space' || e.code === 'KeyK' || e.code === 'ArrowUp' || e.code === 'KeyW') sq.j = 1; if (e.code === 'KeyJ') sq.a = 1; if (e.code === 'KeyL' || e.code === 'ShiftLeft') sq.d = 1; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else if (state === 'pause') resume(); }
});
window.addEventListener('keyup', e => { kb[e.code] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => pause());
document.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- 루프 ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now; if (dt < 0) dt = 0; const rawDt = Math.min(dt, .12); if (dt > .05) dt = .05;
  if (state === 'play') {
    if (mode === 'top') updTop(dt);
    else if (mode === 'warn') updWarn(dt);
    else if (mode === 'trans') updTrans(rawDt);
    else if (mode === 'side') updSide(dt);
    if (state === 'play' && G) updHud();
  }
  shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt);
  render();
}
function drawTitleBg(c) {
  drawBossBg(c);
  c.fillStyle = 'rgba(4,3,10,.5)'; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H * .42, H * .1, W / 2, H * .5, H * .8);
  g.addColorStop(0, 'rgba(60,30,110,.35)'); g.addColorStop(1, 'rgba(4,2,10,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function render() {
  const c = ctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!G) { drawTitleBg(c); return; }
  c.save();
  if (shake > 0) c.translate(rnd(-1, 1) * shake * 18, rnd(-1, 1) * shake * 18);
  if (mode === 'top' || mode === 'warn') { renderTop(c, W, H, W / 2, H / 2, false); }
  else if (mode === 'trans') renderTrans(c);
  else if (mode === 'side' && S) renderSide(c, 0);
  c.restore();
  if (mode === 'top') renderHudTop(c);
  else if (mode === 'warn') { renderHudTop(c); renderWarnFx(c); }
  else if (mode === 'side' && S) renderHudSide(c);
  if (flash > 0) { c.fillStyle = `rgba(255,60,60,${flash * .6})`; c.fillRect(0, 0, W, H); }
}

/* 진단용: 마지막 오류 보관(화면에 표시하지 않음) */
const __errs = [];
window.addEventListener('error', e => { if (__errs.length < 20) __errs.push((e.message || 'error') + ' @' + (e.lineno || 0)); });
window.addEventListener('unhandledrejection', e => { if (__errs.length < 20) __errs.push('rejection: ' + (e.reason && e.reason.message ? e.reason.message : e.reason)); });

/* 검증용 읽기 전용 정보 (조작 기능 없음) */
window.__os = {
  get state() { return state; }, get mode() { return mode; }, get G() { return G; }, get S() { return S; }, get TR() { return TR; },
  lay() { return { W, H, SA: { ...SA }, GY, bgS, bgOy }; },
  sprites() { const o = {}; for (const k in IMG) o[k] = !!IMG[k].naturalWidth; return o; },
  meta() { return SPR; },
  get errors() { return __errs.slice(); },
  imgs() { const o = {}; for (const k in IMG) o[k] = [IMG[k].naturalWidth, IMG[k].naturalHeight]; return o; }
};
showTitle();
requestAnimationFrame(frame);
})();
