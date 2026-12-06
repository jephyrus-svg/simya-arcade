/*!
 * 심야오락실 — 플레이어 피드백 모달 (구글 폼 연동)
 * ------------------------------------------------
 * · 페이지 어디에든 [data-feedback-open] 요소를 두면 이 파일이 모달을 붙인다.
 * · 제출은 구글 폼의 formResponse 로 백그라운드 POST(mode:'no-cors') 한다.
 *   → 구글 페이지로 튕기지 않고, 모달 안에서 바로 "접수됐어요" 를 보여 준다.
 * · 구글 폼 구조를 바꾸면 아래 FORM.entries 의 entry 번호를 함께 고쳐야 한다.
 *   (viewform HTML 의 FB_PUBLIC_LOAD_DATA_ 에서 확인할 수 있다)
 * · 언어는 <html lang> 을 따라간다(ko / en / ja / zh-Hans / hi / es / pt / id).
 */
(function (global) {
  "use strict";

  var FORM = {
    action: "https://docs.google.com/forms/d/e/1FAIpQLSd5nQQ2OHH0907eMmpS4oo7e98I2-kjhhDZqo-jBNWdBHhUyg/formResponse",
    view: "https://docs.google.com/forms/d/e/1FAIpQLSd5nQQ2OHH0907eMmpS4oo7e98I2-kjhhDZqo-jBNWdBHhUyg/viewform",
    entries: {
      kind: "entry.481753139",
      game: "entry.476134040",
      body: "entry.1723592411",
      contact: "entry.714993146",
      meta: "entry.1663807389"
    }
  };

  /* 폼의 선택지 값은 한국어 원문 그대로 보낸다(화면 라벨만 번역) */
  var KINDS = ["버그 제보", "수정 요청", "신규 게임 요청", "기타 의견"];

  var STR = {
    ko: {
      cta: "피드백 남기기", bar: "피드백", nav: "피드백",
      title: "피드백 보내기",
      lead: "로그인 없이 바로 남길 수 있어요. 오류 제보, 수정 요청, 새 게임 아이디어 모두 환영합니다.",
      kicker: "PLAYER FEEDBACK",
      kind: "구분", kinds: ["🐛 버그 제보", "🔧 수정 요청", "🎮 만들어 주세요", "💡 기타"],
      body: "내용", bodyPh: "어떤 점이 불편했는지, 어떻게 고치면 좋을지 적어 주세요.",
      contact: "닉네임 / 연락처 (선택)", contactPh: "답장을 받고 싶다면 남겨 주세요",
      game: "게임", page: "페이지",
      fine: "페이지 주소와 기기 정보가 함께 전송됩니다. 보낸 내용은 사이트 운영자만 봅니다.",
      send: "보내기", sending: "보내는 중…",
      needKind: "구분을 골라 주세요.", needBody: "내용을 입력해 주세요.",
      doneTitle: "감사합니다!", doneBody: "피드백이 접수되었어요. 확인하고 반영하겠습니다.",
      again: "하나 더 남기기", close: "닫기",
      failTitle: "전송이 잘 안 됐어요",
      failBody: "잠시 뒤 다시 시도해 주세요. 계속 안 되면 구글 설문지로 바로 보낼 수 있어요.",
      failLink: "구글 설문지로 열기"
    },
    en: {
      cta: "Leave feedback", bar: "Feedback", nav: "Feedback",
      title: "Send feedback",
      lead: "No sign-in needed. Bug reports, fix requests and new game ideas are all welcome.",
      kicker: "PLAYER FEEDBACK",
      kind: "Type", kinds: ["🐛 Bug report", "🔧 Fix request", "🎮 Game idea", "💡 Other"],
      body: "Message", bodyPh: "What went wrong, and how would you like it fixed?",
      contact: "Nickname / contact (optional)", contactPh: "Leave one if you'd like a reply",
      game: "Game", page: "Page",
      fine: "Your page address and device info are sent along. Only the site operator sees what you send.",
      send: "Send", sending: "Sending…",
      needKind: "Please choose a type.", needBody: "Please write your message.",
      doneTitle: "Thank you!", doneBody: "Your feedback was received. We'll take a look and fix what we can.",
      again: "Send another", close: "Close",
      failTitle: "Couldn't send it",
      failBody: "Please try again in a moment. If it keeps failing, send it with the Google Form.",
      failLink: "Open the Google Form"
    },
    ja: {
      cta: "フィードバックを送る", bar: "フィードバック", nav: "フィードバック",
      title: "フィードバックを送る",
      lead: "ログイン不要ですぐに送れます。不具合の報告、修正のご要望、新しいゲームのアイデアを歓迎します。",
      kicker: "PLAYER FEEDBACK",
      kind: "種類", kinds: ["🐛 不具合の報告", "🔧 修正のご要望", "🎮 ゲームのアイデア", "💡 その他"],
      body: "内容", bodyPh: "どこが使いにくかったか、どう直すとよいかを書いてください。",
      contact: "ニックネーム / 連絡先（任意）", contactPh: "返信が必要な場合のみ",
      game: "ゲーム", page: "ページ",
      fine: "ページのアドレスと端末情報も一緒に送られます。送信内容はサイト運営者だけが確認します。",
      send: "送信", sending: "送信中…",
      needKind: "種類を選んでください。", needBody: "内容を入力してください。",
      doneTitle: "ありがとうございます！", doneBody: "フィードバックを受け付けました。確認して対応します。",
      again: "もう一つ送る", close: "閉じる",
      failTitle: "送信できませんでした",
      failBody: "しばらくしてからもう一度お試しください。解決しない場合は Google フォームから送れます。",
      failLink: "Google フォームを開く"
    },
    "zh-Hans": {
      cta: "留下反馈", bar: "反馈", nav: "反馈",
      title: "发送反馈",
      lead: "无需登录即可留言。欢迎报告故障、提出修改建议和新的游戏创意。",
      kicker: "PLAYER FEEDBACK",
      kind: "类型", kinds: ["🐛 故障报告", "🔧 修改建议", "🎮 游戏创意", "💡 其他"],
      body: "内容", bodyPh: "哪里不好用、希望怎么改，请写在这里。",
      contact: "昵称 / 联系方式（可选）", contactPh: "希望收到回复时填写",
      game: "游戏", page: "页面",
      fine: "会一并发送页面地址和设备信息。只有网站运营者能看到你发送的内容。",
      send: "发送", sending: "发送中…",
      needKind: "请选择类型。", needBody: "请填写内容。",
      doneTitle: "谢谢！", doneBody: "反馈已收到，我们会尽快确认并改进。",
      again: "再写一条", close: "关闭",
      failTitle: "发送失败",
      failBody: "请稍后再试。如果一直失败，可以用 Google 表单发送。",
      failLink: "打开 Google 表单"
    },
    hi: {
      cta: "फ़ीडबैक दें", bar: "फ़ीडबैक", nav: "फ़ीडबैक",
      title: "फ़ीडबैक भेजें",
      lead: "बिना लॉग-इन तुरंत लिख सकते हैं। गड़बड़ी की रिपोर्ट, सुधार के अनुरोध और नए गेम के आइडिया सब स्वागत हैं।",
      kicker: "PLAYER FEEDBACK",
      kind: "प्रकार", kinds: ["🐛 गड़बड़ी की रिपोर्ट", "🔧 सुधार का अनुरोध", "🎮 नए गेम का आइडिया", "💡 अन्य"],
      body: "संदेश", bodyPh: "क्या परेशानी हुई और कैसे ठीक हो तो अच्छा लगेगा, लिखें।",
      contact: "उपनाम / संपर्क (वैकल्पिक)", contactPh: "जवाब चाहिए तो लिखें",
      game: "गेम", page: "पेज",
      fine: "पेज का पता और डिवाइस की जानकारी साथ भेजी जाती है। आप जो भेजते हैं, वह सिर्फ़ साइट संचालक देखता है।",
      send: "भेजें", sending: "भेज रहे हैं…",
      needKind: "कृपया प्रकार चुनें।", needBody: "कृपया संदेश लिखें।",
      doneTitle: "धन्यवाद!", doneBody: "आपका फ़ीडबैक मिल गया है। हम देखकर सुधारेंगे।",
      again: "एक और भेजें", close: "बंद करें",
      failTitle: "भेजा नहीं जा सका",
      failBody: "थोड़ी देर बाद फिर कोशिश करें। बार-बार न हो तो Google फ़ॉर्म से भेजें।",
      failLink: "Google फ़ॉर्म खोलें"
    },
    es: {
      cta: "Dejar un comentario", bar: "Comentarios", nav: "Comentarios",
      title: "Enviar comentarios",
      lead: "Puedes escribir sin iniciar sesión. Errores, pedidos de arreglo e ideas de juegos nuevos son bienvenidos.",
      kicker: "PLAYER FEEDBACK",
      kind: "Tipo", kinds: ["🐛 Error", "🔧 Pedido de arreglo", "🎮 Idea de juego", "💡 Otro"],
      body: "Mensaje", bodyPh: "¿Qué falló y cómo te gustaría que se arreglara?",
      contact: "Apodo / contacto (opcional)", contactPh: "Déjalo si quieres respuesta",
      game: "Juego", page: "Página",
      fine: "Se envían también la dirección de la página y los datos del dispositivo. Solo los ve el operador del sitio.",
      send: "Enviar", sending: "Enviando…",
      needKind: "Elige un tipo.", needBody: "Escribe el mensaje.",
      doneTitle: "¡Gracias!", doneBody: "Recibimos tus comentarios. Los revisaremos y arreglaremos lo que podamos.",
      again: "Enviar otro", close: "Cerrar",
      failTitle: "No se pudo enviar",
      failBody: "Inténtalo de nuevo en un momento. Si sigue fallando, puedes enviarlo con el formulario de Google.",
      failLink: "Abrir el formulario de Google"
    },
    pt: {
      cta: "Deixar comentário", bar: "Comentário", nav: "Comentário",
      title: "Enviar comentário",
      lead: "Dá para escrever sem login. Relatos de erro, pedidos de ajuste e ideias de jogos novos são bem-vindos.",
      kicker: "PLAYER FEEDBACK",
      kind: "Tipo", kinds: ["🐛 Relato de erro", "🔧 Pedido de ajuste", "🎮 Ideia de jogo", "💡 Outro"],
      body: "Mensagem", bodyPh: "O que deu errado e como você gostaria que fosse corrigido?",
      contact: "Apelido / contato (opcional)", contactPh: "Deixe se quiser resposta",
      game: "Jogo", page: "Página",
      fine: "O endereço da página e os dados do aparelho vão junto. Só o responsável pelo site vê o que você envia.",
      send: "Enviar", sending: "Enviando…",
      needKind: "Escolha um tipo.", needBody: "Escreva a mensagem.",
      doneTitle: "Obrigado!", doneBody: "Recebemos seu comentário. Vamos ver e corrigir o que for possível.",
      again: "Enviar outro", close: "Fechar",
      failTitle: "Não foi possível enviar",
      failBody: "Tente de novo em instantes. Se continuar falhando, dá para enviar pelo formulário do Google.",
      failLink: "Abrir o formulário do Google"
    },
    id: {
      cta: "Tinggalkan masukan", bar: "Masukan", nav: "Masukan",
      title: "Kirim masukan",
      lead: "Bisa ditulis tanpa login. Laporan galat, permintaan perbaikan, dan ide game baru semuanya diterima.",
      kicker: "PLAYER FEEDBACK",
      kind: "Jenis", kinds: ["🐛 Laporan galat", "🔧 Permintaan perbaikan", "🎮 Ide game", "💡 Lainnya"],
      body: "Pesan", bodyPh: "Apa yang bermasalah dan ingin diperbaiki bagaimana?",
      contact: "Nama panggilan / kontak (opsional)", contactPh: "Isi kalau ingin dibalas",
      game: "Game", page: "Halaman",
      fine: "Alamat halaman dan info perangkat ikut terkirim. Hanya pengelola situs yang melihat isinya.",
      send: "Kirim", sending: "Mengirim…",
      needKind: "Pilih jenisnya.", needBody: "Tulis pesannya.",
      doneTitle: "Terima kasih!", doneBody: "Masukanmu sudah diterima. Kami akan memeriksa dan memperbaikinya.",
      again: "Kirim lagi", close: "Tutup",
      failTitle: "Gagal mengirim",
      failBody: "Coba lagi sebentar lagi. Kalau terus gagal, bisa dikirim lewat formulir Google.",
      failLink: "Buka formulir Google"
    }
  };

  function lang() {
    var l = (document.documentElement.getAttribute("lang") || "ko").toLowerCase().replace(/_/g, "-");
    if (l.indexOf("zh") === 0) return "zh-Hans";
    if (l.indexOf("in") === 0) return "id";         /* 예전 인도네시아어 코드 */
    var two = l.slice(0, 2);                         /* pt-BR → pt, es-419 → es */
    if (STR[two]) return two;
    if (STR[l]) return l;
    return "ko";
  }
  function S(key) {
    var d = STR[lang()] || STR.ko;
    return d[key] != null ? d[key] : STR.ko[key];
  }

  /* ---------- 보내는 정보(페이지 주소·기기) ---------- */
  function osName(ua) {
    var m;
    if (/Android/.test(ua)) { m = ua.match(/Android\s([\d.]+)/); return "Android" + (m ? " " + m[1] : ""); }
    if (/iPhone|iPad|iPod/.test(ua)) { m = ua.match(/OS (\d+)[._](\d+)/); return "iOS" + (m ? " " + m[1] + "." + m[2] : ""); }
    if (/Windows/.test(ua)) return "Windows";
    if (/Mac OS X/.test(ua)) return "macOS";
    if (/CrOS/.test(ua)) return "ChromeOS";
    if (/Linux/.test(ua)) return "Linux";
    return "OS?";
  }
  function browserName(ua) {
    var m;
    if ((m = ua.match(/SamsungBrowser\/([\d.]+)/))) return "Samsung " + m[1];
    if ((m = ua.match(/(?:Edg|EdgA|EdgiOS)\/([\d.]+)/))) return "Edge " + m[1];
    if ((m = ua.match(/OPR\/([\d.]+)/))) return "Opera " + m[1];
    if ((m = ua.match(/Whale\/([\d.]+)/))) return "Whale " + m[1];
    if ((m = ua.match(/Firefox\/([\d.]+)/))) return "Firefox " + m[1];
    if ((m = ua.match(/Chrome\/([\d.]+)/))) return "Chrome " + m[1];
    if ((m = ua.match(/Version\/([\d.]+).*Safari/))) return "Safari " + m[1];
    return "Browser?";
  }
  function pagePath() {
    var p = location.pathname.replace(/^\/+/, "") || "index.html";
    return p + (location.search || "");
  }
  function metaText() {
    var ua = navigator.userAgent || "";
    var w = (global.screen && screen.width) || 0;
    var h = (global.screen && screen.height) || 0;
    var vw = global.innerWidth || 0;
    var vh = global.innerHeight || 0;
    var dpr = global.devicePixelRatio || 1;
    return location.href +
      " | " + osName(ua) + " · " + browserName(ua) +
      " · " + w + "x" + h + " @" + dpr + " (view " + vw + "x" + vh + ")" +
      " | lang=" + lang() +
      " | UA: " + ua;
  }

  /* 플레이 화면이면 지금 게임 이름(#title)과 주소를 함께 보낸다 */
  function gameText() {
    var id = "";
    try { id = new URLSearchParams(location.search).get("id") || ""; } catch (e) {}
    if (!id) return "";
    var t = document.getElementById("title");
    var name = t ? String(t.textContent || "").trim() : "";
    if (!name || /불러오는|loading/i.test(name)) return id;
    return name + " (" + id + ")";
  }

  /* ---------- 모달 DOM ---------- */
  var refs = null;
  var lastFocus = null;
  var state = { kind: "", busy: false };

  function build() {
    var root = document.createElement("div");
    root.className = "fb-root";
    root.setAttribute("data-open", "0");
    root.innerHTML =
      '<div class="fb-veil" data-fb-close="1"></div>' +
      '<div class="fb-card" role="dialog" aria-modal="true" aria-labelledby="fbTitle" tabindex="-1">' +
        '<button type="button" class="fb-close" data-fb-close="1" aria-label="' + esc(S("close")) + '">✕</button>' +
        '<p class="fb-kicker">' + esc(S("kicker")) + "</p>" +
        '<div class="fb-form">' +
          '<h2 id="fbTitle">' + esc(S("title")) + "</h2>" +
          '<p class="fb-lead">' + esc(S("lead")) + "</p>" +
          '<div class="fb-field">' +
            '<span class="fb-label">' + esc(S("kind")) + '<span class="fb-req">*</span></span>' +
            '<div class="fb-chips" role="group" aria-label="' + esc(S("kind")) + '"></div>' +
          "</div>" +
          '<div class="fb-field">' +
            '<label class="fb-label" for="fbBody">' + esc(S("body")) + '<span class="fb-req">*</span></label>' +
            '<textarea id="fbBody" maxlength="4000" placeholder="' + esc(S("bodyPh")) + '"></textarea>' +
          "</div>" +
          '<div class="fb-field">' +
            '<label class="fb-label" for="fbContact">' + esc(S("contact")) + "</label>" +
            '<input id="fbContact" type="text" maxlength="120" autocomplete="off" placeholder="' + esc(S("contactPh")) + '" />' +
          "</div>" +
          '<div class="fb-field fb-auto">' +
            '<span><b>' + esc(S("page")) + "</b> <code data-fb-page></code></span>" +
            '<span data-fb-game-wrap hidden><b>' + esc(S("game")) + "</b> <code data-fb-game></code></span>" +
          "</div>" +
          '<p class="fb-fine">' + esc(S("fine")) + "</p>" +
          '<p class="fb-err" data-fb-err role="alert"></p>' +
          '<div class="fb-actions"><button type="button" class="fb-submit" data-fb-send>' + esc(S("send")) + "</button></div>" +
        "</div>" +
        '<div class="fb-done" hidden>' +
          '<span class="fb-ico" aria-hidden="true">🎉</span>' +
          '<h2>' + esc(S("doneTitle")) + "</h2>" +
          '<p data-fb-done-body>' + esc(S("doneBody")) + "</p>" +
          '<div class="fb-actions">' +
            '<button type="button" class="fb-submit fb-ghost" data-fb-again>' + esc(S("again")) + "</button>" +
            '<button type="button" class="fb-submit" data-fb-close="1">' + esc(S("close")) + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="fb-fail" hidden>' +
          '<h2>' + esc(S("failTitle")) + "</h2>" +
          '<p class="fb-lead" data-fb-fail-body>' + esc(S("failBody")) + "</p>" +
          '<p><a class="fb-submit fb-ghost" style="display:inline-flex;text-decoration:none" data-fb-fallback target="_blank" rel="noopener">' + esc(S("failLink")) + "</a></p>" +
          '<div class="fb-actions"><button type="button" class="fb-submit fb-ghost" data-fb-close="1">' + esc(S("close")) + "</button></div>" +
        "</div>" +
      "</div>";
    document.body.appendChild(root);

    var chips = root.querySelector(".fb-chips");
    KINDS.forEach(function (value, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "fb-chip";
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("data-kind", value);
      b.textContent = S("kinds")[i];
      b.addEventListener("click", function () {
        state.kind = value;
        Array.prototype.forEach.call(chips.children, function (c) {
          c.setAttribute("aria-pressed", c === b ? "true" : "false");
        });
        hideError();
      });
      chips.appendChild(b);
    });

    root.addEventListener("click", function (e) {
      var t = e.target.closest("[data-fb-close]");
      if (t) { close(); return; }
      if (e.target.closest("[data-fb-send]")) { send(); return; }
      if (e.target.closest("[data-fb-again]")) { resetForm(); return; }
    });

    document.addEventListener("keydown", function (e) {
      if (root.getAttribute("data-open") !== "1") return;
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key === "Tab") trapTab(e, root.querySelector(".fb-card"));
    });

    refs = {
      root: root,
      card: root.querySelector(".fb-card"),
      form: root.querySelector(".fb-form"),
      done: root.querySelector(".fb-done"),
      fail: root.querySelector(".fb-fail"),
      body: root.querySelector("#fbBody"),
      contact: root.querySelector("#fbContact"),
      err: root.querySelector("[data-fb-err]"),
      send: root.querySelector("[data-fb-send]"),
      page: root.querySelector("[data-fb-page]"),
      gameWrap: root.querySelector("[data-fb-game-wrap]"),
      game: root.querySelector("[data-fb-game]"),
      fallback: root.querySelector("[data-fb-fallback]")
    };

    document.addEventListener("click", function (e) {
      var opener = e.target.closest && e.target.closest("[data-feedback-open]");
      if (!opener) return;
      if (opener.tagName === "A" && opener.getAttribute("href") === "#") e.preventDefault();
      open();
    });

    applyStrings();
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function trapTab(e, box) {
    var list = box.querySelectorAll('button, [href], input, textarea, [tabindex]:not([tabindex="-1"])');
    var vis = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].offsetParent !== null && !list[i].disabled) vis.push(list[i]);
    }
    if (!vis.length) return;
    var first = vis[0], last = vis[vis.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function showError(msg) {
    refs.err.textContent = msg;
    refs.err.setAttribute("data-show", "1");
  }
  function hideError() {
    refs.err.setAttribute("data-show", "0");
  }

  function open() {
    if (!refs) build();
    lastFocus = document.activeElement;
    hideError();

    var page = pagePath();
    var game = gameText();
    refs.page.textContent = page;
    if (game) { refs.game.textContent = game; refs.gameWrap.hidden = false; }
    else { refs.gameWrap.hidden = true; }

    // 다시 열 때는 항상 입력 화면부터 (보낸 값은 지우지 않는다)
    refs.form.hidden = false;
    refs.done.hidden = true;
    refs.fail.hidden = true;
    refs.send.disabled = false;
    refs.send.textContent = S("send");

    refs.root.setAttribute("data-open", "1");
    document.documentElement.classList.add("fb-lock");
    document.body.classList.add("fb-lock");
    setTimeout(function () {
      var focus = state.kind ? refs.body : refs.card;
      if (focus) focus.focus({ preventScroll: true });
    }, 30);
  }

  function close() {
    if (!refs) return;
    refs.root.setAttribute("data-open", "0");
    document.documentElement.classList.remove("fb-lock");
    document.body.classList.remove("fb-lock");
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  function resetForm() {
    state.kind = "";
    refs.form.hidden = false;
    refs.done.hidden = true;
    refs.fail.hidden = true;
    refs.body.value = "";
    refs.contact.value = "";
    refs.send.disabled = false;
    refs.send.textContent = S("send");
    Array.prototype.forEach.call(refs.card.querySelectorAll(".fb-chip"), function (c) {
      c.setAttribute("aria-pressed", "false");
    });
    hideError();
    refs.body.focus({ preventScroll: true });
  }

  function fallbackUrl(kind, game, body, contact, meta) {
    var parts = [
      "usp=pp_url",
      encodeURIComponent(FORM.entries.kind) + "=" + encodeURIComponent(kind),
      encodeURIComponent(FORM.entries.game) + "=" + encodeURIComponent(game || ""),
      encodeURIComponent(FORM.entries.body) + "=" + encodeURIComponent(body || ""),
      encodeURIComponent(FORM.entries.contact) + "=" + encodeURIComponent(contact || ""),
      encodeURIComponent(FORM.entries.meta) + "=" + encodeURIComponent(meta || "")
    ];
    return FORM.view + "?" + parts.join("&");
  }

  function send() {
    if (state.busy) return;
    var body = String(refs.body.value || "").trim();
    var contact = String(refs.contact.value || "").trim();
    var game = refs.gameWrap.hidden ? "" : String(refs.game.textContent || "").trim();
    var meta = metaText();

    if (!state.kind) { showError(S("needKind")); refs.card.querySelector(".fb-chip").focus(); return; }
    if (!body) { showError(S("needBody")); refs.body.focus(); return; }
    hideError();

    state.busy = true;
    refs.send.disabled = true;
    refs.send.textContent = S("sending");

    var fd = new FormData();
    fd.append(FORM.entries.kind, state.kind);
    fd.append(FORM.entries.game, game);
    fd.append(FORM.entries.body, body);
    fd.append(FORM.entries.contact, contact);
    fd.append(FORM.entries.meta, meta);
    fd.append("fvv", "1");
    fd.append("pageHistory", global.pageHistory && pageHistory.length != null ? String(pageHistory.length) : "0");

    fetch(FORM.action, { method: "POST", mode: "no-cors", body: fd, keepalive: true })
      .then(function () {
        state.busy = false;
        refs.form.hidden = true;
        refs.fail.hidden = true;
        refs.done.hidden = false;
        // 접수 후 다시 열 때는 빈 폼으로 시작한다
        refs.body.value = "";
        refs.contact.value = "";
        refs.send.disabled = false;
        refs.send.textContent = S("send");
        state.kind = "";
        Array.prototype.forEach.call(refs.card.querySelectorAll(".fb-chip"), function (c) {
          c.setAttribute("aria-pressed", "false");
        });
        var btn = refs.done.querySelector("[data-fb-close='1']");
        if (btn) setTimeout(function () { try { btn.focus({ preventScroll: true }); } catch (e) {} }, 40);
      })
      .catch(function () {
        state.busy = false;
        refs.send.disabled = false;
        refs.send.textContent = S("send");
        refs.form.hidden = true;
        refs.done.hidden = true;
        refs.fail.hidden = false;
        refs.fallback.href = fallbackUrl(state.kind, game, body, contact, meta);
      });
  }

  /* 모달의 모든 글자를 지금 언어로 다시 쓴다(처음 만들 때 + 언어가 바뀔 때) */
  function applyStrings() {
    if (!refs) return;
    var card = refs.card, f = refs.form;
    card.querySelector(".fb-close").setAttribute("aria-label", S("close"));
    card.querySelector(".fb-kicker").textContent = S("kicker");

    f.querySelector("h2").textContent = S("title");
    f.querySelector(".fb-lead").textContent = S("lead");
    var labels = f.querySelectorAll(".fb-label");
    if (labels[0] && labels[0].firstChild) labels[0].firstChild.nodeValue = S("kind");
    if (labels[1] && labels[1].firstChild) labels[1].firstChild.nodeValue = S("body");
    if (labels[2] && labels[2].firstChild) labels[2].firstChild.nodeValue = S("contact");
    f.querySelector(".fb-chips").setAttribute("aria-label", S("kind"));
    f.querySelector("#fbBody").setAttribute("placeholder", S("bodyPh"));
    f.querySelector("#fbContact").setAttribute("placeholder", S("contactPh"));
    var autoB = f.querySelectorAll(".fb-auto b");
    if (autoB[0]) autoB[0].textContent = S("page");
    if (autoB[1]) autoB[1].textContent = S("game");
    f.querySelector(".fb-fine").textContent = S("fine");
    if (!state.busy) refs.send.textContent = S("send");
    Array.prototype.forEach.call(card.querySelectorAll(".fb-chip"), function (c, i) {
      c.textContent = S("kinds")[i];
    });

    refs.done.querySelector("h2").textContent = S("doneTitle");
    refs.done.querySelector("[data-fb-done-body]").textContent = S("doneBody");
    var dAgain = refs.done.querySelector("[data-fb-again]");
    if (dAgain) dAgain.textContent = S("again");
    var dClose = refs.done.querySelector("[data-fb-close]");
    if (dClose) dClose.textContent = S("close");

    refs.fail.querySelector("h2").textContent = S("failTitle");
    refs.fail.querySelector("[data-fb-fail-body]").textContent = S("failBody");
    refs.fallback.textContent = S("failLink");
    var fClose = refs.fail.querySelector("[data-fb-close]");
    if (fClose) fClose.textContent = S("close");
  }
  document.addEventListener("simya:langchange", applyStrings);

  /* [data-feedback-open] 버튼 글자도 언어에 맞춘다 */
  function paintOpeners() {
    var nodes = document.querySelectorAll("[data-feedback-open]");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var mode = n.getAttribute("data-feedback-open") || "cta";
      var label = mode === "bar" ? S("bar") : mode === "nav" ? S("nav") : S("cta");
      var span = n.querySelector(".fb-txt");
      if (span) {
        if (span.textContent !== label) span.textContent = label;
      } else if (n.textContent !== label) {
        n.textContent = label;
      }
      if (n.getAttribute("aria-label") !== label) n.setAttribute("aria-label", label);
    }
  }

  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    build();
    paintOpeners();
    document.addEventListener("simya:langchange", paintOpeners);
    /* 게임 소개처럼 나중에 그려지는 버튼도 언어에 맞춘다 (값이 같으면 다시 쓰지 않아 되돌림 없음) */
    if (global.MutationObserver && document.body) {
      new MutationObserver(function () { paintOpeners(); }).observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  global.SimyaFeedback = { open: function () { if (!refs) build(); open(); }, close: close };
})(window);
