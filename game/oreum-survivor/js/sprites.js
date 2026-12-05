'use strict';
/* =====================================================================
   스프라이트 로더 — 규격(설계서 확정 A안 + 월드/보스 팩)
     field : 셀 128×128, 발선 y=118
     side  : 셀 304×256, 발선 y=236, 몸 중심축 x=161
     boss  : 셀 384×320, 발선 y=292, 몸 중심축 x=192
     item  : 셀 64×64
   assets/manifest.json 에 실제로 있는 파일만 요청한다.
   (없는 파일은 조용히 도형 폴백 → 콘솔 404 없음)
   ===================================================================== */
const SPRITE_SPEC = {
  field: { w: 128, h: 128, feet: 118 },
  side:  { w: 304, h: 256, feet: 236, axis: 161 },
  boss:  { w: 384, h: 320, feet: 292, axis: 192 },
  item:  { w: 64, h: 64, feet: 64, axis: 32 },
  mob:   { w: 128, h: 128, feet: 112 },
  /* 보스 탄 — boss_bullet.png 4프레임, 셀 128×128, 내용 중심 정렬 */
  proj:  { w: 128, h: 128, feet: 64, axis: 64 },
  /* 내려찍기 충격파 — boss_shockwave.png 8프레임, 셀 256×160, 지면 접점 y=148 */
  shock: { w: 256, h: 160, feet: 148, axis: 128 }
};

/* 적 아키타입 → 스프라이트. 전용 원화가 없는 타입은 파생본(색조)을 쓴다.
   bodyH : 원화 셀 안 몸높이(px, SPEC.md) — 화면 키를 맞출 때 나눈다.
   h     : 필드에 그릴 몸높이(px) */
const ENEMY_ART = {
  imp:     { spec: { w: 128, h: 128, feet: 118 }, frames: 2, bodyH: 84,  h: 42 },
  bat:     { spec: { w: 128, h: 128, feet: 104 }, frames: 2, bodyH: 82,  h: 36 },
  tank:    { spec: { w: 160, h: 160, feet: 148 }, frames: 4, bodyH: 132, h: 64 },
  dash:    { spec: { w: 144, h: 144, feet: 132 }, frames: 4, bodyH: 116, h: 54 },
  flank:   { spec: { w: 128, h: 128, feet: 118 }, frames: 2, bodyH: 84,  h: 34 },
  ranged:  { spec: { w: 128, h: 128, feet: 118 }, frames: 2, bodyH: 84,  h: 40 },
  split:   { spec: { w: 128, h: 128, feet: 118 }, frames: 2, bodyH: 84,  h: 30 },
  elite_a: { spec: { w: 160, h: 160, feet: 148 }, frames: 4, bodyH: 132, h: 90 },
  elite_b: { spec: { w: 144, h: 144, feet: 132 }, frames: 4, bodyH: 116, h: 76 },
  elite_c: { spec: { w: 128, h: 128, feet: 118 }, frames: 2, bodyH: 84,  h: 68 }
};

/* manifest.json 의 frames 값 (실제 스트립 프레임 수). 없으면 위 기본값을 쓴다. */
const ART_FRAMES = {};
function frameCount(key, def) {
  const n = ART_FRAMES[key];
  return (n > 0 ? n : def);
}

const HERO_FRAMES = [
  ['field_idle', 'field', 1], ['field_walk', 'field', 4], ['field_hit', 'field', 1], ['field_down', 'field', 2],
  ['side_idle', 'side', 2], ['side_run', 'side', 6], ['side_jump', 'side', 3],
  ['side_attack1', 'side', 1], ['side_attack2', 'side', 1], ['side_attack3', 'side', 1],
  ['side_roll', 'side', 1], ['side_hit', 'side', 2], ['side_down', 'side', 3]
];

const HERO_IDS = ['sara', 'saebyeol', 'songak', 'biyang', 'muljang'];
const IMG = {};              // key -> Image
const SPRITE_STATE = {};     // key -> true/false
let sprLoaded = 0, sprTotal = 0, sprDone = false;
const sprWaiters = [];

function sprKey(hero, frame) { return 'hero:' + hero + ':' + frame; }
function done() {
  if (!sprDone && sprLoaded >= sprTotal) { sprDone = true; sprWaiters.splice(0).forEach(f => { try { f(); } catch (e) { } }); }
}
function trackImage(key, src) {
  sprTotal++;
  const im = new Image();
  im.decoding = 'async';
  im.onload = () => { SPRITE_STATE[key] = im.naturalWidth > 0; sprLoaded++; done(); };
  im.onerror = () => { SPRITE_STATE[key] = false; sprLoaded++; done(); };
  im.src = src;
  IMG[key] = im;
}
function onSpritesReady(fn) { if (sprDone) fn(); else sprWaiters.push(fn); }
function loadManifest() {
  let list = null;
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', 'assets/manifest.json', false);
    xhr.send(null);
    if (xhr.status >= 200 && xhr.status < 300) list = JSON.parse(xhr.responseText);
  } catch (e) { list = null; }
  if (!list) { sprDone = true; sprWaiters.splice(0).forEach(f => { try { f(); } catch (e) { } }); return; }
  const fr = list.frames || {};
  for (const k in fr) ART_FRAMES[k] = fr[k];
  for (const a in ENEMY_ART) {
    if (fr['enemy_' + a] > 0) ENEMY_ART[a].frames = fr['enemy_' + a];
  }
  const heroes = list.heroes || {};
  for (const hero of HERO_IDS) {
    const frames = heroes[hero] || [];
    for (const [frame] of HERO_FRAMES) {
      if (frames.indexOf(frame) < 0) continue;
      trackImage(sprKey(hero, frame), 'assets/heroes/' + hero + '/' + frame + '.png');
    }
  }
  for (const a of (list.enemies || [])) trackImage('mob:' + a, 'assets/enemies/enemy_' + a + '.png');
  for (const b of (list.bosses || [])) trackImage('boss:' + b, 'assets/bosses/boss_' + b + '.png');
  for (const b of (list.bossesMid || [])) trackImage('bossmid:' + b, 'assets/bosses/boss_mid_' + b + '.png');
  for (const it of (list.items || [])) trackImage('item:' + it, 'assets/items/item_' + it + '.png');
  for (const bg of (list.bg || [])) trackImage('bg:' + bg, 'assets/bg/bg_' + bg + '.jpg');
  /* 보스 탄·충격파 */
  for (const fx of (list.bossFx || [])) trackImage('fx:' + fx, 'assets/bosses/boss_' + fx + '.png');
  /* 이음매 없는 타일 배경 (경로를 manifest 가 그대로 가진다) */
  const tiles = list.tiles || {};
  for (const tk in tiles) trackImage('tile:' + tk, tiles[tk]);
  done();
}

function imgReady(key) { return !!(IMG[key] && SPRITE_STATE[key] && IMG[key].naturalWidth > 0); }
function getImg(key) { return imgReady(key) ? IMG[key] : null; }
function heroHasField(hero) { return imgReady(sprKey(hero, 'field_idle')); }
function heroHasSide(hero) { return imgReady(sprKey(hero, 'side_idle')); }
function mobKey(arch) { return 'mob:' + arch; }

/* 셀 하나를 그린다. (dx, dy)는 발선 중앙 위치, s는 배율 */
function drawCell(c, im, spec, frameIdx, dx, dy, s, mirror) {
  if (!im) return false;
  const fw = spec.w, fh = spec.h;
  const sx = frameIdx * fw;
  if (sx + fw > im.naturalWidth + 1) return false;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(dx, dy);
  if (mirror) c.scale(-1, 1);
  const axis = spec.axis !== undefined ? spec.axis : fw / 2;
  c.drawImage(im, sx, 0, fw, fh, -axis * s, -spec.feet * s, fw * s, fh * s);
  c.restore();
  return true;
}

/* 필터를 건 채 그리는 변형 (보스 중간/최종 색조·피격 플래시). 미지원 브라우저는 필터 무시 */
function drawCellFiltered(c, im, spec, frameIdx, dx, dy, s, mirror, filter, alpha) {
  if (!im) return false;
  const fw = spec.w, fh = spec.h;
  const sx = frameIdx * fw;
  if (sx + fw > im.naturalWidth + 1) return false;
  c.save();
  c.imageSmoothingEnabled = false;
  if (filter) { try { c.filter = filter; } catch (e) { } }
  if (alpha !== undefined) c.globalAlpha = alpha;
  c.translate(dx, dy);
  if (mirror) c.scale(-1, 1);
  const axis = spec.axis !== undefined ? spec.axis : fw / 2;
  c.drawImage(im, sx, 0, fw, fh, -axis * s, -spec.feet * s, fw * s, fh * s);
  c.restore();
  return true;
}

/* ---------- 미리 축소한 스프라이트 캐시 ----------
   소프트웨어 래스터라이저에서 매 프레임 축소 drawImage 가 비싸므로
   (셀×배율×반전) 조합을 한 번만 캔버스로 만들어 두고 1:1 로 그린다. */
const SCALED = {};
function spriteCanvas(key, spec, frame, s, flip, filter) {
  const im = getImg(key); if (!im) return null;
  const fw = spec.w, fh = spec.h;
  if (frame * fw + fw > im.naturalWidth + 1) return null;
  const k = key + '|' + frame + '|' + s.toFixed(3) + (flip ? '|m' : '') + (filter ? '|' + filter : '');
  if (SCALED[k]) return SCALED[k];
  const w = Math.max(1, Math.round(fw * s)), h = Math.max(1, Math.round(fh * s));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d');
  x.imageSmoothingEnabled = true;
  try { x.imageSmoothingQuality = 'high'; } catch (e) { }
  if (filter) { try { x.filter = filter; } catch (e) { } }
  if (flip) { x.translate(w, 0); x.scale(-1, 1); }
  x.drawImage(im, frame * fw, 0, fw, fh, 0, 0, w, h);
  SCALED[k] = cv;
  return cv;
}
function drawSprite(c, key, spec, frame, dx, dy, s, mirror, filter) {
  const cv = spriteCanvas(key, spec, frame, s, mirror, filter);
  if (!cv) return false;
  const ax = (spec.axis !== undefined ? spec.axis : spec.w / 2) * s;
  c.drawImage(cv, dx - ax, dy - spec.feet * s);
  return true;
}
function clearSpriteCache() { for (const k in SCALED) delete SCALED[k]; }

function progress() { return { loaded: sprLoaded, total: sprTotal, done: sprDone }; }

loadManifest();
window.OSS = {
  SPRITE_SPEC, ENEMY_ART, HERO_FRAMES, HERO_IDS, IMG, sprKey, mobKey, onSpritesReady, imgReady, getImg,
  heroHasField, heroHasSide, drawCell, drawCellFiltered, drawSprite, spriteCanvas, clearSpriteCache,
  progress, isDone: () => sprDone, ART_FRAMES, frameCount
};
