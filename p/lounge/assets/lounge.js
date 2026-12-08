/* ============================================================
   심야 풍경 라운지 v1.2 (lounge.js) — 스파크 B안 실사 창·커튼
   · 유리(iframe) rect 를 재서 창틀·창대·커튼·소품을 그 바깥에만 배치한다.
   · 지역 15곳 = 설계도 5.1 표 그대로. 영상 ID 를 새로 만들지 않는다.
   · 8개국어 = 설계도 5.2 표 그대로 (이미지에 글자를 굽지 않고 여기서 렌더).
   ============================================================ */
(function () {
  'use strict';

  /* ───────────────────────── 데이터 ───────────────────────── */
  var REGIONS = [
    { vid: 'ZI65qc2i0VI', main: true, n: ['남산·한강', 'Namsan & Han River', '南山・漢江 (ハンガン)', '南山·汉江', '南山·漢江', 'Namsan y Río Han', 'Namsan et Fleuve Han', 'Namsan & Han-Fluss'] },
    { vid: 'r06QHbh05qM', n: ['호미곶', 'Homigot', '虎尾串 (ホミゴッ)', '虎尾岬', '虎尾岬', 'Homigot', 'Homigot', 'Homigot'] },
    { vid: 'W2KibFe2YmU', n: ['간절곶', 'Ganjeolgot', '艮絶串 (ガンジョルゴッ)', '艮绝岬', '艮絕岬', 'Ganjeolgot', 'Ganjeolgot', 'Ganjeolgot'] },
    { vid: 'kMlbgbUh0s4', n: ['고성 해변', 'Goseong Beach', '高城海岸 (コソン)', '高城海滩', '高城海灘', 'Playa Goseong', 'Plage de Goseong', 'Strand von Goseong'] },
    { vid: 'JQQHqgUcjrY', n: ['성산일출봉', 'Seongsan Sunrise Peak', '城山日出峰', '城山日出峰', '城山日出峰', 'Pico Seongsan Ilchulbong', 'Pic Seongsan Ilchulbong', 'Seongsan Sonnenaufgangsgipfel'] },
    { vid: 'Bv-6qBEHc4w', n: ['독도', 'Dokdo Island', '独島 (トクト)', '独岛', '獨島', 'Isla Dokdo', 'Île Dokdo', 'Insel Dokdo'] },
    { vid: 'YdIEGiAV9hU', n: ['강문해변', 'Gangmun Beach', '江門海岸 (カンムン)', '江门海滩', '江門海灘', 'Playa Gangmun', 'Plage de Gangmun', 'Gangmun-Strand'] },
    { vid: 'aO1fpvSgUdc', n: ['해운대', 'Haeundae', '海雲台 (ヘウンデ)', '海云台', '海雲臺', 'Haeundae', 'Haeundae', 'Haeundae'] },
    { vid: 'GZ8MwCX_n14', n: ['광안리', 'Gwangalli', '広安里 (クァンアンリ)', '广安里', '廣安里', 'Gwangalli', 'Gwangalli', 'Gwangalli'] },
    { vid: 'm_EmGDe_P84', n: ['광안대교', 'Gwangan Bridge', '広安大橋', '广安大桥', '廣安大橋', 'Puente Gwangan', 'Pont Gwangan', 'Gwangan-Brücke'] },
    { vid: 'aFUG_0u8rgs', n: ['북한산', 'Bukhansan', '北漢山 (プカンサン)', '北汉山', '北漢山', 'Bukhansan', 'Mont Bukhansan', 'Berg Bukhansan'] },
    { vid: '4z3wtmlxxh0', n: ['울산바위', 'Ulsanbawi Rock', '蔚山岩 (ウルスンバウィ)', '蔚山岩', '蔚山岩', 'Roca Ulsanbawi', 'Rocher Ulsanbawi', 'Ulsanbawi-Felsen'] },
    { vid: 'IcTMxC_k57A', n: ['경복궁', 'Gyeongbokgung', '景福宮 (キョンボックン)', '景福宫', '景福宮', 'Palacio Gyeongbokgung', 'Palais Gyeongbokgung', 'Gyeongbokgung-Palast'] }
  ];
  var BACKUP = [
    { vid: '2Tf-vhhl64E', n: ['대한민국 멀티캠', 'Korea Multi-cam', '韓国マルチカム', '韩国多机位', '韓國多機位', 'Multicám de Corea', 'Multicam Corée', 'Korea-Multicam'] },
    { vid: 'P-STvpyu1yA', n: ['한국 멀티캠', 'Korea Live Multi-cam', '韓国ライブマルチカム', '韩国直播多机位', '韓國直播多機位', 'Multicám en vivo', 'Multicam en direct', 'Live-Multicam'] }
  ];
  var LANGS = ['ko', 'en', 'ja', 'zh-CN', 'zh-TW', 'es', 'fr', 'de'];
  var UI = {
    'lounge.title': ['심야 풍경 라운지', 'Midnight View Lounge', '深夜の風景ラウンジ', '深夜风景贵宾室', '深夜風景貴賓室', 'Salón Panorámico Nocturno', 'Salon Panoramique Nocturne', 'Mitternachtsblick-Lounge'],
    'theme.room': ['내 방', 'My Room', '私の部屋', '我的房间', '我的房間', 'Mi Habitación', 'Ma Chambre', 'Mein Zimmer'],
    'theme.office': ['사무실 책상 앞', 'Office Desk', 'オフィスの机', '办公桌前', '辦公桌前', 'Escritorio de Oficina', 'Bureau de Travail', 'Schreibtisch'],
    'theme.cabin': ['판타지 오두막', 'Fantasy Cabin', '幻想の山小屋', '奇幻木屋', '奇幻木屋', 'Cabaña de Fantasía', 'Cabane Fantastique', 'Fantasiehütte'],
    'bgm.toggle': ['턴테이블 바람 소리', 'Turntable Wind BGM', 'レコードの風音', '留声机风声音乐', '留聲機風聲音樂', 'Tocadiscos Sonido del Viento', 'Tourne-disque Bruit du Vent', 'Plattenspieler Windgeräusch'],
    'hint.first': ['창틀 소품을 눌러보세요', 'Click the windowsill objects', '窓辺の小物を押してみて', '轻点窗台上的小物件', '輕點窗台上的小物件', 'Toca los objetos del alféizar', 'Cliquez sur les objets du rebord', 'Klicke auf die Fensterbank-Objekte'],
    'version': ['라운지 v1.2', 'Lounge v1.2', 'ラウンジ v1.2', '贵宾室 v1.2', '貴賓室 v1.2', 'Salón v1.2', 'Salon v1.2', 'Lounge v1.2'],
    'aria.arcade': ['오락실 복귀 게임기', 'Arcade Machine to Main', 'ゲーム機（ロビーへ）', '街机（返回主页）', '街機（返回首頁）', 'Máquina Arcade a Inicio', 'Borne Arcade vers Accueil', 'Arcade-Automat zur Startseite'],
    'aria.cookie': ['오늘의 운세 포춘쿠키', 'Fortune Cookie', '今日の運勢 フォーチュンクッキー', '幸运饼干', '幸運餅乾', 'Galleta de la Fortuna', 'Biscuit de Fortune', 'Glückskeks'],
    'aria.turntable': ['자연 음향 턴테이블', 'Soundscape Turntable', '自然環境音プレーヤー', '自然风声留声机', '自然風聲留聲機', 'Tocadiscos Ambiental', 'Platine d’Ambiance', 'Plattenspieler Naturklang'],
    'aria.exit': ['심야오락실로 나가기', 'Leave to the arcade', 'オアシスを出る', '离开贵宾室', '離開貴賓室', 'Salir de la sala', 'Sortir du salon', 'Den Lounge verlassen'],
    'plaque.live': ['공식 라이브', 'Official live', '公式ライブ', '官方直播', '官方直播', 'En directo', 'En direct', 'Offiziell live'],
    'fortune.kicker': ['오늘의 한 마디', 'A word for today', '今日のひとこと', '今日一句', '今日一句', 'Una palabra para hoy', 'Un mot pour aujourd’hui', 'Ein Wort für heute'],
    'fortune.note': ['이 쿠키는 재미로만 즐겨 주세요', 'Just for fun — not a real forecast', 'この占いはお楽しみ用です', '仅为娱乐，请勿当真', '僅為娛樂，請勿當真', 'Solo por diversión', 'Pour le plaisir seulement', 'Nur zum Spaß'],
    'fortune.go': ['심야오락실 바로가기', 'Enter the arcade', 'ゲームセンターへ', '进入游乐场', '進入遊樂場', 'Entrar a la sala', 'Entrer dans la salle', 'Zur Spielhalle'],
    'still': ['잠시 후 다시 연결됩니다', 'Reconnecting shortly', 'まもなく再接続します', '稍后重新连接', '稍後重新連接', 'Reconectando en breve', 'Reconnexion en cours', 'Verbinde erneut'],
    'offline': ['연결이 끊겨 정지 화면을 보여 주고 있어요', 'Offline — showing a still image', 'オフラインのため静止画です', '已离线，显示静图', '已離線，顯示靜圖', 'Sin conexión: imagen fija', 'Hors ligne : image fixe', 'Offline: Standbild'],
    'backup': ['대체 스트림으로 연결했어요', 'Switched to a backup stream', '予備ストリームに切り替えました', '已切换到备用直播', '已切換到備用直播', 'Cambiado a una señal de respaldo', 'Signal de secours activé', 'Ersatzstream aktiv']
  };
  var FORTUNE = {
    ko: ['미뤄 둔 시작 하나가 생각보다 잘 풀리는 해입니다.', '낯선 길로 한 번 돌아가 보세요. 그 길에 좋은 사람이 있습니다.', '작은 습관 하나가 내년의 운을 바꿉니다. 물 한 잔부터.', '기다리던 소식은 생각보다 따뜻한 얼굴로 옵니다.', '올해는 덜어내는 운입니다. 비우면 들어옵니다.', '조용한 결심이 오래갑니다. 서두르지 않아도 됩니다.', '새벽이 잘 맞는 해입니다. 일찍 시작한 일이 크게 됩니다.', '운은 재미로, 결심은 진짜로. 올해도 그렇게 갑시다.'],
    en: ['A postponed start works out better than you expect.', 'Take the long way once. Someone good is on that road.', 'One small habit changes the year. Start with a glass of water.', 'The news you wait for arrives warmer than expected.', 'This is a year of leaving things out. Empty space fills.', 'A quiet decision lasts. There is no need to hurry.', 'Early hours suit you. What starts at dawn grows big.', 'Luck for fun, resolve for real. Let us go like that.']
  };
  var THEME_KEY = ['room', 'office', 'cabin'];
  var C = { l: 150, t: 0 };

  /* ───────────────────────── 언어 ───────────────────────── */
  function normLang(v) {
    var s = String(v || '').toLowerCase().replace('_', '-');
    if (!s) return '';
    if (s.indexOf('zh') === 0) return /tw|hk|hant/.test(s) ? 'zh-TW' : 'zh-CN';
    var two = s.slice(0, 2);
    return LANGS.indexOf(two) >= 0 ? two : '';
  }
  function pickLang() {
    var q = '';
    try { q = normLang(new URLSearchParams(location.search).get('lang')); } catch (e) {}
    if (q) return q;
    var s = '';
    try { s = normLang(localStorage.getItem('simya-arcade-lang')); } catch (e) {}
    if (s) return s;
    var L = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < L.length; i++) { var n = normLang(L[i]); if (n) return n; }
    return 'ko';
  }
  var LANG = pickLang();
  var LI = Math.max(0, LANGS.indexOf(LANG));
  function t(k) { var v = UI[k]; return v ? (v[LI] || v[0]) : k; }
  function rn(r) { return r.n[LI] || r.n[0]; }

  function applyI18n() {
    var i;
    var tw = document.querySelectorAll('[data-i18n]');
    for (i = 0; i < tw.length; i++) tw[i].textContent = t(tw[i].getAttribute('data-i18n'));
    var ta = document.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < ta.length; i++) ta[i].setAttribute('aria-label', t(ta[i].getAttribute('data-i18n-aria')));
    el.live.title = t('lounge.title');
    el.places.setAttribute('aria-label', t('aria.cookie').indexOf('운세') >= 0 ? '지역 고르기' : t('lounge.title'));
  }

  /* ───────────────────────── 요소 ───────────────────────── */
  var $ = function (s) { return document.querySelector(s); };
  var body = document.body;
  var el = {
    win: $('#win'), live: $('#live'), poster: $('#poster'), still: $('#stillNote'),
    curtain: $('#curtain'),
    ctl: $('#ctl'), ctlImg: $('#ctlImg'),
    arcade: $('#pArcade'), arcadeImg: $('#pArcadeImg'),
    cookie: $('#pCookie'), cookieImg: $('#pCookieImg'),
    music: $('#pMusic'), musicImg: $('#pMusicImg'),
    plaque: $('#plaque'), plaqueName: $('#plaqueName'),
    places: $('#places'), toast: $('#toast'),
    modal: $('#modal'), fMsg: $('#fMsg'), fClose: $('#fClose'),
    hint: $('#hint'), version: $('.version'), title: $('.title'), knob: $('#exitKnob'),
    ad: $('#adFrame'), adImg: $('#adImg'),
    patch: $('#lightPatch'), desk: $('#desk'), bgm: $('#bgm'),
    plate: $('#plate')
  };

  /* ───────────────────────── 창문 플레이트 기하 ─────────────────────────
     스파크 B안(실사 사진)을 16:9 유리면 기준으로 다시 짠 한 장.
       플레이트 2972×1510 · 유리면(592,259)-(2448,1303) = 1856×1044 (정확히 16:9)
       왼쪽 커튼 레이어 (26,76) 572×1450 · 오른쪽 (2442,76) 406×1450
     창틀·창대·벽은 이 사진이 전부 들고 있고, 커튼만 캔버스 레이어로 뽑아 돌풍을 건다. */
  var PL = {
    w: 2972, h: 1510,
    hx0: 592, hy0: 259, hx1: 2448, hy1: 1303,
    cl: { x: 18, y: 76, w: 572, h: 1450 },      // 천의 자유단이 유리면에서 8px 바깥
    cr: { x: 2450, y: 76, w: 406, h: 1450 }
  };
  var GLW = PL.hx1 - PL.hx0, GLH = PL.hy1 - PL.hy0, GLR = GLW / GLH;
  var theme = 'room';
  var G = {};              // 현재 배치값
  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function modeOf() {
    var vw = innerWidth, vh = innerHeight;
    if (vw <= 900 && vw > vh) return 'landscape';
    if (vw <= 640 && vh >= vw) return 'portrait';
    if (vh > vw * 1.15) return 'portrait';
    return 'desktop';
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ───────────────────────── 배치 ───────────────────────── */
  function put(node, x, y, w, h) {
    if (!node) return;
    var s = node.style;
    s.left = (+x).toFixed(2) + 'px';
    s.top = (+y).toFixed(2) + 'px';
    s.width = Math.max(0, +w).toFixed(2) + 'px';
    s.height = Math.max(0, +h).toFixed(2) + 'px';
    s.right = 'auto'; s.bottom = 'auto';
  }

  /* v1.2 — 해담님 지시(2026-12-08):
     "세로 화면엔 커튼이 짤리고", "가로 화면엔 밑이 짤리고", "5시 방향 이상한 모양…예전꺼 코드 남아 있는거 같아"
     → 창문 세트(플레이트 = 벽 + 창틀 + 좌우 커튼 통째)는 어떤 화면에서도
       화면 밖으로 나가거나 잘리지 않도록 '폭·높이 둘 다' 안에 들어오게 맞춘다.
     → 액자(.ad-frame)는 3:4 원형 비율 그대로, 유리·버튼·글자와 겹치지 않는 자리에 둔다. */
  function layout() {
    var vw = innerWidth, vh = innerHeight, m = modeOf();
    var safe = m === 'desktop' ? 24 : (m === 'portrait' ? 12 : 8);
    var OVER = Math.round(clamp(vh * 0.022, 8, 18));      // 플레이트 밑단이 책상에 물리는 두께
    var s, plateW, plateH, plateLeft, plateTop, glassW, glassH, glassL, glassT;
    var headH = 0, barH = 0;

    if (m === 'desktop') {
      var deskH = clamp(vh * 0.20, 132, 196);
      s = Math.min(Math.min(vw - safe * 2, vw * 0.96) / PL.w, (vh - deskH + OVER) / PL.h);
      plateTop = 0;
    } else if (m === 'portrait') {
      // 세로: 폭이 기준 — 벽+창틀+좌우 커튼이 좌우 여백 안에 통째로 들어온다
      headH = clamp(vh * 0.062, 42, 58);
      s = Math.min((vw - safe * 2) / PL.w, (vh * 0.58) / PL.h);
      plateTop = headH;
    } else {
      // 가로: 아래 지역 버튼 띠와 위 여백을 먼저 떼고 남은 높이에 맞춘다
      barH = clamp(vh * 0.076, 26, 34);
      var availH = vh - 6 - barH - 14;
      s = Math.min(availH / PL.h, (vw * 0.80) / PL.w);
      plateTop = 6 + Math.max(0, (availH - PL.h * s) / 2);
    }

    plateW = PL.w * s; plateH = PL.h * s;
    plateLeft = m === 'landscape' ? safe : (vw - plateW) / 2;
    var plateB = plateTop + plateH;
    glassW = GLW * s; glassH = GLH * s;
    glassL = plateLeft + PL.hx0 * s;
    glassT = plateTop + PL.hy0 * s;
    var glassCx = glassL + glassW / 2;

    // 유리는 0.6% 크게 깔아 프레임이 가장자리를 덮게 한다(틈 0)
    var grow = 0.006;
    put(el.win, glassL - glassW * grow / 2, glassT - glassH * grow / 2, glassW * (1 + grow), glassH * (1 + grow));
    put(el.plate, plateLeft, plateTop, plateW, plateH);

    var R = { l: glassL, t: glassT, r: glassL + glassW, b: glassT + glassH,
              w: glassW, h: glassH, cx: glassCx, safe: safe, s: s,
              plateL: plateLeft, plateT: plateTop, plateW: plateW, plateH: plateH };
    G = { m: m, vw: vw, vh: vh, R: R, s: s, deskTop: plateB - OVER };
    body.setAttribute('data-mode', m);

    var rt = document.documentElement.style;
    rt.setProperty('--gx', R.cx.toFixed(1) + 'px');
    rt.setProperty('--gy', (R.t + R.h * 0.45).toFixed(1) + 'px');
    rt.setProperty('--gw', (R.w * 1.05).toFixed(1) + 'px');
    rt.setProperty('--gh', (R.h * 1.9).toFixed(1) + 'px');

    /* ── 책상(창대 앞 상판) ── */
    var deskTop = plateB - OVER;
    put(el.desk, 0, deskTop, vw, vh - deskTop);
    put(el.patch, R.cx - R.w * 0.5, deskTop + 2, R.w, Math.max(20, vh - deskTop - 2));

    /* ── 모드별 배치 ── */
    if (m === 'desktop') {
      var namesY = vh - 46, namesH = 38;
      var base = namesY - 6;
      var ph = clamp(base - deskTop - 8, 56, 108);
      placeProps(base, ph, m);
      put(el.plaque, R.cx - 132, deskTop + 5, 264, 24);
      put(el.still, R.l + 8, deskTop + 7, Math.min(300, R.w), 16);
      el.hint.style.display = '';
      put(el.hint, 26, deskTop + 8, Math.min(280, R.w * 0.4), 17);
      placeNames(0, namesY, vw, namesH, 'row');
      put(el.version, vw - 126, vh - 26, 112, 16);
      put(el.title, 78, 22, Math.min(320, vw - 200), 26);
      put(el.knob, 16, 14, 52, 52);
      // 액자 — 벽(플레이트 왼쪽 여백) 안에 3:4 그대로
      var adH = clamp(vh * 0.235, 132, 210);
      var adW = adH * 0.75;
      adH = Math.min(adH, vh - 200);
      adW = adH * 0.75;
      put(el.ad, Math.max(16, Math.min(28, (R.l - adW) / 2 + 6)), 92, adW, adH);
      if (theme === 'cabin') put(el.ctl, R.r + safe + 14, R.t + 16, 86, 112);
      else put(el.ctl, R.r + safe + 12, R.t + 18, 104, 82);
      setCtlAxis(theme === 'cabin' ? 'col' : 'row');

    } else if (m === 'portrait') {
      /* 머리 — 문손잡이 · 제목 · 테마 장치 (창틀 위 여백) */
      var ksz = clamp(headH - 12, 30, 44);
      put(el.knob, 10, (headH - ksz) / 2 - 2, ksz, ksz);
      var cw0 = clamp(headH - 22, 26, 38), cww0 = Math.round(cw0 * 1.42);
      put(el.ctl, vw - cww0 - 10, (headH - cw0) / 2 - 2, cww0, cw0);
      setCtlAxis('row');
      put(el.title, 12 + ksz + 8, (headH - 18) / 2 - 2,
          Math.max(80, vw - (12 + ksz + 8) - cww0 - 20), 18);

      /* 창대 앞 — 명판이 먼저, 그 아래 소품 */
      var pw2 = Math.min(268, vw - 24);
      var plaqueY = deskTop + 6;
      put(el.plaque, Math.round((vw - pw2) / 2), plaqueY, pw2, 22);
      var ph2 = clamp(vh * 0.085, 44, 76);
      var base2 = plaqueY + 22 + 10 + ph2;
      placeProps(base2, ph2, m);
      el.hint.style.display = '';
      put(el.hint, 16, base2 + 3, Math.min(230, R.w * 0.7), 14);
      put(el.still, vw - 214, base2 + 3, 200, 14);   // 오프라인 안내 — 창문 위가 아니라 소품 아래 줄

      /* 지역 이름패 — 2열. 액자 자리(아래 띠)를 늘 남겨 둔다 */
      var ny = base2 + 20;
      placeNames(0, ny, vw, 40, 'column');
      var firstBtn = el.places.querySelector('.place');
      var rowH = (firstBtn && firstBtn.offsetHeight) ? firstBtn.offsetHeight : 38;
      var rows = Math.max(1, Math.ceil(spots.length / 2));
      var needH = rows * rowH + (rows - 1) * 6;
      var bandMin = clamp(vh * 0.16, 96, 168);          // 아래 액자 띠 최소 높이
      var gH = Math.min(needH, Math.max(120, vh - ny - bandMin - 14));
      placeNames(0, ny, vw, gH, 'column');

      /* 아래 띠 — 액자(3:4)를 온전히. 화면 끝·글자에 걸리지 않게 중앙에 */
      var bandTop = ny + gH + 10;
      var bandH = vh - 8 - bandTop;
      var adH2 = Math.max(56, Math.min(bandH - 18, 150));
      var adW2 = adH2 * 0.75;
      put(el.ad, Math.round((vw - adW2) / 2), Math.round(bandTop + (bandH - adH2) / 2), adW2, adH2);
      put(el.version, 14, vh - 24, 100, 16);

    } else {
      /* 가로 — 왼쪽: 창문 세트 / 오른쪽: 소품·액자·테마 장치 세로 열 */
      var ksz3 = clamp(vh * 0.10, 26, 40);
      put(el.knob, safe, 4, ksz3, ksz3);
      put(el.title, safe + ksz3 + 8, 4 + (ksz3 - 16) / 2, Math.min(340, vw * 0.42), 16);

      var colX = plateLeft + plateW + 14;
      var colW = Math.max(88, vw - colX - safe);
      var ph3 = clamp((vh - 186) / 3.2, 38, 62);
      var propsBottom = placeProps(0, ph3, m, colX, colW);

      put(el.plaque, safe, vh - barH - 30, Math.min(210, R.w * 0.5), 20);
      put(el.still, safe + Math.min(210, R.w * 0.5) + 6, vh - barH - 28, 150, 13);
      el.hint.style.display = 'none';
      placeNames(safe, vh - barH - 6, Math.max(160, vw - colW - 34), barH, 'row');
      put(el.version, vw - 96, vh - 16, 88, 13);

      var ctlW = 54, ctlH = 44;
      var adTop = propsBottom + 8;
      var adAvail = vh - adTop - ctlH - 26;
      var adH3 = clamp(Math.min(adAvail, 120), 46, 120);
      var adW3 = adH3 * 0.75;
      if (adAvail >= 46) {
        put(el.ad, Math.round(colX + (colW - adW3) / 2), Math.round(adTop), adW3, adH3);
        put(el.ctl, Math.round(colX + (colW - ctlW) / 2), Math.round(adTop + adH3 + 8), ctlW, ctlH);
      } else {
        put(el.ad, Math.round(colX + (colW - adW3) / 2), Math.round(adTop), adW3, Math.max(40, adH3));
        put(el.ctl, Math.round(vw - ctlW - safe), 4, ctlW, ctlH);
      }
      setCtlAxis(theme === 'cabin' ? 'col' : 'row');
    }

    paintHintWords();
    if (m !== 'portrait') revealActive();
    drawCurtain(now());
  }

  function setCtlAxis(axis) {
    var bs = el.ctl.querySelectorAll('button');
    var n = bs.length;
    for (var i = 0; i < n; i++) {
      if (axis === 'row') {
        bs[i].style.left = (i * 33.33) + '%';
        bs[i].style.top = '0';
        bs[i].style.width = '33.33%';
        bs[i].style.height = '100%';
      } else {
        bs[i].style.left = '0';
        bs[i].style.top = (i * 33.33) + '%';
        bs[i].style.width = '100%';
        bs[i].style.height = '33.33%';
      }
    }
    var arts = el.ctl.querySelectorAll('.ctl-art i');
    for (var j = 0; j < arts.length; j++) {
      if (axis === 'row') {
        arts[j].style.left = (j * 33.3 + 9) + '%';
        arts[j].style.top = '22%';
        arts[j].style.width = '16%';
        arts[j].style.height = '56%';
      } else {
        arts[j].style.left = '20%';
        arts[j].style.top = (j * 33.3 + 6) + '%';
        arts[j].style.width = '58%';
        arts[j].style.height = '22%';
      }
    }
  }

  function placeProps(base, ph, m, colX, colW) {
    var sizes;
    if (m === 'landscape') {
      // 오른쪽 세로 열에 세 소품을 차곡차곡 — 다 놓은 아래 끝을 돌려준다(액자가 그 밑에 선다)
      var w4 = Math.min(112, colW * 0.86);
      sizes = [{ n: el.arcade, w: w4 * 0.66, h: ph }, { n: el.cookie, w: w4, h: ph * 0.78 }, { n: el.music, w: w4, h: ph * 0.72 }];
      var y = 30;
      for (var i = 0; i < 3; i++) {
        put(sizes[i].n, colX + (colW - sizes[i].w) / 2, y, sizes[i].w, sizes[i].h);
        y += sizes[i].h + 6;
      }
      return y;
    }
    var pwBase = (m === 'portrait') ? Math.min(152, G.vw * 0.29) : Math.min(132, G.R.w * 0.17);
    var pw = Math.max(64, pwBase);
    sizes = [
      { n: el.arcade, w: pw * 0.72, h: ph, x: 0.78 },
      { n: el.cookie, w: pw * 1.02, h: ph * 0.62, x: 0.185 },
      { n: el.music, w: pw * 0.94, h: ph * 0.56, x: 0.075 }
    ];
    for (var k = 0; k < 3; k++) {
      var s = sizes[k];
      var x = Math.round(G.vw * s.x);
      x = Math.max(8, Math.min(G.vw - s.w - 8, x));
      put(s.n, x, base - s.h, s.w, s.h);
    }
    el.arcade.style.zIndex = 3; el.cookie.style.zIndex = 2; el.music.style.zIndex = 1;
    return base;
  }

  function revealActive() {
    var a = el.places.querySelector('.place[aria-current="true"]');
    var c = el.places;
    if (!a || !c) return;
    if (c.scrollWidth > c.clientWidth + 2) {
      c.classList.add('is-scroll');
      c.style.justifyContent = 'flex-start';
      c.scrollLeft = Math.max(0, a.offsetLeft - (c.clientWidth - a.offsetWidth) / 2);
    } else {
      c.classList.remove('is-scroll');
      c.style.justifyContent = (G.m === 'desktop' ? 'center' : 'flex-start');
      c.scrollLeft = 0;
    }
  }

  function placeNames(x, y, w, h, dir) {
    el.places.style.left = Math.round(x) + 'px';
    el.places.style.top = Math.round(y) + 'px';
    el.places.style.width = Math.round(w) + 'px';
    el.places.style.height = Math.round(Math.max(dir === 'column' ? 38 : 24, h)) + 'px';
    el.places.style.display = dir === 'column' ? 'grid' : 'flex';
    el.places.style.gridTemplateColumns = dir === 'column' ? 'repeat(2, minmax(0, 1fr))' : '';
    el.places.style.gap = dir === 'column' ? '6px 10px' : '8px';
    el.places.style.alignContent = dir === 'column' ? 'space-between' : 'start';
    el.places.style.flexDirection = dir === 'column' ? 'column' : 'row';
    el.places.style.overflowY = dir === 'column' ? 'auto' : 'hidden';
    el.places.style.overflowX = dir === 'column' ? 'hidden' : 'auto';
    el.places.style.justifyContent = dir === 'column' ? 'flex-start' : (G.m === 'desktop' ? 'center' : 'flex-start');
    el.places.style.alignItems = dir === 'column' ? 'flex-start' : 'stretch';
    if (dir === 'row') setTimeout(revealActive, 0);
    el.places.style.paddingLeft = dir === 'column' ? '14px' : '0';
    el.places.style.paddingRight = dir === 'column' ? '14px' : '0';
  }

  /* ───────────────────────── 이름패 ───────────────────────── */
  var spots = REGIONS.slice();
  function renderPlaces() {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < spots.length; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'place';
      b.dataset.vid = spots[i].vid;
      b.setAttribute('aria-label', rn(spots[i]));
      b.innerHTML = '<b></b>';
      b.firstChild.textContent = rn(spots[i]);
      b.addEventListener('click', onPlace);
      frag.appendChild(b);
    }
    el.places.textContent = '';
    el.places.appendChild(frag);
  }
  function byVid(vid) {
    for (var i = 0; i < spots.length; i++) if (spots[i].vid === vid) return spots[i];
    return null;
  }
  function onPlace(e) {
    var sp = byVid(e.currentTarget.dataset.vid);
    if (sp) setStream(sp, true);
  }

  /* ───────────────────────── 스트림 ───────────────────────── */
  var cur = REGIONS[0], switching = false, queued = null, fails = 0, playing = false, timer = 0;
  var userPicked = false;

  function frameSrc(vid, autoplay) {
    return 'https://www.youtube-nocookie.com/embed/' + vid +
      '?autoplay=' + (autoplay ? 1 : 0) + '&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=' +
      encodeURIComponent(location.origin);
  }
  function posterSrc(vid) { return 'assets/fb/' + vid + '.webp'; }

  function setStream(region, animate) {
    if (TRANS || switching) { queued = region; return; }   // 전환 중 — 최신 선택만 기억
    var changing = region.vid !== cur.vid;
    // 정지 그림은 미리 받아만 두고, 창이 커튼에 가려진 뒤에 갈아 끼운다
    if (changing) { try { new Image().src = posterSrc(region.vid); } catch (e) {} }
    applyRegion(region, !changing || !animate || reduce);
    if (!changing) {
      if (FORCE_STILL) { el.win.classList.add('paused'); el.still.hidden = true; }
      else if (!playing) startFrame();
      return;
    }
    if (!animate || reduce) { startFrame(); return; }
    beginTransition(region);
  }

  function applyRegion(region, withPoster) {
    cur = region;
    if (withPoster !== false) el.poster.src = posterSrc(region.vid);
    try { history.replaceState(null, '', '?r=' + region.vid); } catch (e) {}
    el.plaqueName.textContent = rn(region);
    el.plaque.href = 'https://www.youtube.com/watch?v=' + region.vid;
    var bs = el.places.querySelectorAll('.place');
    for (var i = 0; i < bs.length; i++) {
      bs[i].setAttribute('aria-current', bs[i].dataset.vid === region.vid ? 'true' : 'false');
    }
    revealActive();
  }

  /* ─────────── 지역 전환 — 커튼이 닫혔다가 열린다 (v1.2) ───────────
     해담님 지시: "화면 전환땐 커튼이 닫힌 상태에서 열어 졌어 지는 애니메이션이 필요해"
     ① 버튼 누름 → 좌·우 커튼이 중앙으로 모여 창문을 완전히 덮는다 (curtain-close)
     ② 닫혀 있는 동안 iframe 을 새 지역으로 갈아 끼우고 로딩을 기다린다
     ③ 커튼이 다시 좌·우로 열리며 새 풍경이 드러난다 (curtain-open)
     ④ 끝나면 평소 위치 + 간헐 돌풍으로 돌아온다. 중복 클릭은 마지막 선택만 반영. */
  var TRANS = null;                 // { t0, phase:'close'|'hold'|'open', reg }
  var T_CLOSE = 420, T_HOLD = 560, T_OPEN = 520;
  var lastCover = 0;                // 0 = 커튼 평소 · 1 = 완전히 닫힘 (그리기·검수용)
  var FROZEN = null;                // 검수용: 특정 닫힘 정도로 얼려 그림

  function beginTransition(region) {
    switching = true;
    TRANS = { t0: now(), phase: 'close', reg: region };
    startGust(now(), 0.72);
  }

  function stepTrans(ts) {
    if (!TRANS) return;
    var dt = ts - TRANS.t0;
    if (TRANS.phase === 'close' && dt >= T_CLOSE) {
      TRANS.phase = 'hold'; TRANS.t0 = ts;
      el.poster.src = posterSrc(TRANS.reg.vid);   // 닫힌 틈에 정지 그림부터 교체
      el.win.classList.add('dip');      // 영상은 한 번 가라앉혔다가
      startFrame();                     // 새 지역 iframe 로딩
    } else if (TRANS.phase === 'hold') {
      var ready = playing || FORCE_STILL || !navigator.onLine;
      if (dt >= T_HOLD && (ready || dt >= T_HOLD + 900)) {
        TRANS.phase = 'open'; TRANS.t0 = ts;
        el.win.classList.remove('dip'); // 새 풍경이 커튼 사이로 드러난다
      }
    } else if (TRANS.phase === 'open' && dt >= T_OPEN) {
      TRANS = null; switching = false;
      startGust(ts, 0.5);               // 다 열린 뒤 잔바람 한 번
      if (queued) { var q = queued; queued = null; setStream(q, true); }
    }
  }

  function transCover(ts) {
    if (FROZEN !== null) return FROZEN;
    if (!TRANS) return 0;
    var p = 0;
    if (TRANS.phase === 'close') p = clamp((ts - TRANS.t0) / T_CLOSE, 0, 1);
    else if (TRANS.phase === 'hold') p = 1;
    else p = 1 - clamp((ts - TRANS.t0) / T_OPEN, 0, 1);
    return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;   // easeInOut
  }

  /* 전환 때 좌·우 커튼이 창문 가운데까지 닿는 데 필요한 이어붙임 거리(px) */
  function coverNeed() {
    var R = G.R, s = G.s;
    if (!R || !s) return { l: 0, r: 0 };
    var cxm = R.l + R.w / 2 + 3;
    return { l: Math.max(0, cxm - (R.plateL + PL.cl.x * s + CL_FREE * s)),
             r: Math.max(0, (R.plateL + PL.cr.x * s + CR_FREE * s) - cxm) };
  }

  var FORCE_STILL = false;
  try { FORCE_STILL = new URLSearchParams(location.search).get('still') === '1'; } catch (e) {}
  function startFrame() {
    if (FORCE_STILL) { el.win.classList.add('paused'); el.still.hidden = true; return; }
    playing = false;
    el.win.classList.add('paused');
    el.live.src = frameSrc(cur.vid, true);
    armWatchdog();
  }

  function armWatchdog() {
    clearTimeout(timer);
    if (!navigator.onLine) { showStill('offline'); return; }
    timer = setTimeout(function () { if (!playing) showStill('still'); }, 3200);
  }
  var stillKind = '';
  function showStill(kind) {
    stillKind = kind;
    body.classList.remove('hinted');   // 안내 문구와 겹치지 않게 소품 힌트는 끈다
    el.win.classList.add('paused');
    el.still.hidden = false;
    el.still.textContent = t(kind === 'offline' ? 'offline' : 'still');
  }
  function clearStill() {
    stillKind = '';
    el.still.hidden = true;
    el.win.classList.remove('paused');
  }

  // YouTube IFrame API 상태 메시지
  window.addEventListener('message', function (e) {
    if (!/youtube(-nocookie)?\.com$/.test(e.origin.replace(/^https?:\/\//, ''))) return;
    var d = e.data;
    if (typeof d !== 'string') return;
    try { d = JSON.parse(d); } catch (err) { return; }
    if (d.event === 'onStateChange' && (d.info === 1 || d.info === 3)) {
      playing = true; clearStill(); clearTimeout(timer);
    }
    if (d.event === 'onError') { onStreamError(); }
  });

  function onStreamError() {
    fails++;
    if (fails >= 2 && BACKUP.length) {
      var b = BACKUP.shift();
      spots = spots.concat([]);
      toast(t('backup'));
      setStream(b, false);
      fails = 0;
      return;
    }
    showStill('still');
  }

  window.addEventListener('offline', function () { showStill('offline'); });
  window.addEventListener('online', function () { startFrame(); });

  /* ───────────────────── 커튼 — 스파크 B안 실사 천 · 간헐 돌풍 ─────────────────────
     해담님 지시(2026-12-08):
       "1인인데 창문꽉채우게 해야되 커튼은 좀 옆으로 빼는 한이 있어도"
     → 창틀·창대·벽은 스파크 B안 사진 한 장(유리면만 16:9로 뚫음)이 들고 있고,
       커튼은 좌·우를 사진에서 그대로 뽑아 레이어로 두고 돌풍을 건다.
       · 평소엔 거의 정지(미세한 숨결만) · 불규칙 간격의 돌풍에서만 펄럭인다.
       · 유리면 위로는 절대 칠하지 않는다(플레이어 가림 0px). */
  var cv = el.curtain, cx = cv.getContext('2d');
  var CURT = { l: null, r: null };
  var panelMeta = { w: 0, h: 0, rodY: 0, floorY: 0 };
  var dpr = 1;
  var gustCur = null, gustNext = 0, gustSeq = 0;
  var windLog = [];                      // 검수·시험용 돌풍 기록
  var lastPaint = -1e9;

  function now() { return performance.now(); }

  function loadCurtains() {
    [['l', 'assets/img/win_b_curt_l.webp'], ['r', 'assets/img/win_b_curt_r.webp']].forEach(function (j) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { CURT[j[0]] = im; drawCurtain(now()); };
      im.src = j[1];
    });
  }

  function sizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    try { cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; } catch (e) {}
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    cv.style.width = innerWidth + 'px';
    cv.style.height = innerHeight + 'px';
  }

  /* 돌풍 예약 — 대부분 잠잠하고, 가끔 짧게 연달아 온다 */
  function scheduleNext(t0, afterGust) {
    var r = Math.random(), gap;
    if (afterGust && r < 0.28) gap = 520 + Math.random() * 1150;
    else if (r < 0.52) gap = 5200 + Math.random() * 8600;
    else gap = 13000 + Math.random() * 27000;
    gustNext = t0 + gap;
  }

  /* 돌풍 하나 — 세기·지속·밀려오는 시간·먼저 때리는 쪽이 매번 다르다 */
  function startGust(t0, power) {
    if (reduce) return null;
    var pick = Math.random();
    var strength = (power != null) ? power
      : (pick < 0.22 ? 0.84 + Math.random() * 0.16
        : pick < 0.62 ? 0.44 + Math.random() * 0.34
          : 0.15 + Math.random() * 0.22);
    gustCur = {
      t0: t0,
      dur: 2.2 + Math.random() * 3.2 + strength * 1.5,
      strength: strength,
      attack: 0.18 + Math.random() * 0.34,
      lead: Math.random() < 0.5 ? -1 : 1,
      wob: 1.5 + Math.random() * 3.0,
      seq: ++gustSeq
    };
    windLog.push({ t: Math.round(t0), s: +strength.toFixed(2), dur: +gustCur.dur.toFixed(1),
                   lead: gustCur.lead, attack: +gustCur.attack.toFixed(2) });
    if (windLog.length > 60) windLog.shift();
    scheduleNext(t0 + gustCur.dur * 1000, true);
    return gustCur;
  }

  /* 돌풍 세기 곡선 — 빠르게 밀려왔다가 지수로 잦아든다 */
  function gustEnv(t0, delaySec) {
    if (!gustCur) return 0;
    var tt = (t0 - gustCur.t0) / 1000 - delaySec;
    if (tt < 0 || tt > gustCur.dur) return 0;
    var a = gustCur.attack, e;
    if (tt < a) e = Math.pow(tt / a, 1.3);
    else {
      var d = (tt - a) / Math.max(0.45, gustCur.dur - a);
      e = Math.exp(-2.9 * d) * (0.84 + 0.16 * Math.cos(d * gustCur.wob * 3.1));
    }
    return Math.max(0, e) * gustCur.strength;
  }

  function themeFilter() {
    if (theme === 'office') return 'brightness(.86) saturate(.62) hue-rotate(-6deg)';
    if (theme === 'cabin') return 'sepia(.26) saturate(1.12) brightness(.88)';
    return 'brightness(.90) contrast(1.04)';
  }

  /* 한쪽 커튼을 얇은 세로 조각으로 나눠 그리고, 조각마다 조금씩 늦게·다르게 민다.
     자유단(유리 쪽)이 크게 흔들리고, 아래로 갈수록 기울기가 붙는다.
     전환 때는 바깥 가장자리를 제자리에 두고, 천의 자유단을 가로로 펴면서
     비스듬한 자유단이 세로로 서도록 살짝 기울여 — 두 커튼이 창문 가운데에서 만난다. */
  var CURT_REF_Y = 781;              // 천 자유단을 잰 기준 높이(플레이트 원본 y — 유리면 세로 중앙)
  var CL_FREE = 441, CL_OUT = 189, CL_SLOPE = -0.21;   // 왼쪽: 자유단/바깥끝 x, 기울기(원본 px/px)
  var CR_FREE = 41,  CR_OUT = 401, CR_SLOPE = 0.072;   // 오른쪽: 자유단/바깥끝 x (박스 왼쪽 끝 기준)

  function paintPanel(img, x0, y0, w, h, box, dir, ts, cover) {
    var s = G.s;
    var N = Math.max(8, Math.min(48, Math.round(w / 9)));
    var sw = box.w / N, dw = w / N;
    var tsec = ts / 1000;
    var lead = gustCur && gustCur.lead === dir;
    for (var i = 0; i < N; i++) {
      var f = i / (N - 1);
      var free = dir < 0 ? f : 1 - f;                 // 1 = 유리 쪽 자유단
      var lag = (1 - free) * 0.16 + (i % 4) * 0.025;
      var e = gustEnv(ts, lag) * (lead ? 1 : 0.55);
      var ph = i * 0.63 + (dir < 0 ? 0 : 1.9);
      var wave = reduce ? 0 : (Math.sin(tsec * 2.7 + ph) * 0.62 + Math.sin(tsec * 1.13 + ph * 1.7) * 0.38);
      var idle = reduce ? 0 : 0.10;
      var amp = (e * (0.5 + 0.5 * free) + idle * (0.4 + 0.6 * free)) * s * 14;
      var dx = wave * amp;
      var lean = -dir * wave * amp * 0.0042 * (0.4 + 0.6 * free);
      var lift = e * (0.4 + 0.6 * free) * s * 7;
      cx.save();
      cx.transform(1, 0, lean, 1, 0, 0);
      cx.drawImage(img, i * sw, 0, sw + 1.6, box.h,
        x0 + i * dw + dx, y0 - lift, dw + 1.8, h + lift);
      cx.restore();
    }
  }

  function drawLayer(img, box, dir, ts, cover) {
    var R = G.R, s = G.s;
    if (!R || !s) return;
    var x0 = R.plateL + box.x * s, y0 = R.plateT + box.y * s;
    var w = box.w * s, h = box.h * s;
    if (w < 6 || h < 6) return;

    if (cover <= 0.001) { paintPanel(img, x0, y0, w, h, box, dir, ts, 0); return; }

    /* 전환 — 천의 바깥끝은 제자리에 두고 자유단을 창문 가운데까지 가로로 펼친다.
       비스듬한 자유단은 살짝 기울여(전단) 세로로 세운다. 한 장으로 그려 이음매를 없앤다. */
    var freeX = dir < 0 ? CL_FREE : CR_FREE;
    var outX = dir < 0 ? CL_OUT : CR_OUT;
    var anchor = x0 + outX * s;
    var span = Math.abs(freeX - outX) * s;
    var cxm = R.l + R.w / 2;
    var reach = dir < 0 ? (cxm + 6) - anchor : anchor - (cxm - 6);
    var full = Math.max(1, reach / Math.max(span, 1));
    var k = Math.min(1, cover);
    var f = 1 + (full - 1) * k;
    var C = -f * (dir < 0 ? CL_SLOPE : CR_SLOPE) * k;
    var yc = R.plateT + CURT_REF_Y * s;
    var e0 = anchor * (1 - f) - C * yc;
    cx.save();
    cx.transform(f, 0, C, 1, e0, 0);
    cx.drawImage(img, x0, y0, w, h);
    cx.restore();
  }

  function drawCurtain(ts) {
    var R = G.R;
    if (!R) return;

    if (!reduce) {
      if (!gustNext) scheduleNext(ts, false);
      if (!gustCur && ts >= gustNext) startGust(ts);
      if (gustCur && (ts - gustCur.t0) / 1000 > gustCur.dur + 1.2) gustCur = null;
    }
    var covered = transCover(ts);
    lastCover = covered;
    var live = !!(gustCur && (ts - gustCur.t0) / 1000 < gustCur.dur + 0.6) || !!TRANS || FROZEN !== null;
    if (!live && ts - lastPaint < 110) return;
    lastPaint = ts;

    var vw = G.vw, vh = G.vh;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, vw, vh);
    cx.filter = themeFilter();
    if (CURT.l) drawLayer(CURT.l, PL.cl, -1, ts, covered);
    if (CURT.r) drawLayer(CURT.r, PL.cr, 1, ts, covered);
    cx.filter = 'none';

    // 평소에는 유리면을 통째로 지운다 — 커튼이 플레이어를 1px도 가리지 않게
    if (covered < 0.002) {
      cx.globalCompositeOperation = 'destination-out';
      cx.fillRect(R.l - 2, R.t - 2, R.w + 4, R.h + 4);
      cx.globalCompositeOperation = 'source-over';
    }
  }

  var raf = 0, lastDraw = 0, frames = 0, fpsT = 0, fpsNow = 0;
  function tick(ts) {
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    frames++;
    if (!fpsT) fpsT = ts;
    if (ts - fpsT >= 1000) { fpsNow = Math.round(frames * 1000 / (ts - fpsT)); frames = 0; fpsT = ts; }
    stepTrans(ts);
    var minGap = (reduce && !TRANS) ? 240 : 15;
    if (ts - lastDraw < minGap) return;
    lastDraw = ts;
    drawCurtain(ts);
  }

  /* ───────────────────────── 테마 ───────────────────────── */
  var themeTimer = 0;
  function setTheme(name, silent) {
    if (THEME_KEY.indexOf(name) < 0 || name === theme) return;
    var prev = theme;
    theme = name;
    body.setAttribute('data-theme', name);
    clearTimeout(themeTimer);
    el.win.classList.add('dip');
    themeTimer = setTimeout(function () {
      layout();
      el.win.classList.remove('dip');
    }, reduce ? 0 : 320);
    var bs = el.ctl.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].dataset.theme === theme ? 'true' : 'false');
    try { localStorage.setItem('lounge-theme', theme); } catch (e) {}
    if (!silent) toast(t('theme.' + theme));
  }

  /* ───────────────────────── 소품 동작 ───────────────────────── */
  var actx = null;
  function coin() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t0 = actx.currentTime;
      [880, 1320].forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.12, t0 + i * 0.07 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.07 + 0.12);
        o.connect(g); g.connect(actx.destination);
        o.start(t0 + i * 0.07); o.stop(t0 + i * 0.07 + 0.14);
      });
    } catch (e) {}
  }

  el.arcade.addEventListener('click', function () {
    coin();
    body.style.transition = 'background .3s';
    body.style.background = '#000';
    setTimeout(function () { location.href = 'https://allnightarcade.com/'; }, 320);
  });

  el.knob.addEventListener('click', function () {
    location.href = 'https://allnightarcade.com/';
  });

  var modalOpen = false;
  function openCookie() {
    var list = FORTUNE[LANG] || FORTUNE.en;
    var pick = list[Math.floor(Math.random() * list.length)];
    el.fMsg.textContent = pick;
    el.modal.hidden = false;
    modalOpen = true;
    setTimeout(function () { el.fClose.focus(); }, 30);
  }
  function closeCookie() { el.modal.hidden = true; modalOpen = false; el.cookie.focus(); }
  el.cookie.addEventListener('click', openCookie);
  el.fClose.addEventListener('click', closeCookie);
  el.modal.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) closeCookie(); });

  el.music.addEventListener('click', function () {
    var on = el.music.getAttribute('aria-pressed') !== 'true';
    el.music.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.music.setAttribute('aria-label', t('aria.turntable'));
    if (on) {
      el.bgm.volume = 0.5;
      var p = el.bgm.play();
      if (p && p.catch) p.catch(function () { toast(t('bgm.toggle')); });
      toast(t('bgm.toggle'));
    } else {
      el.bgm.pause();
    }
  });

  var bs2 = el.ctl.querySelectorAll('button');
  for (var bi = 0; bi < bs2.length; bi++) {
    bs2[bi].addEventListener('click', function () { setTheme(this.dataset.theme); });
  }

  /* ───────────────────────── 키보드 ───────────────────────── */
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      var i = spots.indexOf(cur);
      var n = (i + (k === 'ArrowRight' ? 1 : -1) + spots.length) % spots.length;
      setStream(spots[n], true);
      el.places.querySelectorAll('.place')[n].scrollIntoView({ block: 'nearest', inline: 'center' });
      e.preventDefault();
    } else if (k === '1' || k === '2' || k === '3') {
      setTheme(THEME_KEY[+k - 1]);
      e.preventDefault();
    } else if (k === 'g' || k === 'G') {
      el.arcade.click();
    } else if (k === 'f' || k === 'F') {
      modalOpen ? closeCookie() : openCookie();
    } else if (k === 'm' || k === 'M') {
      el.music.click();
    } else if (k === 'Escape' && modalOpen) {
      closeCookie();
    }
  });

  /* ───────────────────────── 토스트 · 힌트 ───────────────────────── */
  var toastT = 0;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.toast.classList.remove('on'); }, 2200);
  }

  var hintT = 0, showT = 0;
  function paintHintWords() {
    if (el.hint.textContent) return;
    el.hint.textContent = t('hint.first');
  }
  function armHint() {
    clearTimeout(showT); clearTimeout(hintT);
    body.classList.remove('hinted');
    showT = setTimeout(function () {
      body.classList.add('hinted');
      hintT = setTimeout(function () { body.classList.remove('hinted'); }, 7000);
    }, 2600);
  }

  /* ───────────────────────── 에셋 (써니 원화) ─────────────────────────
     파일이 있으면 적용, 없으면 코드 폴백 그래픽 유지. */
  var MAT = {
    room: 'assets/img/win_b_wall.webp',
    office: 'assets/img/mat_office_wall.webp',
    cabin: 'assets/img/mat_cabin_wall.webp'
  };
  var OBJ = {
    arcade: 'assets/img/obj_arcade_cabinet.webp',
    cookie: 'assets/img/obj_cookie_plate.webp',
    music: 'assets/img/obj_turntable.webp',
    keyring: 'assets/img/obj_keyring.webp',
    toggle: 'assets/img/obj_toggle.webp',
    lantern: 'assets/img/obj_lantern.webp',
    knob: 'assets/img/obj_door_knob.webp',
    ad: 'assets/img/obj_ad_frame.webp'
  };
  function toUrl(src) {
    try { return 'url("' + new URL(src, document.baseURI).href + '")'; } catch (e) { return 'url("' + src + '")'; }
  }
  function probe(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(src); };
      im.onerror = function () { res(''); };
      im.src = src;
    });
  }

  function baseName(p) { return String(p).split('/').pop(); }

  // assets/manifest.json 이 있으면 그 목록으로 판단(404 요청 없음), 없으면 하나씩 확인
  function loadManifest() {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    return fetch('assets/manifest.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function applyAssets() {
    return loadManifest().then(function (list) {
      var have = null;
      if (list && list.assets) { have = {}; list.assets.forEach(function (n) { have[n] = true; }); }
      var keysMat = Object.keys(MAT), keysObj = Object.keys(OBJ);
      var jobs = [];
      keysMat.forEach(function (k) {
        var name = baseName(MAT[k]);
        if (have) { if (!have[name]) delete MAT[k]; return; }
        jobs.push(probe(MAT[k]).then(function (src) { if (!src) delete MAT[k]; }));
      });
      keysObj.forEach(function (k) {
        var name = baseName(OBJ[k]);
        if (have) { if (!have[name]) delete OBJ[k]; return; }
        jobs.push(probe(OBJ[k]).then(function (src) { if (!src) delete OBJ[k]; }));
      });
      return Promise.all(jobs);
    }).then(function () {
      if (MAT[theme]) {
        body.style.setProperty('--mat', toUrl(MAT[theme]));
        body.classList.add('has-mat');
      }
      if (OBJ.arcade) { el.arcadeImg.src = OBJ.arcade; el.arcade.classList.add('has-shot'); }
      if (OBJ.cookie) { el.cookieImg.src = OBJ.cookie; el.cookie.classList.add('has-shot'); }
      if (OBJ.music) { el.musicImg.src = OBJ.music; el.music.classList.add('has-shot'); }
      if (OBJ.ad) { el.adImg.src = OBJ.ad; body.classList.add('has-adimg'); }
      if (OBJ.knob) {
        var k = document.createElement('img');
        k.src = OBJ.knob; k.alt = ''; k.className = 'knob-img';
        k.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain';
        var old = el.knob.querySelector('.knob-art');
        if (old) old.style.display = 'none';
        el.knob.appendChild(k);
      }
      layout();
      applyCtlAsset();
    });
  }

  function applyCtlAsset() {
    var key = theme === 'room' ? 'keyring' : theme === 'office' ? 'toggle' : 'lantern';
    if (OBJ[key]) { el.ctlImg.src = OBJ[key]; el.ctl.classList.add('has-img'); }
    else { el.ctlImg.removeAttribute('src'); el.ctl.classList.remove('has-img'); }
  }

  /* ───────────────────────── QA 계측 ───────────────────────── */
  function boxOnScreen(box) {
    if (!G.R) return null;
    var s = G.s;
    return { x: Math.round(G.R.plateL + box.x * s), y: Math.round(G.R.plateT + box.y * s),
             w: Math.round(box.w * s), h: Math.round(box.h * s) };
  }
  function area(a, b) {
    var w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return w > 0 && h > 0 ? Math.round(w * h) : 0;
  }
  function gapTo(r, box) {
    var dx = Math.max(box.left - r.right, r.left - box.right, 0);
    var dy = Math.max(box.top - r.bottom, r.top - box.bottom, 0);
    return Math.round(Math.max(dx, dy));
  }
  window.__lounge = {
    version: '1.2.0',
    state: function () {
      return { theme: theme, mode: G.m, region: cur.vid, regionName: rn(cur), lang: LANG,
               playing: playing, still: stillKind, switching: switching, reduce: reduce, fps: fpsNow,
               music: el.music.getAttribute('aria-pressed'), modal: !el.modal.hidden,
               trans: TRANS ? TRANS.phase : null, cover: +lastCover.toFixed(3),
               places: spots.length };
    },
    switchTo: function (i) { i = (i || 0) % spots.length; setStream(spots[i], true); return spots[i].vid; },
    pace: function (c, h, o) {           // 검수용: 전환 시간 늘려 프레임을 뜼어 보기
      if (c) T_CLOSE = c; if (h) T_HOLD = h; if (o) T_OPEN = o;
      return [T_CLOSE, T_HOLD, T_OPEN];
    },
    coverNeed: function () { return coverNeed(); },
    freeze: function (c) {            // 검수용: 커튼 닫힘 정도를 고정해 한 프레임을 뜨게
      FROZEN = (c === null || c === undefined) ? null : Math.max(0, Math.min(1, +c));
      lastPaint = -1e9; drawCurtain(now()); return FROZEN;
    },
    gust: function (power) { return startGust(now(), power == null ? 0.9 : power); },
    wind: function () {
      return {
        now: Math.round(now()),
        active: !!gustCur,
        running: gustCur ? { seq: gustCur.seq, strength: +gustCur.strength.toFixed(2), dur: +gustCur.dur.toFixed(2), lead: gustCur.lead } : null,
        untilNext: gustCur ? null : Math.round(gustNext - now()),
        log: windLog.slice(-14)
      };
    },
    simError: function (n) {
      n = n || 1;
      for (var i = 0; i < n; i++) onStreamError();
      return cur.vid;
    },
    qa: function () {
      var r0 = el.win.getBoundingClientRect();
      var r = { left: r0.left, top: r0.top, right: r0.right, bottom: r0.bottom, width: r0.width, height: r0.height };
      var sel = ['.prop', '.plaque', '.place', '.ctl', '.ad-frame', '.knob', '.version', '.hint',
        '.title', '.still-note', '.places'];
      var items = [], worst = 1e9;
      sel.forEach(function (s) {
        var ns = document.querySelectorAll(s);
        for (var i = 0; i < ns.length; i++) {
          var n = ns[i];
          var st = getComputedStyle(n);
          if (st.display === 'none' || st.visibility === 'hidden') continue;
          var b = n.getBoundingClientRect();
          if (!b.width || !b.height) continue;
          var a = area(r, b), gp = gapTo(r, b);
          if (a === 0) worst = Math.min(worst, gp);
          items.push({ sel: s, i: i, x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), overlap: a, gap: gp });
        }
      });
      var curInner = { left: r.left - G.R.safe, right: r.right + G.R.safe };
      var dom = document.querySelectorAll('*').length;
      return {
        win: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
        safe: G.R.safe, mode: G.m, theme: theme,
        overlays: items,
        overlapCount: items.filter(function (o) { return o.overlap > 0; }).length,
        minGap: worst === 1e9 ? null : worst,
        curtain: {
          layerL: PL.cl, layerR: PL.cr, scale: +G.s.toFixed(4),
          boxL: boxOnScreen(PL.cl), boxR: boxOnScreen(PL.cr),
          innerLeft: Math.round(curInner.left), innerRight: Math.round(curInner.right)
        },
        plate: { x: Math.round(G.R.plateL), y: Math.round(G.R.plateT), w: Math.round(G.R.plateW), h: Math.round(G.R.plateH),
                 hole: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
                 ratio: +(r.width / r.height).toFixed(4) },
        domNodes: dom,
        iframeFilters: (function () {
          var cs = getComputedStyle(el.live);
          return { filter: cs.filter, opacity: cs.opacity, background: cs.backgroundColor };
        })()
      };
    }
  };

  /* ───────────────────────── 시작 ───────────────────────── */
  function boot() {
    var q = '';
    try { q = new URLSearchParams(location.search).get('theme') || ''; } catch (e) {}
    if (THEME_KEY.indexOf(q) >= 0) theme = q;
    else {
      try {
        var th = localStorage.getItem('lounge-theme');
        if (th && THEME_KEY.indexOf(th) >= 0) theme = th;
      } catch (e) {}
    }
    body.setAttribute('data-theme', theme);
    try { document.documentElement.lang = LANG; } catch (e) {}

    applyI18n();
    renderPlaces();
    layout();
    sizeCanvas();
    setStream(cur, false);
    var bs = el.ctl.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].dataset.theme === theme ? 'true' : 'false');

    // 첫 소품 힌트
    armHint();

    // 에셋 탐색 → 적용
    applyAssets().catch(function () {});

    // 첫 사용자 상호작용 뒤 힌트 끄기
    document.addEventListener('pointerdown', function once() {
      body.classList.remove('hinted');
      document.removeEventListener('pointerdown', once);
    });

    // 리사이즈
    var rz = 0;
    window.addEventListener('resize', function () {
      clearTimeout(rz);
      rz = setTimeout(function () { sizeCanvas(); layout(); }, 120);
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { sizeCanvas(); layout(); }, 260);
    });

    // 커튼 레이어 로드 + 루프
    loadCurtains();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);

    // 테마별 커튼/재질 갱신
    var _setTheme = setTheme;
    setTheme = function (n, s) {
      _setTheme(n, s);
      if (MAT[n]) body.classList.add('has-mat'); else body.classList.remove('has-mat');
      if (MAT[n]) body.style.setProperty('--mat', toUrl(MAT[n]));
      applyCtlAsset();
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
