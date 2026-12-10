'use strict';
/* =====================================================================
 * 오름 서바이버 — 음향 엔진 v1.5 (SPARK-JOB-008 드롭인 모듈)
 * 파일명: js/oreum_sound.js
 * 로드 위치: index.html 에서 engine.js 뒤, ui.js 앞
 *   <script src="js/oreum_sound.js?v=v15"></script>
 *
 * 특징:
 *  - 외부 음원·CDN·base64 0개 (순수 Web Audio API 실시간 합성)
 *  - 기존 OS.sfx() 21종 100% 하위 호환 + 신규 확장 SFX(타격 3단·콤보·치명타·무기5종·보스5버튼·승리3종·포효·심장박동 등)
 *  - BGM 3트랙(title / field / boss) + 5스테이지 기믹 변주(돌풍·안개·파도·용암·연못) + 보스 페이즈2 레이어
 *  - Lookahead 스케줄러 (25ms 틱 / 150ms 선행 예약), 동시 발음 상한(음악 24 / SFX 16), onended disconnect 누수 0
 *  - OS.muted 프로퍼티 트랩으로 토글 시 1프레임 내 즉각 무음/복귀
 *  - 모바일 오디오 언락(touchstart/pointerdown/click, iOS interrupted, visibilitychange, pagehide)
 *  - 검증 훅: window.__oreumSoundQA
 * ===================================================================== */
(function () {
  const OS = window.OS = window.OS || {};

  /* ===================================================================
   * 1. 트랙별 조절 상수 블록 (해담님이 직접 수치 조정 가능)
   * =================================================================== */
  const TRACK_CFG = {
    title: {
      TEMPO: 78,               // BPM (느린 4/4, 밤의 오름)
      KEY: 'D_MINOR_JEJU',     // D 단조 + 제주 무속 5음 음계(D-F-G-A-C + 장식음 E/Bb)
      MASTER_MUSIC_GAIN: 0.56,
      LOOP_BARS: 32,           // 32마디 (약 98초, A-A'-B-A" 변주)
      gains: {
        pad: 0.24,
        flute: 0.22,           // 낮은 대금 롱톤
        haegeum: 0.16,         // 해금 지속음
        drumKick: 0.28,        // 장구 심장박동(궁편)
        drumSide: 0.10,        // 장구 채편
        gong: 0.14,            // 간헐 꽹과리 1타
        noiseSweep: 0.11,      // 억새 바람 스윕
        bass: 0.22
      }
    },
    field: {
      TEMPO: 138,              // BPM (4/4, 몰려오는 적을 등지고 버티는 박진감)
      KEY: 'A_MINOR',          // A 단조 (A-B-C-D-E-F-G)
      MASTER_MUSIC_GAIN: 0.52,
      LOOP_BARS: 64,           // 64마디 (약 111초, A-A'-B-A" 16마디×4)
      gains: {
        pluck: 0.19,           // 해금 pizzicato 16분 오스티나토
        drumKick: 0.34,        // 장구 궁편 킥
        drumSide: 0.18,        // 장구 채편
        gong: 0.10,            // 꽹과리 하이햇 역할
        bass: 0.26,            // 저역 오스티나토 (+1옥타브 중복으로 폰 스피커 대응)
        pad: 0.16,
        flute: 0.15,           // B섹션 대금 선율
        noiseSweep: 0.08
      }
    },
    boss: {
      TEMPO: 156,              // BPM (4/4, 급박하고 웅장한 1대1)
      KEY: 'D_PHRYGIAN_DARK',  // D 단조 + 반음 하강(Eb→D) 모티프
      MASTER_MUSIC_GAIN: 0.58,
      LOOP_BARS: 32,           // 32마디 (약 49초, 페이즈2 시 추가 레이어 활성화)
      gains: {
        brass: 0.24,           // 태평소·브라스 stab
        timpani: 0.36,         // 팀파니 롤/강타
        drumKick: 0.34,        // 심장박동 킥
        drumSide: 0.20,
        gong: 0.16,            // 꽹과리 절정 타격
        bass: 0.30,            // 저역 드론 + 반음 하강
        pad: 0.20,             // 불협 화음 클러스터
        flute: 0.18            // 태평소 고음 리드(페이즈2)
      }
    }
  };

  /* 5스테이지 기믹별 필드 BGM 필터·타악·앰비언스 변주 */
  const STAGE_MODS = {
    0: { name: '새별오름(돌풍)',   lpFreq: 7600, q: 0.9, windRate: 0.22, kickMul: 1.0,  gongMul: 1.0,  pluckMul: 1.0,  ambType: 'wind' },
    1: { name: '사라오름(안개)',   lpFreq: 4600, q: 0.7, windRate: 0.08, kickMul: 0.85, gongMul: 0.65, pluckMul: 1.15, ambType: 'mist' },
    2: { name: '송악산(파도)',     lpFreq: 6400, q: 1.2, windRate: 0.18, kickMul: 1.12, gongMul: 0.9,  pluckMul: 0.95, ambType: 'wave' },
    3: { name: '비양봉(용암)',     lpFreq: 8200, q: 1.6, windRate: 0.14, kickMul: 1.20, gongMul: 1.25, pluckMul: 1.05, ambType: 'lava' },
    4: { name: '물장오리(연못)',   lpFreq: 5400, q: 1.4, windRate: 0.12, kickMul: 0.92, gongMul: 1.15, pluckMul: 1.10, ambType: 'pond' }
  };

  function m2f(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* ===================================================================
   * 2. 오디오 컨텍스트 · 버스 · 리미터 · 설정 상태
   * =================================================================== */
  let AC = null;
  let masterGain = null;
  let musicBus = null;
  let musicDuckGain = null;
  let musicEqMid = null;
  let musicLp = null;
  let sfxBus = null;
  let ambBus = null;
  let compressor = null;
  let analyser = null;
  let analyserBuf = null;
  let noiseBuf = null;
  let pinkBuf = null;

  const MAX_MUSIC_VOICES = 24;
  const MAX_SFX_VOICES = 16;
  let activeMusicVoices = 0;
  let activeSfxVoices = 0;
  let peakDbLast = -96;
  let totalNodesCreated = 0;

  function getSettings() {
    if (OS.meta && OS.meta.settings) {
      const s = OS.meta.settings;
      if (typeof s.musicVol !== 'number') s.musicVol = 0.75;
      if (typeof s.sfxVol !== 'number') s.sfxVol = 0.90;
      return s;
    }
    return { muted: 0, musicVol: 0.75, sfxVol: 0.90, vib: 1 };
  }

  let _muted = !!(OS.muted || (OS.meta && OS.meta.settings && OS.meta.settings.muted));
  let _musicVol = getSettings().musicVol;
  let _sfxVol = getSettings().sfxVol;
  let _masterBase = 0.82;

  /* OS.muted 프로퍼티 트랩 -> ui.js:682 대입 시 1프레임 내 즉시 무음 */
  try {
    Object.defineProperty(OS, 'muted', {
      configurable: true,
      enumerable: true,
      get: function () { return _muted; },
      set: function (v) {
        _muted = !!v;
        applyMasterMute();
      }
    });
  } catch (e) {
    OS.muted = _muted;
  }

  function applyMasterMute() {
    if (!AC || !masterGain) return;
    const now = AC.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(_muted ? 0.0001 : _masterBase, now);
      if (_muted) {
        masterGain.gain.setValueAtTime(0, now + 0.004);
      }
    } catch (e) {
      masterGain.gain.value = _muted ? 0 : _masterBase;
    }
  }

  function applyBusVolumes() {
    if (!AC) return;
    const now = AC.currentTime;
    if (musicBus) {
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setTargetAtTime(Math.max(0, Math.min(1, _musicVol)), now, 0.02);
    }
    if (sfxBus) {
      sfxBus.gain.cancelScheduledValues(now);
      sfxBus.gain.setTargetAtTime(Math.max(0, Math.min(1, _sfxVol)), now, 0.015);
    }
    if (ambBus) {
      ambBus.gain.cancelScheduledValues(now);
      ambBus.gain.setTargetAtTime(Math.max(0, Math.min(1, _musicVol * 0.45)), now, 0.05);
    }
  }

  function buildNoiseBuffers(ctx) {
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;

    pinkBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const p = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;
    }
  }

  OS.ensureAudio = function () {
    try {
      if (!AC) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        AC = new Ctx();
        buildNoiseBuffers(AC);

        compressor = AC.createDynamicsCompressor();
        compressor.threshold.value = -8;
        compressor.knee.value = 8;
        compressor.ratio.value = 12;
        compressor.attack.value = 0.002;
        compressor.release.value = 0.12;

        masterGain = AC.createGain();
        masterGain.gain.value = _muted ? 0 : _masterBase;

        analyser = AC.createAnalyser();
        analyser.fftSize = 256;
        analyserBuf = new Float32Array(analyser.fftSize);

        musicBus = AC.createGain();
        musicBus.gain.value = _musicVol;
        musicDuckGain = AC.createGain();
        musicDuckGain.gain.value = 1.0;

        musicEqMid = AC.createBiquadFilter();
        musicEqMid.type = 'peaking';
        musicEqMid.frequency.value = 520;
        musicEqMid.Q.value = 1.1;
        musicEqMid.gain.value = -3.2;

        musicLp = AC.createBiquadFilter();
        musicLp.type = 'lowpass';
        musicLp.frequency.value = 7800;
        musicLp.Q.value = 0.7;

        musicDuckGain.connect(musicEqMid);
        musicEqMid.connect(musicLp);
        musicLp.connect(musicBus);
        musicBus.connect(compressor);

        ambBus = AC.createGain();
        ambBus.gain.value = _musicVol * 0.45;
        ambBus.connect(compressor);

        sfxBus = AC.createGain();
        sfxBus.gain.value = _sfxVol;
        sfxBus.connect(compressor);

        compressor.connect(masterGain);
        masterGain.connect(analyser);
        analyser.connect(AC.destination);

        const s = getSettings();
        _muted = !!s.muted;
        _musicVol = s.musicVol;
        _sfxVol = s.sfxVol;
        applyMasterMute();
        applyBusVolumes();
      }
      if (AC.state === 'suspended' || AC.state === 'interrupted') {
        const p = AC.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      if (pendingTrack && !currentTrack) {
        startTrackInternal(pendingTrack, 0.35);
      }
      return true;
    } catch (e) {
      return false;
    }
  };

  let unlockedByGesture = false;
  function onFirstGesture() {
    unlockedByGesture = true;
    OS.ensureAudio();
    if (AC && AC.state === 'running') {
      window.removeEventListener('touchstart', onFirstGesture, true);
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('click', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    }
  }
  window.addEventListener('touchstart', onFirstGesture, true);
  window.addEventListener('pointerdown', onFirstGesture, true);
  window.addEventListener('click', onFirstGesture, true);
  window.addEventListener('keydown', onFirstGesture, true);

  let wasPlayingBeforeHide = false;
  document.addEventListener('visibilitychange', function () {
    if (!AC) return;
    if (document.hidden) {
      wasPlayingBeforeHide = (AC.state === 'running');
      try { AC.suspend(); } catch (e) {}
    } else if (wasPlayingBeforeHide && !_muted) {
      try { AC.resume(); } catch (e) {}
    }
  });
  window.addEventListener('pagehide', function () {
    if (AC) { try { AC.suspend(); } catch (e) {} }
  });

  /* ===================================================================
   * 3. 악기 합성 함수 (onended disconnect, 보이스 상한 관리)
   * =================================================================== */
  function canSpawnMusic() {
    if (!AC || _muted || AC.state !== 'running') return false;
    const cap = OS.lowQ ? Math.floor(MAX_MUSIC_VOICES * 0.6) : MAX_MUSIC_VOICES;
    return activeMusicVoices < cap;
  }

  function trackVoice(node, isMusic, cleanupNodes) {
    totalNodesCreated++;
    if (isMusic) activeMusicVoices++;
    else activeSfxVoices++;
    let done = false;
    const release = function () {
      if (done) return;
      done = true;
      if (isMusic) activeMusicVoices = Math.max(0, activeMusicVoices - 1);
      else activeSfxVoices = Math.max(0, activeSfxVoices - 1);
      for (let i = 0; i < cleanupNodes.length; i++) {
        try { cleanupNodes[i].disconnect(); } catch (e) {}
      }
    };
    node.onended = release;
    return release;
  }

  function pad(dest, freq, time, dur, gain, detuneCents) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const o1 = AC.createOscillator();
    const o2 = AC.createOscillator();
    const lp = AC.createBiquadFilter();
    const g = AC.createGain();
    o1.type = 'sawtooth'; o1.frequency.setValueAtTime(freq, t);
    o2.type = 'triangle'; o2.frequency.setValueAtTime(freq * 1.003, t);
    if (detuneCents) o2.detune.setValueAtTime(detuneCents, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(1800, freq * 3.2), t);
    lp.frequency.linearRampToValueAtTime(Math.min(900, freq * 1.8), t + dur);
    lp.Q.value = 1.2;

    const atk = Math.min(0.45, dur * 0.25);
    const rel = Math.min(0.55, dur * 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    g.gain.setValueAtTime(gain * 0.85, t + Math.max(atk, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(dest);
    trackVoice(o1, true, [o1, o2, lp, g]);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
    return { startNode: o1, stopNode: o1 };
  }

  function pluck(dest, freq, time, dur, gain) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const o = AC.createOscillator();
    const bp = AC.createBiquadFilter();
    const g = AC.createGain();
    o.type = 'sawtooth';
    const micro = 1 + (Math.random() - 0.5) * 0.008;
    o.frequency.setValueAtTime(freq * micro, t);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(3400, freq * 2.8), t);
    bp.frequency.exponentialRampToValueAtTime(Math.max(250, freq * 1.1), t + dur);
    bp.Q.value = 2.4;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o.connect(bp); bp.connect(g); g.connect(dest);
    trackVoice(o, true, [o, bp, g]);
    o.start(t); o.stop(t + dur + 0.02);
    return { startNode: o, stopNode: o };
  }

  function flute(dest, freq, time, dur, gain, style) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const o = AC.createOscillator();
    const lfo = AC.createOscillator();
    const lfoG = AC.createGain();
    const bp = AC.createBiquadFilter();
    const g = AC.createGain();

    const isTaepyeongso = (style === 'taepyeongso');
    const isHaegeum = (style === 'haegeum');
    o.type = isTaepyeongso ? 'sawtooth' : (isHaegeum ? 'sawtooth' : 'triangle');
    o.frequency.setValueAtTime(freq * (isHaegeum ? 0.96 : 0.985), t);
    o.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.14, dur * 0.2));

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(isTaepyeongso ? 6.2 : (isHaegeum ? 5.2 : 4.4), t);
    lfoG.gain.setValueAtTime(freq * (isHaegeum ? 0.018 : 0.012), t);
    lfo.connect(lfoG); lfoG.connect(o.frequency);

    bp.type = isTaepyeongso ? 'bandpass' : 'lowpass';
    bp.frequency.setValueAtTime(isTaepyeongso ? 1850 : (isHaegeum ? 1400 : 1200), t);
    bp.Q.value = isTaepyeongso ? 2.6 : (isHaegeum ? 2.2 : 1.0);

    const atk = Math.min(0.18, dur * 0.25);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    g.gain.setValueAtTime(gain * 0.85, t + Math.max(atk, dur * 0.72));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o.connect(bp); bp.connect(g); g.connect(dest);
    trackVoice(o, true, [o, lfo, lfoG, bp, g]);
    o.start(t); lfo.start(t);
    o.stop(t + dur + 0.03); lfo.stop(t + dur + 0.03);
    return { startNode: o, stopNode: o };
  }

  function drumKick(dest, time, gain, pitchStart, pitchEnd, dur) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const d = dur || 0.22;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(pitchStart || 118, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(32, pitchEnd || 46), t + d * 0.65);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);

    o.connect(g); g.connect(dest);
    trackVoice(o, true, [o, g]);
    o.start(t); o.stop(t + d + 0.02);
    return { startNode: o, stopNode: o };
  }

  function drumSide(dest, time, gain, accent) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const d = accent ? 0.11 : 0.07;
    const s = AC.createBufferSource();
    const bp = AC.createBiquadFilter();
    const g = AC.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(accent ? 1650 : 1280, t);
    bp.Q.value = accent ? 2.5 : 3.2;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);

    s.connect(bp); bp.connect(g); g.connect(dest);
    trackVoice(s, true, [s, bp, g]);
    s.start(t, Math.random() * 1.2); s.stop(t + d + 0.02);
    return { startNode: s, stopNode: s };
  }

  function gong(dest, time, gain, dur, bright) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const d = dur || 0.45;
    const o1 = AC.createOscillator();
    const o2 = AC.createOscillator();
    const hp = AC.createBiquadFilter();
    const g = AC.createGain();
    const base = bright ? 980 : 620;
    o1.type = 'square'; o1.frequency.setValueAtTime(base, t);
    o2.type = 'square'; o2.frequency.setValueAtTime(base * 1.414, t);
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(bright ? 3400 : 1950, t);
    hp.Q.value = 3.4;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);

    o1.connect(hp); o2.connect(hp); hp.connect(g); g.connect(dest);
    trackVoice(o1, true, [o1, o2, hp, g]);
    o1.start(t); o2.start(t);
    o1.stop(t + d + 0.02); o2.stop(t + d + 0.02);
    return { startNode: o1, stopNode: o1 };
  }

  function noiseSweep(dest, time, dur, gain, f0, f1) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const s = AC.createBufferSource();
    const bp = AC.createBiquadFilter();
    const g = AC.createGain();
    s.buffer = pinkBuf;
    s.loop = true;
    bp.type = 'bandpass';
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(Math.max(80, f0 || 260), t);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, f1 || 920), t + dur * 0.55);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, f0 || 260), t + dur);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    s.connect(bp); bp.connect(g); g.connect(dest);
    trackVoice(s, true, [s, bp, g]);
    s.start(t, Math.random()); s.stop(t + dur + 0.03);
    return { startNode: s, stopNode: s };
  }

  function bass(dest, freq, time, dur, gain) {
    if (!canSpawnMusic()) return null;
    const t = Math.max(AC.currentTime, time);
    const oSub = AC.createOscillator();
    const oOct = AC.createOscillator();
    const lp = AC.createBiquadFilter();
    const g = AC.createGain();
    const gOct = AC.createGain();

    oSub.type = 'triangle'; oSub.frequency.setValueAtTime(freq, t);
    oOct.type = 'sawtooth'; oOct.frequency.setValueAtTime(freq * 2, t);
    gOct.gain.value = 0.28;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(620, freq * 4.5), t);
    lp.Q.value = 1.1;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.setValueAtTime(gain * 0.78, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    oSub.connect(lp);
    oOct.connect(gOct); gOct.connect(lp);
    lp.connect(g); g.connect(dest);
    trackVoice(oSub, true, [oSub, oOct, gOct, lp, g]);
    oSub.start(t); oOct.start(t);
    oSub.stop(t + dur + 0.02); oOct.stop(t + dur + 0.02);
    return { startNode: oSub, stopNode: oSub };
  }

  /* ===================================================================
   * 4. BGM 3트랙 작곡 데이터 및 Lookahead 스케줄러 (25ms / 150ms)
   * =================================================================== */
  let currentTrack = null;
  let pendingTrack = null;
  let currentTrackGainNode = null;
  let currentStageIdx = 0;
  let bossPhase2 = false;
  let schedTimer = null;
  let stepIndex = 0;
  let nextStepTime = 0;

  /* 트랙 A: 타이틀·로비 (i - i - VI - VII - i - iv - VI - v) */
  const TITLE_CHORDS = [38, 38, 34, 36, 38, 43, 34, 45];
  const TITLE_FLUTE_A = [62, 0, 65, 0, 69, 0, 67, 65, 62, 0, 60, 0, 57, 0, 62, 0];
  const TITLE_FLUTE_B = [69, 0, 72, 0, 74, 0, 72, 69, 67, 0, 65, 0, 64, 0, 62, 0];

  function scheduleTitleStep(dest, step, t, stepDur) {
    const cfg = TRACK_CFG.title;
    const g = cfg.gains;
    const bar = Math.floor(step / 16) % cfg.LOOP_BARS;
    const s16 = step % 16;
    const sec = Math.floor(bar / 8);
    const root = TITLE_CHORDS[bar % 8];

    if (s16 === 0) {
      pad(dest, m2f(root + 12), t, stepDur * 16.4, g.pad * cfg.MASTER_MUSIC_GAIN, 6);
      if (sec >= 1) pad(dest, m2f(root + 19), t, stepDur * 16.4, g.pad * 0.55 * cfg.MASTER_MUSIC_GAIN, -7);
      bass(dest, m2f(root), t, stepDur * 15.6, g.bass * cfg.MASTER_MUSIC_GAIN);
    }
    if (s16 === 0) drumKick(dest, t, g.drumKick * cfg.MASTER_MUSIC_GAIN, 95, 42, 0.28);
    if (s16 === 3) drumKick(dest, t, g.drumKick * 0.65 * cfg.MASTER_MUSIC_GAIN, 86, 40, 0.20);
    if (s16 === 10 && sec >= 1) drumSide(dest, t, g.drumSide * cfg.MASTER_MUSIC_GAIN, false);
    if (bar % 4 === 0 && s16 === 0) noiseSweep(dest, t, stepDur * 28, g.noiseSweep * cfg.MASTER_MUSIC_GAIN, 220, 780);
    if (bar % 8 === 7 && s16 === 12) gong(dest, t, g.gong * cfg.MASTER_MUSIC_GAIN, 0.85, false);

    if (s16 === 0 && (bar % 2 === 0)) {
      const idx = Math.floor((bar % 16) / 2);
      const mel = (sec === 2 ? TITLE_FLUTE_B : TITLE_FLUTE_A)[idx % 16];
      if (mel > 0) flute(dest, m2f(mel), t, stepDur * 26, g.flute * cfg.MASTER_MUSIC_GAIN, sec === 1 ? 'haegeum' : 'daegeum');
    }
    if (sec === 3 && s16 === 8 && bar % 2 === 1) {
      flute(dest, m2f(root + 24), t, stepDur * 14, g.haegeum * cfg.MASTER_MUSIC_GAIN, 'haegeum');
    }
  }

  /* 트랙 B: 필드 생존 (A/A': i-i-VI-VII-i-III-VI-v, B: iv-iv-i-i-VI-VII-v-v) */
  const FIELD_CHORDS_A = [45, 45, 41, 43, 45, 48, 41, 40];
  const FIELD_CHORDS_B = [38, 38, 45, 45, 41, 43, 40, 40];
  const FIELD_PLUCK_PAT = [0, 7, 12, 7, 10, 7, 12, 15, 0, 7, 12, 7, 14, 12, 10, 7];
  const FIELD_MEL_B = [69, 0, 72, 0, 76, 74, 72, 69, 67, 0, 69, 0, 72, 0, 71, 0];

  function scheduleFieldStep(dest, step, t, stepDur) {
    const cfg = TRACK_CFG.field;
    const g = cfg.gains;
    const mod = STAGE_MODS[currentStageIdx] || STAGE_MODS[0];
    const bar = Math.floor(step / 16) % cfg.LOOP_BARS;
    const s16 = step % 16;
    const sec = Math.floor(bar / 16);
    const root = (sec === 2 ? FIELD_CHORDS_B : FIELD_CHORDS_A)[bar % 8];

    if (musicLp && s16 === 0 && bar % 2 === 0) {
      musicLp.frequency.setTargetAtTime(mod.lpFreq, t, 0.25);
    }
    if (s16 === 0 || s16 === 6 || s16 === 8 || (sec >= 1 && s16 === 14)) {
      const acc = (s16 === 0 || s16 === 8) ? 1.0 : 0.72;
      drumKick(dest, t, g.drumKick * acc * mod.kickMul * cfg.MASTER_MUSIC_GAIN, 128, 48, 0.17);
    }
    if (s16 === 4 || s16 === 12 || (sec >= 2 && s16 === 15)) {
      drumSide(dest, t, g.drumSide * cfg.MASTER_MUSIC_GAIN, s16 === 4 || s16 === 12);
    }
    if (s16 % 2 === 0 && (!OS.lowQ || s16 % 4 === 0)) {
      const hi = (s16 % 4 === 2) ? 0.85 : 0.45;
      gong(dest, t, g.gong * hi * mod.gongMul * cfg.MASTER_MUSIC_GAIN, 0.06, true);
    }
    const playPluck = (sec === 0) ? (s16 % 2 === 0) : true;
    if (playPluck && (!OS.lowQ || s16 % 2 === 0)) {
      const semi = FIELD_PLUCK_PAT[s16];
      const octShift = (sec === 3 && s16 % 4 === 0) ? 12 : 0;
      const vel = (s16 % 4 === 0) ? 1.0 : 0.65;
      pluck(dest, m2f(root + 12 + semi + octShift), t, stepDur * 1.6, g.pluck * vel * mod.pluckMul * cfg.MASTER_MUSIC_GAIN);
    }
    if (s16 % 2 === 0) {
      const bNote = (s16 === 14) ? root - 2 : root;
      bass(dest, m2f(bNote), t, stepDur * 1.8, g.bass * cfg.MASTER_MUSIC_GAIN);
    }
    if (s16 === 0 && bar % 2 === 0) {
      pad(dest, m2f(root + 12), t, stepDur * 32.5, g.pad * cfg.MASTER_MUSIC_GAIN, 5);
    }
    if ((sec === 2 || sec === 3) && s16 % 4 === 0) {
      const idx = ((bar % 4) * 4 + (s16 / 4)) % 16;
      const mel = FIELD_MEL_B[idx];
      if (mel > 0) flute(dest, m2f(mel), t, stepDur * 7.2, g.flute * cfg.MASTER_MUSIC_GAIN, sec === 3 ? 'haegeum' : 'daegeum');
    }
    if (bar % 8 === 0 && s16 === 0) {
      noiseSweep(dest, t, stepDur * 16, g.noiseSweep * cfg.MASTER_MUSIC_GAIN, 240, 1100);
    }
  }

  /* 트랙 C: 보스전 (i - bII - i - bII - bVI - v - bII - V) */
  const BOSS_CHORDS = [38, 39, 38, 39, 34, 33, 39, 33];
  const BOSS_STAB_STEPS = [0, 3, 6, 10, 12];
  const BOSS_LEAD_P2 = [74, 75, 74, 72, 69, 70, 69, 67, 74, 75, 77, 75, 74, 72, 70, 69];

  function scheduleBossStep(dest, step, t, stepDur) {
    const cfg = TRACK_CFG.boss;
    const g = cfg.gains;
    const bar = Math.floor(step / 16) % cfg.LOOP_BARS;
    const s16 = step % 16;
    const root = BOSS_CHORDS[bar % 8];
    const p2 = bossPhase2 || (bar >= 16);

    if (s16 === 0 || s16 === 3 || s16 === 8 || s16 === 11 || (p2 && s16 === 14)) {
      drumKick(dest, t, g.drumKick * cfg.MASTER_MUSIC_GAIN, 140, 42, 0.16);
    }
    if (bar % 4 === 3 && s16 >= 10) {
      drumKick(dest, t, g.timpani * (0.55 + (s16 - 10) * 0.09) * cfg.MASTER_MUSIC_GAIN, 95, 52, 0.14);
    }
    if (s16 === 4 || s16 === 12) drumSide(dest, t, g.drumSide * cfg.MASTER_MUSIC_GAIN, true);
    if (s16 === 0 && bar % 2 === 0) gong(dest, t, g.gong * cfg.MASTER_MUSIC_GAIN, 0.36, true);

    if (s16 % 2 === 0) {
      const bNote = (s16 === 6 || s16 === 14) ? root + 1 : root;
      bass(dest, m2f(bNote), t, stepDur * 1.7, g.bass * cfg.MASTER_MUSIC_GAIN);
    }
    if (BOSS_STAB_STEPS.indexOf(s16) !== -1) {
      const stabNote = (s16 === 6 || s16 === 10) ? root + 13 : root + 12;
      flute(dest, m2f(stabNote + 12), t, stepDur * 2.1, g.brass * cfg.MASTER_MUSIC_GAIN, 'taepyeongso');
    }
    if (s16 === 0 && bar % 2 === 0) {
      pad(dest, m2f(root + 12), t, stepDur * 32.2, g.pad * cfg.MASTER_MUSIC_GAIN, 12);
      pad(dest, m2f(root + 13), t, stepDur * 32.2, g.pad * 0.45 * cfg.MASTER_MUSIC_GAIN, -9);
    }
    if (p2 && s16 % 4 === 0) {
      const idx = ((bar % 4) * 4 + (s16 / 4)) % 16;
      flute(dest, m2f(BOSS_LEAD_P2[idx]), t, stepDur * 3.6, g.flute * cfg.MASTER_MUSIC_GAIN, 'taepyeongso');
    }
  }

  const LOOKAHEAD_SEC = 0.15;
  const SCHED_INTERVAL_MS = 25;

  function schedulerTick() {
    if (!AC || !currentTrack || !currentTrackGainNode || AC.state !== 'running') return;
    const cfg = TRACK_CFG[currentTrack];
    if (!cfg) return;
    const stepDur = (60 / cfg.TEMPO) / 4;

    if (nextStepTime < AC.currentTime - 0.3) {
      nextStepTime = AC.currentTime + 0.03;
    }
    while (nextStepTime < AC.currentTime + LOOKAHEAD_SEC) {
      if (currentTrack === 'title') scheduleTitleStep(currentTrackGainNode, stepIndex, nextStepTime, stepDur);
      else if (currentTrack === 'field') scheduleFieldStep(currentTrackGainNode, stepIndex, nextStepTime, stepDur);
      else if (currentTrack === 'boss') scheduleBossStep(currentTrackGainNode, stepIndex, nextStepTime, stepDur);
      nextStepTime += stepDur;
      stepIndex++;
    }
  }

  function startTrackInternal(name, fadeSec) {
    if (!TRACK_CFG[name]) return;
    pendingTrack = name;
    if (!AC) return;
    if (currentTrack === name && schedTimer) return;

    const now = AC.currentTime;
    const fade = typeof fadeSec === 'number' ? fadeSec : 0.9;

    if (currentTrackGainNode) {
      const oldNode = currentTrackGainNode;
      try {
        oldNode.gain.cancelScheduledValues(now);
        oldNode.gain.setValueAtTime(Math.max(0.0001, oldNode.gain.value), now);
        oldNode.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.05, fade));
      } catch (e) {}
      setTimeout(function () { try { oldNode.disconnect(); } catch (e) {} }, Math.ceil((fade + 0.15) * 1000));
    }

    const newGain = AC.createGain();
    newGain.gain.setValueAtTime(0.0001, now);
    newGain.gain.linearRampToValueAtTime(1.0, now + Math.max(0.05, fade));
    newGain.connect(musicDuckGain);

    currentTrackGainNode = newGain;
    currentTrack = name;
    stepIndex = 0;
    nextStepTime = now + 0.03;

    if (!schedTimer) {
      schedTimer = setInterval(schedulerTick, SCHED_INTERVAL_MS);
    }
    schedulerTick();
  }

  /* ===================================================================
   * 5. BGM & 사운드 공개 API
   * =================================================================== */
  OS.bgm = {
    play: function (name, fadeSec) {
      pendingTrack = name;
      if (!AC && unlockedByGesture) OS.ensureAudio();
      startTrackInternal(name, fadeSec);
    },
    stop: function (fadeSec) {
      pendingTrack = null;
      currentTrack = null;
      if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
      if (AC && currentTrackGainNode) {
        const old = currentTrackGainNode;
        currentTrackGainNode = null;
        const now = AC.currentTime;
        const f = typeof fadeSec === 'number' ? fadeSec : 0.3;
        try {
          old.gain.cancelScheduledValues(now);
          old.gain.setValueAtTime(Math.max(0.0001, old.gain.value), now);
          old.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.04, f));
        } catch (e) {}
        setTimeout(function () { try { old.disconnect(); } catch (e) {} }, Math.ceil((f + 0.1) * 1000));
      }
    },
    duck: function (targetGain, durationMs) {
      if (!AC || !musicDuckGain) return;
      const now = AC.currentTime;
      const g = Math.max(0.08, Math.min(1.0, typeof targetGain === 'number' ? targetGain : 0.3));
      const sec = Math.max(0.08, (durationMs || 450) / 1000);
      try {
        musicDuckGain.gain.cancelScheduledValues(now);
        musicDuckGain.gain.setValueAtTime(Math.max(0.05, musicDuckGain.gain.value), now);
        musicDuckGain.gain.linearRampToValueAtTime(g, now + 0.035);
        musicDuckGain.gain.setValueAtTime(g, now + sec * 0.65);
        musicDuckGain.gain.linearRampToValueAtTime(1.0, now + sec);
      } catch (e) {}
    },
    setVolume: function (v) { OS.sound.setVol('music', v); },
    setStage: function (idx) { currentStageIdx = (typeof idx === 'number' && STAGE_MODS[idx]) ? idx : 0; },
    setBossPhase2: function (flag) { bossPhase2 = !!flag; }
  };

  OS.sound = {
    setVol: function (kind, v) {
      const clamped = Math.max(0, Math.min(1, Number(v) || 0));
      const s = getSettings();
      if (kind === 'music') { _musicVol = clamped; s.musicVol = clamped; }
      else if (kind === 'sfx') { _sfxVol = clamped; s.sfxVol = clamped; }
      else if (kind === 'master') { _masterBase = clamped * 0.85; }
      applyBusVolumes();
      applyMasterMute();
      if (typeof OS.saveMeta === 'function') { try { OS.saveMeta(); } catch (e) {} }
    },
    getVol: function (kind) {
      if (kind === 'music') return _musicVol;
      if (kind === 'sfx') return _sfxVol;
      return _masterBase;
    },
    setMuted: function (b) {
      const s = getSettings();
      s.muted = b ? 1 : 0;
      OS.muted = !!b;
      if (typeof OS.saveMeta === 'function') { try { OS.saveMeta(); } catch (e) {} }
    }
  };

  /* ===================================================================
   * 6. 타격감 중심 SFX 엔진 (3층 구조 + 기존 21종 100% 호환)
   * =================================================================== */
  const lastSfxTime = {};
  let hitComboStep = 0;
  let lastHitMs = 0;
  let xpComboStep = 0;
  let lastXpMs = 0;

  function canSpawnSfx() {
    if (!AC || _muted || AC.state !== 'running') return false;
    return activeSfxVoices < MAX_SFX_VOICES;
  }

  function sfxTone(f0, f1, dur, type, vol, delay, filterFreq) {
    if (!canSpawnSfx()) return;
    const t = Math.max(AC.currentTime, AC.currentTime + (delay || 0));
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(24, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.004, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const nodes = [o, g];
    if (filterFreq) {
      const flt = AC.createBiquadFilter();
      flt.type = 'lowpass'; flt.frequency.setValueAtTime(filterFreq, t);
      o.connect(flt); flt.connect(g); g.connect(sfxBus);
      nodes.push(flt);
    } else {
      o.connect(g); g.connect(sfxBus);
    }
    trackVoice(o, false, nodes);
    o.start(t); o.stop(t + dur + 0.025);
  }

  function sfxNoise(dur, vol, f0, f1, delay, qVal, usePink) {
    if (!canSpawnSfx()) return;
    const t = Math.max(AC.currentTime, AC.currentTime + (delay || 0));
    const s = AC.createBufferSource();
    const flt = AC.createBiquadFilter();
    const g = AC.createGain();
    s.buffer = usePink ? pinkBuf : noiseBuf;
    s.loop = true;
    flt.type = 'bandpass';
    flt.Q.value = qVal || 1.4;
    flt.frequency.setValueAtTime(Math.max(50, f0), t);
    if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(50, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.005, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    s.connect(flt); flt.connect(g); g.connect(sfxBus);
    trackVoice(s, false, [s, flt, g]);
    s.start(t, Math.random() * 1.1); s.stop(t + dur + 0.03);
  }

  function playImpact3Layer(tier, isCrit) {
    const rndP = 0.94 + Math.random() * 0.12;
    const isHeavy = (tier === 'heavy');
    const isLight = (tier === 'light');
    sfxNoise(isHeavy ? 0.014 : 0.009, isHeavy ? 0.26 : 0.16, 2600 * rndP, 1100, 0, 1.8, false);
    const pStart = (isHeavy ? 195 : (isLight ? 160 : 180)) * rndP;
    const pEnd = isHeavy ? 52 : (isLight ? 78 : 62);
    const bodyDur = isHeavy ? 0.115 : (isLight ? 0.055 : 0.085);
    sfxTone(pStart, pEnd, bodyDur, 'triangle', isHeavy ? 0.34 : (isLight ? 0.18 : 0.24), 0, 1400);
    sfxNoise(isHeavy ? 0.17 : 0.09, isHeavy ? 0.16 : 0.08, 950, 220, 0.008, 1.1, true);
    if (isCrit) {
      sfxTone(3400 * rndP, 1800, 0.045, 'square', 0.16, 0, 5200);
      sfxTone(5100 * rndP, 2600, 0.035, 'sine', 0.14, 0.004);
      OS.bgm.duck(0.55, 220);
    }
  }

  let lowHpTimer = null;
  function setLowHpHeartbeat(active) {
    if (active && !lowHpTimer) {
      lowHpTimer = setInterval(function () {
        if (!AC || _muted || AC.state !== 'running') return;
        sfxTone(68, 38, 0.14, 'sine', 0.26, 0);
        sfxTone(60, 34, 0.12, 'sine', 0.18, 0.19);
      }, 820);
    } else if (!active && lowHpTimer) {
      clearInterval(lowHpTimer);
      lowHpTimer = null;
    }
  }

  const SFX_THROTTLE = {
    hit: 42, hit_light: 40, hit_mid: 42, hit_heavy: 55, hit_crit: 60,
    xp: 48, chain: 70, kill: 65, fire: 80, rock: 80, slam: 90, swing: 65, bhit: 45
  };

  OS.sfx = function (name) {
    if (!AC) {
      if (unlockedByGesture) OS.ensureAudio();
      if (!AC) return;
    }
    if (_muted || AC.state !== 'running') return;

    const now = performance.now();
    const gap = SFX_THROTTLE[name] || 0;
    if (gap && lastSfxTime[name] && now - lastSfxTime[name] < gap) return;
    lastSfxTime[name] = now;

    const r = 0.94 + Math.random() * 0.12;

    switch (name) {
      case 'hit': {
        if (now - lastHitMs < 420) hitComboStep = (hitComboStep + 1) % 3;
        else hitComboStep = 0;
        lastHitMs = now;
        if (hitComboStep === 2) {
          playImpact3Layer('heavy', false);
          sfxTone(260 * r, 90, 0.09, 'sine', 0.22, 0);
        } else {
          playImpact3Layer(hitComboStep === 0 ? 'light' : 'mid', false);
        }
        break;
      }
      case 'hit_light': playImpact3Layer('light', false); break;
      case 'hit_mid':   playImpact3Layer('mid', false); break;
      case 'hit_heavy': playImpact3Layer('heavy', false); OS.bgm.duck(0.65, 200); break;
      case 'hit_crit':  playImpact3Layer('heavy', true); break;

      case 'fire':
      case 'wpn_fire':
        sfxNoise(0.11, 0.16, 1200 * r, 3200, 0, 1.6, false);
        sfxTone(220 * r, 85, 0.08, 'sawtooth', 0.12, 0, 1100);
        break;
      case 'rock':
      case 'wpn_rock':
        sfxTone(135 * r, 48, 0.14, 'triangle', 0.28, 0, 700);
        sfxNoise(0.12, 0.18, 520, 140, 0.005, 1.3, true);
        break;
      case 'wpn_water':
        sfxTone(380 * r, 920 * r, 0.08, 'sine', 0.16, 0);
        sfxNoise(0.13, 0.14, 1800, 620, 0.015, 2.0, false);
        break;
      case 'wpn_mist':
        sfxNoise(0.22, 0.16, 260, 780, 0, 1.5, true);
        sfxTone(110 * r, 72, 0.18, 'sine', 0.12, 0);
        break;
      case 'wpn_whirl':
        sfxNoise(0.19, 0.17, 650 * r, 2400, 0, 2.4, false);
        sfxTone(280 * r, 520, 0.14, 'triangle', 0.10, 0);
        break;

      case 'chain':
      case 'kill':
        sfxNoise(0.08, 0.15, 1400 * r, 320, 0, 1.4, false);
        sfxTone(420 * r, 110, 0.11, 'sawtooth', 0.14, 0, 1200);
        break;
      case 'kill_elite':
        sfxNoise(0.24, 0.24, 1600, 180, 0, 1.1, true);
        sfxTone(260, 48, 0.28, 'sawtooth', 0.26, 0, 900);
        sfxTone(520, 160, 0.18, 'triangle', 0.16, 0.03);
        OS.bgm.duck(0.5, 380);
        break;
      case 'xp': {
        if (now - lastXpMs < 650) xpComboStep = Math.min(11, xpComboStep + 1);
        else xpComboStep = 0;
        lastXpMs = now;
        const scale = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19, 24];
        const f = m2f(74 + scale[xpComboStep]);
        sfxTone(f, f * 1.18, 0.075, 'sine', 0.11, 0);
        sfxTone(f * 2, f * 2.1, 0.045, 'triangle', 0.05, 0.01);
        break;
      }

      case 'lvl':
        OS.bgm.duck(0.45, 700);
        [587.3, 698.5, 880, 1174.7, 1396.9].forEach(function (f, i) {
          sfxTone(f, f, 0.24, 'triangle', 0.16, i * 0.065);
          sfxTone(f * 2, f * 2, 0.16, 'sine', 0.06, i * 0.065 + 0.01);
        });
        break;
      case 'chest':
        OS.bgm.duck(0.5, 600);
        sfxNoise(0.14, 0.14, 1400, 4200, 0, 1.6, false);
        [523.2, 659.3, 784, 1046.5, 1318.5].forEach(function (f, i) {
          sfxTone(f, f * 1.01, 0.22, 'sine', 0.15, 0.04 + i * 0.06);
        });
        break;
      case 'card_pick':
        sfxTone(659.3, 987.8, 0.14, 'triangle', 0.16, 0);
        sfxTone(1318.5, 1318.5, 0.18, 'sine', 0.10, 0.05);
        break;
      case 'citrus_buy':
        sfxTone(987.8, 987.8, 0.07, 'sine', 0.14, 0);
        sfxTone(1318.5, 1318.5, 0.13, 'sine', 0.16, 0.065);
        break;

      case 'hurt':
        OS.bgm.duck(0.5, 280);
        sfxTone(155 * r, 46, 0.22, 'sawtooth', 0.28, 0, 820);
        sfxNoise(0.16, 0.22, 850, 180, 0, 1.1, true);
        break;
      case 'shield_block':
        sfxTone(1480 * r, 2100, 0.08, 'square', 0.15, 0, 3600);
        sfxTone(2240 * r, 1650, 0.14, 'triangle', 0.14, 0.01);
        break;
      case 'warn': {
        if (OS.mode === 'warn') { OS.sfx('boss_roar'); return; }
        OS.bgm.duck(0.4, 900);
        [0, 0.34, 0.68].forEach(function (d, i) {
          sfxTone(196 - i * 14, 240 - i * 14, 0.24, 'sawtooth', 0.16, d, 1100);
        });
        break;
      }
      case 'warn_ring':
        sfxTone(220, 293, 0.22, 'sawtooth', 0.16, 0, 1200);
        sfxTone(220, 293, 0.26, 'sawtooth', 0.16, 0.28, 1200);
        break;
      case 'warn_wave':
        sfxNoise(0.75, 0.22, 220, 1400, 0, 1.3, true);
        sfxTone(146, 110, 0.55, 'sawtooth', 0.16, 0.05, 800);
        break;
      case 'boss_roar':
        OS.bgm.duck(0.22, 2100);
        sfxTone(62, 34, 1.85, 'sawtooth', 0.34, 0, 320);
        sfxTone(66, 36, 1.85, 'sawtooth', 0.28, 0.02, 380);
        sfxTone(124, 58, 1.45, 'square', 0.14, 0.08, 650);
        sfxNoise(1.75, 0.26, 480, 140, 0.05, 1.0, true);
        break;
      case 'low_hp_beat':
        sfxTone(68, 38, 0.14, 'sine', 0.26, 0);
        sfxTone(60, 34, 0.12, 'sine', 0.18, 0.19);
        break;

      case 'swing':
        sfxNoise(0.09, 0.18, 2800 * r, 950, 0, 1.8, false);
        sfxTone(340 * r, 160, 0.06, 'triangle', 0.10, 0);
        break;
      case 'heavy':
        OS.bgm.duck(0.55, 260);
        playImpact3Layer('heavy', true);
        sfxNoise(0.16, 0.22, 2200, 480, 0, 1.3, false);
        break;
      case 'bhit':
        OS.bgm.duck(0.75, 140);
        playImpact3Layer('mid', false);
        break;
      case 'jump':
        sfxTone(240 * r, 580 * r, 0.13, 'sine', 0.15, 0);
        sfxNoise(0.07, 0.09, 900, 2200, 0, 1.6, false);
        break;
      case 'dodge':
        sfxNoise(0.16, 0.18, 700, 3200, 0, 2.2, false);
        sfxTone(520, 240, 0.10, 'sine', 0.08, 0.02);
        break;
      case 'skill':
        sfxTone(293.7, 587.3, 0.18, 'sawtooth', 0.16, 0, 1800);
        sfxNoise(0.20, 0.18, 1200, 3600, 0.03, 1.8, false);
        break;
      case 'ult':
        OS.bgm.duck(0.28, 1100);
        sfxTone(98, 44, 0.65, 'sine', 0.34, 0);
        [293.7, 349.2, 440, 587.3, 698.5, 880].forEach(function (f, i) {
          sfxTone(f, f * 1.02, 0.36, 'sawtooth', 0.14, i * 0.055, 2600);
        });
        sfxNoise(0.55, 0.22, 600, 3400, 0.04, 1.4, false);
        break;
      case 'slam':
        OS.bgm.duck(0.45, 360);
        sfxTone(88 * r, 32, 0.38, 'sine', 0.36, 0);
        sfxNoise(0.32, 0.24, 620, 110, 0, 1.0, true);
        break;
      case 'whoosh':
        sfxNoise(0.95, 0.22, 260, 2800, 0, 1.4, true);
        sfxTone(95, 220, 0.85, 'sine', 0.14, 0);
        break;
      case 'whooshB':
        sfxNoise(0.95, 0.22, 2800, 260, 0, 1.4, true);
        sfxTone(220, 95, 0.85, 'sine', 0.14, 0);
        break;

      case 'click':
        sfxTone(740, 520, 0.04, 'triangle', 0.10, 0);
        break;
      case 'ui_back':
        sfxTone(460, 300, 0.06, 'triangle', 0.10, 0);
        break;
      case 'ui_pause':
        sfxTone(520, 390, 0.08, 'sine', 0.11, 0);
        break;
      case 'win': {
        if (OS.state === 'clear') { OS.sfx('win_final'); return; }
        OS.sfx('win_mid');
        break;
      }
      case 'win_mid':
        OS.bgm.duck(0.35, 1100);
        [440, 523.2, 659.3, 880].forEach(function (f, i) {
          sfxTone(f, f, 0.28, 'triangle', 0.18, i * 0.09);
        });
        break;
      case 'win_stage':
        OS.bgm.duck(0.3, 1400);
        [392, 493.9, 587.3, 784, 987.8].forEach(function (f, i) {
          sfxTone(f, f, 0.34, 'triangle', 0.18, i * 0.10);
        });
        break;
      case 'win_final':
        OS.bgm.duck(0.2, 1800);
        sfxTone(73.4, 73.4, 0.9, 'sine', 0.26, 0);
        [293.7, 369.9, 440, 587.3, 739.9, 880, 1174.7].forEach(function (f, i) {
          sfxTone(f, f, 0.45, 'triangle', 0.18, i * 0.095);
          sfxTone(f * 2, f * 2, 0.28, 'sine', 0.07, i * 0.095 + 0.02);
        });
        break;
      case 'over':
        OS.bgm.duck(0.25, 1400);
        [392, 349.2, 311.1, 261.6, 220].forEach(function (f, i) {
          sfxTone(f, f * 0.98, 0.34, 'triangle', 0.16, i * 0.17);
        });
        break;
    }
  };

  /* ===================================================================
   * 7. 게임 상태 자동 감시 (250ms 간격)
   * =================================================================== */
  let lastWatchedState = null;
  let lastWatchedMode = null;

  function watchGameState() {
    const st = OS.state || 'title';
    const md = OS.mode || 'top';

    if (OS.G && typeof OS.G.stage === 'number') currentStageIdx = OS.G.stage;
    /* v1.5 병합 — 이 게임의 실제 필드: G.p.hp / G.p.maxhp · 보스: OS.S.b */
    const GP = OS.G && OS.G.p;
    const lowHp = !!(st === 'play' && GP && GP.hp > 0 && GP.maxhp > 0 && (GP.hp / GP.maxhp) <= 0.30);
    setLowHpHeartbeat(lowHp);
    const SB = OS.S && OS.S.b;
    bossPhase2 = !!(SB && SB.hp > 0 && SB.maxhp > 0 && (SB.hp / SB.maxhp) <= 0.5);

    if (st === lastWatchedState && md === lastWatchedMode) return;
    lastWatchedState = st;
    lastWatchedMode = md;

    if (st === 'title' || st === 'hero' || st === 'stage' || st === 'meta') {
      OS.bgm.play('title', 0.9);
    } else if (st === 'play') {
      if (md === 'side' && OS.S) OS.bgm.play('boss', 0.8);
      else if (md === 'warn') OS.bgm.duck(0.25, 1800);
      else OS.bgm.play('field', 1.1);
    } else if (st === 'pause' || st === 'levelup' || st === 'chest') {
      OS.bgm.duck(0.35, 600);
    } else if (st === 'over' || st === 'clear') {
      OS.bgm.stop(0.8);
    }
  }
  setInterval(watchGameState, 250);

  /* ===================================================================
   * 8. QA 계측 훅 (window.__oreumSoundQA)
   * =================================================================== */
  function measurePeakDb() {
    if (!analyser || !analyserBuf) return -96;
    analyser.getFloatTimeDomainData(analyserBuf);
    let maxAbs = 0;
    for (let i = 0; i < analyserBuf.length; i++) {
      const a = Math.abs(analyserBuf[i]);
      if (a > maxAbs) maxAbs = a;
    }
    peakDbLast = maxAbs > 0.00001 ? 20 * Math.log10(maxAbs) : -96;
    return Number(peakDbLast.toFixed(1));
  }

  window.__oreumSoundQA = {
    state: function () { return AC ? AC.state : 'uninitialized'; },
    track: function () { return currentTrack || 'none'; },
    master: function () { return masterGain ? Number(masterGain.gain.value.toFixed(3)) : 0; },
    volumes: function () { return { music: _musicVol, sfx: _sfxVol, muted: _muted }; },
    voices: function () { return { music: activeMusicVoices, sfx: activeSfxVoices, total: activeMusicVoices + activeSfxVoices, created: totalNodesCreated }; },
    peakDb: measurePeakDb,
    test: function (name) { OS.ensureAudio(); OS.sfx(name); },
    playBgm: function (name) { OS.ensureAudio(); OS.bgm.play(name, 0.4); },
    stopBgm: function () { OS.bgm.stop(0.2); },
    setStage: function (idx) { OS.bgm.setStage(idx); },
    setBossPhase2: function (b) { OS.bgm.setBossPhase2(b); },
    setMute: function (b) { OS.sound.setMuted(b); }
  };
})();
