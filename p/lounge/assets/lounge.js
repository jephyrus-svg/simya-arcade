/* ============================================================
   심야 풍경 라운지 v1.0 (lounge.js)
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
    'version': ['라운지 v1.0', 'Lounge v1.0', 'ラウンジ v1.0', '贵宾室 v1.0', '貴賓室 v1.0', 'Salón v1.0', 'Salon v1.0', 'Lounge v1.0'],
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
    trim: { l: $('.rv.l'), r: $('.rv.r'), t: $('.rv.t'), ma: $('.mull.a'), mb: $('.mull.b'),
      ct: $('.case.t'), cl: $('.case.l'), cr: $('.case.r'), cb: $('.case.b'),
      st: $('.sill-top'), sf: $('.sill-face'), ns: $('.nosing'), ss: $('.sill-shadow'), lb: $('.light-band') }
  };

  /* ───────────────────────── 테마 기하 ───────────────────────── */
  var GEO = {
    room:   { revL: 48, revR: 48, revT: 36, cw: 16, sill: 28, face: 14, open: 0.16, gust: 0.18 },
    office: { revL: 36, revR: 36, revT: 28, cw: 13, sill: 20, face: 11, open: 0.14, gust: 0.16 },
    cabin:  { revL: 64, revR: 64, revT: 48, cw: 20, sill: 34, face: 16, open: 0.18, gust: 0.20 }
  };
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

  /* ───────────────────────── 배치 ───────────────────────── */
  function rectOf(node) { return node.getBoundingClientRect(); }
  function put(node, x, y, w, h) {
    var s = node.style;
    s.left = (+x).toFixed(2) + 'px';
    s.top = (+y).toFixed(2) + 'px';
    s.width = Math.max(0, +w).toFixed(2) + 'px';
    s.height = Math.max(0, +h).toFixed(2) + 'px';
    s.right = 'auto'; s.bottom = 'auto';
  }

  function layout() {
    var vw = innerWidth, vh = innerHeight, m = modeOf();
    var g = GEO[theme];
    var safe = vw <= 900 ? 12 : 24;
    if (modeOf() === 'landscape') {
      g = { revL: g.revL, revR: g.revR, revT: g.revT, cw: 11, sill: 16, face: 9, open: g.open, gust: g.gust };
    }

    // 창문 폭 상한 — 아래에 소품·이름패가 들어갈 자리를 남긴다
    el.win.style.width = '';
    el.win.style.left = '';
    var r = el.win.getBoundingClientRect();
    var reserve = m === 'landscape' ? 88 : (m === 'portrait' ? 300 : 236);
    var maxBottom = vh - reserve;
    if (r.bottom > maxBottom) {
      var nh = Math.max(110, r.height - (r.bottom - maxBottom));
      var nw = nh * 16 / 9;
      if (nw < r.width - 1) {
        el.win.style.width = nw.toFixed(2) + 'px';
        el.win.style.left = ((vw - nw) / 2).toFixed(2) + 'px';
        r = el.win.getBoundingClientRect();
      }
    }
    var R = { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height,
              cx: r.left + r.width / 2, safe: safe };
    G = { m: m, vw: vw, vh: vh, R: R, g: g };
    var rt = document.documentElement.style;
    rt.setProperty('--gx', R.cx.toFixed(1) + 'px');
    rt.setProperty('--gy', (R.t + R.h * 0.42).toFixed(1) + 'px');
    rt.setProperty('--gw', (R.w * 1.0).toFixed(1) + 'px');
    rt.setProperty('--gh', (R.h * 1.7).toFixed(1) + 'px');

    /* ── 벽 단면(리빌) ── 유리에 닿지 않도록 EPS 만큼 띄운다 ── */
    var EPS = 0.5;
    put(el.trim.l, R.l - EPS - g.revL, R.t - g.revT, g.revL, R.h + g.revT + EPS);
    put(el.trim.r, R.r + EPS, R.t - g.revT, g.revR, R.h + g.revT + EPS);
    put(el.trim.t, R.l - g.revL, R.t - EPS - g.revT, R.w + g.revL + g.revR, g.revT);

    /* ── 창틀 문선 (네 변, 전부 유리 바깥) ── */
    put(el.trim.ct, R.l - g.cw, R.t - EPS - g.cw, R.w + g.cw * 2, g.cw);
    put(el.trim.cb, R.l - g.cw, R.b + EPS, R.w + g.cw * 2, g.cw);
    put(el.trim.cl, R.l - EPS - g.cw, R.t, g.cw, R.h);
    put(el.trim.cr, R.r + EPS, R.t, g.cw, R.h);

    /* ── 창살: 안전 여백 바깥, 유리 바깥 ── */
    var mw = vw <= 640 ? 2 : 3;
    put(el.trim.ma, R.l - g.cw + 3, R.t + 2, mw, R.h - 4);
    put(el.trim.mb, R.r + g.cw - 3 - mw, R.t + 2, mw, R.h - 4);

    /* ── 창대 ── */
    var sOver = Math.min(30, vw * 0.03);
    var sx = R.l - g.revL + sOver * 0.2, sw = R.w + g.revL + g.revR - sOver * 0.4;
    var sillTop = R.b + g.cw + 0.5;
    put(el.trim.st, sx, sillTop, sw, g.sill);
    put(el.trim.sf, sx + 3, sillTop + g.sill, sw - 6, g.face);
    put(el.trim.ns, sx + 4, sillTop + g.sill - 3, sw - 8, 4);
    put(el.trim.ss, sx + 6, sillTop + g.sill + g.face, sw - 12, 16);
    put(el.trim.lb, R.l + 8, sillTop + 3, R.w - 16, 15);
    el.trim.lb.style.transform = 'skewX(-1.4deg)';

    var belowTop = sillTop + g.sill + g.face;      // 창대 앞면 아래 = 상판 시작
    put(el.desk, 0, belowTop, vw, vh - belowTop);

    /* ── 바닥 빛 패치 (창문 형태가 바닥으로 비스듬히 떨어지는 사각 패치) ── */
    var floorTop = belowTop + 6;
    var pw = R.w * (m === 'portrait' ? 1.12 : 0.94), ph = Math.max(40, vh - floorTop - 2);
    put(el.patch, R.cx - pw / 2, floorTop, pw, ph);
    el.patch.style.transform = 'skewX(-7deg)';
    el.patch.style.opacity = m === 'portrait' ? '.5' : '.85';

    /* ── 모드별 배치 ── */
    if (m === 'desktop') {
      var band = vh - belowTop - 62;
      var ph2 = Math.max(60, Math.min(116, band - 30));
      var base = belowTop + 12 + ph2;
      placeProps(base, ph2, m);
      put(el.plaque, R.cx - 132, belowTop + 4, 264, 24);
      put(el.still, R.l + 8, belowTop - 20, Math.min(300, R.w), 16);
      el.hint.style.display = '';
      put(el.hint, 26, belowTop + 6, Math.min(280, R.w * 0.4), 17);
      placeNames(0, base + 12, vw, 40, 'row');
      put(el.version, vw - 126, vh - 28, 112, 16);
      put(el.title, 78, 24, Math.min(320, vw - 200), 26);
      put(el.knob, 16, 16, 52, 52);
      var adW = Math.max(90, Math.min(156, R.l - safe - 40));
      put(el.ad, 24, 96, adW, adW * 1.34);
      if (theme === 'cabin') put(el.ctl, R.r + safe + 18, R.t + 18, 86, 112);
      else put(el.ctl, R.r + safe + 18, R.t + 22, 104, 82);
      setCtlAxis(theme === 'cabin' ? 'col' : 'row');

    } else if (m === 'portrait') {
      var band2 = vh - belowTop - 268;
      var ph3 = Math.max(52, Math.min(116, band2));
      var base2 = belowTop + 30 + ph3;
      placeProps(base2, ph3, m);
      put(el.plaque, R.cx - Math.min(132, (vw - 48) / 2), belowTop + 4, Math.min(264, vw - 48), 22);
      put(el.still, R.l, belowTop - 18, Math.min(260, R.w), 15);
      el.hint.style.display = '';
      put(el.hint, 22, belowTop + 6, Math.min(240, R.w * 0.5), 16);
      var ny = base2 + 16;
      placeNames(0, ny, vw, Math.max(90, vh - 92 - ny), 'column');
      put(el.version, vw - 104, vh - 24, 92, 16);
      put(el.title, 68, 22, Math.max(90, vw - 152), 24);
      put(el.knob, 12, 12, 48, 48);
      put(el.ad, 20, vh - 76, vw - 40, 52);
      if (theme === 'cabin') put(el.ctl, vw - 62, 10, 50, 64); else put(el.ctl, vw - 74, 12, 64, 50);
      setCtlAxis(theme === 'cabin' ? 'col' : 'row');

    } else {
      var colX = R.r + safe + 12, colW = Math.max(90, vw - colX - 10);
      var ph4 = Math.max(46, Math.min(64, (vh - 210) / 3 - 6));
      placeProps(0, ph4, m, colX, colW);
      put(el.knob, vw - 54, 6, 46, 46);
      put(el.title, colX, 10, Math.max(90, colW - 60), 18);
      put(el.plaque, R.l + 8, belowTop + 1, Math.min(220, R.w * 0.46), 20);
      put(el.still, R.l + 8, belowTop + 24, Math.min(220, R.w * 0.46), 15);
      el.hint.style.display = 'none';
      placeNames(8, belowTop + 24, vw - 16, 40, 'row');
      put(el.version, colX, 342, 92, 14);
      put(el.ad, colX, 206, Math.min(colW - 58, 96), 62);
      put(el.ctl, colX + colW - 62, 198, 56, 62);
      setCtlAxis(theme === 'cabin' ? 'col' : 'row');
    }

    buildPanelTexture();
    paintHintWords();
    if (m !== 'portrait') revealActive();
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
      var w4 = Math.min(104, colW * 0.9);
      sizes = [{ n: el.arcade, w: w4 * 0.72, h: ph }, { n: el.cookie, w: w4, h: ph * 0.78 }, { n: el.music, w: w4, h: ph * 0.74 }];
      var y = 32;
      for (var i = 0; i < 3; i++) {
        put(sizes[i].n, colX + (colW - sizes[i].w) / 2, y, sizes[i].w, sizes[i].h);
        y += sizes[i].h + 8;
      }
      return;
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
    el.places.style.height = Math.round(Math.max(38, h)) + 'px';
    el.places.style.display = dir === 'column' ? 'grid' : 'flex';
    el.places.style.gridTemplateColumns = dir === 'column' ? 'repeat(2, minmax(0, 1fr))' : '';
    el.places.style.gap = dir === 'column' ? '7px 8px' : '8px';
    el.places.style.alignContent = 'start';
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
    if (switching) { queued = region; return; }
    var changing = region.vid !== cur.vid;
    cur = region;
    try { history.replaceState(null, '', '?r=' + region.vid); } catch (e) {}
    el.plaqueName.textContent = rn(region);
    el.plaque.href = 'https://www.youtube.com/watch?v=' + region.vid;
    var bs = el.places.querySelectorAll('.place');
    for (var i = 0; i < bs.length; i++) {
      bs[i].setAttribute('aria-current', bs[i].dataset.vid === region.vid ? 'true' : 'false');
    }
    el.poster.src = posterSrc(region.vid);
    revealActive();
    if (!changing) {
      if (FORCE_STILL) { el.win.classList.add('paused'); el.still.hidden = true; }
      else if (!playing) startFrame();
      return;
    }
    if (!animate || reduce) { startFrame(); return; }
    switching = true;
    gustFrom = now();
    el.win.classList.add('dip');
    setTimeout(startFrame, 430);
    setTimeout(function () {
      el.win.classList.remove('dip');
      switching = false;
      if (queued) { var q = queued; queued = null; setStream(q, true); }
    }, 900);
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

  /* ───────────────────────── 커튼 ───────────────────────── */
  var cv = el.curtain, cx = cv.getContext('2d');
  var panel = null, panelMeta = { w: 0, h: 0 };
  var gustFrom = -9999, dpr = 1;
  function now() { return performance.now(); }

  function buildPanelTexture() {
    var g = GEO[theme];
    var R = G.R, m = G.m;
    var vw = G.vw, vh = G.vh;
    var rodY = Math.max(2, R.t - g.revT - g.cw - 4);
    var floorY = Math.min(vh - 8, R.b + g.cw + g.sill + g.face + (theme === 'cabin' ? 18 : 2));
    var wP = Math.round(Math.max(30, Math.min(R.w * (g.open + 0.07), vw * 0.36)));
    var hP = Math.round(Math.max(60, floorY - rodY));
    panelMeta = { w: wP, h: hP, rodY: rodY, floorY: floorY, wSide: wP };
    var c = document.createElement('canvas');
    c.width = wP; c.height = hP;
    var x = c.getContext('2d');
    var rgb = getComputedStyle(body).getPropertyValue('--cur').trim() || '250,243,227';
    var alpha = (parseFloat(getComputedStyle(body).getPropertyValue('--curA')) || .7) * .82;
    var warm = theme === 'cabin';

    // 바탕 — 창가 쪽(안쪽)이 조금 더 밝다
    var base = x.createLinearGradient(0, 0, wP, 0);
    base.addColorStop(0, 'rgba(' + rgb + ',' + (alpha * 0.55) + ')');
    base.addColorStop(0.45, 'rgba(' + rgb + ',' + (alpha * 0.82) + ')');
    base.addColorStop(1, 'rgba(' + rgb + ',' + (alpha * 1.0) + ')');
    x.fillStyle = base; x.fillRect(0, 0, wP, hP);

    // 주름 — 폭과 간격을 불규칙하게, 흐리게
    var n = warm ? 5 : 6;
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var acc = 0, ws = [], sum = 0;
    for (var i = 0; i < n; i++) { var w = 0.55 + rnd() * 0.95; ws.push(w); sum += w; }
    x.save();
    x.filter = 'blur(' + (warm ? 2.6 : 1.9) + 'px)';
    for (var j = 0; j < n; j++) {
      var fw = (ws[j] / sum) * wP * 2.1;
      var cxx = acc + (ws[j] / sum) * wP * 0.5;
      var depth = 0.35 + rnd() * 0.9;
      var gd = x.createLinearGradient(cxx - fw / 2, 0, cxx + fw / 2, 0);
      gd.addColorStop(0, 'rgba(0,0,0,0)');
      gd.addColorStop(0.34, 'rgba(255,255,255,' + (warm ? .09 : .13) * depth + ')');
      gd.addColorStop(0.5, 'rgba(255,255,255,' + (warm ? .16 : .21) * depth + ')');
      gd.addColorStop(0.72, 'rgba(0,0,0,' + (warm ? .20 : .15) * depth + ')');
      gd.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gd;
      x.fillRect(cxx - fw / 2, 0, fw, hP);
      acc += (ws[j] / sum) * wP;
    }
    x.restore();

    // 상단 레일 주머니
    var tg = x.createLinearGradient(0, 0, 0, Math.max(8, hP * 0.035));
    tg.addColorStop(0, 'rgba(0,0,0,.32)');
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = tg; x.fillRect(0, 0, wP, Math.max(8, hP * 0.035));

    // 아래로 갈수록 짙게 + 끝단 접힘 그림자
    var vg = x.createLinearGradient(0, 0, 0, hP);
    vg.addColorStop(0, 'rgba(0,0,0,.06)');
    vg.addColorStop(0.72, 'rgba(0,0,0,.03)');
    vg.addColorStop(0.94, 'rgba(0,0,0,.16)');
    vg.addColorStop(1, 'rgba(0,0,0,.34)');
    x.fillStyle = vg; x.fillRect(0, 0, wP, hP);

    // 창가 쪽 밝은 테두리 (빛이 천을 통과하는 가장자리)
    var rim = x.createLinearGradient(wP * 0.86, 0, wP, 0);
    rim.addColorStop(0, 'rgba(255,240,215,0)');
    rim.addColorStop(1, 'rgba(255,242,220,' + (warm ? .16 : .22) + ')');
    x.fillStyle = rim; x.fillRect(wP * 0.86, 0, wP * 0.14, hP);

    panel = c;
  }

  function sizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    cv.style.width = innerWidth + 'px';
    cv.style.height = innerHeight + 'px';
  }

  function gustAmount(ts) {
    var dt = ts - gustFrom;
    if (reduce || dt < 0 || dt > 1800) return 0;
    if (dt < 380) return (dt / 380) * 0.35;               // 안쪽으로 모임
    if (dt < 700) return 0.35 + ((dt - 380) / 320) * 0.65; // 바깥 돌풍
    return Math.max(0, 1 - (dt - 700) / 1100);             // 잦아듦
  }

  function drawCurtain(ts) {
    if (!panel) return;
    var R = G.R, safe = R.safe, vw = G.vw, vh = G.vh;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, vw, vh);

    // 유리 + 안전 여백 안쪽은 절대 칠하지 않는다.
    cx.save();
    cx.beginPath();
    cx.rect(0, 0, vw, Math.max(0, R.t - safe));
    cx.rect(0, R.b + safe, vw, Math.max(0, vh - R.b - safe));
    cx.rect(0, Math.max(0, R.t - safe), Math.max(0, R.l - safe), R.h + safe * 2);
    cx.rect(R.r + safe, Math.max(0, R.t - safe), Math.max(0, vw - R.r - safe), R.h + safe * 2);
    cx.clip();

    var gu = gustAmount(ts);
    var tsec = ts / 1000;
    var sway = reduce ? 0 : Math.sin(tsec * (2 * Math.PI / 4.2)) * 5 + Math.sin(tsec * 1.7) * 2;
    var rodY = panelMeta.rodY, floorY = panelMeta.floorY;
    var wP = panelMeta.w;
    var sides = [{ s: -1, inner: R.l - safe - 1 }, { s: 1, inner: R.r + safe + 1 }];

    for (var k = 0; k < 2; k++) {
      var side = sides[k], dir = side.s;
      var pull = gu * (panelMeta.w * 0.55);
      var wCur = Math.max(18, wP * (1 - gu * 0.28));
      var slices = 10, sw = panel ? panel.width / slices : 20;
      for (var i = 0; i < slices; i++) {
        var f = i / (slices - 1);
        var wave = Math.sin(tsec * (2 * Math.PI / 4.2) + f * 2.6) * (2 + gu * 16) * (0.3 + f);
        var dx = dir < 0
          ? side.inner - wCur + (i * (wCur / slices)) - pull * f + wave * f
          : side.inner + (i * (wCur / slices)) + pull * f + wave * f;
        var dh = panelMeta.h;
        var dy = rodY + (gu > 0.3 ? Math.sin(tsec * 3 + i) * 2 * gu : 0);
        cx.globalAlpha = 1;
        cx.translate(dx, dy);
        cx.drawImage(panel, i * sw, 0, sw + 0.6, panel.height, 0, 0, (wCur / slices) + 0.8, dh);
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      // 천 그림자(벽에 드리우는 반투명 그림자) — 같은 주기
      var shx = dir < 0 ? side.inner - wCur * 0.92 : side.inner + wCur * 0.92;
      var breathe = 1 + (reduce ? 0 : Math.sin(tsec * (2 * Math.PI / 4.2) + (dir < 0 ? 0 : 1.1)) * 0.06 + gu * 0.18);
      var scy = (rodY + floorY) / 2 + 30, srx = wCur * 0.6 * breathe, sry = (floorY - rodY) * 0.5 * breathe;
      var sg = cx.createRadialGradient(shx, scy, 1, shx, scy, Math.max(srx, sry));
      sg.addColorStop(0, 'rgba(0,0,0,.20)');
      sg.addColorStop(0.7, 'rgba(0,0,0,.10)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      cx.save();
      cx.translate(shx, scy);
      cx.scale(1, sry / Math.max(srx, sry));
      cx.translate(-shx, -scy);
      cx.fillStyle = sg;
      cx.beginPath();
      cx.arc(shx, scy, Math.max(srx, sry), 0, Math.PI * 2);
      cx.fill();
      cx.restore();
    }

    // 커튼 봉
    cx.fillStyle = theme === 'office' ? 'rgba(120,132,145,.85)' : 'rgba(96,66,34,.92)';
    var rodL = R.l - safe - panelMeta.w - 6, rodR = R.r + safe + panelMeta.w + 6;
    var ry = rodY - 5;
    cx.fillRect(Math.max(0, rodL), ry, Math.min(vw, rodR) - Math.max(0, rodL), 5);
    if (theme !== 'office') {
      cx.fillStyle = 'rgba(255,225,180,.35)';
      cx.fillRect(Math.max(0, rodL), ry, Math.min(vw, rodR) - Math.max(0, rodL), 1);
    }
    cx.restore();
  }

  var raf = 0, lastDraw = 0, frames = 0, fpsT = 0, fpsNow = 0;
  function tick(ts) {
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    frames++;
    if (!fpsT) fpsT = ts;
    if (ts - fpsT >= 1000) { fpsNow = Math.round(frames * 1000 / (ts - fpsT)); frames = 0; fpsT = ts; }
    if (ts - lastDraw < (reduce ? 240 : 15)) return;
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
    room: 'assets/img/mat_room_wall.webp',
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
    version: '1.0.0',
    state: function () {
      return { theme: theme, mode: G.m, region: cur.vid, regionName: rn(cur), lang: LANG,
               playing: playing, still: stillKind, switching: switching, reduce: reduce, fps: fpsNow,
               music: el.music.getAttribute('aria-pressed'), modal: !el.modal.hidden,
               places: spots.length };
    },
    simError: function (n) {
      n = n || 1;
      for (var i = 0; i < n; i++) onStreamError();
      return cur.vid;
    },
    qa: function () {
      var r0 = el.win.getBoundingClientRect();
      var r = { left: r0.left, top: r0.top, right: r0.right, bottom: r0.bottom, width: r0.width, height: r0.height };
      var sel = ['.rv.l', '.rv.r', '.rv.t', '.mull.a', '.mull.b', '.case.t', '.case.l', '.case.r', '.case.b',
        '.sill-top', '.sill-face', '.nosing', '.sill-shadow', '.light-band', '.prop', '.plaque', '.place',
        '.ctl', '.ad-frame', '.knob', '.version', '.hint', '.title', '.still-note', '.curtain-shade', '.places'];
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
      var curInner = { left: panelMeta ? (r.left - G.R.safe) : 0, right: r.right + G.R.safe };
      var dom = document.querySelectorAll('*').length;
      return {
        win: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
        safe: G.R.safe, mode: G.m, theme: theme,
        overlays: items,
        overlapCount: items.filter(function (o) { return o.overlap > 0; }).length,
        minGap: worst === 1e9 ? null : worst,
        curtain: { panelW: panelMeta.w, innerLeft: Math.round(curInner.left), innerRight: Math.round(curInner.right), rodY: Math.round(panelMeta.rodY), floorY: Math.round(panelMeta.floorY) },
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

    // 커튼 루프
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
