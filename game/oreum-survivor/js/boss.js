'use strict';
/* =====================================================================
   오름 서바이버 — 보스전 v1.5 (SPARK-JOB-009 정밀 수정본)
   필드 → 2.5D 전환 → 횡스크롤 1대1
   - 단일 상수 OS.BOSS_CFG: 사거리(137px + 전진 12px = 유효 149px)·참격 호·히트스톱·흔들림·플래시 통합 관리
   - 그림 실루엣 유도형 보스 피격 상자 OS.bossHurtBox(b) / OS.bossSpriteBox(b) / OS.bossContactHalf(b)
   - 플레이어 눈사람 2원 보정(겹침 10px, y 0~118 구멍 0, 가로 원 반경 교차 OS.hitSideBand)
   - 보스 공격 도형 단일화 OS.bossAttackRect (판정·예고 100% 일치)
   - 히트스톱(3/5/8f, 렌더 지속·i-frame 정지·입력버퍼 보존)·흔들림(8.5/14.1/20px 상한)·플래시(3/5f)·진동·카메라 펀치
   - 사운드(OS.sfx) 호출명 유지(SPARK-JOB-008 충돌 방지)
   - 검증 훅 window.__bossQA
   ===================================================================== */
(function () {
  const C = window.OSD.CFG, STAGES = window.OSD.STAGES, HEROES = window.OSD.HEROES, SUBS = window.OSD.SUBS;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

  const g = () => OS.G;

  /* ---------- v1.5 보스전 단일 수치 상수 (판정·그리기·타격감 공용) ---------- */
  const BOSS_CFG = OS.BOSS_CFG = {
    /* 사거리: REACH(137) + STEP_FWD(12) = 유효 전진 사거리 149px
       (150+12+103=265px가 되어 T1 245~255px/260px 빗나감 기준을 넘기므로
        전진 12px를 포함한 유효 사거리를 149~150px로 맞춤 → 중간 보스 1타 252px, 3타 255px, 260px 빗나감) */
    REACH: 137,
    STEP_FWD: 12,
    ARC_MUL: 0.96,        /* 1·2타 참격 호 반경 = reach * 0.96 (끝 차이 5.5px <= 6px) */
    ARC_HEAVY_MUL: 1.02,  /* 3타 참격 호 반경 = reach * 1.02 */
    HEAVY_REACH_MUL: 1.02,
    ATK_Y_TOP: 150,       /* 세로 공격 상단 (점프 시 보스 머리 상단 -10px 커버) */
    /* 히트스톱 (60fps 프레임 수) */
    HITSTOP_LIGHT: 3,     /* 50ms */
    HITSTOP_HEAVY: 5,     /* 83ms */
    HITSTOP_ULT: 8,       /* 133ms */
    /* 화면 흔들림 (px = OS.shake * SHAKE_MUL, 상한 20px) */
    SHAKE_MUL: 16,
    SHAKE_CAP_PX: 20,
    SHAKE_LIGHT: 0.53,    /* 8.48px (목표 8~9px) */
    SHAKE_HEAVY: 0.88,    /* 14.08px (목표 13~15px) */
    SHAKE_ULT: 1.25,      /* 20.0px (목표 20px, 상한 20px) */
    SHAKE_DECAY_EXTRA: 3.5, /* engine 기본 1.0/s + 3.5/s = 4.5/s → 지속 0.12~0.20초 */
    /* 보스 피격 백색 플래시 (프레임 수) */
    FLASH_LIGHT_FR: 3,
    FLASH_HEAVY_FR: 5,
    /* 충격 링·스파크 */
    IMPACT_R_LIGHT: 26,
    IMPACT_R_HEAVY: 38,
    IMPACT_SPARKS_LIGHT: 9,
    IMPACT_SPARKS_HEAVY: 14,
    IMPACT_DUR_LIGHT: 0.18,
    IMPACT_DUR_HEAVY: 0.20,
    /* 카메라 펀치 */
    CAM_PUNCH_LIGHT: 1.5,
    CAM_PUNCH_HEAVY: 2.0,
    CAM_PUNCH_DUR: 0.08
  };

  OS.hitStop = OS.hitStop || 0;

  /* 현재 플레이어 공격 사거리 계산 (판정·참격 호 공용) */
  OS.bossAttackReach = function (heavy) {
    const G = g();
    const areaMul = 1 + 0.1 * ((G && G.pas && G.pas.area) || 0);
    return BOSS_CFG.REACH * areaMul * (heavy ? BOSS_CFG.HEAVY_REACH_MUL : 1);
  };

  /* 보스 스프라이트 배율(vis) · 그림 실루엣 상자 · 실제 피격 상자 (10조합 자동 유도) */
  OS.bossVis = function (b) {
    const gy = OS.GY || 540;
    const isFinal = !!(b && (b.final !== undefined ? b.final : (OS.S && OS.S.final)));
    return Math.min(1.0, (gy * 0.95) / 257) * (isFinal ? 1 : 0.82);
  };

  /* 알파 채널 실측 기반 실루엣 상자 (384×320, axis=192, feet=292 → 앞면 132, 뒷면 111, 높이 266) */
  OS.bossSpriteBox = function (b) {
    const vis = OS.bossVis(b);
    const front = 132 * vis;
    const back = 111 * vis;
    const h = 266 * vis;
    const dir = (b && b.face) || -1;
    const left = dir <= 0 ? front : back;
    const right = dir <= 0 ? back : front;
    return { x0: b.x - left, x1: b.x + right, y0: b.y, y1: b.y + h, w: left + right, h, vis, front, back };
  };

  /* 보스 실제 피격 상자 — 그림 실루엣 좌우 끝 -6px 이내, 머리 여백 ≤ 24px (중간 4.9px / 최종 6.0px) */
  OS.bossHurtBox = function (b) {
    const sp = OS.bossSpriteBox(b);
    const vis = sp.vis;
    const insetF = 6 * vis;     /* 앞면 실루엣 안쪽 4.9~6.0px (±6px 이내) */
    const insetB = 4 * vis;     /* 뒷면 실루엣 안쪽 3.3~4.0px */
    const dir = (b && b.face) || -1;
    const leftIn = dir <= 0 ? insetF : insetB;
    const rightIn = dir <= 0 ? insetB : insetF;
    const topMargin = 6 * vis;  /* 머리 여백 4.9~6.0px (≤ 24px, 그림 상단 -10px 적중) */
    const padBot = 8;           /* 지면 하단 여유 */
    return {
      x0: sp.x0 + leftIn,
      x1: sp.x1 - rightIn,
      y0: sp.y0 - padBot,
      y1: sp.y1 - topMargin
    };
  };

  /* 접촉 밀치기 반폭 — 새 피격 상자에 맞춰 재계산 (항상 피격 상자 안쪽 → 밀치기 상태 100% 적중) */
  OS.bossContactHalf = function (b) {
    const hb = OS.bossHurtBox(b);
    return Math.round((hb.x1 - hb.x0) * 0.44);
  };

  /* 보스 공격 도형 단일 정의 — 판정과 예고(sideDanger)가 동일 좌표 사용 */
  OS.bossAttackRect = function (kind, x, dir, extraR) {
    const d = dir || 1;
    switch (kind) {
      case 'claw':    return { x0: x - 72, x1: x + 72, h: 60 };
      case 'whip':    return d > 0 ? { x0: x, x1: x + 204, h: 55 } : { x0: x - 204, x1: x, h: 55 };
      case 'pillar':  return { x0: x - 34, x1: x + 34, h: 80, r: 34 };
      case 'drop':    return { x0: x - 30, x1: x + 30, h: 45, r: 30 };
      case 'shock':   return { x0: x - 24, x1: x + 24, h: 30, r: 24 };
      case 'lowwave': return { x0: x - 26, x1: x + 26, h: 34, r: 26 };
      case 'mist':
      case 'lava': {
        const r = extraR || 60;
        return { x0: x - r, x1: x + r, h: 60, r };
      }
      default: return { x0: x - 30, x1: x + 30, h: 50, r: 30 };
    }
  };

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
    if (dir === 1) { OS.setupSide(); if (OS.G) OS.G.bullets = []; }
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
          const lv = G.pas.luck || 0;
          const mul = 1 + .15 * lv;
          let cnt = 1;
          const r = Math.random();
          if (r < .10 * mul) cnt = 5; else if (r < .10 * mul + .40 * mul) cnt = 3;
          OS.dropChest(G.p.x + 64, G.p.y + 40, cnt, true);
          G.p.hp = Math.min(G.p.maxhp, G.p.hp + G.p.maxhp * .15);
        }
        OS.S = null; OS.TR = null; OS.hitStop = 0;
      }
      OS.clearInput();
      OS.updHudButtons && OS.updHudButtons();
    }
  };

  /* ---------- 보스전 세팅 ---------- */
  OS.pdmg = () => (9 + g().lvl * 1.3) * OS.might();

  /* =====================================================================
     눈사람식 2원 피격 판정 (v1.5 보정 — 해담님 설계 유지)
     머리 원 : 지면 +90, 반경 28 → 세로 62~118px (정수리 그림높이 113 + 4px 이상 커버)
     몸통 원 : 지면 +36, 반경 36 → 세로 0~72px (발밑 0px부터 커버)
     겹침 구간: 62~72px (10px ≥ 8px) → y 0~118 전 구간 구멍 0
     가로 판정: OS.hitSideBand 로 원 반경을 실제 교차 판정에 반영 (점프 회피 p.y 조건 그대로 유지)
     ===================================================================== */
  const SIDE_HIT = [
    { dy: 90, r: 28 }, /* 머리 */
    { dy: 36, r: 36 }  /* 몸통 */
  ];
  OS.SIDE_HIT = SIDE_HIT;

  /* 원(x, y, r) vs 플레이어 2원 교차 */
  OS.hitSide = function (x, y, r) {
    const S = OS.S; if (!S) return false;
    const p = S.p;
    for (let i = 0; i < SIDE_HIT.length; i++) {
      const c = SIDE_HIT[i], rr = c.r + r;
      if (dist2(x, y, p.x, p.y + c.dy) <= rr * rr) return true;
    }
    return false;
  };

  /* 지면 공격 도형 [x0..x1, 0..maxPy] vs 플레이어 2원 교차 (점프 회피 p.y < maxPy 조건 유지) */
  OS.hitSideBand = function (x0, x1, maxPy) {
    const S = OS.S; if (!S) return false;
    const p = S.p;
    if (p.y >= maxPy) return false;
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    for (let i = 0; i < SIDE_HIT.length; i++) {
      const c = SIDE_HIT[i];
      const cx = clamp(p.x, lo, hi);
      const cy = clamp(p.y + c.dy, 0, maxPy);
      if (dist2(p.x, p.y + c.dy, cx, cy) <= c.r * c.r) return true;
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
    OS.hitStop = 0;
    const sumW = Object.keys(G.weapons).reduce((a, k) => a + (G.weapons[k] || 0), 0);
    const charges = Math.min(3, 1 + Math.floor(sumW / 8));
    const vis = Math.min(1.0, ((OS.GY || 540) * 0.95) / 257) * (final ? 1 : 0.82);
    const bw2 = Math.round((132 + 111) * vis);
    const bh2 = Math.round(266 * vis);
    OS.S = {
      AW, final, cam: 0, camPunch: 0, camPunchT: 0,
      parts: [], txt: [], shots: [], waves: [], zones: [], fx: [], pend: [], mines: [],
      impacts: [], cut: null, hpGhost: hp, hpLag: 0, hpShake: 0, hpFlash: 0, hpWhiteFr: 0, projN: 0,
      elapsed: 0, deadT: 0, subT: {}, charges, chargeT: 0, maxCharges: 3,
      intro: .9,
      lastFeel: { hitStopFrames: 0, shakePx: 0, flashFrames: 0, hpShakePx: 0, impactR: 0, impactSparks: 0 },
      lastAtkBox: null,
      p: { x: OS.W * .3, y: 0, vx: 0, vy: 0, face: 1, st: 'idle', atkT: 0, combo: 0, comboT: 0, dodgeT: 0, dodgeCD: 0, hurtT: 0, hitDone: true, run: 0, buffT: 0, atkProj: false },
      b: {
        x: OS.W * .78, y: 0, vx: 0, vy: 0, face: -1, st: 'wait', t: 1.2, hp, maxhp: hp,
        final, w: bw2, h: bh2, hitT: 0, flashFr: 0, hitAnim: 0, hitT0: 0, enraged: 0, enrageT: 0, ph: 0, ptn: null, hist: [],
        burn: 0, burnDps: 0, slowT: 0, slowRate: 0, stun: 0, side: 1
      },
      bossName: final ? st.final : st.mid,
      pattern: st.patterns,
      shield: G.shield
    };
    G.bossTries++;
  };

  /* ---------- 타격감 헬퍼 ---------- */
  function addShake(val) {
    const cap = BOSS_CFG.SHAKE_CAP_PX / BOSS_CFG.SHAKE_MUL;
    OS.shake = Math.min(cap, Math.max(OS.shake || 0, val));
  }

  function addImpact(S, x, y, col, big) {
    if (!S.impacts) S.impacts = [];
    const dur = big ? BOSS_CFG.IMPACT_DUR_HEAVY : BOSS_CFG.IMPACT_DUR_LIGHT;
    const r = big ? BOSS_CFG.IMPACT_R_HEAVY : BOSS_CFG.IMPACT_R_LIGHT;
    const sparks = big ? BOSS_CFG.IMPACT_SPARKS_HEAVY : BOSS_CFG.IMPACT_SPARKS_LIGHT;
    S.impacts.push({ x, y, t: dur, dur, r, sparks, col: col || '#ffe08a', big: !!big, a: rnd(0, TAU) });
    if (S.impacts.length > 28) S.impacts.shift();
  }
  OS.addImpact = addImpact;

  OS.sideHitBoss = function (d, kb, silent, opt) {
    const S = OS.S, G = g(); if (!S) return;
    const b = S.b;
    if (b.st === 'dead' || b.st === 'wait' || b.st === 'intro') return;
    if (S.p.buffT > 0) { d *= 1.25; S.p.buffT = 0; }
    b.hp -= d;
    const o = opt || {}, heavy = !!o.big, ult = !!o.ult;
    if (!silent) {
      const hb = OS.bossHurtBox(b);
      const ix = o.x !== undefined ? o.x : b.x + (S.p.x > b.x ? -1 : 1) * (hb.x1 - hb.x0) * .22;
      const iy = o.y !== undefined ? o.y : (hb.y1 - hb.y0) * (.42 + Math.random() * .22);
      const flashFr = ult ? BOSS_CFG.FLASH_HEAVY_FR : (heavy ? BOSS_CFG.FLASH_HEAVY_FR : BOSS_CFG.FLASH_LIGHT_FR);
      const hitStopFr = ult ? BOSS_CFG.HITSTOP_ULT : (heavy ? BOSS_CFG.HITSTOP_HEAVY : BOSS_CFG.HITSTOP_LIGHT);
      const shakeVal = ult ? BOSS_CFG.SHAKE_ULT : (heavy ? BOSS_CFG.SHAKE_HEAVY : BOSS_CFG.SHAKE_LIGHT);
      b.flashFr = Math.max(b.flashFr || 0, flashFr);
      b.hitT = flashFr / 60;
      b.hitAnim = .26;
      b.hitT0 = performance.now();
      OS.hitStop = Math.max(OS.hitStop || 0, hitStopFr);
      /* 사운드 호출명 유지 (SPARK-JOB-008 연동) */
      OS.sfx(heavy ? 'heavy' : 'bhit');
      addShake(shakeVal);
      S.lastShake = Math.max(S.lastShake || 0, OS.shake);
      /* 카메라 펀치 (1.5~2px, 0.08초) */
      S.camPunch = (S.p.face || 1) * (heavy ? BOSS_CFG.CAM_PUNCH_HEAVY : BOSS_CFG.CAM_PUNCH_LIGHT);
      S.camPunchT = BOSS_CFG.CAM_PUNCH_DUR;
      /* 진동 (설정 vib 존중) */
      OS.vibrate && OS.vibrate(heavy || ult ? 25 : 12);
      addImpact(S, ix, iy, o.col || '#ffe08a', heavy || ult);
      /* 피해 숫자 (3타/강타 1.35배 스케일 + 치명 색) */
      S.txt.push({
        x: ix + rnd(-8, 8), y: iy + 18,
        s: String(Math.round(d)),
        col: heavy || ult ? '#fff06a' : '#ffe08a',
        life: heavy ? 1.05 : .85,
        big: heavy || ult,
        scale: heavy || ult ? 1.35 : 1.0,
        vy: heavy ? 58 : 44
      });
      OS.burst(S.parts, ix, iy, o.col || '#d9c2ff', heavy ? 14 : 9, heavy ? 280 : 190);
      S.hpLag = .12;
      S.hpShake = heavy || ult ? .50 : .38; /* render에서 ×16 → 6.1~8.0px */
      S.hpFlash = .20;
      if (heavy || ult) S.hpWhiteFr = 1;
      S.lastFeel = {
        hitStopFrames: hitStopFr,
        shakePx: Math.round(Math.min(BOSS_CFG.SHAKE_CAP_PX, OS.shake * BOSS_CFG.SHAKE_MUL) * 10) / 10,
        flashFrames: flashFr,
        hpShakePx: Math.round(S.hpShake * 16 * 10) / 10,
        impactR: heavy || ult ? BOSS_CFG.IMPACT_R_HEAVY : BOSS_CFG.IMPACT_R_LIGHT,
        impactSparks: heavy || ult ? BOSS_CFG.IMPACT_SPARKS_HEAVY : BOSS_CFG.IMPACT_SPARKS_LIGHT
      };
    } else {
      S.hpLag = Math.max(S.hpLag, .06); S.hpShake = Math.max(S.hpShake, .10);
    }
    if (kb && b.st !== 'charge' && b.st !== 'leap' && b.st !== 'lunge') b.x += kb;
    if (S.final && !b.enraged && b.hp > 0 && b.hp < b.maxhp * .5) {
      b.enraged = 1; b.enrageT = 1.15;
      addShake(.55); OS.sfx('warn');
    }
    if (b.hp <= 0) {
      b.hp = 0; b.st = 'dead'; S.deadT = 1.7;
      OS.hitStop = Math.max(OS.hitStop || 0, BOSS_CFG.HITSTOP_ULT);
      OS.sfx('win'); OS.burst(S.parts, b.x, b.h * .5, '#c9a4ff', 46, 340); addShake(BOSS_CFG.SHAKE_ULT); OS.flash = .45;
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
    G.p.hurtFx = .5; G.p.hurtMax = .5;
    G.dmgTaken += dd;
    G.hitLog.push([src || 'boss', Math.round(dd), Math.round(G.t)]);
    OS.sfx('hurt'); OS.flash = .28; addShake(.45); OS.vibrate(40);
    S.txt.push({ x: p.x, y: 110, s: '-' + Math.round(dd) + ' ' + (src || '보스'), col: '#ff9a9a', life: .9 });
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
    const S = OS.S, b = S.b;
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
      case 'slam': {
        const half = OS.bossContactHalf(b);
        b.st = 'leap'; b.t = 0; b.lt = 0; b.sx = b.x; b.tx = clamp(p.x, half, S.AW - half);
        break;
      }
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
        const rect = OS.bossAttackRect('claw', cx, b.face);
        S.fx.push({ k: 'claw', x: cx, y: 0, x0: rect.x0, x1: rect.x1, h: rect.h, t: .3, dur: .3 });
        if (OS.hitSideBand(rect.x0, rect.x1, rect.h)) OS.hurtSide(dmg, '집게');
        addShake(.40); OS.sfx('slam');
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
        const r = OS.bossAttackRect('pillar', 0).r;
        for (let i = 0; i < n; i++) {
          const x = clamp(p.x + (i - (n - 1) / 2) * ptn.gap, 30, S.AW - 30);
          S.pend.push({ t: .35 + i * .4, k: 'pillar', x, dmg, col: ptn.k === 'volcano' ? '#ff6a2a' : '#5fd3e8' });
          S.zones.push({ k: 'warnpillar', x, y: 0, r, t: .35 + i * .4, col: ptn.k === 'volcano' ? '#ff6a2a' : '#5fd3e8' });
        }
        b.st = 'rec'; b.t = ptn.rec || .6;
        break;
      }
      case 'drop': {
        const n = ptn.n + (b.enr > 1 ? 2 : 0);
        const r = OS.bossAttackRect('drop', 0).r;
        for (let i = 0; i < n; i++) {
          const x = clamp(p.x + rnd(-150, 150), 20, S.AW - 20);
          S.pend.push({ t: .7 + i * .12, k: 'drop', x, dmg, burn: ptn.burn });
          S.zones.push({ k: 'warndrop', x, y: 0, r, t: .7 + i * .12 });
        }
        b.st = 'rec'; b.t = .6; OS.sfx('fire');
        break;
      }
      case 'burst':
        S.waves.push({ k: 'shock', x: b.x - 30, dir: -1, spd: ptn.spd, life: 2.5, age: 0, dmg });
        S.waves.push({ k: 'shock', x: b.x + 30, dir: 1, spd: ptn.spd, life: 2.5, age: 0, dmg });
        b.st = 'rec'; b.t = ptn.rec; addShake(.45); OS.sfx('slam');
        break;
      case 'whip': {
        const rect = OS.bossAttackRect('whip', b.x, b.face);
        S.fx.push({ k: 'whip', x: b.x, y: 0, dir: b.face, x0: rect.x0, x1: rect.x1, h: rect.h, t: .25, dur: .25 });
        if (OS.hitSideBand(rect.x0, rect.x1, rect.h)) OS.hurtSide(dmg, '물 채찍');
        b.st = 'rec'; b.t = ptn.rec; OS.sfx('swing');
        break;
      }
    }
  }

  /* ---------- 횡스크롤 갱신 ---------- */
  OS.updateSide = function (dt) {
    const S = OS.S, G = g(); if (!S || !G) return;
    const p = S.p, b = S.b;

    /* 히트스톱 — 플레이어·보스·이펙트·i-frame 정지, 입력 버퍼만 보존, 렌더는 계속 */
    if (OS.hitStop > 0) {
      if (OS.IN.sq.a) { p.bufA = .22; OS.IN.sq.a = 0; }
      if (OS.IN.sq.k) { p.bufK = .22; OS.IN.sq.k = 0; }
      if (OS.IN.sq.u) { p.bufU = .22; OS.IN.sq.u = 0; }
      if (OS.IN.sq.j) { p.bufJ = .20; OS.IN.sq.j = 0; }
      if (OS.IN.sq.d) { p.bufD = .20; OS.IN.sq.d = 0; }
      OS.hitStop--;
      return;
    }

    S.elapsed += dt;
    /* 흔들림 감쇠 (0.12~0.20초 내 깔끔히 종료) */
    if (OS.shake > 0) OS.shake = Math.max(0, OS.shake - dt * BOSS_CFG.SHAKE_DECAY_EXTRA);
    /* 카메라 펀치 감쇠 */
    if (S.camPunchT > 0) { S.camPunchT = Math.max(0, S.camPunchT - dt); if (S.camPunchT <= 0) S.camPunch = 0; }
    /* 보스 백색 플래시 프레임 감소 */
    if (b.flashFr > 0) b.flashFr--;
    if (S.hpWhiteFr > 0) S.hpWhiteFr--;

    G.p.inv -= dt; p.dodgeCD -= dt; p.comboT -= dt; p.buffT -= dt; b.hitT -= dt; b.hitAnim -= dt; b.enrageT -= dt; b.ph += dt; b.stun -= dt; b.slowT -= dt;
    if (G.p.hurtFx > 0) G.p.hurtFx -= dt;
    if (S.cut) { S.cut.t -= dt; if (S.cut.t <= 0) S.cut = null; }
    for (const im of S.impacts) im.t -= dt;
    S.impacts = S.impacts.filter(im => im.t > 0);
    S.hpShake = Math.max(0, S.hpShake - dt * 2.2); S.hpFlash = Math.max(0, S.hpFlash - dt);
    S.hpLag = Math.max(0, S.hpLag - dt);
    if (S.hpLag > 0) { if (S.hpGhost < b.hp) S.hpGhost = b.hp; }
    else S.hpGhost += (b.hp - S.hpGhost) * Math.min(1, dt * 7);
    if (S.hpGhost < b.hp) S.hpGhost = b.hp;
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
        /* 공격 발동 순간 앞으로 12px 내디디기 (판정 전 1회, 지상 공격) */
        if (p.y <= 0) p.x = clamp(p.x + p.face * BOSS_CFG.STEP_FWD, 20, S.AW - 20);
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
      const heavy = p.combo === 3;
      const reach = OS.bossAttackReach(heavy);
      const x0 = p.face > 0 ? p.x - 12 : p.x - reach, x1 = p.face > 0 ? p.x + reach : p.x + 12;
      const y0 = p.y - 10, y1 = p.y + BOSS_CFG.ATK_Y_TOP;
      S.lastAtkBox = { x0, x1, y0, y1, active: (!p.hitDone && p.atkT < .22 && p.atkT > .03) };
      if (!p.hitDone && p.atkT < .22 && p.atkT > .03) {
        const box = OS.bossHurtBox(b);
        const inBox = x1 > box.x0 && x0 < box.x1 && y1 > box.y0 && y0 < box.y1;
        if (inBox && b.st !== 'dead') {
          p.hitDone = true;
          const dmg = OS.pdmg() * (heavy ? 1.6 : 1);
          OS.sideHitBoss(dmg, p.face * (heavy ? 18 : 6), false, {
            big: heavy,
            x: clamp(p.x + p.face * (reach * .55), box.x0, box.x1),
            y: clamp(p.y + 68, Math.max(10, box.y0), box.y1 - 8),
            col: HEROES[G.hero].col
          });
          if (heavy) {
            const u = G.weapons[HEROES[G.hero].w] || 0;
            const projDmg = OS.pdmg() * .8 * (1 + .10 * (u - 1));
            S.shots.push({ own: 'p', x: p.x + p.face * Math.round(reach * .35), y: p.y + 52, vx: p.face * 420, vy: 0, r: 36, life: .75, dmg: projDmg, hit: false, kind: G.hero, a: 0, uniq: u, big: true });
            S.projN = (S.projN || 0) + 1;
            if (G.weapons.reed) {
              for (let i = 0; i < G.weapons.reed; i++) {
                S.shots.push({ own: 'p', x: p.x + p.face * 24, y: p.y + 50 + i * 6, vx: p.face * 520, vy: (i - (G.weapons.reed - 1) / 2) * 30, r: 8, life: .8, dmg: .3 * OS.pdmg(), hit: false, kind: 'arrow', a: 0 });
              }
            }
          }
        }
      }
      if (p.atkT <= 0) { p.st = 'idle'; S.lastAtkBox = null; }
    } else {
      S.lastAtkBox = null;
    }
    p.vy -= 1800 * dt; p.y += p.vy * dt;
    if (p.y <= 0) { p.y = 0; p.vy = 0; }
    p.x = clamp(p.x, 20, S.AW - 20);
    OS.IN.sq.j = OS.IN.sq.a = OS.IN.sq.d = OS.IN.sq.k = OS.IN.sq.u = 0;
    /* 보스 AI */
    updateBoss(dt);
    /* 보스 접촉 (새 피격 상자 기반 밀치기 반폭 사용) */
    if (b.st !== 'dead' && b.st !== 'wait' && b.st !== 'intro' && G.p.inv <= 0 && p.st !== 'dodge') {
      const cr = OS.bossContactHalf(b);
      const hb = OS.bossHurtBox(b);
      const contactH = (hb.y1 - hb.y0) * .6;
      const touching = Math.abs(p.x - b.x) < cr && p.y < b.y + contactH && p.y + 72 > b.y;
      if (touching) {
        const leapContact = b.st !== 'leap' || (b.lt || 0) >= 0.55 || b.y < 80;
        if ((b.st === 'charge' || b.st === 'leap' || b.st === 'lunge') && leapContact) {
          if (!b.hitP) {
            b.hitP = true;
            OS.hurtSide(b.dmg || (b.st === 'charge' ? 16 : b.st === 'lunge' ? 15 : 14), '보스 돌진');
            throwBack(p, b);
          }
        } else if (b.st !== 'stun' && b.st !== 'leap') {
          p.x = b.x + (p.x < b.x ? -1 : 1) * cr;
          p.x = clamp(p.x, 20, S.AW - 20);
        }
      }
    }
    /* 보스 탄 / 플레이어 투사체 */
    for (const s of S.shots) {
      s.life -= dt; s.a += dt * 8;
      if (s.own === 'p') {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.kind === 'arrow' || s.kind === 'petal') { s.vy *= .98; }
        const pb = OS.bossHurtBox(b);
        const padY = s.kind === 'arrow' ? 0 : 20;
        if (!s.hit && s.x > pb.x0 - s.r && s.x < pb.x1 + s.r &&
            s.y < pb.y1 + s.r + padY && s.y > pb.y0 - s.r - padY) {
          s.hit = true;
          OS.sideHitBoss(s.dmg, Math.sign(s.vx) * 10, false,
            { big: !!s.big, x: s.x, y: clamp(s.y, 8, pb.y1), col: HEROES[G.hero].col });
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
    /* 지면 파동 (원 반경 교차 + 점프 회피 유지) */
    for (const w of S.waves) {
      w.age = (w.age || 0) + dt;
      w.x += w.dir * w.spd * dt; w.life -= dt;
      const rect = OS.bossAttackRect(w.k === 'lowwave' ? 'lowwave' : 'shock', w.x, w.dir);
      if (G.p.inv <= 0 && p.st !== 'dodge' && OS.hitSideBand(rect.x0, rect.x1, rect.h)) {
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
          const rect = OS.bossAttackRect(z.k, z.x, 1, z.r);
          if (OS.hitSideBand(rect.x0, rect.x1, rect.h)) OS.hurtSide(z.dmg, '안개');
        }
      } else if (z.k === 'warnpillar' || z.k === 'warndrop') {
        if (z.t <= 0) z.done = true;
      }
    }
    S.zones = S.zones.filter(z => z.t > 0 && !z.done);
    /* 예약 폭발 (물기둥·화산탄) */
    for (const q of S.pend) {
      q.t -= dt;
      if (q.t <= 0 && !q.done) {
        q.done = true;
        if (q.k === 'pillar') {
          const rect = OS.bossAttackRect('pillar', q.x);
          S.fx.push({ k: 'pillar', x: q.x, r: rect.r, t: .5, dur: .5, col: q.col });
          if (OS.hitSideBand(rect.x0, rect.x1, rect.h)) OS.hurtSide(q.dmg, '물기둥');
          addShake(.35); OS.sfx('slam');
        } else if (q.k === 'drop') {
          const rect = OS.bossAttackRect('drop', q.x);
          S.fx.push({ k: 'drop', x: q.x, r: rect.r, t: .4, dur: .4 });
          if (OS.hitSideBand(rect.x0, rect.x1, rect.h)) OS.hurtSide(q.dmg, '화산탄');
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
      const hb = OS.bossHurtBox(b);
      if (mn.armed <= 0 && mn.x > hb.x0 - 20 && mn.x < hb.x1 + 20 && b.st !== 'dead' && b.st !== 'wait') {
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
    const half = OS.bossContactHalf(b);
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
        if (b.x < half + 6 || b.x > S.AW - half - 6 || b.t <= 0) {
          b.x = clamp(b.x, half + 6, S.AW - half - 6);
          b.st = 'rec'; b.t = (b.ptn.rec || .9); addShake(.45); OS.sfx('slam');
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
          addShake(.55); OS.sfx('slam');
          b.st = 'rec'; b.t = .8;
        }
        break;
      }
      case 'lunge': {
        b.x += b.vx * dt; b.lungeD = (b.lungeD || 0) + Math.abs(b.vx) * dt;
        if (b.t <= 0) { b.st = 'rec'; b.t = .9; addShake(.40); OS.sfx('slam'); }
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
    if (b.st !== 'leap' && b.st !== 'lunge') b.x = clamp(b.x, half, S.AW - half);
    if (b.stun > 0 && b.st !== 'dead') { b.st = 'stun'; b.t = Math.max(b.t, b.stun); b.stun = 0; }
  }

  /* ---------- 기술/궁극기 ---------- */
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
    OS.sfx('ult'); addShake(BOSS_CFG.SHAKE_HEAVY); OS.flash = Math.max(OS.flash, .10);
    OS.hitStop = Math.max(OS.hitStop || 0, BOSS_CFG.HITSTOP_HEAVY);
    OS.vibrate && OS.vibrate(25);
    startCut(S, HEROES[G.hero].skill, hc, false);
    addImpact(S, p.x + p.face * 40, 54, hc, true);
    addImpact(S, b.x, b.h * .52, hc, true);
    OS.burst(S.parts, p.x, 46, hc, 22, 320);
    S.fx.push({ k: 'burst', x: p.x, dir: p.face, t: .5, dur: .5, col: hc, skill: true });
    if (k === 'sara') S.fx.push({ k: 'mistzone', x: p.x + p.face * 100, t: 3, dur: 3, tick: 0, dmg: total / 6, slow: .35, skill: true });
    else if (k === 'saebyeol') S.fx.push({ k: 'orbit', t: 2.5, dur: 2.5, tick: 0, dmg: total / 8, a: 0, skill: true });
    else if (k === 'songak') S.fx.push({ k: 'roll', x: p.x, dir: p.face, t: 2, dur: 2, tick: 0, dmg: total / 4, hitCd: 0, skill: true });
    else if (k === 'biyang') S.fx.push({ k: 'vortex', x: b.x, t: 2.5, dur: 2.5, tick: 0, dmg: total / 8, skill: true });
    else { S.fx.push({ k: 'chain', t: 1, dur: 1, hits: 0, dmg: total / 4, skill: true }); S.fx.push({ k: 'chainVis', t: .6, dur: .6, skill: true }); }
  }
  function useUltSide() {
    const S = OS.S, G = g(), p = S.p, b = S.b;
    if (G.ult < 100 || G.lvl < C.ULT_MIN_LVL) return;
    G.ult = 0;
    const k = G.hero, pd = OS.pdmg();
    OS.sfx('ult'); OS.flash = .4; addShake(BOSS_CFG.SHAKE_ULT);
    OS.hitStop = Math.max(OS.hitStop || 0, BOSS_CFG.HITSTOP_ULT);
    OS.vibrate && OS.vibrate(25);
    startCut(S, HEROES[G.hero].ult, HEROES[G.hero].col, true);
    addImpact(S, b.x, b.h * .55, HEROES[G.hero].col, true);
    addImpact(S, p.x, 60, '#ffe08a', true);
    S.fx.push({ k: 'burst', x: p.x, dir: p.face, t: .8, dur: .8, col: HEROES[G.hero].col, ult: true });
    if (k === 'sara') S.fx.push({ k: 'mistzone', x: b.x, t: 5, dur: 5, tick: 0, dmg: .5 * pd, slow: .4, big: true, ult: true });
    else if (k === 'saebyeol') S.fx.push({ k: 'waves', t: 1.6, dur: 1.6, n: 0, dmg: 1.2 * pd, ult: true });
    else if (k === 'songak') { S.fx.push({ k: 'dash', t: .5, dur: .5, dmg: 3 * pd, ult: true }); G.p.inv = Math.max(G.p.inv, .5); }
    else if (k === 'biyang') S.fx.push({ k: 'pullvortex', x: b.x, t: 3, dur: 3, tick: 0, dmg: .6 * pd, ult: true });
    else { S.fx.push({ k: 'chain', t: 1.5, dur: 1.5, hits: 0, dmg: .7 * pd, n: 6, ult: true }); S.fx.push({ k: 'chainVis', t: .8, dur: .8, ult: true }); }
  }
  function heroDodge(G, p, u) {
    const S = OS.S, b = S.b;
    if (u >= 3) {
      if (G.hero === 'sara') S.zones.push({ k: 'mist', x: p.x, y: 0, r: 50, t: 1.5, tick: 0, dmg: .2 * OS.pdmg() });
      else if (G.hero === 'saebyeol') { if (Math.abs(b.x - p.x) < 150) { b.burn = 3; b.burnDps = .3 * OS.pdmg(); } }
      else if (G.hero === 'songak') { if (Math.abs(b.x - p.x) < 140) b.x += p.face * 24; }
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
    const S = OS.S, b = S.b, p = S.p;
    if (!S.fx) return;
    const hb = OS.bossHurtBox(b);
    for (const f of S.fx) {
      f.t -= dt;
      if (f.t < 0) continue;
      if (f.k === 'mistzone') {
        f.tick -= dt;
        if (f.tick <= 0) { f.tick = .5; OS.sideHitBoss(f.dmg, 0, false, { big: !!f.big, ult: !!f.ult }); if (b.st !== 'charge') b.slowT = .6; b.slowRate = f.slow || .3; }
      } else if (f.k === 'orbit') {
        f.a += dt * 7; f.tick -= dt;
        if (f.tick <= 0) { f.tick = .3; if (Math.abs(b.x - p.x) < (hb.x1 - hb.x0) * .5 + 75) OS.sideHitBoss(f.dmg, 0, false, { big: !!f.skill }); }
      } else if (f.k === 'roll') {
        f.x += f.dir * 300 * dt; f.hitCd -= dt;
        if (f.hitCd <= 0 && f.x > hb.x0 - 24 && f.x < hb.x1 + 24) { f.hitCd = .5; OS.sideHitBoss(f.dmg, 0, false, { big: !!f.skill }); if (b.st !== 'charge' && b.st !== 'leap') b.stun = .3; }
      } else if (f.k === 'vortex' || f.k === 'pullvortex') {
        f.tick -= dt;
        if (f.tick <= 0) { f.tick = .3; OS.sideHitBoss(f.dmg, 0, false, { big: true, ult: !!f.ult }); }
      } else if (f.k === 'chain') {
        f.tick -= dt;
        if (f.tick <= 0 && (f.hits || 0) < (f.n || 4)) { f.tick = .25; f.hits = (f.hits || 0) + 1; OS.sideHitBoss(f.dmg, 0, false, { big: true, ult: !!f.ult }); OS.sfx('chain'); }
      } else if (f.k === 'waves') {
        f.tick -= dt;
        if (f.tick <= 0 && (f.n || 0) < 3) { f.tick = .5; f.n = (f.n || 0) + 1; OS.sideHitBoss(f.dmg, 0, false, { big: true, ult: !!f.ult }); OS.burst(S.parts, b.x, 60, '#ffb060', 12, 240); }
      } else if (f.k === 'dash') {
        if (!f.done) { f.done = true; p.x = clamp(b.x - (b.x > p.x ? 80 : -80), 30, S.AW - 30); OS.sideHitBoss(f.dmg, 0, false, { big: true, ult: !!f.ult }); if (b.st !== 'charge') b.stun = .8; addShake(BOSS_CFG.SHAKE_ULT); }
      } else if (f.k === 'spear' || f.k === 'stone') {
        if (!f.done) { f.done = true; if (Math.abs(b.x - p.x) < 255) OS.sideHitBoss(f.dmg, 0); OS.burst(S.parts, b.x, 70, '#cfe8ff', 10, 200); }
      } else if (f.k === 'boomerang') {
        if (!f.hit) { f.hit = true; OS.sideHitBoss(f.dmg, 0); }
        if (f.t < .25 && !f.hit2) { f.hit2 = true; OS.sideHitBoss(f.dmg, 0); }
      } else if (f.k === 'thun') {
        if (!f.done) { f.done = true; OS.sideHitBoss(f.dmg, 0, false, { big: true }); S.fx.push({ k: 'bolt', t: .5, dur: .5 }); OS.sfx('heavy'); }
      }
    }
    S.fx = S.fx.filter(f => f.t > 0);
  }

  /* ---------- 검증 훅 window.__bossQA ---------- */
  window.__bossQA = {
    state() {
      const S = OS.S;
      if (!S) return { mode: OS.mode, px: 0, bx: 0, bw: 0, bh: 0, reach: OS.bossAttackReach(false), gy: OS.GY, aw: 0 };
      return {
        mode: OS.mode, px: Math.round(S.p.x * 10) / 10, bx: Math.round(S.b.x * 10) / 10,
        bw: S.b.w, bh: S.b.h, reach: OS.bossAttackReach(false), gy: OS.GY, aw: S.AW
      };
    },
    hurtBox() {
      const S = OS.S; if (!S) return null;
      return OS.bossHurtBox(S.b);
    },
    spriteBox() {
      const S = OS.S; if (!S) return null;
      return OS.bossSpriteBox(S.b);
    },
    attackAt(dist, combo) {
      const S = OS.S; if (!S) return { hit: false, dmg: 0, frame: -1 };
      const p = S.p, b = S.b;
      const saved = { px: p.x, py: p.y, pvx: p.vx, pvy: p.vy, pst: p.st, patkT: p.atkT, pcombo: p.combo, pcomboT: p.comboT, phit: p.hitDone, bx: b.x, by: b.y, bhp: b.hp, bst: b.st, bt: b.t, hs: OS.hitStop };
      b.st = 'idle'; b.t = 99; b.face = -1;
      b.x = clamp(Math.max(S.AW * .68, dist + 40), 140, S.AW - 140);
      b.y = 0;
      p.x = b.x - dist; p.y = 0; p.vx = 0; p.vy = 0; p.face = 1;
      p.st = 'idle'; p.atkT = 0; p.hitDone = true;
      p.combo = ((combo || 1) - 1 + 3) % 3;
      p.comboT = combo && combo > 1 ? 0.5 : 0;
      OS.hitStop = 0;
      const hp0 = b.hp;
      OS.IN.sq.a = 1;
      let hitFrame = -1;
      for (let f = 1; f <= 20; f++) {
        OS.updateSide(1 / 60);
        if (b.hp < hp0 && hitFrame < 0) { hitFrame = f; break; }
      }
      const dmg = Math.round((hp0 - b.hp) * 10) / 10;
      const hit = dmg > 0;
      p.x = saved.px; p.y = saved.py; p.vx = saved.pvx; p.vy = saved.pvy; p.st = saved.pst; p.atkT = saved.patkT;
      p.combo = saved.pcombo; p.comboT = saved.pcomboT; p.hitDone = saved.phit;
      b.x = saved.bx; b.y = saved.by; b.hp = saved.bhp; b.st = saved.bst; b.t = saved.bt; OS.hitStop = saved.hs;
      return { hit, dmg, frame: hitFrame };
    },
    sweep(from, to, step, combo) {
      const f0 = from === undefined ? 60 : from;
      const t0 = to === undefined ? 280 : to;
      const st = step || 1;
      const results = [];
      let maxHit = -1, firstMiss = -1;
      for (let d = f0; d <= t0; d += st) {
        const r = this.attackAt(d, combo || 1);
        results.push({ dist: d, hit: r.hit, frame: r.frame });
        if (r.hit) maxHit = d;
        else if (maxHit >= 0 && firstMiss < 0) firstMiss = d;
      }
      return { maxHitDist: maxHit, firstMissDist: firstMiss, results };
    },
    feel() {
      const S = OS.S;
      return S && S.lastFeel ? Object.assign({}, S.lastFeel) : { hitStopFrames: 0, shakePx: 0, flashFrames: 0 };
    },
    setDebug(on) {
      OS.dbgHit = !!on;
      return OS.dbgHit;
    }
  };
})();
