'use strict';
/* =====================================================================
   오름 서바이버 — 보스전 (필드 → 2.5D 전환 → 횡스크롤 1대1)
   설계서 4장 · 7장 · 8.6~8.7절
   ===================================================================== */
(function () {
  const C = window.OSD.CFG, STAGES = window.OSD.STAGES, HEROES = window.OSD.HEROES, SUBS = window.OSD.SUBS;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

  const g = () => OS.G;

  /* ---------- 보스 등장 경고 ---------- */
  OS.startWarn = function (idx) {
    if (OS.mode !== 'top' || OS.state !== 'play' || !OS.G) return;
    const G = g();
    G.bossIdx = Math.max(G.bossIdx, idx + 1);
    OS.mode = 'warn'; G.warnT = 0;
    G.tboss = { x: G.p.x, y: G.p.y - 330, final: idx === 1, idx };
    OS.clearInput();
    OS.sfx('warn');
    OS.updHudButtons && OS.updHudButtons();
  };
  OS.updateWarn = function (dt) {
    const G = g(), b = G.tboss;
    G.warnT += dt;
    const p = G.p, ty = p.y - 165;
    b.y += (ty - b.y) * Math.min(1, 2.2 * dt);
    b.x += (p.x - b.x) * Math.min(1, 2.2 * dt);
    for (const e of G.en) { e.fade = (e.fade || 0) + dt * 1.2; if (e.fade >= 1 && !e.dead) { e.dead = true; OS.burst(G.parts, e.x, e.y, '#6b5a8f', 3, 80); } }
    G.en = G.en.filter(e => !e.dead);
    for (const o of G.orbs) {
      o.pull = true;
      const d = Math.hypot(p.x - o.x, p.y - o.y) || 1;
      o.x += (p.x - o.x) / d * 520 * dt; o.y += (p.y - o.y) / d * 520 * dt;
      if (d < 18) { o.got = true; if (o.heal) p.hp = Math.min(p.maxhp, p.hp + o.heal); else { G.xp += o.v; } }
    }
    G.orbs = G.orbs.filter(o => !o.got);
    for (const q of G.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    G.parts = G.parts.filter(q => q.life > 0);
    if (G.warnT >= 1.9) OS.startTrans(1);
  };

  OS.startTrans = function (dir) {
    if (OS.mode === 'trans') return;
    OS.mode = 'trans';
    OS.TR = { dir, t: 0, dur: 1.25, offKey: '' };
    if (dir === 1) { OS.setupSide(); if (OS.G) OS.G.bullets = []; }   /* 필드에 남은 불티가 보스전 복귀 시 되살아나지 않게 */
    else OS.G.tboss = null;
    OS.clearInput();
    OS.sfx(dir === 1 ? 'whoosh' : 'whooshB');
    OS.updHudButtons && OS.updHudButtons();
  };
  OS.updateTrans = function (dt) {
    const TR = OS.TR, G = OS.G;
    if (!TR) return;
    TR.t += dt;
    if (G) for (const q of G.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    if (G) G.parts = G.parts.filter(q => q.life > 0);
    if (OS.S) for (const q of OS.S.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    if (OS.S) OS.S.parts = OS.S.parts.filter(q => q.life > 0);
    if (TR.t >= TR.dur) {
      if (TR.dir === 1) {
        OS.mode = 'side';
        if (OS.S) { OS.S.b.st = 'intro'; OS.S.b.t = .9; OS.S.elapsed = 0; }
      } else {
        OS.mode = 'top';
        const S = OS.S;
        G.grace = 3; G.en = []; G.tboss = null;
        if (S && S.final) { G.finalWon = true; G.victoryT = 3.5; }
        else if (S) {
          /* 중간 보스 상자 */
          const lv = G.pas.luck || 0;
          const mul = 1 + .15 * lv;
          let cnt = 1;
          const r = Math.random();
          if (r < .10 * mul) cnt = 5; else if (r < .10 * mul + .40 * mul) cnt = 3;
          OS.dropChest(G.p.x + 64, G.p.y + 40, cnt, true);
          G.p.hp = Math.min(G.p.maxhp, G.p.hp + G.p.maxhp * .15);
        }
        OS.S = null; OS.TR = null;
      }
      OS.clearInput();
      OS.updHudButtons && OS.updHudButtons();
    }
  };

  /* ---------- 보스전 세팅 ---------- */
  OS.pdmg = () => (9 + g().lvl * 1.3) * OS.might();

  /* =====================================================================
     눈사람식 2원 피격 판정 (보스전)
     side 스프라이트(셀 304×256, 발선 y=236, 배율 .55 → 내용 높이 ≈127px)의
     머리·몸통에 맞춘 두 원. 값은 '지면에서 띄운 높이'이고 점프 p.y 가 더해진다.
        머리 원 : 지면 +90, 반경 18  (스프라이트 셀 y 34~99 / 높이 72~110px)
        몸통 원 : 지면 +42, 반경 21  (스프라이트 셀 y 127~199 / 높이 21~63px)
     점프하면 두 원이 함께 올라가 발·몸통은 빠지고 머리만 남는다.
     지면 공격(집게·물채찍·물기둥·화산탄·충격파·큰파도·안개)은 x 범위 + 점프 높이
     조건(p.y < H)으로 판정한다 — 그 H 는 '공격이 닿는 높이'를 뜻하며, 두 원의 가장
     낮은 점(발+20)이 그 높이를 넘어서면 빗나간다. 점프 회피 감각은 예전 그대로다.
     ===================================================================== */
  const SIDE_HIT = [
    { dy: 90, r: 18 },   /* 머리 */
    { dy: 42, r: 21 }    /* 몸통 */
  ];
  OS.SIDE_HIT = SIDE_HIT;
  /* (x,y,r) 원 — y 는 지면 기준 높이 — 이 내 두 원 중 하나라도 닿으면 true */
  OS.hitSide = function (x, y, r) {
    const S = OS.S; if (!S) return false;
    const p = S.p;
    for (let i = 0; i < SIDE_HIT.length; i++) {
      const c = SIDE_HIT[i], rr = c.r + r;
      if (dist2(x, y, p.x, p.y + c.dy) < rr * rr) return true;
    }
    return false;
  };

  OS.setupSide = function () {
    const G = g(), st = STAGES[G.stage], final = !!(G.tboss && G.tboss.final);
    const idx = final ? 1 : 0;
    const AW = Math.max(OS.W * 1.8, 620);
    const hp = C.BOSS_HIT_EQ[idx] * OS.pdmg() * C.STAGE[G.stage].bossHp * C.PRESET[G.preset].boss;
    G.p.hp = Math.min(G.p.maxhp, G.p.hp + G.p.maxhp * .3);
    G.p.inv = 0;
    const sumW = Object.keys(G.weapons).reduce((a, k) => a + (G.weapons[k] || 0), 0);
    const charges = Math.min(3, 1 + Math.floor(sumW / 8));
    const DIMS = { saebyeol: [142, 168], sara: [160, 138], songak: [182, 140], biyang: [166, 186], muljang: [152, 160] };
    const dm2 = DIMS[st.id] || [118, 138];
    const bw2 = final ? Math.round(dm2[0] * 1.2) : Math.round(dm2[0] * .84), bh2 = final ? Math.round(dm2[1] * 1.2) : Math.round(dm2[1] * .86);
    OS.S = {
      AW, final, cam: 0, parts: [], txt: [], shots: [], waves: [], zones: [], fx: [], pend: [], mines: [],
      impacts: [], cut: null, hpGhost: hp, hpLag: 0, hpShake: 0, hpFlash: 0, projN: 0,
      elapsed: 0, deadT: 0, subT: {}, charges, chargeT: 0, maxCharges: 3,
      intro: .9,
      p: { x: OS.W * .3, y: 0, vx: 0, vy: 0, face: 1, st: 'idle', atkT: 0, combo: 0, comboT: 0, dodgeT: 0, dodgeCD: 0, hurtT: 0, hitDone: true, run: 0, buffT: 0, atkProj: false },
      b: {
        x: OS.W * .78, y: 0, vx: 0, vy: 0, face: -1, st: 'wait', t: 1.2, hp, maxhp: hp,
        w: bw2, h: bh2, hitT: 0, hitAnim: 0, hitT0: 0, enraged: 0, enrageT: 0, ph: 0, ptn: null, hist: [],
        burn: 0, burnDps: 0, slowT: 0, slowRate: 0, stun: 0, side: 1
      },
      bossName: final ? st.final : st.mid,
      pattern: st.patterns,
      shield: G.shield
    };
    G.bossTries++;
  };

  /* ---------- 피해 ---------- */
  /* 타격 지점 연출 — 히트 스파크 + 충격 링. 좌표는 (x=월드, y=지면에서 띄운 높이). */
  function addImpact(S, x, y, col, big) {
    if (!S.impacts) S.impacts = [];
    S.impacts.push({ x, y, t: big ? .38 : .28, dur: big ? .38 : .28, r: big ? 32 : 21, col: col || '#ffe08a', big: !!big, a: rnd(0, TAU) });
    if (S.impacts.length > 28) S.impacts.shift();
  }
  OS.addImpact = addImpact;
  /* 보스 피격 상자 — 그림 실루엣보다 살짝 넓게(전방 12~18px·위아래 여유).
     돌진·물기처럼 빠르게 지나가는 동안에도 한 프레임 안에 판정이 잡히고,
     점프 내려찍기는 착지 직전(발이 머리 위 124px 아래)부터 맞는다. */
  OS.bossHurtBox = function (b) {
    const padX = 14 + b.w * .03, padTop = 16, padBot = 18;
    return { x0: b.x - b.w / 2 - padX, x1: b.x + b.w / 2 + padX, y0: b.y - padTop, y1: b.y + b.h + padBot };
  };
  OS.sideHitBoss = function (d, kb, silent, opt) {
    const S = OS.S, G = g(); if (!S) return;
    const b = S.b;
    if (b.st === 'dead' || b.st === 'wait' || b.st === 'intro') return;
    if (S.p.buffT > 0) { d *= 1.25; S.p.buffT = 0; }
    b.hp -= d;
    const o = opt || {}, heavy = !!o.big;
    if (!silent) {
      /* 맞은 지점 — 때린 쪽(플레이어가 있는 쪽) 보스 몸통에 스파크를 터뜨린다 */
      const ix = o.x !== undefined ? o.x : b.x + (S.p.x > b.x ? -1 : 1) * b.w * .22;
      const iy = o.y !== undefined ? o.y : b.h * (.42 + Math.random() * .22);
      b.hitT = heavy ? .19 : .14;
      b.hitAnim = .26;          /* 피격 포즈 4프레임을 마저 보여 준다 */
      b.hitT0 = performance.now();
      OS.sfx(heavy ? 'heavy' : 'bhit');
      OS.shake = Math.max(OS.shake, heavy ? .26 : .15);
      S.lastShake = Math.max(S.lastShake || 0, OS.shake);   /* 검증용 — 이번 판 최대 흔들림 */
      addImpact(S, ix, iy, o.col || '#ffe08a', heavy);
      S.txt.push({ x: ix + rnd(-8, 8), y: iy + 18, s: String(Math.round(d)), col: heavy ? '#fff6c8' : '#ffe08a', life: heavy ? 1.05 : .85, big: heavy, vy: heavy ? 58 : 44 });
      OS.burst(S.parts, ix, iy, o.col || '#d9c2ff', heavy ? 12 : 6, heavy ? 260 : 170);
      S.hpLag = .12; S.hpShake = heavy ? .40 : .26; S.hpFlash = .20;
    } else {
      S.hpLag = Math.max(S.hpLag, .06); S.hpShake = Math.max(S.hpShake, .10);
    }
    if (kb && b.st !== 'charge' && b.st !== 'leap' && b.st !== 'lunge') b.x += kb;
    if (S.final && !b.enraged && b.hp > 0 && b.hp < b.maxhp * .5) {
      /* 분노 진입 — 짧게 포효 자세(enrage)를 보여 준다 */
      b.enraged = 1; b.enrageT = 1.15;
      OS.shake = Math.max(OS.shake, .3); OS.sfx('warn');
    }
    if (b.hp <= 0) {
      b.hp = 0; b.st = 'dead'; S.deadT = 1.7;
      OS.sfx('win'); OS.burst(S.parts, b.x, b.h * .5, '#c9a4ff', 46, 340); OS.shake = .5; OS.flash = .45;
      for (let i = 0; i < 4; i++) addImpact(S, b.x + rnd(-b.w * .3, b.w * .3), b.h * rnd(.3, .8), i % 2 ? '#ffe08a' : HEROES[G.hero].col, true);
      G.bossKills++;
      if (G.bossTimes) G.bossTimes.push(Math.round(S.elapsed * 10) / 10);
      G.log.bossSec = G.bossTimes;
    }
  };
  OS.hurtSide = function (d, src) {
    const S = OS.S; if (!S) return;
    const p = S.p, G = g();
    if (G.p.inv > 0 || p.st === 'dodge' || p.st === 'dead') return;
    if (S.shield > 0) {
      S.shield--; G.p.inv = C.HURT_INV; OS.addTxt(p.x, 210, '막음', '#ffe08a'); OS.sfx('dodge');
      G.p.hurtFx = .34; G.p.hurtMax = .34;
      const lv = G.weapons.cloth || 0, A = G.awakened.cloth;
      const boom = A ? SUBS.cloth.awake.boom : (lv >= 3 ? SUBS.cloth.boom[lv - 1] : 0);
      if (boom) OS.sideHitBoss(boom * OS.might(), 0);
      return;
    }
    const dd = Math.max(1, d * OS.armorMul());
    G.p.hp -= dd; G.p.inv = C.HURT_INV_SIDE; p.hurtT = .25;
    G.p.hurtFx = .5; G.p.hurtMax = .5;      /* 붉은 충격 링 + 테두리 플래시용 타이머 */
    G.dmgTaken += dd;
    G.hitLog.push([src || 'boss', Math.round(dd), Math.round(G.t)]);
    OS.sfx('hurt'); OS.flash = .28; OS.shake = Math.max(OS.shake, .2); OS.vibrate(40);
    S.txt.push({ x: p.x, y: 110, s: '-' + Math.round(dd) + ' ' + (src || '보스'), col: '#ff9a9a', life: .9 });
    /* 소라 나팔: 맞으면 자동 넉백파 */
    if (G.weapons.conch) {
      const t = S.subT.conch || 0;
      if (t <= 0) { S.subT.conch = 2; const b = S.b; if (b.st !== 'charge' && b.st !== 'leap') b.x += (b.x >= p.x ? 1 : -1) * 30; OS.burst(S.parts, p.x, 80, '#ffe6a0', 8, 200); }
    }
    if (G.p.hp <= 0) {
      G.p.hp = 0;
      if (OS.meta.up.revive && !G.reviveUsed) {
        G.reviveUsed = true; G.p.hp = G.p.maxhp * .5; G.p.inv = 1.5;
        S.txt.push({ x: p.x, y: 140, s: '오름의 가호!', col: '#ffe08a', life: 1.2 });
      } else {
        G.deathCause = '보스:' + S.bossName;
        OS.gameOver();
      }
    }
  };

  /* ---------- 보스 패턴 ---------- */
  function pickPattern() {
    const S = OS.S, b = S.b, G = g();
    const avail = S.final ? [0, 1, 2] : [0, 1];
    const hist = b.hist;
    let options = avail.filter(i => !(hist.length >= 2 && hist[hist.length - 1] === i && hist[hist.length - 2] === i));
    if (!options.length) options = avail.slice();
    const i = options[(Math.random() * options.length) | 0];
    b.hist.push(i); if (b.hist.length > 4) b.hist.shift();
    return S.pattern[i];
  }
  function startTele(ptn) {
    const S = OS.S, b = S.b;
    const enr = (S.final && b.hp < b.maxhp * .5) ? 1.25 : 1;
    b.ptn = ptn; b.st = 'tele'; b.t = Math.max(C.BOSS_TELE_MIN, ptn.tele / enr); b.enr = enr;
    b.teleMax = b.t;
    OS.sfx('warn');
  }
  function teleEnd() {
    const S = OS.S, b = S.b, p = S.p, ptn = b.ptn;
    const enr = b.enr || 1, mul = S.final ? 1 : C.BOSS_MID_DMG;
    const dmg = ptn.dmg * C.STAGE[g().stage].bossDmg * C.PRESET[g().preset].dmg * mul;
    b.dmg = dmg;
    b.face = p.x < b.x ? -1 : 1;
    b.hitP = false;
    switch (ptn.k) {
      case 'charge':
        b.st = 'charge'; b.t = ptn.dur; b.vx = b.face * ptn.spd * enr; b.hitP = false;
        break;
      case 'slam':
        b.st = 'leap'; b.t = 0; b.lt = 0; b.sx = b.x; b.tx = clamp(p.x, b.w / 2, S.AW - b.w / 2);
        break;
      case 'orb':
      case 'bubble': {
        const n = ptn.n + (b.enr > 1 ? 2 : 0);
        for (let i = 0; i < n; i++) {
          const tx = p.x + (i - (n - 1) / 2) * 72;
          S.shots.push({ own: 'b', x: b.x, y: b.h * .8, vx: (tx - b.x) / 1.12, vy: 560, r: 13, a: 0, life: 3, dmg: dmg, kind: ptn.k, wet: ptn.wet });
        }
        b.st = 'rec'; b.t = .9 / enr; OS.sfx('fire');
        break;
      }
      case 'tail':
        S.waves.push({ x: b.x + b.face * 40, dir: b.face, spd: ptn.spd, life: 2.2, dmg });
        b.st = 'rec'; b.t = ptn.rec; OS.sfx('slam');
        break;
      case 'mist': {
        const n = ptn.n + (b.enr > 1 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          S.zones.push({ x: b.x + b.face * (70 + i * ptn.gap), y: 0, r: 60, t: ptn.dur + (b.enr > 1 ? 1 : 0), tick: 0, dmg: dmg, k: 'mist' });
        }
        b.st = 'rec'; b.t = ptn.rec || .8;
        break;
      }
      case 'lunge':
        b.st = 'lunge'; b.t = ptn.dist / ptn.spd; b.vx = b.face * ptn.spd; b.lungeD = 0; b.dmg = dmg;
        break;
      case 'claw': {
        const cx = b.x + b.face * 80;
        S.fx.push({ k: 'claw', x: cx, y: 0, t: .3, dur: .3 });
        if (Math.abs(p.x - cx) < 80 && p.y < 60) OS.hurtSide(dmg, '집게');
        OS.shake = Math.max(OS.shake, .25); OS.sfx('slam');
        b.st = 'rec'; b.t = ptn.rec;
        break;
      }
      case 'wave':
        S.waves.push({ k: 'lowwave', x: b.face > 0 ? -20 : S.AW + 20, dir: b.face, spd: ptn.spd, life: 8, dmg, h: 34 });
        b.st = 'rec'; b.t = .6; OS.sfx('whoosh');
        break;
      case 'volcano':
      case 'pillar': {
        const n = ptn.n + (b.enr > 1 ? 2 : 0);
        for (let i = 0; i < n; i++) {
          const x = clamp(p.x + (i - (n - 1) / 2) * ptn.gap, 30, S.AW - 30);
          S.pend.push({ t: .35 + i * .4, k: 'pillar', x, dmg, col: ptn.k === 'volcano' ? '#ff6a2a' : '#5fd3e8' });
          S.zones.push({ k: 'warnpillar', x, y: 0, r: 30, t: .35 + i * .4, col: ptn.k === 'volcano' ? '#ff6a2a' : '#5fd3e8' });
        }
        b.st = 'rec'; b.t = ptn.rec || .6;
        break;
      }
      case 'drop': {
        const n = ptn.n + (b.enr > 1 ? 2 : 0);
        for (let i = 0; i < n; i++) {
          const x = clamp(p.x + rnd(-150, 150), 20, S.AW - 20);
          S.pend.push({ t: .7 + i * .12, k: 'drop', x, dmg, burn: ptn.burn });
          S.zones.push({ k: 'warndrop', x, y: 0, r: 26, t: .7 + i * .12 });
        }
        b.st = 'rec'; b.t = .6; OS.sfx('fire');
        break;
      }
      case 'burst':
        S.waves.push({ k: 'shock', x: b.x - 30, dir: -1, spd: ptn.spd, life: 2.5, age: 0, dmg });
        S.waves.push({ k: 'shock', x: b.x + 30, dir: 1, spd: ptn.spd, life: 2.5, age: 0, dmg });
        b.st = 'rec'; b.t = ptn.rec; OS.shake = Math.max(OS.shake, .3); OS.sfx('slam');
        break;
      case 'whip': {
        S.fx.push({ k: 'whip', x: b.x, y: 0, dir: b.face, t: .25, dur: .25 });
        const inFront = (p.x - b.x) * b.face > 0 && Math.abs(p.x - b.x) < 210;
        if (inFront && p.y < 55) OS.hurtSide(dmg, '물 채찍');
        b.st = 'rec'; b.t = ptn.rec; OS.sfx('swing');
        break;
      }
    }
  }

  /* ---------- 횡스크롤 갱신 ---------- */
  OS.updateSide = function (dt) {
    const S = OS.S, G = g(); if (!S || !G) return;
    const p = S.p, b = S.b;
    S.elapsed += dt;
    G.p.inv -= dt; p.dodgeCD -= dt; p.comboT -= dt; p.buffT -= dt; b.hitT -= dt; b.hitAnim -= dt; b.enrageT -= dt; b.ph += dt; b.stun -= dt; b.slowT -= dt;
    if (G.p.hurtFx > 0) G.p.hurtFx -= dt;
    /* 타격감 연출 타이머 — 충격 링·스킬 컷인·보스 체력바 잔상 */
    if (S.cut) { S.cut.t -= dt; if (S.cut.t <= 0) S.cut = null; }
    for (const im of S.impacts) im.t -= dt;
    S.impacts = S.impacts.filter(im => im.t > 0);
    S.hpShake = Math.max(0, S.hpShake - dt); S.hpFlash = Math.max(0, S.hpFlash - dt);
    S.hpLag = Math.max(0, S.hpLag - dt);
    if (S.hpLag > 0) { if (S.hpGhost < b.hp) S.hpGhost = b.hp; }
    else S.hpGhost += (b.hp - S.hpGhost) * Math.min(1, dt * 7);
    if (S.hpGhost < b.hp) S.hpGhost = b.hp;   /* 피해를 입으면 잔상은 즉시 뒤처진다 */
    if (b.burn > 0) { b.burn -= dt; OS.sideHitBoss(b.burnDps * dt, 0, true); if (b.hp <= 0) return; }
    /* 기술 충전 */
    if (S.charges < S.maxCharges) {
      S.chargeT += dt;
      if (S.chargeT >= C.SKILL_CHARGE_REGEN * OS.cdm()) { S.chargeT = 0; S.charges++; OS.updHudButtons && OS.updHudButtons(); }
    }
    /* 궁극 게이지 */
    if (G.lvl >= C.ULT_MIN_LVL) G.ult = Math.min(100, G.ult + dt * 1.2);
    /* 플레이어 */
    const mv = ((OS.IN.sin.r || OS.IN.keys.ArrowRight || OS.IN.keys.KeyD) ? 1 : 0) - ((OS.IN.sin.l || OS.IN.keys.ArrowLeft || OS.IN.keys.KeyA) ? 1 : 0);
    const spd = 175 * (1 + .05 * (G.pas.spd || 0)) * (G.wetT > 0 ? .85 : 1);
    G.wetT = Math.max(0, (G.wetT || 0) - dt);
    if (p.st === 'dead') { /* nothing */ }
    else if (p.st === 'dodge') {
      p.dodgeT -= dt;
      p.x += p.face * 430 * dt;
      if (Math.random() < .6) S.parts.push({ x: p.x, y: 35 + p.y, vx: 0, vy: 0, life: .2, col: HEROES[G.hero].col, r: 3 });
      /* 지뢰는 회피 1회당 1개만 — 예전에는 이 블록이 매 프레임(약 18프레임) 돌아
         지뢰 18개가 겹쳐 깔렸고, 보스 점프 내려찍기와 만나 순식간에 녹였다. */
      if (G.weapons.mine && !p.mineDropped) {
        p.mineDropped = true;
        S.mines.push({ x: p.x, y: 0, t: 8, dmg: 1.0 * OS.pdmg(), armed: .2 });
      }
      if (p.dodgeT <= 0) p.st = 'idle';
    } else if (p.st === 'hurt') {
      p.hurtT -= dt; p.x += p.vx * dt; p.vx *= .9; if (p.hurtT <= 0) p.st = 'idle';
      if (OS.IN.sq.a) { p.bufA = .2; OS.IN.sq.a = 0; }
      if (OS.IN.sq.k) { p.bufK = .2; OS.IN.sq.k = 0; }
      if (OS.IN.sq.u) { p.bufU = .2; OS.IN.sq.u = 0; }
      if (OS.IN.sq.j) { p.bufJ = .18; OS.IN.sq.j = 0; }
      if (OS.IN.sq.d) { p.bufD = .18; OS.IN.sq.d = 0; }
    } else if (b.st !== 'dead' && b.st !== 'wait') {
      if (p.st !== 'atk' || p.y > 0) { p.x += mv * spd * dt; if (mv) p.face = mv; }
      p.run = mv ? p.run + dt * 10 : 0;
      if ((OS.IN.sq.j || (p.bufJ || 0) > 0) && p.y <= 0) { p.bufJ = 0; p.vy = 640; OS.sfx('jump'); }
      if ((OS.IN.sq.d || (p.bufD || 0) > 0) && p.dodgeCD <= 0) {
        p.bufD = 0;
        if (mv) p.face = mv;
        p.st = 'dodge'; p.dodgeT = .3; p.mineDropped = false;
        const u = G.weapons[HEROES[G.hero].w] || 0;
        p.dodgeCD = u >= 4 ? .55 : .65;
        G.p.inv = Math.max(G.p.inv, u >= 7 ? .75 : .65);
        p.buffT = 1.5;
        OS.sfx('dodge');
        heroDodge(G, p, u);
      } else if ((OS.IN.sq.a || (p.bufA || 0) > 0) && (p.st !== 'atk' || p.atkT < .08)) {
        p.bufA = 0;
        if (!mv) p.face = b.x >= p.x ? 1 : -1;
        p.combo = p.comboT > 0 ? p.combo % 3 + 1 : 1;
        p.st = 'atk'; p.atkT = .3; p.hitDone = false; p.comboT = .6;
        p.atkProj = false;
        OS.sfx(p.combo === 3 ? 'heavy' : 'swing');
        if (p.y > 0) airAttack(G, p);
      }
      p.bufA = Math.max(0, (p.bufA || 0) - dt); p.bufK = Math.max(0, (p.bufK || 0) - dt);
      p.bufU = Math.max(0, (p.bufU || 0) - dt); p.bufJ = Math.max(0, (p.bufJ || 0) - dt); p.bufD = Math.max(0, (p.bufD || 0) - dt);
      if ((OS.IN.sq.k || p.bufK > 0) && S.charges > 0) { p.bufK = 0; OS.IN.sq.k = 0; useSkill(); }
      if ((OS.IN.sq.u || p.bufU > 0) && G.ult >= 100 && G.lvl >= C.ULT_MIN_LVL) { p.bufU = 0; OS.IN.sq.u = 0; useUltSide(); }
    }
    if (p.st === 'atk') {
      p.atkT -= dt;
      /* 판정은 한 프레임만 찍지 않는다 — 창(.04~.26초) 안에서 매 프레임 확인한다.
         돌진·물기로 보스가 빠르게 지나가도 판정이 건너뛰어 "맞았는데 안 맞는" 일이 없다. */
      if (!p.hitDone && p.atkT < .22 && p.atkT > .03) {
        const box = OS.bossHurtBox(b);
        const reach = 96 * (1 + .1 * (G.pas.area || 0));
        const x0 = p.face > 0 ? p.x - 12 : p.x - reach, x1 = p.face > 0 ? p.x + reach : p.x + 12;
        /* 세로 — 지면 공격은 머리(90)보다 조금 더 위(124)까지 닿는다. 점프 중에는 발이
           그 아래로 내려온 순간부터 맞는다. */
        const y0 = p.y - 10, y1 = p.y + 124;
        const inBox = x1 > box.x0 && x0 < box.x1 && y1 > box.y0 && y0 < box.y1;
        if (inBox && b.st !== 'dead') {
          p.hitDone = true;
          const heavy = p.combo === 3;
          const dmg = OS.pdmg() * (heavy ? 1.6 : 1);
          OS.sideHitBoss(dmg, p.face * (heavy ? 18 : 6), false, {
            big: heavy, x: clamp(p.x + p.face * 54, box.x0, box.x1),
            y: clamp(p.y + 62, 0, b.h * .9), col: HEROES[G.hero].col
          });
          if (heavy) {
            const u = G.weapons[HEROES[G.hero].w] || 0;
            const projDmg = OS.pdmg() * .8 * (1 + .10 * (u - 1));
            S.shots.push({ own: 'p', x: p.x + p.face * 30, y: p.y + 50, vx: p.face * 400, vy: 0, r: 34, life: .7, dmg: projDmg, hit: false, kind: G.hero, a: 0, uniq: u, big: true });
            S.projN = (S.projN || 0) + 1;   /* 검기 발사 횟수 (검증용) */
            if (G.weapons.reed) {
              for (let i = 0; i < G.weapons.reed; i++) {
                S.shots.push({ own: 'p', x: p.x + p.face * 20, y: p.y + 50 + i * 6, vx: p.face * 520, vy: (i - (G.weapons.reed - 1) / 2) * 30, r: 8, life: .8, dmg: .3 * OS.pdmg(), hit: false, kind: 'arrow', a: 0 });
              }
            }
          }
        }
      }
      if (p.atkT <= 0) p.st = 'idle';
    }
    p.vy -= 1800 * dt; p.y += p.vy * dt;
    if (p.y <= 0) { p.y = 0; p.vy = 0; }
    p.x = clamp(p.x, 20, S.AW - 20);
    OS.IN.sq.j = OS.IN.sq.a = OS.IN.sq.d = OS.IN.sq.k = OS.IN.sq.u = 0;
    /* 보스 AI */
    updateBoss(dt);
    /* 보스 접촉 */
    if (b.st !== 'dead' && b.st !== 'wait' && b.st !== 'intro' && G.p.inv <= 0 && p.st !== 'dodge') {
      const touching = Math.abs(p.x - b.x) < b.w / 2 + 12 && p.y < b.y + b.h * .6 && p.y + 56 > b.y;
      if (touching) {
        /* 점프 내려찍기(leap)는 체공 중이 아니라 실제로 내려찍는 순간에만 접촉 판정.
           예전에는 점프 시작 순간부터 공중 접촉이 켜져서, 회피로 보스 밑을 지나가다
           억울하게 맞았다(해담님 제보 2026-12-06). */
        const leapContact = b.st !== 'leap' || (b.lt || 0) >= 0.55 || b.y < 80;
        if ((b.st === 'charge' || b.st === 'leap' || b.st === 'lunge') && leapContact) {
          if (!b.hitP) {
            b.hitP = true;
            OS.hurtSide(b.dmg || (b.st === 'charge' ? 16 : b.st === 'lunge' ? 15 : 14), '보스 돌진');
            throwBack(p, b);
          }
        } else if (b.st !== 'stun' && b.st !== 'leap') {
          p.x = b.x + (p.x < b.x ? -1 : 1) * (b.w / 2 + 12);
          p.x = clamp(p.x, 20, S.AW - 20);
        }
      }
    }
    /* 보스 탄 */
    for (const s of S.shots) {
      s.life -= dt; s.a += dt * 8;
      if (s.own === 'p') {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.kind === 'arrow' || s.kind === 'petal') { s.vy *= .98; }
        /* 투사체도 보스 피격 상자(전방·상하 여유)로 판정 — 큰 검기는 넉넉히, 화살은 얇게 */
        const pb = OS.bossHurtBox(b);
        const padY = s.kind === 'arrow' ? 0 : 20;
        if (!s.hit && s.x > pb.x0 - s.r && s.x < pb.x1 + s.r &&
          s.y < pb.y1 + s.r + padY && s.y > pb.y0 - s.r - padY) {
          s.hit = true;
          OS.sideHitBoss(s.dmg, Math.sign(s.vx) * 10, false,
            { big: !!s.big, x: s.x, y: clamp(s.y, 8, b.h + b.y), col: HEROES[G.hero].col });
          if (s.kind === 'arrow') { s.life = Math.min(s.life, .06); }
          if (s.kind === G.hero && s.uniq >= 3) heroFinish(G, s, b);
          s.life = Math.min(s.life, .12);
        }
      } else {
        if (s.kind === 'orb' || s.kind === 'bubble') { s.vy -= 1000 * dt; }
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.y <= 0) {
          s.life = 0; OS.burst(S.parts, s.x, 4, '#7a5aa8', 6, 120);
          if (s.kind === 'bubble') S.zones.push({ k: 'mist', x: s.x, y: 0, r: 40, t: .8, tick: 0, dmg: 2 });
        } else if (G.p.inv <= 0 && p.st !== 'dodge' && OS.hitSide(s.x, s.y, s.r)) {
          s.life = 0; OS.hurtSide(s.dmg, '보스 탄');
          if (s.wet) G.wetT = 2;
        }
      }
    }
    S.shots = S.shots.filter(s => s.life > 0);
    /* 지면 파동 */
    for (const w of S.waves) {
      w.age = (w.age || 0) + dt;
      w.x += w.dir * w.spd * dt; w.life -= dt;
      if (G.p.inv <= 0 && p.st !== 'dodge' && Math.abs(w.x - p.x) < (w.k === 'lowwave' ? 22 : 20) && p.y < (w.k === 'lowwave' ? 34 : 30)) {
        OS.hurtSide(w.dmg, '파동'); w.life = 0;
      }
    }
    S.waves = S.waves.filter(w => w.life > 0 && w.x > -60 && w.x < S.AW + 60);
    /* 지대 */
    for (const z of S.zones) {
      z.t -= dt;
      if (z.k === 'mist' || z.k === 'lava') {
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = .5;
          if (Math.abs(p.x - z.x) < z.r && p.y < 60) OS.hurtSide(z.dmg, '안개');
        }
      } else if (z.k === 'warnpillar' || z.k === 'warndrop') {
        if (z.t <= 0) z.done = true;
      }
    }
    S.zones = S.zones.filter(z => z.t > 0 && !z.done);
    /* 예약 폭발 */
    for (const q of S.pend) {
      q.t -= dt;
      if (q.t <= 0 && !q.done) {
        q.done = true;
        if (q.k === 'pillar') {
          S.fx.push({ k: 'pillar', x: q.x, t: .5, dur: .5, col: q.col });
          if (Math.abs(p.x - q.x) < 34 && p.y < 80) OS.hurtSide(q.dmg, '물기둥');
          OS.shake = Math.max(OS.shake, .2); OS.sfx('slam');
        } else if (q.k === 'drop') {
          S.fx.push({ k: 'drop', x: q.x, t: .4, dur: .4 });
          if (Math.abs(p.x - q.x) < 30 && p.y < 45) OS.hurtSide(q.dmg, '화산탄');
          if (q.burn) S.zones.push({ k: 'lava', x: q.x, y: 0, r: 34, t: 1.5, tick: 0, dmg: q.burn });
          OS.sfx('slam');
        }
      }
    }
    S.pend = S.pend.filter(q => !q.done);
    /* 보조 무기 자동 효과 */
    updateSubsSide(dt);
    /* 지뢰 */
    for (const mn of S.mines) {
      mn.t -= dt; mn.armed -= dt;
      if (mn.armed <= 0 && Math.abs(b.x - mn.x) < b.w / 2 + 20 && b.st !== 'dead' && b.st !== 'wait') {
        mn.t = 0; OS.sideHitBoss(mn.dmg, 0); OS.burst(S.parts, mn.x, 20, '#ffa24a', 14, 220); OS.sfx('slam');
      }
      if (mn.t <= 0) mn.done = true;
    }
    S.mines = S.mines.filter(m => !m.done);
    /* 스킬 이펙트 */
    updateFx(dt);
    /* 연출 */
    for (const q of S.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .94; q.vy *= .94; q.life -= dt; }
    S.parts = S.parts.filter(q => q.life > 0);
    for (const t of S.txt) { t.y -= (t.vy || 36) * dt; t.life -= dt; }
    S.txt = S.txt.filter(t => t.life > 0);
    /* 카메라 */
    const tc = clamp(p.x - OS.W * .38, 0, Math.max(0, S.AW - OS.W));
    S.cam += (tc - S.cam) * Math.min(1, 6 * dt);
    if (b.st === 'dead') { S.deadT -= dt; if (S.deadT <= 0) OS.startTrans(-1); }
  };

  function throwBack(p, b) {
    let dir = p.x < b.x ? -1 : 1;
    const cornered = (dir < 0 && p.x < 90) || (dir > 0 && p.x > OS.S.AW - 90);
    if (cornered) dir = -dir;
    p.st = 'hurt'; p.hurtT = cornered ? .55 : .3; p.vx = dir * (cornered ? 420 : 260); p.vy = cornered ? 560 : 300;
  }

  function updateBoss(dt) {
    const S = OS.S, b = S.b, p = S.p, G = g();
    const enr = (S.final && b.hp < b.maxhp * .5) ? 1.25 : 1;
    b.t -= dt;
    switch (b.st) {
      case 'wait': break;
      case 'intro':
        if (b.t <= 0) { b.st = 'idle'; b.t = .8; }
        break;
      case 'idle':
        b.face = p.x < b.x ? -1 : 1;
        b.x += b.face * 34 * enr * dt;
        if (b.t <= 0) startTele(pickPattern());
        break;
      case 'tele':
        b.face = p.x < b.x ? -1 : 1;
        if (b.ptn && b.ptn.k === 'charge') b.x -= b.face * 26 * dt;
        if (b.t <= 0) teleEnd();
        break;
      case 'charge':
        b.x += b.vx * dt;
        if (Math.random() < .5) S.parts.push({ x: b.x - b.face * 40, y: 10, vx: -b.face * 70, vy: -40, life: .4, col: '#5a4a7a', r: 4 });
        if (b.x < b.w / 2 + 6 || b.x > S.AW - b.w / 2 - 6 || b.t <= 0) {
          b.x = clamp(b.x, b.w / 2 + 6, S.AW - b.w / 2 - 6);
          b.st = 'rec'; b.t = (b.ptn.rec || .9); OS.shake = .3; OS.sfx('slam');
        }
        break;
      case 'leap': {
        b.lt += dt;
        const k = Math.min(1, b.lt / .75);
        b.x = lerp(b.sx, b.tx, k);
        b.y = Math.sin(k * Math.PI) * (b.ptn.height || 210);
        if (k >= 1) {
          b.y = 0;
          if (b.ptn.wave) {
            S.waves.push({ k: 'shock', x: b.x - 50, dir: -1, spd: 300, life: 2.2, age: 0, dmg: b.ptn.wave * C.STAGE[G.stage].bossDmg * C.PRESET[G.preset].dmg * (S.final ? 1 : C.BOSS_MID_DMG) });
            S.waves.push({ k: 'shock', x: b.x + 50, dir: 1, spd: 300, life: 2.2, age: 0, dmg: b.ptn.wave * C.STAGE[G.stage].bossDmg * C.PRESET[G.preset].dmg * (S.final ? 1 : C.BOSS_MID_DMG) });
          }
          OS.shake = .35; OS.sfx('slam');
          b.st = 'rec'; b.t = .8;
        }
        break;
      }
      case 'lunge': {
        b.x += b.vx * dt; b.lungeD = (b.lungeD || 0) + Math.abs(b.vx) * dt;
        if (b.t <= 0) { b.st = 'rec'; b.t = .9; OS.shake = .25; OS.sfx('slam'); }
        break;
      }
      case 'stun':
        if (b.t <= 0) { b.st = 'idle'; b.t = .5; }
        break;
      case 'rec':
        if (b.t <= 0) { b.st = 'idle'; b.t = (b.ptn ? .8 : .6) / enr; }
        break;
      case 'dead': break;
    }
    if (b.st !== 'leap' && b.st !== 'lunge') b.x = clamp(b.x, b.w / 2, S.AW - b.w / 2);
    if (b.stun > 0 && b.st !== 'dead') { b.st = 'stun'; b.t = Math.max(b.t, b.stun); b.stun = 0; }
  }

  /* ---------- 기술/궁극기 ---------- */
  /* 스킬·궁극 컷인 — 화면 암전 + 상단 배너 + 장군 색. 0.2~0.3초만, 조작을 막지 않는다. */
  function startCut(S, name, col, ult) {
    S.cut = { name, col: col || '#ffe08a', t: ult ? .9 : .66, dur: ult ? .9 : .66, ult: !!ult };
  }
  function useSkill() {
    const S = OS.S, G = g(), p = S.p;
    if (S.charges <= 0) return;
    S.charges--; S.chargeT = 0;
    const u = G.weapons[HEROES[G.hero].w] || 1;
    const total = OS.pdmg() * (3 + .4 * u);
    const k = G.hero, b = S.b, hc = HEROES[G.hero].col;
    OS.sfx('ult'); OS.shake = Math.max(OS.shake, .3); OS.flash = Math.max(OS.flash, .10);
    startCut(S, HEROES[G.hero].skill, hc, false);
    /* 발동 순간 — 발밑에서 장군 색 충격이 터지고 보스 쪽에도 큰 스파크 */
    addImpact(S, p.x + p.face * 40, 54, hc, true);
    addImpact(S, b.x, b.h * .52, hc, true);
    OS.burst(S.parts, p.x, 46, hc, 22, 320);
    S.fx.push({ k: 'burst', x: p.x, dir: p.face, t: .5, dur: .5, col: hc, skill: true });
    if (k === 'sara') S.fx.push({ k: 'mistzone', x: p.x + p.face * 100, t: 3, dur: 3, tick: 0, dmg: total / 6, slow: .35, skill: true });
    else if (k === 'saebyeol') S.fx.push({ k: 'orbit', t: 2.5, dur: 2.5, tick: 0, dmg: total / 8, a: 0, skill: true });
    else if (k === 'songak') S.fx.push({ k: 'roll', x: p.x, dir: p.face, t: 2, dur: 2, tick: 0, dmg: total / 4, hitCd: 0, skill: true });
    else if (k === 'biyang') S.fx.push({ k: 'vortex', x: b.x, t: 2.5, dur: 2.5, tick: 0, dmg: total / 8, skill: true });
    /* chain 은 t 를 dur 만큼 줘야 4연타가 모두 들어간다(예전 t=.25 → 1타만) */
    else { S.fx.push({ k: 'chain', t: 1, dur: 1, hits: 0, dmg: total / 4, skill: true }); S.fx.push({ k: 'chainVis', t: .6, dur: .6, skill: true }); }
  }
  function useUltSide() {
    const S = OS.S, G = g(), p = S.p, b = S.b;
    if (G.ult < 100 || G.lvl < C.ULT_MIN_LVL) return;
    G.ult = 0;
    const k = G.hero, pd = OS.pdmg();
    OS.sfx('ult'); OS.flash = .4; OS.shake = Math.max(OS.shake, .5);
    startCut(S, HEROES[G.hero].ult, HEROES[G.hero].col, true);
    addImpact(S, b.x, b.h * .55, HEROES[G.hero].col, true);
    addImpact(S, p.x, 60, '#ffe08a', true);
    S.fx.push({ k: 'burst', x: p.x, dir: p.face, t: .8, dur: .8, col: HEROES[G.hero].col, ult: true });
    if (k === 'sara') S.fx.push({ k: 'mistzone', x: b.x, t: 5, dur: 5, tick: 0, dmg: .5 * pd, slow: .4, big: true });
    else if (k === 'saebyeol') S.fx.push({ k: 'waves', t: 1.6, dur: 1.6, n: 0, dmg: 1.2 * pd });
    else if (k === 'songak') { S.fx.push({ k: 'dash', t: .5, dur: .5, dmg: 3 * pd }); G.p.inv = Math.max(G.p.inv, .5); }
    else if (k === 'biyang') S.fx.push({ k: 'pullvortex', x: b.x, t: 3, dur: 3, tick: 0, dmg: .6 * pd });
    else { S.fx.push({ k: 'chain', t: 1.5, dur: 1.5, hits: 0, dmg: .7 * pd, n: 6, ult: true }); S.fx.push({ k: 'chainVis', t: .8, dur: .8, ult: true }); }
  }
  function heroDodge(G, p, u) {
    const S = OS.S, b = S.b;
    if (u >= 3) {
      if (G.hero === 'sara') S.zones.push({ k: 'mist', x: p.x, y: 0, r: 50, t: 1.5, tick: 0, dmg: .2 * OS.pdmg() });
      else if (G.hero === 'saebyeol') { if (Math.abs(b.x - p.x) < 120) { b.burn = 3; b.burnDps = .3 * OS.pdmg(); } }
      else if (G.hero === 'songak') { if (Math.abs(b.x - p.x) < 110) b.x += p.face * 24; }
      else if (G.hero === 'biyang') p.x += p.face * 40;
      else if (G.hero === 'muljang') OS.sideHitBoss(.5 * OS.pdmg(), 0);
    }
  }
  function heroFinish(G, s, b) {
    const pd = OS.pdmg();
    if (G.hero === 'sara') { OS.S.zones.push({ k: 'mist', x: s.x, y: 0, r: 60, t: 2, tick: 0, dmg: .25 * pd }); b.slowT = 2; b.slowRate = .2; }
    else if (G.hero === 'saebyeol') { b.burn = 3; b.burnDps = .25 * pd; }
    else if (G.hero === 'songak') { if (b.st !== 'charge' && b.st !== 'leap' && b.st !== 'lunge') { b.stun = .4; } }
    else if (G.hero === 'biyang') { b.x += (OS.S.p.x > b.x ? 1 : -1) * 40; OS.sideHitBoss(.5 * pd, 0); }
    else if (G.hero === 'muljang') { for (let i = 0; i < 3; i++) setTimeout(() => { if (OS.S) OS.sideHitBoss(.4 * pd, 0); }, 120 * (i + 1)); }
  }
  function airAttack(G, p) {
    const S = OS.S, b = S.b;
    const keys = ['harp', 'stone'].filter(k => G.weapons[k]);
    for (const k of keys) {
      const t = S.subT['air' + k] || 0;
      if (t > 0) continue;
      S.subT['air' + k] = k === 'harp' ? 3 : 2;
      if (k === 'harp') { S.fx.push({ k: 'spear', t: .45, dur: .45, dmg: 1.2 * OS.pdmg(), x: p.x, y: 0, tx: b.x }); OS.sfx('swing'); }
      else { S.fx.push({ k: 'stone', t: .45, dur: .45, dmg: .9 * OS.pdmg(), x: p.x, y: 0, tx: b.x, ty: 55 }); OS.sfx('rock'); }
    }
  }
  function updateSubsSide(dt) {
    const S = OS.S, G = g();
    for (const k in S.subT) if (S.subT[k] > 0) S.subT[k] -= dt;
    if (G.weapons.boom) {
      S.subT.boom = (S.subT.boom === undefined ? 4 : S.subT.boom) - dt;
      if (S.subT.boom <= 0) { S.subT.boom = 4; S.fx.push({ k: 'boomerang', t: .5, dur: .5, dmg: .4 * OS.pdmg(), hit: false, hit2: false }); }
    }
    if (G.weapons.thun) {
      S.subT.thun = (S.subT.thun === undefined ? 6 : S.subT.thun) - dt;
      if (S.subT.thun <= 0) { S.subT.thun = 6; S.fx.push({ k: 'thun', t: .45, dur: .45, dmg: .8 * OS.pdmg() }); }
    }
  }
  function updateFx(dt) {
    const S = OS.S, b = S.b, p = S.p, G = g();
    if (!S.fx) return;
    for (const f of S.fx) {
      f.t -= dt;
      if (f.t < 0) continue;
      if (f.k === 'mistzone') {
        f.tick -= dt;
        if (f.tick <= 0) { f.tick = .5; OS.sideHitBoss(f.dmg, 0); if (b.st !== 'charge') b.slowT = .6; b.slowRate = f.slow || .3; }
      } else if (f.k === 'orbit') {
        f.a += dt * 7; f.tick -= dt;
        if (f.tick <= 0) { f.tick = .3; if (Math.abs(b.x - p.x) < b.w / 2 + 70) OS.sideHitBoss(f.dmg, 0); }
      } else if (f.k === 'roll') {
        f.x += f.dir * 300 * dt; f.hitCd -= dt;
        if (f.hitCd <= 0 && Math.abs(b.x - f.x) < b.w / 2 + 22) { f.hitCd = .5; OS.sideHitBoss(f.dmg, 0); if (b.st !== 'charge' && b.st !== 'leap') b.stun = .3; }
      } else if (f.k === 'vortex' || f.k === 'pullvortex') {
        f.tick -= dt;
        if (f.tick <= 0) { f.tick = .3; OS.sideHitBoss(f.dmg, 0); }
        if (b.st !== 'charge' && b.st !== 'leap' && b.st !== 'lunge') b.x += (f.x - b.x) * Math.min(1, dt * .4) * 0;
      } else if (f.k === 'chain') {
        f.tick -= dt;
        if (f.tick <= 0 && (f.hits || 0) < (f.n || 4)) { f.tick = .25; f.hits = (f.hits || 0) + 1; OS.sideHitBoss(f.dmg, 0); OS.sfx('chain'); }
      } else if (f.k === 'waves') {
        f.tick -= dt;
        if (f.tick <= 0 && (f.n || 0) < 3) { f.tick = .5; f.n = (f.n || 0) + 1; OS.sideHitBoss(f.dmg, 0); OS.burst(S.parts, b.x, 60, '#ffb060', 12, 240); }
      } else if (f.k === 'dash') {
        if (!f.done) { f.done = true; p.x = clamp(b.x - (b.x > p.x ? 60 : -60), 30, S.AW - 30); OS.sideHitBoss(f.dmg, 0); if (b.st !== 'charge') b.stun = .8; OS.shake = .35; }
      } else if (f.k === 'spear' || f.k === 'stone') {
        if (!f.done) { f.done = true; if (Math.abs(b.x - p.x) < 220) OS.sideHitBoss(f.dmg, 0); OS.burst(S.parts, b.x, 70, '#cfe8ff', 10, 200); }
      } else if (f.k === 'boomerang') {
        if (!f.hit) { f.hit = true; OS.sideHitBoss(f.dmg, 0); }
        if (f.t < .25 && !f.hit2) { f.hit2 = true; OS.sideHitBoss(f.dmg, 0); }
      } else if (f.k === 'thun') {
        if (!f.done) { f.done = true; OS.sideHitBoss(f.dmg, 0); S.fx.push({ k: 'bolt', t: .5, dur: .5 }); OS.sfx('heavy'); }
      }
    }
    S.fx = S.fx.filter(f => f.t > 0);
  }
})();
