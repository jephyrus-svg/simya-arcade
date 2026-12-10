'use strict';
/* =====================================================================
   탐라 500장군 · 오름 서바이버 — 다국어(ko / en / ja + 영어 폴백)
   ---------------------------------------------------------------------
   · 사이트 공통 언어 키(`simya-arcade-lang`)를 그대로 쓴다. 결정 순서도
     사이트(lang.js)와 같다: URL ?lang= > localStorage > 브라우저 언어 > ko.
   · ko·en·ja 는 게임의 모든 글자를 번역한다(타이틀·장군·오름·카드·HUD·
     보스 경고·결과·일시정지·감귤 강화까지).
   · zh-Hans·hi·es·pt·id 는 핵심 UI 를 영어로 깔끔하게 폴백한다 — 한국어가
     한 글자도 새지 않게, 사전에 없는 키는 반드시 en → (마지막 수단) ko 순서.
   · 데이터(장군·무기·패시브·오름·강화)의 이름/설명은 OSD 객체를 직접 바꾼다.
     원문은 처음 한 번만 스냅숏해 두고, ko 로 돌아오면 그대로 되돌린다.
   ===================================================================== */
(function (global) {
  var STORE = 'simya-arcade-lang';
  var LANGS = ['ko', 'en', 'ja', 'zh-Hans', 'hi', 'es', 'pt', 'id'];
  var LABEL = { ko: '한국어', en: 'English', ja: '日本語', 'zh-Hans': '中文', hi: 'हिन्दी', es: 'Español', pt: 'Português', id: 'Bahasa Indonesia' };
  var state = { lang: 'ko', missing: [], seen: {} };

  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function normalize(v) {
    var s = String(v == null ? '' : v).toLowerCase().replace(/_/g, '-');
    if (!s) return '';
    if (s.indexOf('zh') === 0) return 'zh-Hans';
    if (s.indexOf('in') === 0) return 'id';
    var two = s.slice(0, 2);
    return LANGS.indexOf(two) >= 0 ? two : '';
  }
  function detect() {
    var l = '';
    try { l = normalize(new URLSearchParams(location.search).get('lang')); } catch (e) { }
    if (!l) { try { l = normalize(global.localStorage.getItem(STORE)); } catch (e) { } }
    if (!l) {
      var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
      for (var i = 0; i < list.length; i++) { var n = normalize(list[i]); if (n) { l = n; break; } }
    }
    return l || 'ko';
  }

  /* ---------------- UI 사전 ---------------- */
  var UI = {
    ko: {
      'doc.title': '탐라 500장군 · 오름 서바이버',
      'lang.label': '언어',

      'title.kicker': '탐라 500장군',
      'title.name': '오름 서바이버',
      'title.tag': '제주 오름 · 5장군 · 5스테이지',
      'title.sub': '이동만 하면 장군이 알아서 싸워요.<br>구슬을 모아 자라고, 5분·9분의 요괴와<br>옆에서 보는 1대1 결투를 벌이세요.',
      'title.start': '모험 시작',
      'title.meta': '감귤 강화 · {n}개 보유',
      'title.help': '조작 · 도움말',
      'title.best': '최고 기록: Lv {lvl} · {t} · 보스 {bk}회',
      'title.clears': '클리어 {n}회 · v{v} 본 게임',
      'title.disclaimer': '등장 요괴와 이야기는 창작입니다.',
      'title.copied': '플레이 기록(JSON)을 복사했습니다.',
      'btn.arcade': '오락실로',
      'clear.stat2': '시간 {t} · 처치 {kills}',
      'ad.head': '오름 안내',

      'help.title': '조작',
      'help.body': '· 필드: 화면을 눌러 끌면 그 자리 기준으로 이동 (자동 공격)<br>· 레벨업: 카드 3~4장 중 하나 선택 · 리롤·제외 가능<br>· 보스전: ◀ ▶(또는 A D) 이동<br>&nbsp;&nbsp;오른손 한 곳 — J 공격 · K 기술 · L 회피 · U 궁극 · I 점프<br>&nbsp;&nbsp;왼손 한 곳 — Z 공격 · X 점프 · C 회피 · V 기술 · F 궁극<br>&nbsp;&nbsp;점프 Space · 회피 Shift 도 됩니다<br>· 회피 직후 첫 공격은 1.25배<br>· 보물 상자는 밟아서 엽니다',
      'btn.back': '뒤로',

      'hero.title': '장군 선택',
      'hero.hint': '장군마다 고유 무기와 궁극기가 다릅니다. 5명 모두 처음부터 열려 있어요.',
      'hero.go': '{name} 장군으로',

      'stage.title': '오름 선택',
      'stage.head': '{hero} 장군 · 적 HP ×{hp} · {gimmick}',
      'stage.locked': '이전 오름을 보통 이상으로 클리어하면 열립니다',
      'stage.mark.easy': '쉬움 클리어',
      'stage.mark.normal': '보통 클리어',
      'stage.mark.hard': '어려움 클리어',
      'stage.start': '{name} 시작',
      'stage.footer': '감귤 보상 ×{x} · 한 판 약 11~12분',
      'preset.0': '쉬움',
      'preset.1': '보통',
      'preset.2': '어려움',

      'lvl.title': '레벨 {lv}',
      'lvl.pick': '· 기술 하나를 고르세요',
      'lvl.banish': '· 제외할 카드를 고르세요',
      'lvl.reroll': '리롤 {n}',
      'lvl.banishBtn': '제외 {n}',
      'lvl.skip': '건너뛰기',
      'lvl.skipHint': '건너뛰면 감귤 한 상자(HP {n} 회복)',
      'tag.uw': '고유 무기', 'tag.sw': '보조 무기', 'tag.newSub': '새 보조 무기',
      'tag.pas': '패시브', 'tag.lb': '한계돌파', 'tag.heal': '회복',
      'card.newSkill': '새 기술',
      'card.lb': '한계돌파 ★{n}',
      'card.lbLv': '모든 무기 피해 +8% (최대 ★3)',
      'card.lbDesc': '더 올릴 것이 없을 때의 마지막 강화',
      'card.heal': '감귤 한 상자',
      'card.healLv': 'HP 25% 회복',
      'card.healDesc': '체력을 회복하고 계속합니다',

      'chest.title': '보물 상자',
      'chest.count': '{n}개 보상',
      'btn.continue': '계속',

      'over.title': '쓰러졌습니다',
      'over.stat1': '{stage} · {hero} 장군',
      'over.stat2': '버틴 시간 {t} · Lv {lvl} · 처치 {kills}',
      'over.stat3': '보스 격파 {n}회',
      'over.gain': '감귤 +{n}',
      'over.note': '이번 판 건진 감귤입니다 (사망 시 60% 정산)',

      'clear.kicker': '오름 정복',
      'clear.best': '최고 기록 Lv {lvl} · {t}',
      'clear.unlocked': '{name}이(가) 열렸습니다!',
      'btn.challenge': '{name} 도전',
      'btn.again': '다시 도전',
      'btn.playAgain': '다시 하기',
      'btn.stage': '오름 선택',
      'btn.title': '타이틀',

      'pause.title': '일시정지',
      'pause.status': '{stage} · {hero} · {t} · Lv {lvl} · 처치 {kills}',
      'pause.resume': '계속하기',
      'set.sound': '소리', 'set.vib': '진동', 'set.shake': '화면 흔들림',
      'set.dmg': '피해 숫자', 'set.lefty': '왼손잡이', 'set.joy': '조이스틱 고정',
      'set.on': '켬', 'set.off': '끔',
      'set.quality': '품질: {q}', 'set.low': '낮음', 'set.auto': '자동',
      'set.music': '음악', 'set.sfx': '효과음',
      'pause.build': '현재 빌드',
      'pause.restart': '이번 판 다시 시작',
      'pause.quit': '그만두고 타이틀',
      'pause.awake': '★각성',

      'meta.title': '감귤 강화',
      'meta.hint': '한 판이 끝나면 감귤이 쌓입니다. 강화는 모든 판에 적용됩니다.',
      'meta.max': '최대',
      'meta.cost': '{n} 감귤',

      'hud.ult': '궁극', 'hud.ultReady': '궁극!', 'hud.skill': '기술',
      'hud.toMid': '중간 보스까지 {t}', 'hud.toFinal': '최종 보스까지 {t}',
      'hud.warn': '대요괴 출현!', 'hud.finalWon': '오름 정복!',
      'hud.kills': '처치 {n}',
      'hud.hint': '화면을 눌러 끌면 이동 · 공격은 자동',
      'hud.victory': '{boss}를 물리쳤습니다',
      'hud.fog': '안개 · 구슬 XP +20%',
      'hud.gust': '돌풍 예고!',
      'hud.escape': '큰 파도! 해안에서 벗어나세요',
      'hud.cells': '{n}칸',
      'hud.elite': '장수',
      'hud.warnBanner': '⚠ {name} 출현',
      'hud.general': '{hero} 장군',
      'hud.midBoss': '{boss} · 중간 보스',
      'hud.defeated': '격파!',
      'hud.skills': '기술 {n}/{m}',
      'hud.pause': '일시정지', 'hud.jump': '점프', 'hud.dodge': '회피',
      'hud.attack': '공격', 'hud.ultBtn': '궁극', 'hud.left': '왼쪽', 'hud.right': '오른쪽',
      'cut.skill': '기술 발동', 'cut.ult': '궁극기'
    },

    en: {
      'doc.title': 'Tamna 500 Generals · Oreum Survivor',
      'lang.label': 'Language',

      'title.kicker': 'TAMNA 500 GENERALS',
      'title.name': 'OREUM SURVIVOR',
      'title.tag': 'Jeju oreum · 5 generals · 5 stages',
      'title.sub': 'Just move — your general fights on his own.<br>Gather gems to grow, face the demons at 5 and 9 minutes,<br>and duel them one-on-one from the side.',
      'title.start': 'Start Adventure',
      'title.meta': 'Citrus Upgrades · {n}',
      'title.help': 'Controls · Help',
      'title.best': 'Best: Lv {lvl} · {t} · boss {bk}×',
      'title.clears': 'Cleared {n}× · v{v}',
      'title.disclaimer': 'Demons and story are fictional.',
      'title.copied': 'Play log (JSON) copied.',
      'btn.arcade': 'Arcade',
      'clear.stat2': 'Time {t} · {kills} kills',
      'ad.head': 'OREUM GUIDE',

      'help.title': 'Controls',
      'help.body': '· Field: press and drag anywhere to move (attacks are automatic)<br>· Level up: pick one of 3–4 cards · reroll or banish<br>· Boss fight: ◀ ▶ (or A D) to move<br>&nbsp;&nbsp;Right hand — J attack · K skill · L dodge · U ult · I jump<br>&nbsp;&nbsp;Left hand — Z attack · X jump · C dodge · V skill · F ult<br>&nbsp;&nbsp;Space jumps · Shift dodges, too<br>· The first attack after a dodge deals 1.25×<br>· Step on treasure chests to open them',
      'btn.back': 'Back',

      'hero.title': 'Choose a General',
      'hero.hint': 'Each general has a unique weapon and ultimate. All five are unlocked from the start.',
      'hero.go': 'Play as {name}',

      'stage.title': 'Choose an Oreum',
      'stage.head': '{hero} · enemy HP ×{hp} · {gimmick}',
      'stage.locked': 'Clear the previous oreum on Normal or higher to unlock',
      'stage.mark.easy': 'Easy clear',
      'stage.mark.normal': 'Normal clear',
      'stage.mark.hard': 'Hard clear',
      'stage.start': 'Start {name}',
      'stage.footer': 'Citrus ×{x} · about 11–12 min per run',
      'preset.0': 'Easy',
      'preset.1': 'Normal',
      'preset.2': 'Hard',

      'lvl.title': 'Level {lv}',
      'lvl.pick': '· Choose one upgrade',
      'lvl.banish': '· Choose a card to banish',
      'lvl.reroll': 'Reroll {n}',
      'lvl.banishBtn': 'Banish {n}',
      'lvl.skip': 'Skip',
      'lvl.skipHint': 'Skip to take a citrus crate (heal {n} HP)',
      'tag.uw': 'Signature', 'tag.sw': 'Sub weapon', 'tag.newSub': 'New sub',
      'tag.pas': 'Passive', 'tag.lb': 'Limit break', 'tag.heal': 'Heal',
      'card.newSkill': 'New skill',
      'card.lb': 'Limit Break ★{n}',
      'card.lbLv': 'All weapon damage +8% (max ★3)',
      'card.lbDesc': 'The last upgrade when nothing else is left',
      'card.heal': 'Citrus Crate',
      'card.healLv': 'Heal 25% HP',
      'card.healDesc': 'Restore health and keep going',

      'chest.title': 'Treasure Chest',
      'chest.count': '{n} rewards',
      'btn.continue': 'Continue',

      'over.title': 'You Fell',
      'over.stat1': '{stage} · General {hero}',
      'over.stat2': 'Survived {t} · Lv {lvl} · {kills} kills',
      'over.stat3': 'Bosses defeated: {n}',
      'over.gain': 'Citrus +{n}',
      'over.note': 'Citrus earned this run (60% on death)',

      'clear.kicker': 'OREUM CONQUERED',
      'clear.best': 'Best Lv {lvl} · {t}',
      'clear.unlocked': '{name} unlocked!',
      'btn.challenge': 'Challenge {name}',
      'btn.again': 'Try Again',
      'btn.playAgain': 'Play Again',
      'btn.stage': 'Choose Oreum',
      'btn.title': 'Title',

      'pause.title': 'Paused',
      'pause.status': '{stage} · {hero} · {t} · Lv {lvl} · {kills} kills',
      'pause.resume': 'Resume',
      'set.sound': 'Sound', 'set.vib': 'Vibration', 'set.shake': 'Screen shake',
      'set.dmg': 'Damage numbers', 'set.lefty': 'Left-handed', 'set.joy': 'Fixed joystick',
      'set.on': 'On', 'set.off': 'Off',
      'set.quality': 'Quality: {q}', 'set.low': 'Low', 'set.auto': 'Auto',
      'set.music': 'Music', 'set.sfx': 'SFX',
      'pause.build': 'Current build',
      'pause.restart': 'Restart this run',
      'pause.quit': 'Quit to Title',
      'pause.awake': '★AWR',

      'meta.title': 'Citrus Upgrades',
      'meta.hint': 'Citrus builds up after each run. Upgrades apply to every run.',
      'meta.max': 'MAX',
      'meta.cost': '{n} citrus',

      'hud.ult': 'ULT', 'hud.ultReady': 'ULT!', 'hud.skill': 'SKILL',
      'hud.toMid': 'Mid-boss in {t}', 'hud.toFinal': 'Final boss in {t}',
      'hud.warn': 'A great demon appears!', 'hud.finalWon': 'Oreum conquered!',
      'hud.kills': '{n} kills',
      'hud.hint': 'Press and drag to move · attacks are automatic',
      'hud.victory': '{boss} defeated',
      'hud.fog': 'Mist · gem XP +20%',
      'hud.gust': 'Gust incoming!',
      'hud.escape': 'Big wave! Get away from the shore',
      'hud.cells': '{n}',
      'hud.elite': 'CAPTAIN',
      'hud.warnBanner': '⚠ {name} appears',
      'hud.general': 'General {hero}',
      'hud.midBoss': '{boss} · Mid-boss',
      'hud.defeated': 'DEFEATED!',
      'hud.skills': 'Skill {n}/{m}',
      'hud.pause': 'Pause', 'hud.jump': 'Jump', 'hud.dodge': 'Dodge',
      'hud.attack': 'Attack', 'hud.ultBtn': 'ULT', 'hud.left': 'Left', 'hud.right': 'Right',
      'cut.skill': 'SKILL', 'cut.ult': 'ULTIMATE'
    },

    ja: {
      'doc.title': '耽羅五百将軍・オルムサバイバー',
      'lang.label': '言語',

      'title.kicker': '耽羅五百将軍',
      'title.name': 'オルムサバイバー',
      'title.tag': '済州のオルム・5将軍・5ステージ',
      'title.sub': '動くだけで将軍が戦ってくれます。<br>宝石を集めて成長し、5分・9分の妖怪と<br>横から見る1対1の決闘を戦いましょう。',
      'title.start': '冒険を始める',
      'title.meta': 'みかん強化・{n}個',
      'title.help': '操作・ヘルプ',
      'title.best': '最高記録：Lv {lvl}・{t}・ボス {bk}回',
      'title.clears': 'クリア {n}回・v{v}',
      'title.disclaimer': '登場する妖怪と物語は創作物です。',
      'title.copied': 'プレイ記録（JSON）をコピーしました。',
      'btn.arcade': 'ゲームセンターへ',
      'clear.stat2': '時間 {t}・討伐 {kills}',
      'ad.head': 'オルム案内',

      'help.title': '操作',
      'help.body': '・フィールド：画面を押してドラッグした方向へ移動（攻撃は自動）<br>・レベルアップ：カード3〜4枚から1枚選択・リロール・除外<br>・ボス戦：◀ ▶（または A D）で移動<br>&nbsp;&nbsp;右手 J攻撃 Kスキル L回避 U奥義 Iジャンプ<br>&nbsp;&nbsp;左手 Z攻撃 Xジャンプ C回避 Vスキル F奥義<br>&nbsp;&nbsp;Space・Shift でも可<br>・回避直後の最初の攻撃は1.25倍<br>・宝箱は踏んで開けます',
      'btn.back': '戻る',

      'hero.title': '将軍を選ぶ',
      'hero.hint': '将軍ごとに固有武器と奥義が違います。5人とも最初から解放されています。',
      'hero.go': '{name}将軍で出陣',

      'stage.title': 'オルムを選ぶ',
      'stage.head': '{hero}将軍・敵HP ×{hp}・{gimmick}',
      'stage.locked': '前のオルムをノーマル以上でクリアすると解放されます',
      'stage.mark.easy': 'イージークリア',
      'stage.mark.normal': 'ノーマルクリア',
      'stage.mark.hard': 'ハードクリア',
      'stage.start': '{name} 開始',
      'stage.footer': 'みかん報酬 ×{x}・1回 約11〜12分',
      'preset.0': 'イージー',
      'preset.1': 'ノーマル',
      'preset.2': 'ハード',

      'lvl.title': 'レベル {lv}',
      'lvl.pick': '・スキルを1つ選んでください',
      'lvl.banish': '・除外するカードを選んでください',
      'lvl.reroll': 'リロール {n}',
      'lvl.banishBtn': '除外 {n}',
      'lvl.skip': 'スキップ',
      'lvl.skipHint': 'スキップするとみかん箱（HP {n} 回復）',
      'tag.uw': '固有武器', 'tag.sw': '補助武器', 'tag.newSub': '新しい補助武器',
      'tag.pas': 'パッシブ', 'tag.lb': '限界突破', 'tag.heal': '回復',
      'card.newSkill': '新しい技',
      'card.lb': '限界突破 ★{n}',
      'card.lbLv': '全武器のダメージ +8%（最大★3）',
      'card.lbDesc': '他に伸ばすものがなくなった時の最後の強化',
      'card.heal': 'みかん箱',
      'card.healLv': 'HP 25% 回復',
      'card.healDesc': '体力を回復して続けます',

      'chest.title': '宝箱',
      'chest.count': '{n}個の報酬',
      'btn.continue': '続ける',

      'over.title': '倒れました',
      'over.stat1': '{stage}・{hero}将軍',
      'over.stat2': '生存時間 {t}・Lv {lvl}・討伐 {kills}',
      'over.stat3': 'ボス撃破 {n}回',
      'over.gain': 'みかん +{n}',
      'over.note': 'このプレイで獲得したみかんです（死亡時は60%精算）',

      'clear.kicker': 'オルム制覇',
      'clear.best': '最高記録 Lv {lvl}・{t}',
      'clear.unlocked': '{name}が解放されました！',
      'btn.challenge': '{name} に挑戦',
      'btn.again': '再挑戦',
      'btn.playAgain': 'もう一度',
      'btn.stage': 'オルム選択',
      'btn.title': 'タイトル',

      'pause.title': '一時停止',
      'pause.status': '{stage}・{hero}・{t}・Lv {lvl}・討伐 {kills}',
      'pause.resume': '再開する',
      'set.sound': 'サウンド', 'set.vib': '振動', 'set.shake': '画面の揺れ',
      'set.dmg': 'ダメージ数値', 'set.lefty': '左利き', 'set.joy': 'スティック固定',
      'set.on': 'オン', 'set.off': 'オフ',
      'set.quality': '画質：{q}', 'set.low': '低', 'set.auto': '自動',
      'set.music': '音楽', 'set.sfx': '効果音',
      'pause.build': '現在のビルド',
      'pause.restart': 'このプレイをやり直す',
      'pause.quit': 'タイトルへ戻る',
      'pause.awake': '★覚醒',

      'meta.title': 'みかん強化',
      'meta.hint': '1回終えるとみかんが貯まります。強化はすべてのプレイに適用されます。',
      'meta.max': '最大',
      'meta.cost': '{n} みかん',

      'hud.ult': '奥義', 'hud.ultReady': '奥義!', 'hud.skill': 'スキル',
      'hud.toMid': '中ボスまで {t}', 'hud.toFinal': '最終ボスまで {t}',
      'hud.warn': '大妖怪が出現！', 'hud.finalWon': 'オルム制覇！',
      'hud.kills': '討伐 {n}',
      'hud.hint': '画面を押してドラッグで移動・攻撃は自動',
      'hud.victory': '{boss}を倒しました',
      'hud.fog': '霧・宝石XP +20%',
      'hud.gust': '突風の予兆！',
      'hud.escape': '大波！岸から離れてください',
      'hud.cells': '{n}',
      'hud.elite': '隊長',
      'hud.warnBanner': '⚠ {name} 出現',
      'hud.general': '{hero}将軍',
      'hud.midBoss': '{boss}・中ボス',
      'hud.defeated': '撃破！',
      'hud.skills': 'スキル {n}/{m}',
      'hud.pause': '一時停止', 'hud.jump': 'ジャンプ', 'hud.dodge': '回避',
      'hud.attack': '攻撃', 'hud.ultBtn': '奥義', 'hud.left': '左', 'hud.right': '右',
      'cut.skill': 'スキル発動', 'cut.ult': '奥義'
    }
  };

  /* ---------------- 데이터 사전 (ko 는 원문 스냅숏) ---------------- */
  var DATA = {
    en: {
      hero: {
        sara: { name: 'Sara', desc: 'Lays mist that slows and steadily withers nearby enemies', tag: 'Slow · Damage over time', skill: 'Mist Veil', ult: 'Summon the Mists' },
        saebyeol: { name: 'Saebyeol', desc: 'A ring of flame spirals around him, burning all it touches', tag: 'Close guard · Knockback', skill: 'Flame Spiral', ult: 'Wildfire Blast' },
        songak: { name: 'Songak', desc: 'Rolls a boulder shield forward, shoving and crushing enemies', tag: 'Pierce · Heavy knockback', skill: 'Boulder Roll', ult: 'Rockslide' },
        biyang: { name: 'Biyang', desc: 'Whirls enemies into one spot and grinds them down', tag: 'Crowd control · Area', skill: 'Whirl', ult: 'Great Gale' },
        muljang: { name: 'Muljang', desc: 'A water chain leaps between enemies, striking again and again', tag: 'Burst · Chain', skill: 'Water Chain', ult: 'Lake Geyser' }
      },
      uniq: {
        mist: { name: "Sara's Mist", desc: ['Wider mist · more damage', 'Radius and damage grow', 'Slows enemies across a wider area'],
          awakeName: "Sara's Sea of Mist", awakeDesc: 'DMG 36 · radius 250 · slow 75% · enemies in the mist take +20% damage' },
        fire: { name: "Saebyeol's Flame Spiral", desc: ['+1 flame · more damage', 'Wider orbit and more flames', 'Burns everything around you'],
          awakeName: "Saebyeol's Wildfire", awakeDesc: '10 flames · radius 120 · DMG 48 · wildfire wave every 3s' },
        rock: { name: "Songak's Boulder Charge", desc: ['More damage · bigger boulder, extra fork at Lv 3/4/5', 'The boulder grows tougher', 'More forks, flies farther'],
          awakeName: "Songak's Cliff Shield", awakeDesc: '6 forks · DMG 84 · bounces once off walls · 1 shield on cast' },
        wind: { name: "Biyang's Pulling Whirl", desc: ['Wider, longer whirl', 'Pulls in a wider area for longer', 'The whirl grows stronger'],
          awakeName: "Biyang's Typhoon", awakeDesc: '2 whirls · DPS 48 · radius 150 · explodes for 120 when it ends' },
        chain: { name: "Muljang's Water Chain", desc: ['+1 bounce · more damage', 'Strikes more enemies in a row', 'The chain grows longer'],
          awakeName: "Muljang's Lake", awakeDesc: '14 hits · DMG 70 · 0.50s cooldown · ripple 80 every 6s' }
      },
      sub: {
        reed: { name: 'Silver-grass Arrow', desc: 'Auto-aims the nearest enemy and pierces', awakeName: 'Wind Arrow Rain', awakeDesc: '6 arrows · pierce 5 · bounces once off screen edges' },
        boom: { name: 'Camellia Boomerang', desc: 'Flies out and returns, hitting twice', awakeName: 'Camellia Petal Storm', awakeDesc: '4 boomerangs · range ×1.5 · 8 petals on the way back' },
        harp: { name: 'Haenyeo Harpoon', desc: 'A long piercing line in your facing direction', awakeName: 'Dragon King Trident', awakeDesc: '3 prongs · DMG ×1.6' },
        thun: { name: 'Halla Thunder', desc: 'Lightning strikes random enemies on screen', awakeName: 'Halla Thunderstorm', awakeDesc: '7 bolts · 1.1s cooldown · full-screen lightning every 5th cast' },
        mine: { name: 'Volcanic Mine', desc: 'Plants a mine at your feet; explodes on contact or after 2.5s', awakeName: 'Eruption', awakeDesc: 'Lava pool for 3s after the blast · radius +30%' },
        conch: { name: 'Conch Horn', desc: 'A periodic ring that pushes enemies back for light damage', awakeName: 'Coral Great Horn', awakeDesc: 'Radius 240 · knockback ×1.5 · stun 1.0s' },
        cloth: { name: 'Galot Barrier', desc: 'Blocks the next hit and recharges (explodes when broken from Lv 3)', awakeName: "Seolmundae's Skirt", awakeDesc: '2 shields · blast 140 · 4.5s recharge' },
        stone: { name: 'Stone Throw', desc: 'Lobs a boulder at the nearest cluster of enemies', awakeName: '500 Generals Volley', awakeDesc: '5 stones · 4 shards on impact · blast radius 56' }
      },
      pas: {
        might: { name: "General's Might", d: 'All damage +12%' },
        spd: { name: 'Oreum Wind', d: 'Move speed +10%' },
        hp: { name: 'Halla Vigor', d: 'Max HP +20, heal 30 now' },
        mag: { name: 'Silver-grass Reach', d: 'Gem pickup range +40%' },
        cd: { name: 'Quick Hands', d: 'Cooldown −8% (min ×0.6)' },
        regen: { name: 'Citrus Vigor', d: 'HP regen +0.6/s' },
        area: { name: 'Embrace of Seolmundae', d: 'Weapon area +10%' },
        armor: { name: 'Galot', d: 'Damage taken −6%' },
        wis: { name: 'Hallabong Wisdom', d: 'Gem XP +8%' },
        luck: { name: 'Camellia Luck', d: 'Better 4th card & chest odds, +1 reroll at Lv 3, +1 banish at Lv 5' }
      },
      stage: {
        saebyeol: { name: 'Saebyeol Oreum', gimmickName: 'Silver-grass Gust', gimmickDesc: 'Every 45s a gust pushes everyone back', mid: 'Silver-grass Warden', final: 'Wildfire Dokkaebi Chief' },
        sara: { name: 'Sara Oreum', gimmickName: 'Crater Lake Mist', gimmickDesc: 'Mist for 15s every 60s. Gem XP +20%', mid: 'Mistwatch Serpent', final: 'Great Serpent of the Crater Lake' },
        songak: { name: 'Songaksan', gimmickName: 'Cliffs and Waves', gimmickDesc: 'The sea is a wall. A big wave sweeps the shore every 50s', mid: 'Rock Crab Minion', final: 'Wave Giant' },
        biyang: { name: 'Biyangbong', gimmickName: 'Crater Eruption', gimmickDesc: 'Lava erupts every 6s (every 4s after 5 minutes)', mid: 'Volcanic Colossus', final: 'Lava Giant' },
        muljang: { name: 'Muljangori Oreum', gimmickName: 'Pond Whirlpool', gimmickDesc: 'Water slows you; a whirlpool pulls you in every 45s', mid: 'Guardian Carp', final: 'Imugi of Muljangori' }
      },
      meta: {
        hp: { name: 'Tough Body', eff: 'Start with +6 max HP' },
        might: { name: "General's Aura", eff: 'Damage +2%' },
        spd: { name: 'Swift Feet', eff: 'Move speed +2%' },
        mag: { name: 'Wide Hands', eff: 'Gem pickup +8%' },
        wis: { name: 'Wisdom', eff: 'Gem XP +2%' },
        reroll: { name: 'Extra Reroll', eff: 'Reroll +1' },
        banish: { name: 'Extra Banish', eff: 'Banish +1' },
        revive: { name: 'Blessing of the Oreum', eff: 'Revive once per run' }
      },
      ads: { sponsor: '90-Second Science', line: "The science of Jeju's oreum, in 90 seconds", world: { 'spawn-w': { head: 'OREUM GUIDE', sub: '90 seconds between fights' }, 'spawn-e': { head: 'TAMNA RECORDS', sub: '@headamscience' } } },
      preset: ['Easy', 'Normal', 'Hard']
    },

    ja: {
      hero: {
        sara: { name: 'サラ', desc: '霧を敷いて周囲の敵を遅くし、継続的に削ります', tag: '鈍化・継続ダメージ', skill: '霧の幕', ult: '濃霧召喚' },
        saebyeol: { name: 'セビョル', desc: '炎の渦が体の周りを回りながら焼きます', tag: '近接防御・押し出し', skill: '炎の渦', ult: '野火爆発' },
        songak: { name: 'ソンアク', desc: '岩の盾を転がして前方の敵を押し潰します', tag: '貫通・強いノックバック', skill: '岩転がし', ult: '岩雪崩' },
        biyang: { name: 'ビヤン', desc: '渦で敵を一か所に引き寄せて削ります', tag: '群衆制御・広範囲', skill: '渦', ult: '大突風' },
        muljang: { name: 'ムルジャン', desc: '水の鎖が敵の間を跳ねて連続で打ちます', tag: '単体爆発・連鎖', skill: '水の鎖', ult: '湖の水柱' }
      },
      uniq: {
        mist: { name: 'サラの霧', desc: ['霧の範囲・ダメージ増加', '半径とダメージが大きくなります', '周囲をより広く遅くします'],
          awakeName: 'サラの霧海', awakeDesc: 'ダメージ36・半径250・鈍化75%・霧の中の敵は受けるダメージ+20%' },
        fire: { name: 'セビョルの炎の渦', desc: ['炎 +1・ダメージ増加', '旋回半径と炎の数が増えます', '周囲をすき間なく焼きます'],
          awakeName: 'セビョルの野火', awakeDesc: '炎10個・半径120・ダメージ48・3秒ごとに野火の波' },
        rock: { name: 'ソンアクの岩盾突進', desc: ['ダメージ増加・岩が大きく、Lv3/4/5で分岐追加', '岩がより硬くなります', '分岐が増え遠くまで飛びます'],
          awakeName: 'ソンアクの絶壁盾', awakeDesc: '分岐6・ダメージ84・壁で1回跳ね返る・発動時にバリア1回' },
        wind: { name: 'ビヤンの渦引き', desc: ['渦の範囲・持続増加', 'より広く長く引き寄せます', '渦が強くなります'],
          awakeName: 'ビヤンの台風', awakeDesc: '渦2個・DPS 48・半径150・消える時に爆発120' },
        chain: { name: 'ムルジャンの水鎖', desc: ['跳ね返り +1・ダメージ増加', 'より多くの敵を連続で打ちます', '連鎖が長くなります'],
          awakeName: 'ムルジャンの湖', awakeDesc: '打撃14・ダメージ70・再使用0.50秒・6秒ごとに波紋80' }
      },
      sub: {
        reed: { name: 'ススキの矢', desc: '最も近い敵に自動照準、貫通', awakeName: '風の矢雨', awakeDesc: '矢6本・貫通5・画面端で1回反射' },
        boom: { name: '椿のブーメラン', desc: '飛んで戻りながら2回ダメージ', awakeName: '椿の花吹雪', awakeDesc: '4個・射程×1.5・戻る時に花びら8枚' },
        harp: { name: '海女の銛', desc: '向いている方向へ長く貫通する直線', awakeName: '竜王の三叉戟', awakeDesc: '3又・ダメージ×1.6' },
        thun: { name: '漢拏の雷', desc: '画面内の敵の上に落雷', awakeName: '漢拏の雷雨', awakeDesc: '落雷7・再使用1.1秒・5回目の詠唱で画面全体の雷' },
        mine: { name: '火山弾の地雷', desc: '足元に地雷を設置、接触か2.5秒後に爆発', awakeName: '噴火', awakeDesc: '爆発後に溶岩の池3秒・半径+30%' },
        conch: { name: '法螺貝', desc: '定期的な円形の波で押し、低いダメージ', awakeName: '珊瑚の大法螺', awakeDesc: '半径240・ノックバック×1.5・気絶1.0秒' },
        cloth: { name: '葛衣のバリア', desc: '次の被弾1回を無効、再充填（Lv3から割れると爆発）', awakeName: 'ソルムンデの裳', awakeDesc: 'バリア2重・爆発140・再充填4.5秒' },
        stone: { name: '石投げ', desc: '近くの敵が密集した地点へ放物線で投石', awakeName: '五百将軍の投石', awakeDesc: '石5個・着弾後に破片4方向・爆発半径56' }
      },
      pas: {
        might: { name: '将軍の気魄', d: 'すべての攻撃ダメージ +12%' },
        spd: { name: 'オルムの風', d: '移動速度 +10%' },
        hp: { name: '漢拏の気運', d: '最大HP +20、即時30回復' },
        mag: { name: 'ススキの手触り', d: '宝石の吸収範囲 +40%' },
        cd: { name: '素早い手', d: '再使用時間 −8%（最小×0.6）' },
        regen: { name: 'みかんの気運', d: '毎秒HP回復 +0.6' },
        area: { name: 'ソルムンデの懐', d: '武器の範囲 +10%' },
        armor: { name: '葛衣', d: '受けるダメージ −6%' },
        wis: { name: 'ハラボンの知恵', d: '宝石の経験値 +8%' },
        luck: { name: '椿の幸運', d: '4枚目のカード・宝箱の確率上昇、Lv3でリロール+1、Lv5で除外+1' }
      },
      stage: {
        saebyeol: { name: 'セビョルオルム', gimmickName: 'ススキの風（突風）', gimmickDesc: '45秒ごとに突風が全員を押し出します', mid: 'ススキの門番', final: '野火の妖怪大将' },
        sara: { name: 'サラオルム', gimmickName: '山頂湖の霧', gimmickDesc: '60秒ごとに15秒の霧。宝石の経験値 +20%', mid: '霧の番蛇', final: '山頂湖の大蛇' },
        songak: { name: 'ソンアク山', gimmickName: '絶壁と波', gimmickDesc: '海は壁。50秒ごとに大きな波が岸を洗います', mid: '岩場の蟹の手下', final: '波の巨人' },
        biyang: { name: 'ビヤン峰', gimmickName: '火口・溶岩噴出', gimmickDesc: '6秒ごとに溶岩が噴出します（5分後は4秒）', mid: '火山弾の巨躯', final: '溶岩の巨人' },
        muljang: { name: 'ムルジャンオリオルム', gimmickName: '池・渦潮', gimmickDesc: '水辺は遅くなり、45秒ごとに渦が引き寄せます', mid: '池の守護鯉', final: 'ムルジャンオリのイムギ' }
      },
      meta: {
        hp: { name: '丈夫な体', eff: '開始時の最大HP +6' },
        might: { name: '将軍の気運', eff: 'ダメージ +2%' },
        spd: { name: '速い足', eff: '移動速度 +2%' },
        mag: { name: '広い手', eff: '宝石の吸収 +8%' },
        wis: { name: '知恵', eff: '宝石の経験値 +2%' },
        reroll: { name: 'リロール増加', eff: 'リロール +1' },
        banish: { name: '除外増加', eff: '除外 +1' },
        revive: { name: 'オルムの加護', eff: '1プレイに1回復活' }
      },
      ads: { sponsor: '90秒サイエンス', line: '済州のオルムの科学を90秒で', world: { 'spawn-w': { head: 'オルム案内', sub: '休み時間に90秒' }, 'spawn-e': { head: '耽羅記録', sub: '@headamscience' } } },
      preset: ['イージー', 'ノーマル', 'ハード']
    }
  };

  /* ---------------- 조회 ---------------- */
  function interp(s, vars) {
    if (!vars || !s) return s;
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return has(vars, k) ? String(vars[k]) : m; });
  }
  function t(key, vars, koDefault) {
    var d = UI[state.lang], s = null;
    if (has(d, key)) s = d[key];
    if (s === null) {
      /* 완역 대상(en·ja)에서만 누락을 기록한다. 나머지 언어는 영어 폴백이 정상. */
      if ((state.lang === 'en' || state.lang === 'ja') && !state.seen[key]) { state.seen[key] = 1; state.missing.push(key); }
      if (has(UI.en, key)) s = UI.en[key];
      else if (has(UI.ko, key)) s = UI.ko[key];
      else if (koDefault !== undefined) s = koDefault;
      else s = key;
    }
    return interp(s, vars);
  }

  /* ---------------- 데이터 적용 ---------------- */
  var ORIG = null;
  function snap(D) {
    var o = { hero: {}, uniq: {}, sub: {}, pas: {}, stage: [], meta: [], preset: [], ads: null };
    for (var k in D.HEROES) { var h = D.HEROES[k]; o.hero[k] = { name: h.name, desc: h.desc, tag: h.tag, skill: h.skill, ult: h.ult }; }
    for (k in D.UNIQ) { var u = D.UNIQ[k]; o.uniq[k] = { name: u.name, desc: u.desc.slice(), an: u.awake.name, ad: u.awake.desc }; }
    for (k in D.SUBS) { var s = D.SUBS[k]; o.sub[k] = { name: s.name, desc: s.desc, an: s.awake.name, ad: s.awake.desc }; }
    for (k in D.PASC) { var p = D.PASC[k]; o.pas[k] = { name: p.name, d: p.d }; }
    for (var i = 0; i < D.STAGES.length; i++) { var st = D.STAGES[i]; o.stage.push({ name: st.name, gn: st.gimmickName, gd: st.gimmickDesc, mid: st.mid, final: st.final }); }
    for (i = 0; i < D.META_UP.length; i++) { var m = D.META_UP[i]; o.meta.push({ name: m.name, eff: m.eff }); }
    o.preset = D.CFG.PRESET_NAME.slice();
    o.ads = { line: D.ADS.line, sponsor: D.ADS.sponsor, world: {} };
    for (i = 0; i < D.ADS.world.length; i++) { var w = D.ADS.world[i]; o.ads.world[w.id] = { head: w.head, sub: w.sub }; }
    return o;
  }
  function pick(o, k, f) { return (o && has(o, k) && o[k] !== undefined && o[k] !== null) ? o[k] : f; }
  function applyData() {
    var D = global.OSD; if (!D) return;
    if (!ORIG) ORIG = snap(D);
    var lang = state.lang;
    var dd = (lang === 'ko') ? null : (DATA[lang] || DATA.en);
    for (var k in D.HEROES) {
      var h = D.HEROES[k], hb = ORIG.hero[k], ht = dd && dd.hero && dd.hero[k];
      h.name = ht ? pick(ht, 'name', hb.name) : hb.name;
      h.desc = ht ? pick(ht, 'desc', hb.desc) : hb.desc;
      h.tag = ht ? pick(ht, 'tag', hb.tag) : hb.tag;
      h.skill = ht ? pick(ht, 'skill', hb.skill) : hb.skill;
      h.ult = ht ? pick(ht, 'ult', hb.ult) : hb.ult;
    }
    for (k in D.UNIQ) {
      var u = D.UNIQ[k], ub = ORIG.uniq[k], ut = dd && dd.uniq && dd.uniq[k];
      u.name = ut ? pick(ut, 'name', ub.name) : ub.name;
      if (ut && ut.desc) u.desc = ut.desc.map(function (v, i) { return v || ub.desc[i]; });
      else u.desc = ub.desc.slice();
      u.awake.name = ut ? pick(ut, 'awakeName', ub.an) : ub.an;
      u.awake.desc = ut ? pick(ut, 'awakeDesc', ub.ad) : ub.ad;
    }
    for (k in D.SUBS) {
      var s = D.SUBS[k], sb = ORIG.sub[k], stt = dd && dd.sub && dd.sub[k];
      s.name = stt ? pick(stt, 'name', sb.name) : sb.name;
      s.desc = stt ? pick(stt, 'desc', sb.desc) : sb.desc;
      s.awake.name = stt ? pick(stt, 'awakeName', sb.an) : sb.an;
      s.awake.desc = stt ? pick(stt, 'awakeDesc', sb.ad) : sb.ad;
    }
    for (k in D.PASC) {
      var p = D.PASC[k], pb = ORIG.pas[k], pt = dd && dd.pas && dd.pas[k];
      p.name = pt ? pick(pt, 'name', pb.name) : pb.name;
      p.d = pt ? pick(pt, 'd', pb.d) : pb.d;
    }
    for (var i = 0; i < D.STAGES.length; i++) {
      var st = D.STAGES[i], stb = ORIG.stage[i], stt2 = dd && dd.stage && dd.stage[st.id];
      st.name = stt2 ? pick(stt2, 'name', stb.name) : stb.name;
      st.gimmickName = stt2 ? pick(stt2, 'gimmickName', stb.gn) : stb.gn;
      st.gimmickDesc = stt2 ? pick(stt2, 'gimmickDesc', stb.gd) : stb.gd;
      st.mid = stt2 ? pick(stt2, 'mid', stb.mid) : stb.mid;
      st.final = stt2 ? pick(stt2, 'final', stb.final) : stb.final;
    }
    for (i = 0; i < D.META_UP.length; i++) {
      var m = D.META_UP[i], mb = ORIG.meta[i], mt = dd && dd.meta && dd.meta[m.id];
      m.name = mt ? pick(mt, 'name', mb.name) : mb.name;
      m.eff = mt ? pick(mt, 'eff', mb.eff) : mb.eff;
    }
    for (i = 0; i < D.CFG.PRESET_NAME.length && i < 3; i++) {
      D.CFG.PRESET_NAME[i] = (dd && dd.preset && dd.preset[i]) ? dd.preset[i] : ORIG.preset[i];
    }
    D.ADS.line = (dd && dd.ads && dd.ads.line) ? dd.ads.line : ORIG.ads.line;
    D.ADS.sponsor = (dd && dd.ads && dd.ads.sponsor) ? dd.ads.sponsor : ORIG.ads.sponsor;
    for (i = 0; i < D.ADS.world.length; i++) {
      var w = D.ADS.world[i], wb = ORIG.ads.world[w.id], wt = dd && dd.ads && dd.ads.world && dd.ads.world[w.id];
      w.head = wt ? pick(wt, 'head', wb.head) : wb.head;
      w.sub = wt ? pick(wt, 'sub', wb.sub) : wb.sub;
    }
  }

  state.lang = detect();
  /* 주소로 언어를 정했으면 사이트 공통 키에 남긴다(사이트 lang.js 와 같은 동작) */
  try {
    var ql = normalize(new URLSearchParams(location.search).get('lang'));
    if (ql) global.localStorage.setItem(STORE, ql);
  } catch (e) { }
  function setLang(l) {
    var n = normalize(l) || 'ko';
    state.lang = n;
    try { global.localStorage.setItem(STORE, n); } catch (e) { }
    applyData();
    try { document.documentElement.lang = n; } catch (e) { }
    try { document.dispatchEvent(new CustomEvent('os:langchange', { detail: n })); } catch (e) { }
  }

  global.OSI18N = {
    LANGS: LANGS, LABEL: LABEL, STORE: STORE,
    get lang() { return state.lang; },
    get missing() { return state.missing.slice(); },
    t: t, setLang: setLang, applyData: applyData, normalize: normalize, detect: detect
  };
})(window);
