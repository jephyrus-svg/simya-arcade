window.Game = window.Game || {};

// 효과음 — 외부 파일 없이 Web Audio로 합성한다.
// 오디오 초기화/재생이 실패해도 게임 진행을 막지 않는다.
Game.Sfx = {
  ctx: null,
  muted: false,

  init: function () {
    try {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
    }
  },

  tone: function (freq, dur, type, vol, slide, delay) {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || "square";
      o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.03);
    } catch (e) {
      /* 오디오 실패는 조작을 막지 않는다 */
    }
  },

  seq: function (list, type, vol, step, dur) {
    const self = this;
    list.forEach(function (f, i) {
      self.tone(f, dur || 0.14, type || "square", vol || 0.06, 0, i * (step || 0.09));
    });
  },

  click: function () { this.tone(420, 0.05, "square", 0.035); },
  select: function () { this.tone(660, 0.06, "square", 0.04); },
  move: function () { this.tone(260, 0.07, "triangle", 0.045); },
  deny: function () { this.tone(150, 0.09, "square", 0.04); },
  attack: function () {
    this.tone(540, 0.08, "sawtooth", 0.06, -280);
    this.tone(180, 0.1, "square", 0.05, 0, 0.04);
  },
  hit: function () { this.tone(110, 0.14, "sawtooth", 0.07, -40); },
  heal: function () { this.seq([523, 659, 784], "sine", 0.05, 0.07, 0.12); },
  levelup: function () { this.seq([523, 659, 784, 1046], "square", 0.055, 0.08); },
  phase: function () { this.tone(300, 0.1, "triangle", 0.045, 110); },
  turn: function () { this.tone(520, 0.08, "triangle", 0.05, -140); },
  victory: function () { this.seq([392, 523, 659, 784, 1046], "square", 0.06, 0.12, 0.18); },
  defeat: function () { this.seq([330, 262, 196, 147], "sawtooth", 0.06, 0.16, 0.26); }
};
