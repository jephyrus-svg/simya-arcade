/* 심야 풍경 라운지 — 화면 동작 (시안용)
   · 명소 전환 · 실시간 재생(iframe은 누를 때만) · 카페 BGM · 소원/운세 저장 */
(function () {
  'use strict';

  var D = window.SUNRISE || { spots: [], specials: [], backups: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ------------------------------ 상태 ------------------------------ */
  var state = {
    current: (D.spots || []).filter(function (s) { return s.featured; })[0] || D.spots[0] || null,
    filter: 'all',
    playing: false,
    audioOn: false,
    mode: 'bgm',
    backupIndex: 0,
    fortuneIndex: null
  };

  /* ------------------------------ 요소 ------------------------------ */
  var el = {
    viewer: $('#viewer'),
    poster: $('#poster'),
    play: $('#playBtn'),
    spotName: $('#spotName'),
    spotMeta: $('#spotMeta'),
    hudSun: $('#hudSun'),
    hudMode: $('#hudMode'),
    hudClock: $('#hudClock'),
    ytLink: $('#ytLink'),
    livePillTxt: $('#livePillTxt'),
    qualityTxt: $('#qualityTxt'),
    grid: $('#grid'),
    filters: $('#filters'),
    cd: { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') },
    audio: $('#bgm'),
    audioBtn: $('#audioBtn'),
    seek: $('#seek'),
    seekFill: $('#seekFill'),
    trackTime: $('#trackTime'),
    vol: $('#vol'),
    muteBtn: $('#muteBtn'),
    modeSwitch: $('#modeSwitch'),
    disc: $('#disc'),
    soundbar: $('#soundbar'),
    hdrSound: $('#hdrSound'),
    hdrSoundTxt: $('#hdrSoundTxt'),
    wish: $('.wish'),
    wishText: $('#wishText'),
    wishState: $('#wishState'),
    wishSave: $('#wishSave'),
    fortuneText: $('#fortuneText'),
    fortuneDate: $('#fortuneDate'),
    fortuneBtn: $('#fortuneBtn'),
    toast: $('#toast'),
    backupBtn: $('#backupBtn')
  };

  /* ------------------------------ 작은 도구 ------------------------------ */
  var toastTimer = null;
  function toast(msg, ms) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 3600);
  }
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function kstNow() {
    return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
  }

  /* ------------------------------ 명소 그리드 ------------------------------ */
  function cardForSpot(s) {
    var sun = '';
    if (s.sunrise) {
      sun = '<span class="badge-sun">☀ ' + s.sunrise + (s.sunriseSrc === 'near' ? '<em>경</em>' : '') + '</span>';
    }
    return '<button type="button" class="spot' + (state.current && state.current.id === s.id ? ' is-active' : '') +
      '" data-type="spot" data-id="' + s.id + '" aria-label="' + s.name + ' 실시간 라이브 보기">' +
      '<img src="' + s.thumb + '" alt="" loading="lazy" />' + sun +
      '<span class="spot-now">보는 중</span>' +
      '<span class="spot-body"><b><span class="s-dot"></span>' + s.name + '</b><i>' +
      s.region + ' · ' + s.channel + '</i></span>' +
      '</button>';
  }
  function cardForSpecial(s) {
    return '<a class="spot special" data-type="special" href="' + s.url + '" target="_blank" rel="noopener" ' +
      'aria-label="' + s.fullname + ' 1월 1일 생중계 채널 열기">' +
      (s.thumb ? '<img src="' + s.thumb + '" alt="" loading="lazy" />' : '') +
      '<span class="spot-body"><b><span class="s-dot"></span>' + s.name + '</b><i>' + s.region + ' · ' +
      (s.sunrise ? '1월 1일 ' + s.sunrise : '당일 채널') + '</i></span>' +
      '</a>';
  }
  function renderGrid() {
    var list;
    if (state.filter === 'special') list = D.specials.map(cardForSpecial).join('');
    else if (state.filter === 'all') list = D.spots.map(cardForSpot).join('') + D.specials.map(cardForSpecial).join('');
    else list = D.spots.filter(function (s) { return s.group === state.filter; }).map(cardForSpot).join('');
    el.grid.innerHTML = list;
  }
  function markActive() {
    $$('.spot', el.grid).forEach(function (n) {
      n.classList.toggle('is-active', n.dataset.type === 'spot' && state.current && n.dataset.id === state.current.id);
    });
  }

  /* ------------------------------ 뷰어 ------------------------------ */
  function setSpot(s, autoplay) {
    if (!s) return;
    var wasPlaying = state.playing;
    state.current = s;
    el.poster.src = s.thumb || '';
    el.poster.alt = s.name + ' 실시간 화면';
    el.spotName.textContent = s.name;
    el.spotMeta.textContent = s.region + ' · ' + s.channel;
    el.hudSun.textContent = s.sunrise ? '☀ 1월 1일 ' + s.sunrise + (s.sunriseSrc === 'near' ? '경' : '') : '☀ 1월 1일 첫 일출';
    el.hudSun.title = s.sunriseNote || '';
    el.hudMode.textContent = /24/.test(s.mode || '') ? '24시간 상시 뷰' : s.mode || '실시간 뷰';
    el.qualityTxt.textContent = 'YouTube 라이브 · ' + (/24/.test(s.mode || '') ? '24시간 상시' : (s.mode || '실시간'));
    el.ytLink.href = 'https://www.youtube.com/watch?v=' + s.id;
    el.play.setAttribute('aria-label', s.name + ' 실시간 라이브 재생');
    stopVideo();
    markActive();
    if (wasPlaying || autoplay) startVideo();
  }

  function stopVideo() {
    var f = el.viewer.querySelector('iframe');
    if (f) f.remove();
    state.playing = false;
    el.viewer.classList.remove('playing');
  }

  function startVideo() {
    var s = state.current;
    if (!s || !s.id) return;
    stopVideo();
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube.com/embed/' + s.id +
      '?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1';
    f.title = s.name + ' 유튜브 라이브';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.loading = 'lazy';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    el.viewer.appendChild(f);
    el.viewer.classList.add('playing');
    state.playing = true;
    if (state.mode === 'live') {
      unmuteVideo();
      toast('현장 소리를 켜는 중이에요. 브라우저가 막으면 플레이어 오른쪽 아래 🔊를 눌러 주세요.', 4200);
    }
  }

  function cmdVideo(func, args) {
    var f = el.viewer.querySelector('iframe');
    if (!f || !f.contentWindow) return;
    try {
      f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), '*');
    } catch (e) { /* 무시 */ }
  }
  function unmuteVideo() {
    var vol = Number(el.vol.value) / 100;
    [500, 1400, 2800, 5000, 8000].forEach(function (t) {
      setTimeout(function () {
        cmdVideo('unMute');
        cmdVideo('setVolume', [Math.round(vol * 100)]);
      }, t);
    });
  }
  function muteVideo() { cmdVideo('mute'); }

  /* ------------------------------ 카운트다운 · 시계 ------------------------------ */
  var target = new Date(D.target || '2027-01-01T07:26:00+09:00').getTime();
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var diff = target - Date.now();
    if (diff < 0) diff = 0;
    var d = Math.floor(diff / 86400000);
    var h = Math.floor(diff / 3600000) % 24;
    var m = Math.floor(diff / 60000) % 60;
    var s = Math.floor(diff / 1000) % 60;
    el.cd.d.textContent = d;
    el.cd.h.textContent = pad(h);
    el.cd.m.textContent = pad(m);
    el.cd.s.textContent = pad(s);

    var now = kstNow();
    el.hudClock.textContent = '지금 ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
  }
  tick();
  setInterval(tick, 1000);

  /* ------------------------------ BGM ------------------------------ */
  var audio = el.audio;
  audio.volume = Number(el.vol.value) / 100;

  function paintAudio() {
    el.audioBtn.classList.toggle('playing', state.audioOn);
    el.disc.classList.toggle('on', state.audioOn);
    el.soundbar.classList.toggle('on', state.audioOn);
    el.hdrSound.setAttribute('aria-pressed', state.audioOn ? 'true' : 'false');
    el.hdrSound.setAttribute('aria-label', state.audioOn ? '카페 힐링 BGM 끄기' : '카페 힐링 BGM 켜기');
    el.hdrSoundTxt.textContent = state.audioOn ? 'BGM 켜짐' : '힐링 BGM';
    el.audioBtn.setAttribute('aria-label', state.audioOn ? '카페 힐링 음악 일시정지' : '카페 힐링 음악 재생');
  }
  function playAudio(quiet) {
    var p = audio.play();
    if (p && p.catch) {
      p.then(function () { state.audioOn = true; paintAudio(); })
        .catch(function () {
          state.audioOn = false; paintAudio();
          if (!quiet) toast('브라우저가 소리를 막았어요. 재생 버튼을 한 번 더 눌러 주세요.');
        });
    }
  }
  function pauseAudio() { audio.pause(); state.audioOn = false; paintAudio(); }

  el.audioBtn.addEventListener('click', function () {
    if (state.audioOn) { pauseAudio(); return; }
    if (state.mode === 'live' && state.playing) muteVideo();
    playAudio();
  });
  el.hdrSound.addEventListener('click', function () {
    if (state.audioOn) { pauseAudio(); } else { playAudio(); }
    el.soundbar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  audio.addEventListener('timeupdate', function () {
    var d = audio.duration || 0;
    el.seekFill.style.width = d ? (audio.currentTime / d * 100) + '%' : '0%';
    el.trackTime.textContent = fmt(audio.currentTime) + ' / ' + fmt(d || 147);
  });
  audio.addEventListener('loadedmetadata', function () {
    el.trackTime.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
  });
  audio.addEventListener('play', function () { state.audioOn = true; paintAudio(); });
  audio.addEventListener('pause', function () { state.audioOn = false; paintAudio(); });

  el.seek.addEventListener('click', function (e) {
    var r = el.seek.getBoundingClientRect();
    var ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (audio.duration) audio.currentTime = ratio * audio.duration;
  });

  el.vol.addEventListener('input', function () {
    var v = Number(el.vol.value);
    /* BGM은 슬라이더를 움직인 순간 들리게 (사용자가 직접 만진 동작) */
    if (v > 0 && !state.audioOn && state.mode === 'bgm') playAudio(true);
    audio.volume = v / 100;
    audio.muted = v === 0;
    el.muteBtn.textContent = v === 0 || audio.muted ? '🔇' : '🔊';
    if (state.playing) cmdVideo('setVolume', [v]);
  });
  el.muteBtn.addEventListener('click', function () {
    if (audio.muted || Number(el.vol.value) === 0) {
      audio.muted = false;
      if (Number(el.vol.value) === 0) { el.vol.value = 45; audio.volume = 0.45; }
      el.muteBtn.textContent = '🔊';
    } else {
      audio.muted = true;
      el.muteBtn.textContent = '🔇';
    }
  });

  /* ------------------------------ 모드 전환 ------------------------------ */
  function setMode(mode) {
    state.mode = mode;
    $$('button', el.modeSwitch).forEach(function (b) {
      b.classList.toggle('on', b.dataset.mode === mode);
    });
    if (mode === 'live') {
      if (state.audioOn) pauseAudio();
      if (!state.playing) startVideo();
      else unmuteVideo();
      toast('현장 소리 모드예요. 영상은 유튜브 플레이어 오른쪽 아래 🔊에서도 조절할 수 있어요.', 4200);
    } else {
      muteVideo();
      playAudio(true);
      toast('카페 힐링 BGM으로 바꿨어요.', 2400);
    }
  }
  el.modeSwitch.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-mode]');
    if (b) setMode(b.dataset.mode);
  });

  /* ------------------------------ 명소 클릭 ------------------------------ */
  el.play.addEventListener('click', startVideo);
  el.poster.addEventListener('click', startVideo);

  el.grid.addEventListener('click', function (e) {
    var card = e.target.closest('.spot');
    if (!card) return;
    if (card.dataset.type === 'special') {
      toast('2027년 생중계는 아직 개설 전이에요. 확인된 작년 생중계·채널로 연결했습니다.', 4200);
      return;
    }
    var s = D.spots.filter(function (x) { return x.id === card.dataset.id; })[0];
    if (!s) return;
    var autoplay = state.playing;
    setSpot(s, autoplay);
    if (window.innerWidth <= 760) {
      el.viewer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  el.filters.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-filter]');
    if (!b) return;
    state.filter = b.dataset.filter;
    $$('button', el.filters).forEach(function (x) { x.classList.toggle('on', x === b); });
    renderGrid();
  });

  el.backupBtn.addEventListener('click', function () {
    var list = D.backups || [];
    if (!list.length) return;
    var b = list[state.backupIndex % list.length];
    state.backupIndex++;
    setSpot({
      id: b.id, name: b.name, region: '전국', channel: b.channel,
      mode: '24/7 순환', sunrise: null, thumb: b.thumb, group: 'backup'
    }, true);
    toast('예비 카메라(' + b.name + ')로 바꿨어요.');
  });

  /* ------------------------------ 새해 소원 ------------------------------ */
  var WISH_KEY = 'simya.sunrise.wish2027';
  function todayLabel() {
    var n = kstNow();
    return (n.getMonth() + 1) + '월 ' + n.getDate() + '일';
  }
  function loadWish() {
    var v = '';
    try { v = localStorage.getItem(WISH_KEY) || ''; } catch (e) { v = ''; }
    if (v) {
      el.wishText.value = v;
      el.wish.classList.add('saved');
      el.wishState.textContent = '간직해 둔 소원이에요 · 이 브라우저에만';
      el.wishSave.textContent = '고쳐 쓰기';
    }
  }
  el.wishSave.addEventListener('click', function () {
    var v = el.wishText.value.trim();
    if (!v) {
      el.wishText.focus();
      toast('한 줄만 적어 주세요. 아주 작아도 괜찮아요.');
      return;
    }
    try {
      localStorage.setItem(WISH_KEY, v);
      el.wish.classList.add('saved');
      el.wishState.textContent = todayLabel() + ' 저장 · 이 브라우저에만';
      el.wishSave.textContent = '고쳐 쓰기';
      toast('소원을 간직했어요. 2027년 첫 해가 뜰 때 다시 꺼내 보세요.');
    } catch (e) {
      toast('이 브라우저에서는 저장이 막혀 있어요. 글이 사라지지 않게 화면에 그대로 두었습니다.');
    }
  });
  loadWish();

  /* ------------------------------ 오늘의 한 줄 ------------------------------ */
  var FORTUNES = [
    '오늘은 서두르지 않아도 되는 날. 파도처럼 천천히 오는 것이 오래 남습니다.',
    '작은 결심 하나가 내년의 방향을 바꿉니다. 지금 적어 두면 이미 시작된 셈입니다.',
    '멀리 보지 않아도 좋습니다. 오늘 한 걸음이면 충분한 날입니다.',
    '기다리던 소식이 조용히 도착할 수 있는 날. 연락을 먼저 해 보세요.',
    '마음이 무거우면 물가를 보세요. 생각보다 세상은 넓고 느립니다.',
    '누군가에게 건넨 한마디가 오래 기억될 날입니다. 말을 아끼지 마세요.',
    '오늘의 망설임은 내일의 확신이 됩니다. 결정을 미뤄도 괜찮습니다.',
    '익숙한 길 말고 한 번쯤 다른 길로. 예상 못 한 좋은 것이 기다립니다.',
    '해가 뜨기 전이 가장 어둡습니다. 지금의 조용함은 끝이 아니라 시작입니다.',
    '스스로에게 너그러운 하루. 잘 채운 하루보다 잘 쉰 하루가 오래 갑니다.',
    '미뤄 둔 연락 하나가 반가운 답으로 돌아오는 날입니다.',
    '오늘 본 풍경 하나를 오래 기억하게 됩니다. 사진을 남겨 두세요.',
    '바라는 것을 소리 내어 말해 보세요. 생각보다 가까이 있습니다.',
    '정리 한 칸이 마음 한 칸을 비워 줍니다. 서랍 하나만 열어 보세요.'
  ];
  function paintFortune() {
    var n = kstNow();
    var seed = n.getFullYear() * 372 + (n.getMonth() + 1) * 31 + n.getDate();
    if (state.fortuneIndex === null) state.fortuneIndex = seed % FORTUNES.length;
    el.fortuneText.textContent = '“' + FORTUNES[state.fortuneIndex] + '”';
    var days = ['일', '월', '화', '수', '목', '금', '토'];
    el.fortuneDate.textContent = (n.getMonth() + 1) + '월 ' + n.getDate() + '일 ' + days[n.getDay()] + '요일';
  }
  el.fortuneBtn.addEventListener('click', function () {
    state.fortuneIndex = ((state.fortuneIndex === null ? 0 : state.fortuneIndex) + 1 + Math.floor(Math.random() * 3)) % FORTUNES.length;
    paintFortune();
  });
  paintFortune();

  /* ------------------------------ 시작 ------------------------------ */
  renderGrid();
  if (state.current) setSpot(state.current, false);
  paintAudio();
})();
