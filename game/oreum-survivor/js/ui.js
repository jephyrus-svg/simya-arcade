'use strict';
/* =====================================================================
   오름 서바이버 — UI · 입력 · 메타 · 진행 루프
   ===================================================================== */
(function () {
  const D = window.OSD, C = D.CFG, HEROES = D.HEROES, UNIQ = D.UNIQ, SUBS = D.SUBS,
    PASC = D.PASC, STAGES = D.STAGES, META_UP = D.META_UP, META_COST_MUL = D.META_COST_MUL, ADS = D.ADS;
  const SPR = window.OSS;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const fmt = t => { t = Math.max(0, Math.floor(t)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  /* 다국어 — URL ?lang= > localStorage(simya-arcade-lang) > 브라우저 언어 > ko */
  const I18N = window.OSI18N;
  const T = (k, v, d) => I18N.t(k, v, d);
  /* 시작 화면 버전 표기 — 게임을 고칠 때마다 이 숫자를 올린다
     (v1.4: 보스전 5개 버튼을 한 손 아치로 정돈 · 양손 키보드 세트(J/K/L/U/I, Z/X/C/V/F)와 버튼 단축키 라벨) */
  OS.VER = '1.5';
  const ov = document.getElementById('ov');
  const pad = document.getElementById('padzone');
  const sc = document.getElementById('sc');
  const bPause = document.getElementById('bPause');
  const bUlt = document.getElementById('bUlt');
  const ultPct = document.getElementById('ultPct');
  const ultTxt = document.getElementById('ultTxt');
  const uPct = document.getElementById('uPct');
  const kChg = document.getElementById('kChg');
  const sL = document.getElementById('sL'), sR = document.getElementById('sR');
  const sJ = document.getElementById('sJ'), sD = document.getElementById('sD'), sA = document.getElementById('sA');
  const sK = document.getElementById('sK'), sU = document.getElementById('sU');
  const qs = new URLSearchParams(location.search);
  const TEST = qs.get('test') === '1';
  OS.TEST = TEST;

  /* ---------- 화면 ---------- */
  function hideOv() { ov.className = 'hide'; ov.innerHTML = ''; }
  function showOv(html, dim) {
    ov.className = dim || 'dim'; ov.innerHTML = html;
    const sel = ov.querySelector('[data-lang]');
    if (sel) sel.addEventListener('change', e => {
      e.preventDefault();
      I18N.setLang(e.target.value);
      OS.ensureAudio(); OS.sfx('click');
      applyStatic();
      if (OS._rerender) OS._rerender();
    });
  }
  /* 언어 전환 — 화면 밖(HTML 버튼·문서 제목·<html lang>)까지 한 번에 맞춘다 */
  function applyStatic() {
    try { document.documentElement.lang = I18N.lang; } catch (e) { }
    document.title = T('doc.title', null, '탐라 500장군 · 오름 서바이버');
    bPause.setAttribute('aria-label', T('hud.pause', null, '일시정지'));
    const first = (el, k) => {
      if (!el) return;
      const lb = el.querySelector('.lb');
      if (lb) { lb.textContent = T(k); return; }
      if (el.firstChild && el.firstChild.nodeType === 3) el.firstChild.nodeValue = T(k);
    };
    first(sJ, 'hud.jump'); first(sD, 'hud.dodge'); first(sA, 'hud.attack'); first(sK, 'hud.skill'); first(sU, 'hud.ultBtn');
    sJ.setAttribute('aria-label', T('hud.jump', null, '점프') + ' (I / X, Space)');
    sD.setAttribute('aria-label', T('hud.dodge', null, '회피') + ' (L / C, Shift)');
    sA.setAttribute('aria-label', T('hud.attack', null, '공격') + ' (J / Z)');
    sK.setAttribute('aria-label', T('hud.skill', null, '기술') + ' (K / V)');
    sU.setAttribute('aria-label', T('hud.ultBtn', null, '궁극기') + ' (U / F)');
    sL.setAttribute('aria-label', T('hud.left', null, '왼쪽'));
    sR.setAttribute('aria-label', T('hud.right', null, '오른쪽'));
    lastHud = '';
  }
  OS.applyStatic = applyStatic;
  function on(sel, fn) { const e = ov.querySelector(sel); if (e) e.addEventListener('click', ev => { ev.preventDefault(); OS.ensureAudio(); OS.sfx('click'); fn(ev); }); }
  function shapeSvg(shape, col, size) {
    const s = {
      circle: '<circle cx="22" cy="22" r="15"/>', tri: '<polygon points="22,5 39,36 5,36"/>',
      square: '<rect x="8" y="8" width="28" height="28" rx="3"/>', diamond: '<polygon points="22,4 40,22 22,40 4,22"/>',
      hex: '<polygon points="22,5 37,13.5 37,30.5 22,39 7,30.5 7,13.5"/>',
      star: '<polygon points="22,4 27,17 40,17 29,25 33,39 22,31 11,39 15,25 4,17 17,17"/>'
    }[shape] || '';
    return `<svg width="${size || 42}" height="${size || 42}" viewBox="0 0 44 44" fill="${col}" stroke="#fff" stroke-width="2.5">${s}</svg>`;
  }
  function heroIcon(id) {
    if (SPR.heroHasField(id)) return `<img src="assets/heroes/${id}/field_idle.png" alt="${HEROES[id].name}" draggable="false" style="image-rendering:pixelated">`;
    return `<div class="ph" style="color:${HEROES[id].col}">${shapeSvg(HEROES[id].shape, HEROES[id].col, 64)}</div>`;
  }
  function paywall() { }

  /* ---------- 오락실로 / 광고 자리 ---------- */
  const ARCADE = 'https://allnightarcade.com/';
  function arcadeTarget() {
    if (location.protocol === 'file:') return ARCADE;
    try {
      const u = new URL('../../index.html', location.href);
      if (u.origin !== location.origin) return ARCADE;
      /* 로컬 개발 서버(사이트 루트에 오락실 index.html 이 없는 곳)는 라이브 오락실로 */
      if (/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(location.hostname)) return ARCADE;
      return u.href;
    } catch (e) { return ARCADE; }
  }
  function goArcade(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const target = arcadeTarget();
    try {
      if (window.top && window.top !== window.self) { window.top.location.href = target; return; }
    } catch (e) { /* 다른 사이트에 끼워진 경우 최상위 이동은 막힌다 → 이 창에서 이동 */ }
    try { location.href = target; } catch (e) { window.open(target, '_top'); }
  }
  OS.arcadeTarget = arcadeTarget;
  OS.goArcade = goArcade;
  function homeBtn() { return `<button class="b alt home" data-a="arcade">🏠 ${T('btn.arcade', null, '오락실로')}</button>`; }
  /* 언어 전환 — 타이틀·일시정지 화면에만 놓는다(플레이 중 실수 방지) */
  function langRow() {
    const opts = I18N.LANGS.map(l => `<option value="${l}"${l === I18N.lang ? ' selected' : ''}>${I18N.LABEL[l]}</option>`).join('');
    return `<div class="langrow"><span>${T('lang.label', null, '언어')}</span><select class="langsel" data-lang aria-label="${T('lang.label', null, '언어')}">${opts}</select></div>`;
  }
  function adSlot() {
    if (!ADS || !ADS.on) return '';
    return `<div class="adslot" aria-hidden="true"><span class="ad-tag">${ADS.label}</span><b>${ADS.sponsor}</b><span class="ad-line">${ADS.line}</span><span class="ad-handle">${ADS.handle}</span></div>`;
  }
  /* on() 은 preventDefault + 사운드 처리까지 해 준다 */
  function bindHome() { on('[data-a=arcade]', goArcade); }

  /* ---------- HUD 버튼 ---------- */
  let lastHud = '';
  OS.updHudButtons = function () {
    const G = OS.G;
    const playing = OS.state === 'play' || OS.state === 'levelup' || OS.state === 'chest';
    bPause.style.display = (OS.state === 'play' && OS.mode !== 'trans') ? 'block' : 'none';
    bUlt.style.display = (OS.state === 'play' && OS.mode === 'top') ? 'block' : 'none';
    sc.style.display = (OS.state === 'play' && OS.mode === 'side') ? 'block' : 'none';
    const pct = G ? clamp(G.ult, 0, 100) : 0;
    document.documentElement.style.setProperty('--g', String(Math.round(pct)));
    const txt = Math.floor(pct) + '%';
    if (ultPct.textContent !== txt) ultPct.textContent = txt;
    if (uPct && uPct.textContent !== txt) uPct.textContent = txt;
    const can = OS.canUlt && OS.canUlt();
    if (bUlt.classList.contains('ready') !== can) bUlt.classList.toggle('ready', can);
    const uName = G && G.lvl < C.ULT_MIN_LVL ? 'Lv6' : T('hud.ult', null, '궁극');
    if (ultTxt.textContent !== uName) ultTxt.textContent = uName;
    if (G && G.lvl >= C.ULT_MIN_LVL && can) ultTxt.textContent = T('hud.ultReady', null, '궁극!');
    const S = OS.S;
    const ch = S ? S.charges : 0;
    if (kChg) kChg.textContent = '●'.repeat(ch) + '○'.repeat(3 - ch);
    if (uPct) uPct.style.color = pct >= 100 ? '#ffe08a' : '#d9c9ff';
    const st = OS.state + ':' + OS.mode + ':' + (S ? S.charges : '') + ':' + txt + ':' + ch;
    if (st !== lastHud) { lastHud = st; }
  };

  /* ---------- 입력 ---------- */
  function resetJoy() {
    const j = OS.IN.joy;
    j.id = null; j.on = false; j.ox = j.oy = j.x = j.y = 0; j.lastX = j.lastY = 0;
  }
  OS.clearInput();

  pad.addEventListener('pointerdown', e => {
    OS.ensureAudio();
    if (OS.state !== 'play' || OS.mode !== 'top') return;
    if (OS.IN.joy.id !== null) return;
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch (err) { }
    const j = OS.IN.joy;
    j.id = e.pointerId; j.on = true;
    if (OS.meta.settings.joyFixed) {
      j.ox = OS.SA.l + 110; j.oy = window.innerHeight - OS.SA.b - 110;
    } else { j.ox = e.clientX; j.oy = e.clientY; }
    j.x = e.clientX; j.y = e.clientY; j.lastX = 0; j.lastY = 0;
  }, { passive: false });
  pad.addEventListener('pointermove', e => {
    const j = OS.IN.joy;
    if (j.id === null || e.pointerId !== j.id) return;
    e.preventDefault();
    j.x = e.clientX; j.y = e.clientY;
  }, { passive: false });
  function joyUp(e) {
    const j = OS.IN.joy;
    if (j.id === null || (e && e.pointerId !== undefined && e.pointerId !== j.id)) return;
    resetJoy();
  }
  pad.addEventListener('pointerup', joyUp);
  pad.addEventListener('pointercancel', joyUp);
  pad.addEventListener('lostpointercapture', joyUp);
  pad.addEventListener('pointerleave', e => { /* 캡처 중에는 무시: 손가락이 화면을 벗어나도 이동 유지 */ });

  /* 사이드 버튼 */
  function bindSide(el) {
    const k = el.dataset.k;
    const down = e => {
      e.preventDefault(); OS.ensureAudio();
      if (OS.state !== 'play' || OS.mode !== 'side') return;
      try { el.setPointerCapture(e.pointerId); } catch (err) { }
      el.classList.add('on');
      el._pid = e.pointerId;
      if (k === 'l' || k === 'r') OS.IN.sin[k] = 1; else OS.IN.sq[k] = 1;
    };
    const up = e => {
      if (e && el._pid !== undefined && e.pointerId !== undefined && e.pointerId !== el._pid) return;
      el.classList.remove('on'); el._pid = undefined;
      if (k === 'l' || k === 'r') OS.IN.sin[k] = 0;
    };
    el.addEventListener('pointerdown', down, { passive: false });
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  sc.querySelectorAll('.sb').forEach(bindSide);

  bUlt.addEventListener('pointerdown', e => { e.preventDefault(); OS.ensureAudio(); if (OS.state === 'play' && OS.mode === 'top') OS.useUltField(); });
  bPause.addEventListener('click', e => { e.preventDefault(); OS.ensureAudio(); OS.pause(); });

  /* 키보드 */
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) e.preventDefault();
    if (code === 'Escape' || code === 'KeyP') {
      if (OS.state === 'play') OS.pause();
      else if (OS.state === 'pause') OS.resume();
      return;
    }
    OS.IN.keys[code] = true;
    if (OS.state === 'play' && OS.mode === 'side') {
      /* 보스전 키 — 오른손 한 곳(J/K/L/U/I)과 왼손 한 곳(Z/X/C/V/F) 두 세트를 모두 받는다.
         이동: ◀ ▶ / A D · 예전 키(Space·Shift·ArrowUp·W)도 계속 동작. */
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyI' || code === 'KeyX') OS.IN.sq.j = 1;
      if (code === 'KeyJ' || code === 'KeyZ') OS.IN.sq.a = 1;
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL' || code === 'KeyC') OS.IN.sq.d = 1;
      if (code === 'KeyK' || code === 'KeyV') OS.IN.sq.k = 1;
      if (code === 'KeyU' || code === 'KeyF' || code === 'KeyB') OS.IN.sq.u = 1;
    }
  });
  window.addEventListener('keyup', e => { delete OS.IN.keys[e.code]; });
  window.addEventListener('blur', () => { OS.clearInput(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { OS.clearInput(); if (OS.state === 'play') OS.pause(true); }
  });
  window.addEventListener('pagehide', () => { OS.clearInput(); if (OS.state === 'play') OS.pause(true); });
  document.addEventListener('contextmenu', e => { e.preventDefault(); OS.clearInput(); });
  window.addEventListener('pointerup', e => { if (OS.IN.joy.on) joyUp(e); }, true);
  window.addEventListener('pointercancel', e => { if (OS.IN.joy.on) joyUp(e); }, true);

  /* ---------- 카드 ---------- */
  function cardInfo(c) {
    const G = OS.G, heroW = HEROES[G.hero].w;
    if (c.kind === 'uw') {
      const U = UNIQ[heroW], lv = G.weapons[heroW] || 0;
      return { name: U.name, ico: shapeSvg(HEROES[G.hero].shape, HEROES[G.hero].col), lv: 'Lv ' + lv + ' → ' + (lv + 1), desc: lv ? U.desc[Math.min(2, Math.floor((lv - 1) / 3))] : U.desc[0], tag: T('tag.uw', null, '고유 무기') };
    }
    if (c.kind === 'sw') {
      const S = SUBS[c.id], lv = G.weapons[c.id] || 0;
      return { name: S.name, ico: shapeSvg('diamond', '#8fd0e8'), lv: lv ? 'Lv ' + lv + ' → ' + (lv + 1) : T('card.newSkill', null, '새 기술'), desc: S.desc, tag: lv ? T('tag.sw', null, '보조 무기') : T('tag.newSub', null, '새 보조 무기') };
    }
    if (c.kind === 'p') {
      const P = PASC[c.id], lv = G.pas[c.id] || 0;
      return { name: P.name, ico: shapeSvg('star', P.col), lv: 'Lv ' + lv + ' → ' + (lv + 1), desc: P.d, tag: T('tag.pas', null, '패시브') };
    }
    if (c.kind === 'lb') return { name: T('card.lb', { n: G.lb || 0 }, '한계돌파 ★{n}'), ico: shapeSvg('star', '#ffd76a'), lv: T('card.lbLv', null, '모든 무기 피해 +8% (최대 ★3)'), desc: T('card.lbDesc', null, '더 올릴 것이 없을 때의 마지막 강화'), tag: T('tag.lb', null, '한계돌파') };
    return { name: T('card.heal', null, '감귤 한 상자'), ico: shapeSvg('circle', '#ffa94d'), lv: T('card.healLv', null, 'HP 25% 회복'), desc: T('card.healDesc', null, '체력을 회복하고 계속합니다'), tag: T('tag.heal', null, '회복') };
  }
  function pickWeighted(pool, n, out) {
    for (let k = 0; k < n; k++) {
      if (!pool.length) break;
      let sum = 0; for (const c of pool) sum += Math.max(.01, c.w);
      let r = Math.random() * sum, idx = 0;
      for (let i = 0; i < pool.length; i++) { r -= Math.max(.01, pool[i].w); if (r <= 0) { idx = i; break; } }
      out.push(pool.splice(idx, 1)[0]);
    }
  }
  OS.buildChoices = function (prevSet) {
    const G = OS.G, heroW = HEROES[G.hero].w;
    const pool = [];
    const seen = new Set();
    const push = (kind, id, w) => {
      const key = kind + ':' + id;
      if (G.banished[key] || seen.has(key)) return;
      seen.add(key);
      let ww = w;
      if (prevSet && prevSet.has(key)) ww *= .5;
      pool.push({ kind, id, key, w: ww });
    };
    const uLv = G.weapons[heroW] || 0;
    if (uLv < C.MAXL_U) push('uw', heroW, C.CARD_W.uniq);
    const ownedSubs = Object.keys(G.weapons).filter(k => k !== heroW);
    for (const k of ownedSubs) if (G.weapons[k] < C.MAXL_S) push('sw', k, C.CARD_W.ownSub);
    if (ownedSubs.length < C.SLOTS_W - 1) for (const k in SUBS) if (!G.weapons[k]) push('sw', k, C.CARD_W.newSub);
    for (const k in G.pas) if (G.pas[k] < C.MAXL_P) push('p', k, C.CARD_W.ownPas);
    const ownedPas = Object.keys(G.pas).length;
    if (ownedPas < C.SLOTS_P) for (const k in PASC) if (!G.pas[k]) push('p', k, C.CARD_W.newPas * (G.lvl < 6 ? .5 : 1));
    /* 짝 힌트 */
    for (const c of pool) {
      if (c.kind !== 'p') continue;
      let mult = 1;
      for (const w of [heroW, ...ownedSubs]) {
        const def = UNIQ[w] || SUBS[w];
        if (!def || def.pair !== c.id) continue;
        const max = w === heroW ? C.MAXL_U : C.MAXL_S, lv = G.weapons[w] || 0;
        if (G.awakened[w]) continue;
        if (lv === max) mult = Math.max(mult, 2.5);
        else if (lv === max - 1) mult = Math.max(mult, 1.5);
      }
      c.w *= mult;
    }
    const out = [];
    const n = 3 + (Math.random() < .08 * (G.pas.luck || 0) ? 1 : 0);
    pickWeighted(pool, n, out);
    /* 첫 3번 레벨업: 신규 보조 무기 최소 1장 */
    if (G.levelups < 3 && ownedSubs.length < C.SLOTS_W - 1 && out.length) {
      if (!out.some(c => c.kind === 'sw' && !(G.weapons[c.id]))) {
        const news = Object.keys(SUBS).filter(k => !G.weapons[k] && !G.banished['sw:' + k]);
        if (news.length) out[out.length - 1] = { kind: 'sw', id: news[(Math.random() * news.length) | 0], key: 'sw:' + news[0], w: 1 };
      }
    }
    /* 3연속 무기 없음 → 무기 카드 보장 */
    if (G.noWeapon >= 3 && out.length && !out.some(c => c.kind === 'uw' || c.kind === 'sw')) {
      if (uLv < C.MAXL_U) out[out.length - 1] = { kind: 'uw', id: heroW, key: 'uw:' + heroW, w: 1 };
    }
    if (!out.length) {
      if ((G.lb || 0) < 3) out.push({ kind: 'lb', id: 'lb', key: 'lb', w: 1 });
      else out.push({ kind: 'h', id: 'heal', key: 'h', w: 1 });
    }
    return out;
  };

  let curCards = [], curPrev = null, curBanish = false, lockUntil = 0;
  OS.openLevelUp = function () {
    const G = OS.G; if (!G) return;
    OS.state = 'levelup';
    OS.clearInput();
    OS.sfx('lvl');
    curPrev = null; curBanish = false;
    curCards = OS.buildChoices(null);
    lockUntil = performance.now() + C.LEVELUP_LOCK * 1000;
    renderLevelUp();
    OS.updHudButtons();
  };
  function renderLevelUp() {
    const G = OS.G;
    const body = curCards.map((c, i) => {
      const info = cardInfo(c);
      return `<button class="card" data-i="${i}">${info.ico}<div><b>${info.name} <span class="tag">${info.tag}</span></b><i>${info.lv}</i><span>${info.desc}</span></div></button>`;
    }).join('');
    const lock = performance.now() < lockUntil ? ' lockout' : '';
    OS._rerender = renderLevelUp;
    showOv(`<div class="panel"><h2>${T('lvl.title', { lv: G.lvl }, '레벨 {lv}')} <span style="font-size:14px;color:#ffcf86">${curBanish ? T('lvl.banish', null, '· 제외할 카드를 고르세요') : T('lvl.pick', null, '· 기술 하나를 고르세요')}</span></h2>
      <div class="cards">${body}</div>
      <div class="row">
        <button class="b alt" data-a="reroll" ${G.reroll <= 0 ? 'disabled' : ''}>${T('lvl.reroll', { n: G.reroll }, '리롤 {n}')}</button>
        <button class="b alt" data-a="banish" ${G.banish <= 0 ? 'disabled' : ''}>${T('lvl.banishBtn', { n: G.banish }, '제외 {n}')}</button>
        <button class="b alt" data-a="skip">${T('lvl.skip', null, '건너뛰기')}</button>
      </div>
      <div class="tiny">${T('lvl.skipHint', { n: Math.round(G.p.maxhp * .25) }, '건너뛰면 감귤 한 상자(HP {n} 회복)')}</div></div>`, 'dim' + lock);
    if (performance.now() < lockUntil) setTimeout(() => { if (OS.state === 'levelup') ov.classList.remove('lockout'); }, C.LEVELUP_LOCK * 1000);
    ov.querySelectorAll('.card').forEach(b => b.addEventListener('click', () => {
      if (performance.now() < lockUntil) return;
      const c = curCards[+b.dataset.i];
      if (curBanish) {
        if (c.kind === 'h') return;
        G.banished[c.key || (c.kind + ':' + c.id)] = true;
        G.banish--;
        curBanish = false;
        OS.sfx('click');
        curCards = OS.buildChoices(curPrev);
        if (!curCards.length) curCards = [{ kind: 'h', id: 'heal', key: 'h' }];
        renderLevelUp();
        return;
      }
      chooseCard(c);
    }));
    on('[data-a=reroll]', () => {
      if (performance.now() < lockUntil || G.reroll <= 0) return;
      G.reroll--;
      curPrev = new Set(curCards.map(c => c.key || (c.kind + ':' + c.id)));
      curCards = OS.buildChoices(curPrev);
      renderLevelUp();
    });
    on('[data-a=banish]', () => {
      if (performance.now() < lockUntil || G.banish <= 0) return;
      curBanish = !curBanish; renderLevelUp();
    });
    on('[data-a=skip]', () => {
      if (performance.now() < lockUntil) return;
      G.p.hp = Math.min(G.p.maxhp, G.p.hp + G.p.maxhp * .25);
      OS.addTxt(G.p.x, G.p.y - 30, '+' + Math.round(G.p.maxhp * .25), '#ffb86b');
      finishLevelUp();
    });
  }
  function chooseCard(c) {
    const G = OS.G, heroW = HEROES[G.hero].w;
    if (c.kind === 'uw' || c.kind === 'sw') {
      G.weapons[c.id] = (G.weapons[c.id] || 0) + 1;
      if (!G.pas.hp) { }
      G.noWeapon = 0;
      G.cardLog.push((UNIQ[c.id] || SUBS[c.id]).name + ' Lv' + G.weapons[c.id]);
    } else if (c.kind === 'p') {
      G.pas[c.id] = (G.pas[c.id] || 0) + 1;
      if (c.id === 'hp') { G.p.heal = true; G.p.maxhp += 20; G.p.hp = Math.min(G.p.maxhp, G.p.hp + 30); }
      if (c.id === 'luck' && G.pas.luck === 3 && !G.luckR) { G.luckR = true; G.reroll++; }
      if (c.id === 'luck' && G.pas.luck === 5 && !G.luckB) { G.luckB = true; G.banish++; }
      G.noWeapon++;
      G.cardLog.push(PASC[c.id].name + ' Lv' + G.pas[c.id]);
    } else if (c.kind === 'lb') {
      G.lb = (G.lb || 0) + 1;
      G.noWeapon++;
      G.cardLog.push('한계돌파 ★' + G.lb);
    } else {
      G.p.hp = Math.min(G.p.maxhp, G.p.hp + G.p.maxhp * .25);
      G.noWeapon++;
    }
    finishLevelUp();
  }
  function finishLevelUp() {
    const G = OS.G;
    G.levelups++;
    hideOv();
    OS.state = 'play';
    G.p.inv = Math.max(G.p.inv, C.LEVELUP_INV);
    OS.last = performance.now();
    OS.sfx('click');
    OS.updHudButtons();
  }

  /* ---------- 상자 ---------- */
  OS.showChest = function (results) {
    OS.state = 'chest';
    OS.clearInput();
    const rows = results.map(r => {
      const col = r.t === 'awake' ? '#ffd76a' : r.t === 'w' ? '#8fd0e8' : r.t === 'p' ? '#ff9ec7' : '#ffb84d';
      return `<div class="card" style="cursor:default;border-color:${r.t === 'awake' ? '#ffd76a' : '#4b4234'}"><div class="ico" style="background:${col}22;color:${col}">${r.t === 'awake' ? '★' : r.t === 'w' ? '⚔' : r.t === 'p' ? '✦' : '●'}</div><div><b>${r.name}</b><span>${r.desc || ''}</span></div></div>`;
    }).join('');
    showOv(`<div class="panel"><h2 class="sm">${T('chest.title', null, '보물 상자')}</h2><div class="cards">${rows}</div><div class="tiny">${T('chest.count', { n: results.length }, '{n}개 보상')}</div><button class="b" data-a="ok">${T('btn.continue', null, '계속')}</button></div>`, 'clear');
    const close = () => { if (OS.state !== 'chest') return; hideOv(); OS.state = 'play'; OS.last = performance.now(); OS.updHudButtons(); };
    on('[data-a=ok]', close);
    clearTimeout(OS._chestT);
    OS._chestT = setTimeout(close, 2400);
  };

  /* ---------- 게임오버 / 클리어 ---------- */
  OS.gameOver = function () {
    if (!OS.G) return;
    OS.state = 'over';
    OS.clearInput();
    OS.sfx('over');
    const gain = OS.finishRun(false);
    OS.updHudButtons();
    const G = OS.G;
    OS._rerender = showTitle;
    showOv(`<div class="panel"><h2>${T('over.title', null, '쓰러졌습니다')}</h2>
      <div class="stat">${T('over.stat1', { stage: STAGES[G.stage].name, hero: HEROES[G.hero].name }, '{stage} · {hero} 장군')}<br>${T('over.stat2', { t: fmt(G.t), lvl: G.lvl, kills: G.kills }, '버틴 시간 {t} · Lv {lvl} · 처치 {kills}')}<br>${T('over.stat3', { n: G.bossKills }, '보스 격파 {n}회')}</div>
      <div class="meta-citrus">${T('over.gain', { n: gain }, '감귤 +{n}')}</div>
      <div class="tiny">${T('over.note', null, '이번 판 건진 감귤입니다 (사망 시 60% 정산)')}</div>
      <button class="b" data-a="again">${T('btn.again', null, '다시 도전')}</button>
      <button class="b alt" data-a="stage">${T('btn.stage', null, '오름 선택')}</button>
      <button class="b alt" data-a="title">${T('btn.title', null, '타이틀')}</button>
      ${homeBtn()}
      ${adSlot()}</div>`, 'dim');
    on('[data-a=again]', () => { startRun(G.hero, G.stage, G.preset); });
    on('[data-a=stage]', showStage);
    on('[data-a=title]', showTitle);
    bindHome();
  };
  OS.showClear = function () {
    if (!OS.G) return;
    OS.state = 'clear';
    OS.clearInput();
    OS.sfx('win');
    const G = OS.G;
    const gain = OS.finishRun(true);
    const next = G.stage + 1;
    const unlocked = next < STAGES.length && [0, 1, 2].includes(G.preset);
    let best = '';
    try { const bb = JSON.parse(OS.loadK('os_best') || 'null'); if (bb) best = T('clear.best', { lvl: bb.lvl, t: fmt(bb.t) }, '최고 기록 Lv {lvl} · {t}'); } catch (e) { }
    OS._rerender = showTitle;
    showOv(`<div class="panel"><div class="logo"><span class="s">${T('clear.kicker', null, '오름 정복')}</span><span class="m" style="font-size:34px">${STAGES[G.stage].name}</span></div>
      <div class="stat">${T('over.stat1', { stage: STAGES[G.stage].name, hero: HEROES[G.hero].name }, '{stage} · {hero} 장군')} · Lv ${G.lvl}<br>${T('clear.stat2', { t: fmt(G.t), kills: G.kills }, '시간 {t} · 처치 {kills}')}<br>${T('over.stat3', { n: G.bossKills }, '보스 격파 {n}회')}</div>
      <div class="meta-citrus">${T('over.gain', { n: gain }, '감귤 +{n}')}</div>
      ${best ? `<div class="tiny" style="margin-bottom:2px">${best}</div>` : ''}
      ${unlocked ? `<div class="tiny" style="color:#ffe6a8;margin:6px 0 18px">${T('clear.unlocked', { name: STAGES[next].name }, '{name}이(가) 열렸습니다!')}</div>` : '<div style="height:10px"></div>'}
      <button class="b" data-a="next">${unlocked ? T('btn.challenge', { name: STAGES[next].name }, '{name} 도전') : T('btn.playAgain', null, '다시 하기')}</button>
      <button class="b alt" data-a="stage">${T('btn.stage', null, '오름 선택')}</button>
      <button class="b alt" data-a="title">${T('btn.title', null, '타이틀')}</button>
      ${homeBtn()}
      ${adSlot()}</div>`, 'dim');
    on('[data-a=next]', () => startRun(G.hero, unlocked ? next : G.stage, G.preset));
    on('[data-a=stage]', showStage);
    on('[data-a=title]', showTitle);
    bindHome();
  };

  /* ---------- 타이틀 ---------- */
  let logoTaps = 0, logoTimer = 0;
  function bestStr() {
    try { const b = JSON.parse(OS.loadK('os_best') || 'null'); if (b) return T('title.best', { lvl: b.lvl, t: fmt(b.t), bk: b.bk }, '최고 기록: Lv {lvl} · {t} · 보스 {bk}회'); } catch (e) { }
    return '';
  }
  function showTitle() {
    OS.state = 'title';
    OS.updHudButtons();
    const M = OS.meta;
    const totalClears = Object.values(M.clears || {}).reduce((a, c) => a + (c.normal || 0) + (c.hard || 0) + (c.easy || 0), 0);
    OS._rerender = showTitle;
    showOv(`<div class="panel">
      <div class="logo" id="logo"><span class="s">${T('title.kicker', null, '탐라 500장군')}</span><span class="m">${T('title.name', null, '오름 서바이버')}</span><span class="k">${T('title.tag', null, '제주 오름 · 5장군 · 5스테이지')}</span><span class="v">v${OS.VER}</span></div>
      <div class="sub">${T('title.sub', null, '이동만 하면 장군이 알아서 싸워요.<br>구슬을 모아 자라고, 5분·9분의 요괴와<br>옆에서 보는 1대1 결투를 벌이세요.')}</div>
      <button class="b" data-a="start">${T('title.start', null, '모험 시작')}</button>
      <button class="b alt" data-a="meta">${T('title.meta', { n: M.citrus }, '감귤 강화 · {n}개 보유')}</button>
      <button class="b alt" data-a="help">${T('title.help', null, '조작 · 도움말')}</button>
      ${homeBtn()}
      ${langRow()}
      <div class="note">${bestStr()}<br>${T('title.clears', { n: totalClears, v: OS.VER }, '클리어 {n}회 · v{v} 본 게임')}<br>${T('title.disclaimer', null, '등장 요괴와 이야기는 창작입니다.')}</div>
      ${adSlot()}</div>`, '');
    on('[data-a=start]', showHero);
    on('[data-a=meta]', showMeta);
    on('[data-a=help]', showHelp);
    bindHome();
    const lg = document.getElementById('logo');
    lg.addEventListener('click', () => {
      logoTaps++; clearTimeout(logoTimer);
      logoTimer = setTimeout(() => { logoTaps = 0; }, 1800);
      if (logoTaps >= 5) {
        logoTaps = 0;
        const data = OS.loadK('os_log') || '[]';
        try { navigator.clipboard.writeText(data); } catch (e) { }
        const n = document.querySelector('.note'); if (n) n.textContent = T('title.copied', null, '플레이 기록(JSON)을 복사했습니다.');
      }
    });
  }
  function showHelp() {
    OS._rerender = showHelp;
    showOv(`<div class="panel"><h2 class="sm">${T('help.title', null, '조작')}</h2>
      <div class="stat" style="text-align:left;font-size:13px">${T('help.body', null, '· 필드: 화면을 눌러 끌면 그 자리 기준으로 이동 (자동 공격)<br>· 레벨업: 카드 3~4장 중 하나 선택 · 리롤·제외 가능<br>· 보스전: ◀ ▶ 이동, 점프(공백), 공격(J 3연타),<br>&nbsp;&nbsp;회피(Shift), 기술(K), 궁극(U)<br>· 회피 직후 첫 공격은 1.25배<br>· 보물 상자는 밟아서 엽니다')}</div>
      <button class="b" data-a="back">${T('btn.back', null, '뒤로')}</button></div>`, 'dim');
    on('[data-a=back]', showTitle);
  }

  /* ---------- 장군 선택 ---------- */
  function showHero() {
    OS.state = 'hero'; OS.updHudButtons();
    const cards = Object.keys(HEROES).map(k => {
      const h = HEROES[k];
      return `<button class="hero ${OS.hero === k ? 'on' : ''}" data-h="${k}">${heroIcon(k)}<b>${h.name}</b><i style="font-style:normal;font-size:10px;color:#ffcf86">${UNIQ[h.w].name}</i><span>${h.desc}</span></button>`;
    }).join('');
    OS._rerender = showHero;
    showOv(`<div class="panel"><h2>${T('hero.title', null, '장군 선택')}</h2><div class="tiny">${T('hero.hint', null, '장군마다 고유 무기와 궁극기가 다릅니다. 5명 모두 처음부터 열려 있어요.')}</div>
      <div class="heroes">${cards}</div>
      <button class="b" data-a="go">${T('hero.go', { name: HEROES[OS.hero].name }, '{name} 장군으로')}</button>
      <button class="b alt" data-a="back">${T('btn.back', null, '뒤로')}</button></div>`, 'dim');
    ov.querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => {
      OS.ensureAudio(); OS.sfx('click');
      OS.hero = b.dataset.h; showHero();
    }));
    on('[data-a=go]', showStage);
    on('[data-a=back]', showTitle);
  }

  /* ---------- 스테이지 선택 ---------- */
  function stageUnlocked(i) {
    if (i === 0) return true;
    if (TEST && OS.unlockAll) return true;
    const prev = STAGES[i - 1];
    const c = OS.meta.clears[prev.id];
    return !!(c && (c.normal || c.hard));
  }
  function showStage() {
    OS.state = 'stage'; OS.updHudButtons();
    const rows = STAGES.map((s, i) => {
      const open = stageUnlocked(i);
      const c = OS.meta.clears[s.id] || {};
      const mark = c.hard ? T('stage.mark.hard', null, '어려움 클리어') : c.normal ? T('stage.mark.normal', null, '보통 클리어') : c.easy ? T('stage.mark.easy', null, '쉬움 클리어') : '';
      return `<button class="stage ${OS.stageSel === i ? 'on' : ''} ${open ? '' : 'lock'}" data-s="${i}" ${open ? '' : 'disabled'}>
        <div class="no">${open ? s.no : '🔒'}</div><div class="nm"><b>${s.name}</b><span>${open ? s.gimmickName : T('stage.locked', null, '이전 오름을 보통 이상으로 클리어하면 열립니다')}${mark ? ' · ' + mark : ''}</span></div></button>`;
    }).join('');
    const preset = OS.meta.preset;
    const si = Math.max(0, OS.stageSel || 0);
    OS._rerender = showStage;
    showOv(`<div class="panel"><h2>${T('stage.title', null, '오름 선택')}</h2>
      <div class="tiny">${T('stage.head', { hero: HEROES[OS.hero].name, hp: C.STAGE[si].hp, gimmick: STAGES[si].gimmickName }, '{hero} 장군 · 적 HP ×{hp} · {gimmick}')}</div>
      <div class="stages">${rows}</div>
      <div class="presets">
        ${C.PRESET_NAME.map((n, i) => `<button data-p="${i}" class="${preset === i ? 'on' : ''}">${n}</button>`).join('')}
      </div>
      <button class="b" data-a="go">${T('stage.start', { name: STAGES[si].name }, '{name} 시작')}</button>
      <button class="b alt" data-a="back">${T('btn.back', null, '뒤로')}</button>
      <div class="tiny">${T('stage.footer', { x: C.STAGE[si].citrus }, '감귤 보상 ×{x} · 한 판 약 11~12분')}</div></div>`, 'dim');
    ov.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => {
      if (b.disabled) return;
      OS.ensureAudio(); OS.sfx('click');
      OS.stageSel = +b.dataset.s; showStage();
    }));
    ov.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
      OS.ensureAudio(); OS.sfx('click');
      OS.meta.preset = +b.dataset.p; OS.saveMeta(); showStage();
    }));
    on('[data-a=go]', () => startRun(OS.hero, OS.stageSel || 0, OS.meta.preset));
    on('[data-a=back]', showHero);
  }

  function startRun(hero, stage, preset) {
    OS.newRun(hero, stage, preset);
    hideOv();
    OS.state = 'play'; OS.last = performance.now();
    OS.updHudButtons();
    OS.sfx('click');
  }

  /* ---------- 메타 ---------- */
  function upCost(u, lv) { return u.cost * (u.max === 1 ? 1 : META_COST_MUL[Math.min(lv, META_COST_MUL.length - 1)]); }
  function showMeta() {
    OS.state = 'meta'; OS.updHudButtons();
    const M = OS.meta;
    const rows = META_UP.map(u => {
      const lv = M.up[u.id] || 0;
      const maxed = lv >= u.max;
      const cost = maxed ? 0 : upCost(u, lv);
      return `<div class="up"><div style="flex:1"><b>${u.name}</b><span>${u.eff}</span></div>
        <div class="lv">${lv}/${u.max}</div>
        <button data-u="${u.id}" ${maxed || M.citrus < cost ? 'disabled' : ''}>${maxed ? T('meta.max', null, '최대') : T('meta.cost', { n: cost }, '{n} 감귤')}</button></div>`;
    }).join('');
    OS._rerender = showMeta;
    showOv(`<div class="panel"><h2 class="sm">${T('meta.title', null, '감귤 강화')}</h2>
      <div class="meta-citrus">🍊 ${M.citrus}</div>
      <div class="tiny">${T('meta.hint', null, '한 판이 끝나면 감귤이 쌓입니다. 강화는 모든 판에 적용됩니다.')}</div>
      <div style="text-align:left;margin:8px 0">${rows}</div>
      <button class="b" data-a="back">${T('btn.title', null, '타이틀')}</button></div>`, 'dim');
    ov.querySelectorAll('[data-u]').forEach(b => b.addEventListener('click', () => {
      const u = META_UP.find(x => x.id === b.dataset.u);
      const lv = M.up[u.id] || 0;
      const cost = upCost(u, lv);
      if (lv >= u.max || M.citrus < cost) return;
      M.citrus -= cost; M.up[u.id] = lv + 1;
      OS.saveMeta(); OS.sfx('chest'); showMeta();
    }));
    on('[data-a=back]', showTitle);
  }

  /* ---------- 일시정지 / 설정 ---------- */
  let pausedFrom = 'play';
  OS.pause = function (auto) {
    if (OS.state !== 'play') return;
    pausedFrom = OS.state;
    OS.state = 'pause';
    OS.clearInput();
    OS.updHudButtons();
    renderPause();
  };
  OS.resume = function () {
    if (OS.state !== 'pause') return;
    hideOv(); OS.state = pausedFrom || 'play'; OS.last = performance.now(); OS.updHudButtons();
  };
  function renderPause() {
    const M = OS.meta, s = M.settings;
    const G = OS.G;
    const tog = (id, label, val) => `<button class="b alt" data-t="${id}">${label}: ${val ? T('set.on', null, '켬') : T('set.off', null, '끔')}</button>`;
    /* v1.5 — 음악·효과음 볼륨 분리 (js/oreum_sound.js 의 musicBus / sfxBus) */
    const volBtn = (k, label) => {
      const cur = typeof s[k] === 'number' ? s[k] : (k === 'musicVol' ? .75 : .90);
      return `<button class="b alt" data-vol="${k}">${label}: ${Math.round(cur * 100)}%</button>`;
    };
    let build = '';
    if (G) {
      const heroW = HEROES[G.hero].w;
      const items = [heroW, ...Object.keys(G.weapons).filter(k => k !== heroW)];
      build = items.map(k => {
        const d = UNIQ[k] || SUBS[k];
        return `${d.name} ${G.awakened[k] ? T('pause.awake', null, '★각성') : 'Lv' + G.weapons[k]}`;
      }).join(' · ');
      build += Object.keys(G.pas).map(k => ` / ${PASC[k].name} ${G.pas[k]}`).join('');
    }
    OS._rerender = renderPause;
    showOv(`<div class="panel"><h2 class="sm">${T('pause.title', null, '일시정지')}</h2>
      ${G ? `<div class="tiny">${T('pause.status', { stage: STAGES[G.stage].name, hero: HEROES[G.hero].name, t: fmt(G.t), lvl: G.lvl, kills: G.kills }, '{stage} · {hero} · {t} · Lv {lvl} · 처치 {kills}')}</div>` : ''}
      <div class="row"><button class="b" data-a="res">${T('pause.resume', null, '계속하기')}</button></div>
      <div class="grid2">
      ${tog('muted', T('set.sound', null, '소리'), !s.muted)}${tog('vib', T('set.vib', null, '진동'), s.vib)}${tog('shake', T('set.shake', null, '화면 흔들림'), s.shake)}
      ${tog('dmgTxt', T('set.dmg', null, '피해 숫자'), s.dmgTxt)}${tog('lefty', T('set.lefty', null, '왼손잡이'), s.lefty)}${tog('joyFixed', T('set.joy', null, '조이스틱 고정'), s.joyFixed)}
      <button class="b alt" data-a="quality">${T('set.quality', { q: s.quality ? T('set.low', null, '낮음') : T('set.auto', null, '자동') }, '품질: {q}')}</button>
      ${volBtn('musicVol', T('set.music', null, '음악'))}${volBtn('sfxVol', T('set.sfx', null, '효과음'))}
      </div>
      <div class="tiny" style="margin:8px 0 2px;text-align:left">${T('pause.build', null, '현재 빌드')}<br>${build || '-'}</div>
      <button class="b alt" data-a="restart">${T('pause.restart', null, '이번 판 다시 시작')}</button>
      <button class="b alt" data-a="title">${T('pause.quit', null, '그만두고 타이틀')}</button>
      ${homeBtn()}
      ${langRow()}
      ${adSlot()}</div>`, 'dim');
    on('[data-a=res]', OS.resume);
    on('[data-a=restart]', () => { if (G) startRun(G.hero, G.stage, G.preset); });
    on('[data-a=title]', () => { OS.state = 'title'; showTitle(); });
    bindHome();
    ov.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.t;
      s[id] = s[id] ? 0 : 1;
      if (id === 'muted') { OS.muted = !!s.muted; }
      if (id === 'lefty') document.body.classList.toggle('lefty', !!s.lefty);
      if (id === 'shake') OS.meta.settings.shake = s.shake;
      OS.saveMeta(); renderPause();
    }));
    on('[data-a=quality]', () => { s.quality = s.quality ? 0 : 1; OS.lowQ = s.quality ? 1 : 0; OS.saveMeta(); renderPause(); });
    ov.querySelectorAll('[data-vol]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.vol;
      const cur = typeof s[k] === 'number' ? s[k] : (k === 'musicVol' ? .75 : .90);
      const steps = [0, .25, .5, .75, 1];
      let next = steps.filter(v => v > cur + .01)[0];
      if (next === undefined) next = 0;
      s[k] = next;
      if (OS.sound && OS.sound.setVol) OS.sound.setVol(k === 'musicVol' ? 'music' : 'sfx', next);
      OS.saveMeta(); renderPause();
    }));
  }

  /* ---------- 루프 ---------- */
  OS.last = performance.now();
  const frames = [];
  let slowAcc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let raw = (now - OS.last) / 1000;
    if (!(raw >= 0)) raw = 0;
    OS.last = now;
    const dt = Math.min(raw, .05);
    if (OS.state === 'play' && !OS.freeze) {
      if (OS.mode === 'top') OS.updateField(dt);
      else if (OS.mode === 'warn') OS.updateWarn(dt);
      else if (OS.mode === 'trans') OS.updateTrans(Math.min(raw, .12));
      else if (OS.mode === 'side') OS.updateSide(dt);
    }
    OS.shake = Math.max(0, OS.shake - dt);
    OS.flash = Math.max(0, OS.flash - dt);
    OS.render();
    OS.updHudButtons();
    if (OS.state === 'play' && OS.G) {
      frames.push(raw);
      if (frames.length > 60) frames.shift();
      if (frames.length === 60) {
        let sum = 0; for (const f of frames) sum += f;
        const avg = sum / 60;
        if (avg > .022) {
          slowAcc += raw;
          if (slowAcc > 3 && OS.lowQ < 3) {
            OS.lowQ++; slowAcc = 0;
            if (OS.lowQ === 3) { OS.qualityCap = 1.5; OS.resize(); }
          }
        } else slowAcc = Math.max(0, slowAcc - raw);
      }
    } else { frames.length = 0; }
  }

  /* ---------- 부트 ---------- */
  OS.boot = function () {
    I18N.applyData();
    applyStatic();
    if (!OS.bound) { OS.bindCanvas(); OS.bound = true; }
    OS.qualityCap = OS.meta.settings.quality ? 1 : 2;
    OS.lowQ = OS.meta.settings.quality ? 1 : 0;
    OS.resize();
    OS.readSA();
    document.body.classList.toggle('lefty', !!OS.meta.settings.lefty);
    window.addEventListener('resize', OS.resize);
    window.addEventListener('orientationchange', () => setTimeout(OS.resize, 200));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', OS.resize);
    SPR.onSpritesReady(() => { OS.assetsReady = true; });
    OS.updHudButtons();
    showTitle();
    requestAnimationFrame(frame);
    /* wake lock (지원 기기만) */
    try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').catch(() => { }); } catch (e) { }
  };

  /* ---------- 테스트 훅 (READ-ONLY + ?test=1 일 때만 조작) ---------- */
  const hooks = {
    get state() { return OS.state; }, get mode() { return OS.mode; }, get G() { return OS.G; }, get S() { return OS.S; },
    get hero() { return OS.hero; }, get meta() { return OS.meta; }, get sprites() { const o = {}; for (const k in SPR.IMG) o[k] = SPR.imgReady(k); return o; },
    lay() { return { W: OS.W, H: OS.H, SA: { ...OS.SA }, GY: OS.GY, lowQ: OS.lowQ, dpr: OS.DPR }; },
    presets() { return C.PRESET.map(p => ({ ...p })); },
    arcade() { return { target: arcadeTarget(), framed: !!(window.top && window.top !== window.self) }; },
    lang() { return { lang: I18N.lang, missing: I18N.missing, store: (() => { try { return localStorage.getItem(I18N.STORE); } catch (e) { return null; } })() }; },
    txts() { return (OS.txtLog || []).slice(); },
    clearTxts() { OS.txtLog = []; },
    ads() {
      const out = { on: !!(ADS && ADS.on), world: [], screen: !!ov.querySelector('.adslot'), home: !!ov.querySelector('[data-a=arcade]') };
      if (OS.G && OS.adSpots) out.world = OS.adSpots(OS.G).map(s => ({ id: s.id, x: Math.round(s.x), y: Math.round(s.y) }));
      return out;
    },
    field() {
      const G = OS.G; if (!G) return null;
      return { t: G.t, lvl: G.lvl, xp: G.xp, next: G.next, hp: G.p.hp, maxhp: G.p.maxhp, x: G.p.x, y: G.p.y,
        en: G.en.length, orbs: G.orbs.length, kills: G.kills, weapons: { ...G.weapons }, pas: { ...G.pas },
        chests: G.chests.length, ult: G.ult, pendingLv: G.pendingLv, mode: OS.mode };
    },
    side() {
      const S = OS.S; if (!S) return null;
      return { hp: S.b.hp, maxhp: S.b.maxhp, st: S.b.st, px: S.p.x, py: S.p.y, bx: S.b.x,
        charges: S.charges, ult: OS.G.ult, pstate: S.p.st, combo: S.p.combo, elapsed: S.elapsed };
    }
  };
  if (TEST) {
    hooks.start = (hero, stage, preset) => startRun(hero || 'sara', stage || 0, preset === undefined ? 1 : preset);
    hooks.warp = t => { if (OS.G) OS.G.t = t; };
    hooks.xp = n => { if (OS.G) { OS.G.xp += n; } };
    hooks.hurt = n => { if (OS.G) OS.G.p.hp = Math.max(1, OS.G.p.hp - n); };
    hooks.bossNow = i => { if (OS.G) OS.startWarn(i === undefined ? 0 : i); };
    hooks.finishWarn = () => { if (OS.G && OS.mode === 'warn') OS.G.warnT = 2; };
    hooks.finishTrans = () => { if (OS.TR) OS.TR.t = OS.TR.dur; };
    hooks.bossWin = () => { if (OS.S) OS.sideHitBoss(1e9, 0); };
    hooks.bossHp = f => { if (OS.S) OS.S.b.hp = OS.S.b.maxhp * f; };
    hooks.hurtSide = n => { if (OS.S) OS.hurtSide(n, 'test'); };
    hooks.ult = n => { if (OS.G) OS.G.ult = n; };
    hooks.charges = n => { if (OS.S) OS.S.charges = n; };
    hooks.pick = i => { const b = ov.querySelector(`.card[data-i="${i}"]`); if (b) b.click(); };
    hooks.roll = () => curCards.map(c => c.kind + ':' + c.id);
    hooks.overlay = () => ov.className;
    hooks.levelNow = () => { if (OS.G) { OS.G.xp = OS.G.next; } };
    hooks.unlock = () => { OS.unlockAll = true; };
    hooks.give = n => { OS.G.weapons.reed = 5; OS.G.pas.area = 1; OS.G.pas.luck = 3; };
    hooks.citrus = n => { OS.meta.citrus = n; OS.saveMeta(); };
    hooks.resetMeta = () => { try { localStorage.removeItem('os_meta_v1'); localStorage.removeItem('os_log'); } catch (e) { } OS.loadMeta(); };
    hooks.setLang = l => { I18N.setLang(l); applyStatic(); if (OS._rerender) OS._rerender(); };
    hooks.freeze = f => { OS.freeze = !!f; };   /* 검증용 — 프레임을 멈춰 이펙트를 정확히 캡처 */
    hooks.dodge = () => { if (OS.S) { OS.S.p.st = 'dodge'; OS.S.p.dodgeT = .3; OS.S.p.buffT = 1.5; } };
    hooks.winStage = () => { if (OS.G) { OS.G.finalWon = true; OS.G.victoryT = .01; } };
  }
  window.__OS = hooks;

  OS.boot();
})();
