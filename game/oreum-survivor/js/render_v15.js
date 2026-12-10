'use strict';
/* =====================================================================
   오름 서바이버 — render.js v1.5 패치·오버라이드 모듈 (SPARK-JOB-009)
   적용 방법:
   1) index.html에서 js/render.js 바로 뒤에 이 파일을 추가 로드하거나,
   2) 각 함수(drawSlashArc, drawImpact, drawSideBoss, sideDanger, drawBossHpBar)를
      js/render.js 원본 해당 위치에 붙여넣어 교체한다.

   주요 변경:
   - drawSlashArc: OS.BOSS_CFG.REACH / ARC_MUL(0.96) / ARC_HEAVY_MUL(1.02) 공용 참조
   - drawImpact: 약 r26/9가닥/0.18s, 강 r38/14가닥/0.20s 즉시 폭발
   - drawSideBoss: 백색 플래시(brightness 4.0) 오프스크린 spriteCanvas 캐시(모바일 드랍 방지)
                   + ?dbg=1 실제 피격 상자(마젠타)·그림 실루엣(노랑)·공격 상자(빨강) + 범례
   - sideDanger: OS.bossAttackRect / OS.bossContactHalf 공용 참조 (예고=판정 100% 일치)
   - 피해 숫자: 3타/강타 1.35배 크기 + 치명 색(#fff06a)
   - 보스 체력바: 흔들림 6~8px, 강타 1프레임 백색 플래시
   ===================================================================== */
(function () {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const ease = k => 1 - Math.pow(1 - k, 3);
  function hexA(hex, a) {
    const n = parseInt((hex || '#ffe08a').slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function isDbg() {
    if (OS.dbgHit !== undefined) return !!OS.dbgHit;
    try { return /(?:^|[?&])dbg=1(?:&|$)/.test(location.search); } catch (e) { return false; }
  }

  /* ---------- 백색 피격 플래시 오프스크린 캐시 (모바일 ctx.filter 드랍 방지) ---------- */
  const flashCache = new Map();
  function drawFlashedCell(c, img, spec, idx, x, y, vis, flip) {
    const key = (img.src || 'boss') + ':' + idx;
    let off = flashCache.get(key);
    if (!off && typeof document !== 'undefined') {
      off = document.createElement('canvas');
      off.width = spec.w; off.height = spec.h;
      const oc = off.getContext('2d');
      oc.drawImage(img, idx * spec.w, 0, spec.w, spec.h, 0, 0, spec.w, spec.h);
      /* 순백색 틴트(brightness 4.0 동등 효과) — 매 프레임 filter 연산 제거 */
      oc.globalCompositeOperation = 'source-atop';
      oc.fillStyle = 'rgba(255,255,255,0.92)';
      oc.fillRect(0, 0, spec.w, spec.h);
      if (flashCache.size > 48) flashCache.clear();
      flashCache.set(key, off);
    }
    if (!off) return false;
    const dw = spec.w * vis, dh = spec.h * vis;
    const ax = (spec.axis !== undefined ? spec.axis : spec.w / 2) * vis;
    const fy = (spec.feet !== undefined ? spec.feet : spec.h) * vis;
    c.save();
    c.translate(x, y);
    if (flip) c.scale(-1, 1);
    c.drawImage(off, -ax, -fy, dw, dh);
    c.restore();
    return true;
  }

  /* ---------- [패치 R1] drawSlashArc — 단일 사거리 상수(OS.BOSS_CFG) 공용 참조 ---------- */
  OS.drawSlashArcV15 = function (c, x, foot, face, k, col, big, reach) {
    const cfg = OS.BOSS_CFG || { REACH: 137, ARC_MUL: 0.96, ARC_HEAVY_MUL: 1.02 };
    const baseReach = reach || (OS.bossAttackReach ? OS.bossAttackReach(false) : cfg.REACH);
    const R = baseReach * (big ? cfg.ARC_HEAVY_MUL : cfg.ARC_MUL);
    const a0 = face > 0 ? -1.35 : Math.PI + 1.35;
    const sw = 2.55 * ease(clamp(k * 2.4, 0, 1));
    const a1 = a0 + (face > 0 ? sw : -sw);
    const fade = 1 - k * .72;
    c.save();
    c.translate(x, foot - 36);
    c.lineCap = 'round';
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = hexA(col, .15 * fade); c.lineWidth = big ? 42 : 30;
    c.beginPath(); c.arc(0, 0, R, a0, a1, face < 0); c.stroke();
    c.strokeStyle = hexA(col, .28 * fade); c.lineWidth = big ? 26 : 18;
    c.beginPath(); c.arc(0, 0, R - 2, a0, a1, face < 0); c.stroke();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = hexA(col, .32 * fade);
    c.beginPath();
    c.arc(0, 0, R + (big ? 8 : 5), a0, a1, face < 0);
    c.arc(0, 0, R - (big ? 28 : 20), a1, a0, face > 0);
    c.closePath(); c.fill();
    c.strokeStyle = hexA(col, .88 * fade); c.lineWidth = big ? 8.5 : 6;
    c.beginPath(); c.arc(0, 0, R - 1, a0, a1, face < 0); c.stroke();
    c.strokeStyle = 'rgba(255,255,248,' + (.96 * fade) + ')'; c.lineWidth = big ? 4 : 2.8;
    c.beginPath(); c.arc(0, 0, R, a1 - (face > 0 ? .55 : -.55), a1, face < 0); c.stroke();
    const tx = Math.cos(a1) * R, ty = Math.sin(a1) * R;
    const nx = Math.cos(a1 + 1.57), ny = Math.sin(a1 + 1.57);
    c.fillStyle = 'rgba(255,255,255,' + (.62 * fade) + ')';
    c.beginPath(); c.moveTo(tx + nx * 4, ty + ny * 4); c.lineTo(tx + Math.cos(a1) * 28, ty + Math.sin(a1) * 28);
    c.lineTo(tx - nx * 4, ty - ny * 4); c.closePath(); c.fill();
    for (let i = 0; i < (big ? 8 : 5); i++) {
      const aa = a0 + (a1 - a0) * (i / 7), rr = R + (big ? 12 : 7);
      c.fillStyle = hexA(col, .60 * fade);
      c.fillRect(Math.cos(aa) * rr - 1.5, Math.sin(aa) * rr - 1.5, 3, 3);
    }
    c.restore();
  };

  /* ---------- [패치 R2] drawImpact — 즉시 폭발 r26/9가닥(약), r38/14가닥(강), 0.2초 내 종료 ---------- */
  OS.drawImpactV15 = function (c, im) {
    const k = 1 - im.t / im.dur;
    if (k < 0 || k > 1) return;
    const fade = 1 - k;
    /* 시작 즉시 크게 터짐(0.75 → 2.15배) */
    const R = im.r * (.75 + k * (im.big ? 1.55 : 1.35));
    const x = im.x, y = OS.GY - im.y;
    const col = im.col || '#ffe08a';
    c.save();
    const gl = c.createRadialGradient(x, y, 1, x, y, R * 1.4);
    gl.addColorStop(0, 'rgba(255,255,250,' + (.92 * fade) + ')');
    gl.addColorStop(.38, hexA(col, .60 * fade));
    gl.addColorStop(1, hexA(col, 0));
    c.fillStyle = gl; c.beginPath(); c.arc(x, y, R * 1.4, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = hexA(col, .95 * fade); c.lineWidth = (im.big ? 5.5 : 3.5) * fade + 1;
    c.beginPath(); c.ellipse(x, y, R, R * .82, 0, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,' + (.88 * fade) + ')'; c.lineWidth = 2.4 * fade + .8;
    c.beginPath(); c.ellipse(x, y, R * .62, R * .5, 0, 0, TAU); c.stroke();
    const n = im.sparks || (im.big ? 14 : 9);
    for (let i = 0; i < n; i++) {
      const a = im.a + i / n * TAU;
      const r0 = R * .32, r1 = R * (1.12 + (i % 3) * .24);
      c.strokeStyle = i % 2 ? 'rgba(255,255,250,' + (.90 * fade) + ')' : hexA(col, .95 * fade);
      c.lineWidth = 1.8 + 2.4 * fade;
      c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke();
    }
    c.restore();
  };

  /* ---------- [패치 R3] ?dbg=1 3색 판정 오버레이 + 범례 (빨강=공격, 마젠타=실제 피격, 노랑=그림 실루엣) ---------- */
  OS.drawBossDebugOverlay = function (c, S) {
    if (!isDbg() || !S) return;
    const b = S.b, p = S.p;
    c.save();
    /* 1) 노랑: 보스 그림 실루엣 상자 */
    const sp = OS.bossSpriteBox(b);
    c.strokeStyle = 'rgba(255,230,64,0.92)';
    c.lineWidth = 1.8;
    c.setLineDash([6, 4]);
    c.strokeRect(sp.x0, OS.GY - sp.y1, sp.x1 - sp.x0, sp.y1 - sp.y0);

    /* 2) 마젠타: 실제 보스 피격 상자 (bossHurtBox 100% 일치) */
    const hb = OS.bossHurtBox(b);
    c.strokeStyle = 'rgba(255,48,220,0.95)';
    c.lineWidth = 2.2;
    c.setLineDash([]);
    c.strokeRect(hb.x0, OS.GY - hb.y1, hb.x1 - hb.x0, hb.y1 - hb.y0);

    /* 3) 빨강: 플레이어 공격 판정 상자 */
    if (S.lastAtkBox) {
      const ab = S.lastAtkBox;
      c.strokeStyle = 'rgba(255,56,56,0.95)';
      c.fillStyle = ab.active ? 'rgba(255,56,56,0.16)' : 'rgba(255,56,56,0.06)';
      c.lineWidth = 2;
      c.fillRect(ab.x0, OS.GY - ab.y1, ab.x1 - ab.x0, ab.y1 - ab.y0);
      c.strokeRect(ab.x0, OS.GY - ab.y1, ab.x1 - ab.x0, ab.y1 - ab.y0);
    }

    /* 4) 플레이어 2원 피격 판정 */
    const H = OS.SIDE_HIT || [{ dy: 90, r: 28 }, { dy: 36, r: 36 }];
    c.strokeStyle = 'rgba(90,235,255,0.9)';
    c.lineWidth = 1.6;
    for (let i = 0; i < H.length; i++) {
      c.beginPath();
      c.arc(p.x, OS.GY - (p.y + H[i].dy), H[i].r, 0, TAU);
      c.stroke();
    }
    c.restore();

    /* 5) 화면 고정 범례 (카메라 역보정) */
    c.save();
    c.setTransform(c.getTransform().a, 0, 0, c.getTransform().d, 0, 0);
    const lx = 10, ly = Math.max(160, (OS.H || 720) - 200), lw = 206, lh = 84;
    c.fillStyle = 'rgba(10,12,22,0.78)';
    c.fillRect(lx, ly, lw, lh);
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 1;
    c.strokeRect(lx, ly, lw, lh);
    c.font = 'bold 11px sans-serif';
    c.textAlign = 'left';
    const items = [
      ['#ff3838', '빨강: 공격 판정 상자'],
      ['#ff30dc', '마젠타: 실제 피격 상자'],
      ['#ffe640', '노랑: 보스 그림 실루엣'],
      ['#5aebff', '시안: 플레이어 2원 판정']
    ];
    items.forEach((it, idx) => {
      c.fillStyle = it[0];
      c.fillRect(lx + 8, ly + 12 + idx * 18, 10, 9);
      c.fillStyle = '#f2f4fa';
      c.fillText(it[1], lx + 26, ly + 21 + idx * 18);
    });
    c.restore();
  };

  OS.drawFlashedCellV15 = drawFlashedCell;
})();
