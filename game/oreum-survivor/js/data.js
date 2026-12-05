'use strict';
/* =====================================================================
   탐라 500장군 · 오름 서바이버 — 데이터/상수
   상세 설계서 v1 (12.1 CFG, 5~10장) 값을 그대로 옮김.
   ===================================================================== */

const CFG = {
  FIELD_END: 540, BOSS_TIMES: [300, 540],
  HM_B: 0.40, HM_C: 0.045, DM_B: 0.05, SM_B: 0.025, SM_CAP: 120, XS_B: 0.20,
  EPS:      [1.0, 1.4, 1.8, 2.2, 2.6, 2.8, 3.1, 3.4, 3.7, 4.0, 4.2],
  BATCH:    [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3],
  INTERVAL: [1.0, 0.7, 0.55, 0.9, 0.75, 0.7, 0.65, 0.9, 0.8, 0.75, 0.7],
  MIN_ALIVE:[12, 20, 30, 38, 46, 52, 58, 64, 70, 76, 80],
  MAX_ALIVE:[60, 80, 100, 120, 140, 160, 170, 180, 190, 200, 200], MAX_ALIVE_CAP: 200,
  MIX: [
    [100, 0, 0, 0, 0, 0, 0],
    [70, 30, 0, 0, 0, 0, 0],
    [50, 20, 20, 0, 0, 10, 0],
    [40, 15, 15, 10, 0, 10, 10],
    [35, 15, 15, 10, 5, 10, 10],
    [30, 10, 15, 12, 10, 12, 11],
    [28, 10, 14, 12, 12, 12, 12],
    [25, 10, 14, 13, 13, 12, 13],
    [24, 8, 14, 14, 13, 13, 14],
    [22, 8, 14, 14, 14, 14, 14],
    [20, 8, 14, 14, 14, 15, 15]
  ],
  ARCH_HP: { imp: 9, bat: 6, flank: 8, dash: 30, ranged: 14, tank: 46, split: 24 },
  ARCH_XP: { imp: 1, bat: 1, flank: 1, dash: 3, ranged: 3, tank: 5, split: 4 },
  ELITE_HP: 160, ELITE_HP_A: 1.7, ELITE_HP_B: 0.35,
  RING_AT: [120, 240, 390, 480], RING_N: [18, 24, 28, 32], RING_R0: 330, RING_HOLD: 0.9, RING_SHRINK: 55, RING_GAP: 2,
  XP_NEED: L => (L + 2) * (L + 3), ORB_CAP: 120,
  BOSS_HIT_EQ: [110, 150], BOSS_ENRAGE_SEC: 120, BOSS_TELE_MIN: 0.5, BOSS_MID_DMG: 0.85,
  STAGE: [
    { hp: 1.00, dmg: 1.00, eps: 1.00, xp: 1.00, bossHp: 1.00, bossDmg: 1.00, citrus: 1.0 },
    { hp: 1.10, dmg: 1.08, eps: 1.05, xp: 1.10, bossHp: 1.15, bossDmg: 1.08, citrus: 1.3 },
    { hp: 1.22, dmg: 1.16, eps: 1.10, xp: 1.20, bossHp: 1.30, bossDmg: 1.16, citrus: 1.6 },
    { hp: 1.36, dmg: 1.24, eps: 1.15, xp: 1.30, bossHp: 1.45, bossDmg: 1.24, citrus: 2.0 },
    { hp: 1.52, dmg: 1.32, eps: 1.20, xp: 1.40, bossHp: 1.60, bossDmg: 1.32, citrus: 2.5 }
  ],
  /* 난이도 프리셋 — 해담님 피드백(2026-12-06 "쉬움도 너무 어렵다", "확 낮추면 재미없다")으로
     체력·공격력만 소폭 낮추고, 쉬움의 경험치 역차별(xp 1 미만)을 없앴다. */
  PRESET: [
    { hp: 0.70, dmg: 0.60, eps: 0.80, boss: 0.80, xp: 1.05 },
    { hp: 0.90, dmg: 0.85, eps: 0.95, boss: 0.93, xp: 1.00 },
    { hp: 1.08, dmg: 1.05, eps: 1.05, boss: 1.10, xp: 1.15 }
  ],
  PRESET_NAME: ['쉬움', '보통', '어려움'],
  SLOTS_W: 4, SLOTS_P: 4, MAXL_U: 8, MAXL_S: 5, MAXL_P: 5,
  CARD_W: { uniq: 8, ownSub: 6, newSub: 4, ownPas: 4, newPas: 3 },
  REROLL: 2, BANISH: 1, LEVELUP_LOCK: 0.6, LEVELUP_INV: 1.0, HURT_INV: 0.6, HURT_INV_SIDE: 0.9,
  ULT_MIN_LVL: 6, ULT_PER_KILL: 0.35, ULT_ELITE: 10, ULT_RING: 8,
  SKILL_CHARGE_REGEN: 18,
  CAP: { bullets: 40, proj: 60, parts: 200, txt: 40 },
  WORLD: 2600,
  PLAYER_SPD: 128,
  PLAYER_HP: 100,
  DMG_CAP_PCT: 0.15,
  RANGED_MAX: [6, 6, 6, 6, 6, 6, 10, 10, 10, 10, 10]
};

/* 장군 5명 */
const HEROES = {
  sara:     { id: 'sara', name: '사라', col: '#b9a6e8', col2: '#6f57b5', shape: 'circle', w: 'mist',
              desc: '안개를 깔아 주변 적을 느리게 하고 계속 깎아요', tag: '둔화·지속 피해',
              skill: '안개 장막', ult: '운무 소환' },
  saebyeol: { id: 'saebyeol', name: '새별', col: '#ff7a3d', col2: '#a83212', shape: 'tri', w: 'fire',
              desc: '불꽃 회오리가 몸 주위를 돌며 태워요', tag: '근접 방어·밀치기',
              skill: '불꽃 회오리', ult: '들불 폭발' },
  songak:   { id: 'songak', name: '송악', col: '#d0a160', col2: '#7c5325', shape: 'square', w: 'rock',
              desc: '바위 방패를 굴려 앞의 적을 밀어내며 부숴요', tag: '관통·강한 넉백',
              skill: '바위 굴리기', ult: '바위 사태' },
  biyang:   { id: 'biyang', name: '비양', col: '#4fd1b5', col2: '#1d7a68', shape: 'diamond', w: 'wind',
              desc: '회오리로 적을 한곳에 끌어모아 갈아요', tag: '군중 제어·광역',
              skill: '회오리', ult: '대돌풍' },
  muljang:  { id: 'muljang', name: '물장', col: '#4aa3ff', col2: '#1c5b9c', shape: 'hex', w: 'chain',
              desc: '물사슬이 적 사이를 튕기며 연달아 쳐요', tag: '단일 폭딜·연쇄',
              skill: '물사슬', ult: '호수 물기둥' }
};

/* 고유 무기 Lv1~8 (8.2절) — 값은 표 그대로 */
const UNIQ = {
  mist: { name: '사라의 안개', pair: 'area', kind: 'mist',
    dmg: [8, 11, 14, 17, 20, 23, 26, 30], tick: [.45, .45, .45, .45, .45, .45, .42, .40],
    rad: [72, 86, 100, 114, 128, 142, 156, 170], slow: [.4, .4, .4, .4, .5, .5, .5, .6],
    desc: ['안개 범위·피해 증가', '반경과 피해가 커져요', '주변을 더 넓게 느리게 해요'],
    awake: { name: '사라의 운해', dmg: 36, tick: .30, rad: 250, slow: .75, vuln: .20,
             desc: '피해 36 · 반경 250 · 둔화 75% · 안개 속 적이 받는 피해 +20%' } },
  fire: { name: '새별의 불꽃 회오리', pair: 'cd', kind: 'fire',
    dmg: [12, 16, 20, 24, 28, 32, 36, 40], cd: [.45, .45, .45, .45, .45, .45, .45, .40],
    rad: [65, 70, 75, 80, 85, 90, 95, 100], n: [2, 3, 4, 5, 6, 6, 7, 8],
    desc: ['불꽃 1개 추가·피해 증가', '공전 반경과 불꽃 수가 늘어요', '주위를 촘촘히 태워요'],
    awake: { name: '새별의 들불', dmg: 48, n: 10, rad: 120, cd: .4, waveEvery: 3, waveRad: 260, waveDmg: 60, burn: 3, burnDps: 10,
             desc: '불꽃 10개 · 반경 120 · 피해 48 · 3초마다 들불 파동' } },
  rock: { name: '송악의 바위 방패 돌진', pair: 'armor', kind: 'rock',
    dmg: [23, 30, 37, 44, 51, 57, 63, 70], cd: [1.47, 1.34, 1.21, 1.08, .95, .90, .85, .80],
    rad: [18, 20, 22, 24, 26, 27, 28, 30], life: [1.5, 1.5, 1.5, 1.5, 1.5, 1.6, 1.8, 2.0],
    desc: ['바위 피해·크기 증가, 3·4·5레벨에 갈래 추가', '바위가 더 단단해져요', '갈래가 늘고 멀리 날아가요'],
    awake: { name: '송악의 절벽 방패', dmg: 84, forks: 6, rad: 30, bounce: true, knock: 1.5, shield: true,
             desc: '갈래 6 · 피해 84 · 벽에서 1번 튕김 · 발동 시 방어막 1회' } },
  wind: { name: '비양의 회오리 끌기', pair: 'spd', kind: 'wind',
    dps: [16, 21, 26, 31, 36, 43, 51, 60], cd: [2.35, 2.10, 1.85, 1.60, 1.35, 1.20, 1.05, .90],
    rad: [74, 84, 94, 104, 114, 124, 134, 144], life: [2.5, 2.8, 3.1, 3.4, 3.7, 4.0, 4.3, 4.6],
    desc: ['회오리 범위·지속 증가', '더 넓게 오래 끌어모아요', '회오리가 강해져요'],
    awake: { name: '비양의 태풍', dps: 48, rad: 150, life: 5.0, n: 2, boomDmg: 120, boomRad: 160,
             desc: '회오리 2개 · DPS 48 · 반경 150 · 사라질 때 폭발 120' } },
  chain: { name: '물장의 물사슬', pair: 'might', kind: 'chain',
    dmg: [15, 20, 25, 30, 35, 42, 50, 58], cd: [1.27, 1.14, 1.01, .88, .75, .70, .65, .60],
    hits: [4, 5, 6, 7, 8, 9, 10, 11], range: 230, jump: 150,
    desc: ['튕김 1회 추가·피해 증가', '더 많은 적을 연달아 쳐요', '연쇄가 길어져요'],
    awake: { name: '물장의 호수', dmg: 70, hits: 14, cd: .50, rippleEvery: 6, rippleRad: 220, rippleDmg: 80,
             desc: '타격 14 · 피해 70 · 재사용 0.50초 · 6초마다 파문 80' } }
};

/* 보조 무기 8종 Lv1~5 (8.3절) */
const SUBS = {
  reed:  { name: '억새 화살', pair: 'spd', kind: 'reed',
    dmg: [14, 18, 22, 26, 30], cd: [1.0, .9, .9, .8, .8], n: [1, 1, 2, 2, 3], pierce: [1, 1, 1, 2, 3],
    desc: '가장 가까운 적에게 자동 조준, 관통',
    awake: { name: '바람 화살비', n: 6, pierce: 5, bounce: true, desc: '발 수 6 · 관통 5 · 화면 가장자리에서 1번 반사' } },
  boom:  { name: '동백 부메랑', pair: 'area', kind: 'boom',
    dmg: [18, 22, 26, 30, 36], cd: [2.2, 2.1, 2.0, 1.9, 1.7], n: [1, 1, 2, 2, 3], range: [160, 180, 200, 220, 240],
    desc: '나갔다 돌아오며 왕복 2번 피해',
    awake: { name: '동백 꽃비', n: 4, rangeMul: 1.5, petals: 8, petalDmg: 15, desc: '개수 4 · 반경 ×1.5 · 돌아올 때 꽃잎 8개' } },
  harp:  { name: '해녀 작살', pair: 'might', kind: 'harp',
    dmg: [26, 32, 40, 48, 60], cd: [1.8, 1.7, 1.6, 1.5, 1.4], n: [1, 1, 1, 2, 2], len: 320,
    desc: '진행 방향으로 긴 관통 직선',
    awake: { name: '용왕 삼지창', n: 3, mul: 1.6, desc: '3갈래 · 피해 ×1.6' } },
  thun:  { name: '한라 천둥', pair: 'cd', kind: 'thun',
    dmg: [30, 38, 46, 54, 64], cd: [2.4, 2.2, 2.0, 1.8, 1.6], n: [1, 2, 2, 3, 4], rad: [38, 38, 42, 42, 46],
    desc: '화면 안 무작위 적 위에 낙뢰',
    awake: { name: '한라 뇌우', n: 7, cd: 1.1, every: 5, fullDmg: 40, desc: '낙뢰 7 · 재사용 1.1초 · 5번째 시전마다 화면 전체 번개' } },
  mine:  { name: '화산송이 지뢰', pair: 'armor', kind: 'mine',
    dmg: [40, 50, 60, 72, 86], cd: [3.0, 2.8, 2.6, 2.4, 2.2], n: [1, 1, 1, 2, 2], rad: [56, 62, 68, 76, 84],
    desc: '발밑에 지뢰 설치, 적이 닿거나 2.5초 뒤 폭발',
    awake: { name: '분화', radMul: 1.3, pool: 3, poolDmg: 15, desc: '폭발 후 용암 웅덩이 3초 · 반경 +30%' } },
  conch: { name: '소라 나팔', pair: 'regen', kind: 'conch',
    dmg: [10, 14, 18, 22, 26], cd: [4.5, 4.2, 3.9, 3.6, 3.3], rad: [110, 125, 140, 155, 170], knock: 120, stun: .4,
    desc: '주기적으로 원형 파동, 밀치고 낮은 피해',
    awake: { name: '산호 대나팔', rad: 240, knockMul: 1.5, stun: 1.0, desc: '반경 240 · 넉백 ×1.5 · 기절 1.0초' } },
  cloth: { name: '갈옷 방어막', pair: 'hp', kind: 'cloth',
    boom: [0, 0, 20, 20, 60], cd: [12, 10.5, 9, 7.5, 6], rad: [0, 0, 60, 60, 90],
    desc: '다음 피격 1회 무효, 재충전 (Lv3부터 깨질 때 폭발)',
    awake: { name: '설문대의 치마', shields: 2, boom: 140, cd: 4.5, rad: 110, desc: '방어막 2겹 · 폭발 140 · 재충전 4.5초' } },
  stone: { name: '돌 던지기', pair: 'wis', kind: 'stone',
    dmg: [22, 28, 34, 42, 50], cd: [1.6, 1.5, 1.4, 1.3, 1.2], n: [1, 1, 2, 2, 3], rad: [30, 32, 34, 36, 40],
    desc: '포물선으로 가까운 적 밀집 지점에 투석',
    awake: { name: '오백장군 투석', n: 5, shards: 4, shardDmg: 20, rad: 56, desc: '돌 5개 · 착탄 후 파편 4방 · 폭발 반경 56' } }
};

/* 패시브 10종 (8.4절) */
const PASC = {
  might: { name: '장군의 기백', d: '모든 공격 피해 +12%', col: '#ff6b6b', max: 5 },
  spd:   { name: '오름 바람', d: '이동 속도 +10%', col: '#9be37a', max: 5 },
  hp:    { name: '한라의 기운', d: '최대 HP +20, 즉시 30 회복', col: '#ff9ec7', max: 5 },
  mag:   { name: '억새 손길', d: '구슬 흡수 범위 +40%', col: '#7ee0ff', max: 5 },
  cd:    { name: '빠른 손', d: '재사용 시간 −8% (최소 ×0.6)', col: '#ffd76a', max: 5 },
  regen: { name: '감귤 기운', d: '초당 HP 회복 +0.6', col: '#ffa94d', max: 5 },
  area:  { name: '설문대의 품', d: '무기 범위 +10%', col: '#c9a2ff', max: 5 },
  armor: { name: '갈옷', d: '받는 피해 −6%', col: '#b0b6c4', max: 5 },
  wis:   { name: '한라봉 지혜', d: '구슬 경험치 +8%', col: '#ffb0e0', max: 5 },
  luck:  { name: '동백 행운', d: '4번째 카드·상자 확률 증가, Lv3 리롤+1, Lv5 제외+1', col: '#ff87b0', max: 5 }
};

/* 적 아키타입 7종 + 엘리트 3종 (6.1절) */
const ARCH = {
  imp:    { name: '불턱 도깨비', hp: 9, spd: 58, dmg: 7, r: 10, xp: 1, col: '#e0533d', shape: 'circle', move: 'chase', first: 0 },
  bat:    { name: '까막 박쥐', hp: 6, spd: 95, dmg: 7, r: 8, xp: 1, col: '#8b5fd0', shape: 'tri', move: 'chase', first: 40 },
  flank:  { name: '바람 노루', hp: 8, spd: 80, dmg: 6, r: 9, xp: 1, col: '#e6b34a', shape: 'diamond', move: 'flank', first: 120 },
  dash:   { name: '검은 멧돼지', hp: 30, spd: 50, dmg: 10, r: 13, xp: 3, col: '#4a3a3a', shape: 'hex6', move: 'dash', first: 180, dashSpd: 340, dashDmg: 14 },
  ranged: { name: '불덩이 도채비', hp: 14, spd: 45, dmg: 4, r: 10, xp: 3, col: '#ff8a3d', shape: 'star', move: 'ranged', first: 240, fire: 2.6, bullet: 6 },
  tank:   { name: '돌하르방 병정', hp: 46, spd: 38, dmg: 12, r: 17, xp: 5, col: '#80838c', shape: 'square', move: 'chase', first: 120, knockRes: .4, slowRes: .5 },
  split:  { name: '물방울 도깨비', hp: 24, spd: 52, dmg: 6, r: 12, xp: 2, col: '#4aa3ff', shape: 'circle', move: 'chase', first: 180, splits: true },
  elite_a:{ name: '장수 (탱커형)', hp: 160, spd: 48, dmg: 16, r: 22, xp: 40, col: '#c0307a', shape: 'hex', move: 'chase', elite: true, aura: 90 },
  elite_b:{ name: '쾌속 장수', hp: 110, spd: 60, dmg: 14, r: 18, xp: 40, col: '#d65a9c', shape: 'hex', move: 'dash', elite: true, dashSpd: 360, dashDmg: 18, dash2: true },
  elite_c:{ name: '술사 장수', hp: 90, spd: 42, dmg: 10, r: 18, xp: 40, col: '#9a4fd1', shape: 'hex', move: 'ranged', elite: true, fire: 3.5, bullet: 8, radial: 10 }
};
const ARCH_ORDER = ['imp', 'bat', 'flank', 'dash', 'ranged', 'tank', 'split'];

/* 엘리트 등장 표 (6.4절) */
const ELITE_SCHEDULE = [
  { t: 60,  list: ['elite_a'], chest: 1 },
  { t: 150, list: ['elite_b'] },
  { t: 210, list: ['elite_a'], chest: '80' },
  { t: 270, list: ['elite_c'] },
  { t: 350, list: ['elite_b'] },
  { t: 405, list: ['elite_c'] },
  { t: 450, list: ['elite_a', 'elite_b'], chest: '750' },
  { t: 495, list: ['elite_c'] }
];

/* 스테이지 5곳 (7.3~7.7절) */
const STAGES = [
  {
    id: 'saebyeol', name: '새별오름', no: 1, gimmick: 'gust',
    gimmickName: '억새 바람 (돌풍)', gimmickDesc: '45초마다 돌풍이 불어 모두를 밀어냅니다',
    mid: '억새 수문장', final: '들불 도깨비 대장', bossCol: '#a77bff', bossCol2: '#3a2458',
    field: { base: '#3f6b34', ring: ['#44723a', '#4b7c3f', '#548745', '#5d914b', '#689c52', '#73a65a'], deco: 'grass', fog: null },
    side: { sky: ['#1b1530', '#53365e', '#d9845a'], far: '#3b2c4d', mid: '#2e4a2c', ground: ['#6c9a54', '#4f8240', '#2f5226'], accent: 'rgba(235,215,160,.7)' },
    patterns: [
      { k: 'charge', tele: .80, dmg: 16, spd: 390, dur: 1.8, rec: .9, name: '불꽃 돌진' },
      { k: 'slam', tele: .60, dmg: 14, wave: 14, height: 210, name: '도약 내려찍기' },
      { k: 'orb', tele: .55, dmg: 10, n: 3, name: '불씨 구슬' }
    ]
  },
  {
    id: 'sara', name: '사라오름', no: 2, gimmick: 'fog',
    gimmickName: '산정호수 안개', gimmickDesc: '60초마다 15초 안개. 구슬 경험치 +20%',
    mid: '안개 파수 뱀', final: '산정호수의 큰 구렁이', bossCol: '#8fd3c7', bossCol2: '#1f4a45',
    field: { base: '#3a5c4f', ring: ['#3f6656', '#456f5d', '#4c7864', '#53816b', '#5a8a72', '#61937a'], deco: 'forest', fog: '#7fa8a0' },
    side: { sky: ['#26334a', '#5f7a99', '#c9d6e3'], far: '#53657d', mid: '#3d5a58', ground: ['#4c6f64', '#3b5a52', '#2a4540'], accent: 'rgba(180,215,225,.6)' },
    patterns: [
      { k: 'tail', tele: .70, dmg: 14, spd: 340, rec: 1.0, name: '꼬리 쓸기' },
      { k: 'mist', tele: .80, dmg: 4, n: 3, dur: 3.0, gap: 110, name: '독안개 뿜기' },
      { k: 'lunge', tele: .65, dmg: 15, spd: 420, dist: 300, rec: 1.0, name: '물기 돌진' }
    ]
  },
  {
    id: 'songak', name: '송악산', no: 3, gimmick: 'sea',
    gimmickName: '절벽과 파도', gimmickDesc: '바다는 벽. 50초마다 큰 파도가 해안을 훑습니다',
    mid: '갯바위 집게 졸개', final: '파도 거인', bossCol: '#ff9d6b', bossCol2: '#5a2a1a',
    field: { base: '#4a5a3c', ring: ['#4f5f40', '#546544', '#596b48', '#5e714c', '#637750', '#687d54'], deco: 'cliff', sea: '#1b5f8a' },
    side: { sky: ['#14203a', '#2f5b8f', '#f0a46b'], far: '#1f2f4d', mid: '#1b5f8a', ground: ['#3b3b42', '#2a2a31', '#1d1d22'], accent: 'rgba(210,240,255,.55)' },
    patterns: [
      { k: 'claw', tele: .70, dmg: 18, rec: 1.1, name: '집게 내려찍기' },
      { k: 'wave', tele: 1.00, dmg: 14, spd: 280, name: '큰 파도' },
      { k: 'bubble', tele: .55, dmg: 10, n: 5, name: '물방울포' }
    ]
  },
  {
    id: 'biyang', name: '비양봉', no: 4, gimmick: 'lava',
    gimmickName: '분화구·용암 분출', gimmickDesc: '6초마다 용암이 분출합니다 (5분 뒤 4초)',
    mid: '화산송이 거수', final: '용암 거인', bossCol: '#ff7a2a', bossCol2: '#4a1a0e',
    field: { base: '#5a4636', ring: ['#5e4a39', '#634e3c', '#68523f', '#6d5642', '#725a45', '#775e48'], deco: 'lava', crater: '#3a241c', lava: '#ff6a2a' },
    side: { sky: ['#2a0f1a', '#7a2e2a', '#ff9a4a'], far: '#3d1d1d', mid: '#4a2a22', ground: ['#5a3a2c', '#3a241c', '#241310'], accent: 'rgba(255,120,60,.7)' },
    patterns: [
      { k: 'volcano', tele: 1.00, dmg: 16, n: 3, gap: 130, rec: .8, name: '용암 분출' },
      { k: 'drop', tele: .60, dmg: 10, n: 5, burn: 4, name: '화산탄 비' },
      { k: 'burst', tele: .90, dmg: 14, spd: 320, rec: 1.2, name: '몸통 폭발' }
    ]
  },
  {
    id: 'muljang', name: '물장오리오름', no: 5, gimmick: 'pond',
    gimmickName: '연못·소용돌이', gimmickDesc: '물가는 느려지고, 45초마다 소용돌이가 끌어당깁니다',
    mid: '물장 수호 잉어', final: '물장오리 이무기', bossCol: '#5fd3d8', bossCol2: '#12494d',
    field: { base: '#2f5f4f', ring: ['#346858', '#3a7161', '#407a6a', '#468373', '#4c8c7c', '#529585'], deco: 'pond', pond: '#2f6b7a', deep: '#1d4854' },
    side: { sky: ['#0f1a2a', '#2a4a6a', '#7fb0c8'], far: '#1e3a45', mid: '#2f6b7a', ground: ['#3f6f5a', '#2d5545', '#1f3a30'], accent: 'rgba(170,230,230,.6)' },
    patterns: [
      { k: 'pillar', tele: .90, dmg: 16, n: 3, gap: 120, rec: .5, name: '물기둥' },
      { k: 'whip', tele: .60, dmg: 14, rec: 1.0, name: '물 채찍' },
      { k: 'bubble', tele: .55, dmg: 10, n: 5, wet: true, name: '물방울 탄막' }
    ]
  }
];

/* 감귤 메타 업그레이드 (10장) */
const META_UP = [
  { id: 'hp',     name: '튼튼한 몸',    eff: '시작 최대 HP +6',   max: 5, cost: 40 },
  { id: 'might',  name: '장군의 기운',  eff: '피해 +2%',          max: 5, cost: 60 },
  { id: 'spd',    name: '빠른 발',      eff: '이동 속도 +2%',     max: 5, cost: 40 },
  { id: 'mag',    name: '넓은 손',      eff: '구슬 흡수 +8%',     max: 5, cost: 30 },
  { id: 'wis',    name: '지혜',         eff: '구슬 XP +2%',       max: 5, cost: 50 },
  { id: 'reroll', name: '리롤 늘리기',  eff: '리롤 +1',           max: 2, cost: 150 },
  { id: 'banish', name: '제외 늘리기',  eff: '제외 +1',           max: 2, cost: 150 },
  { id: 'revive', name: '오름의 가호',  eff: '판당 1회 부활',     max: 1, cost: 600 }
];
const META_COST_MUL = [1, 2, 3, 5, 8];

/* ---------------------------------------------------------------------
   인게임 광고판 — 게임 진행에 방해되지 않는 자리만 쓴다.
     · screen : 타이틀·일시정지·결과 화면의 콘텐츠 아래 얇은 배너 (pointer-events:none)
     · world  : 필드 배경 레이어의 돌비석/안내판. 적·구슬·플레이어보다 아래에 그려지고
                충돌·판정·입력이 전혀 없어 지나가며 보기만 한다.
   문구만 바꾸면 슬롯 내용이 바뀐다. ADS.on=false 면 둘 다 그리지 않는다.
   --------------------------------------------------------------------- */
const ADS = {
  on: true,
  label: 'IN-GAME AD',
  sponsor: '90초 과학',
  line: '제주 오름의 과학, 90초에 한 조각',
  handle: '@headamscience',
  world: [
    { id: 'spawn-w', dx: -95, dy: -165, rot: -0.045, head: '오름 안내', sub: '쉬는 틈에 90초' },
    { id: 'spawn-e', dx: 95, dy: 205, rot: 0.05, head: '탐라 기록', sub: '@headamscience' }
  ]
};

window.OSD = { CFG, HEROES, UNIQ, SUBS, PASC, ARCH, ARCH_ORDER, ELITE_SCHEDULE, STAGES, META_UP, META_COST_MUL, ADS };
