window.Game = window.Game || {};

Game.UI = {
  els: {},

  lastResult: null,

  bind: function () {
    const $ = function (id) {
      return document.getElementById(id);
    };
    this.els = {
      title: $("screen-title"),
      battle: $("screen-battle"),
      alloc: $("screen-alloc"),
      ending: $("screen-ending"),
      modal: $("modal"),
      banner: $("stage-banner"),
      cmd: $("cmd"),
      panel: $("panel"),
      log: $("log"),
      unitBox: $("unit-box"),
      meta: $("meta"),
      allocGrid: $("alloc-grid"),
      allocHint: $("alloc-hint"),
      allocGo: $("alloc-go"),
      mobileCmd: $("mobile-cmd"),
      partyStrip: $("party-strip"),
      diffRow: $("diff-row"),
      diffHint: $("diff-hint"),
    };
  },

  show: function (name) {
    ["title", "battle", "alloc", "ending"].forEach(function (k) {
      Game.UI.els[k].classList.toggle("hidden", k !== name);
    });
  },

  refresh: function (state) {
    this.show(state.screen);
    if (state.screen === "battle") this.battle(state);
    if (state.screen === "alloc") this.alloc(state);
    this.diffButtons(state);
    if (state.result !== this.lastResult) {
      this.lastResult = state.result;
      if (state.result === "defeat") this.defeat();
      else if (state.result === "victory" && state.screen === "battle") this.victory(state);
      else this.els.modal.classList.add("hidden");
    }
    this.mobileBar(state);
  },

  diffButtons: function (state) {
    if (!this.els.diffRow) return;
    const d = Game.getDifficulty(state.diff);
    const btns = this.els.diffRow.querySelectorAll("button[data-diff]");
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("on", btns[i].getAttribute("data-diff") === d.key);
    }
    if (this.els.diffHint) this.els.diffHint.textContent = d.hint;
  },

  mobileBar: function (state) {
    const bar = this.els.mobileCmd;
    if (!bar) return;
    bar.classList.toggle("hidden", state.screen !== "battle");
    const unit = Game.Battle.unitById(state, state.selectedId);
    const atk = unit && state.mode !== "move" ? Game.Path.attackTargets(state, unit, unit).length : 0;
    const heal = unit ? Game.Path.healTargets(state, unit, unit).length : 0;
    const btns = bar.querySelectorAll("button[data-cmd]");
    for (let i = 0; i < btns.length; i++) {
      const k = btns[i].getAttribute("data-cmd");
      let dis = state.busy || state.phase !== "player";
      if (k === "attack") dis = dis || !unit || !atk || state.mode === "move";
      if (k === "heal") dis = dis || !unit || !heal || state.mode === "move";
      if (k === "wait") dis = dis || !unit || state.mode === "move";
      if (k === "cancel") dis = dis || !unit;
      btns[i].disabled = !!dis;
    }
  },

  battle: function (state) {
    const stage = Game.STAGES[state.stageIndex];
    const d = Game.getDifficulty(state.diff);
    this.els.banner.innerHTML =
      "<span>" + this.escape(stage.title) + "</span>" +
      "<span class='chip'>" + (state.stageIndex + 1) + " / " + Game.STAGES.length +
      "장 · " + this.escape(d.label) + " · 턴 " + state.turn + "</span>";
    this.els.meta.innerHTML =
      "<span class='tag'>" + (state.phase === "player" ? "아군 페이즈" : "적 페이즈") + "</span>" +
      "<span class='tag'>아군 " + Game.Battle.living(state, "player").length + "</span>" +
      "<span class='tag'>적 " + Game.Battle.living(state, "enemy").length + "</span>" +
      "<span class='tag'>목표 " + this.escape(stage.name) + "</span>";

    if (this.els.partyStrip) {
      this.els.partyStrip.innerHTML = state.party
        .map(function (p) {
          const ratio = Math.max(0, Math.min(1, p.hp / p.maxHp));
          const cls = "pchip" + (p.hp <= 0 ? " dead" : "") + (p.acted && p.hp > 0 ? " acting" : "");
          return (
            "<div class='" + cls + "'>" +
            "<div class='pname'><span>" + Game.UI.escape(p.name) + "</span><span>" + p.hp + "/" + p.maxHp + "</span></div>" +
            "<div class='pbar'><span style='width:" + Math.round(ratio * 100) + "%'></span></div>" +
            "</div>"
          );
        })
        .join("");
    }

    const focus = Game.Battle.at(state, state.cursor.x, state.cursor.y) || Game.Battle.unitById(state, state.selectedId);
    this.els.unitBox.innerHTML = focus ? this.unitCard(state, focus) : "<p class='muted'>(빈 칸)</p>";
    this.els.log.innerHTML = state.log
      .map(function (line) {
        return "<div>" + Game.UI.escape(line) + "</div>";
      })
      .join("");

    this.commandMenu(state);
  },

  unitCard: function (state, u) {
    const t = Game.Path.terrain(state.map, u.x, u.y);
    const dmgHint =
      state.mode === "attack" && state.selectedId && u.team === "enemy"
        ? "<div class='hint'>예상 데미지 " +
          Game.Battle.damage(state, Game.Battle.unitById(state, state.selectedId), u) +
          "</div>"
        : "";
    return (
      "<div class='card-head'>" +
      "<strong>" +
      this.escape(u.name) +
      "</strong> <span class='job'>" +
      this.escape(u.jobName) +
      "</span></div>" +
      "<div class='hpbar'><span style='width:" +
      (100 * u.hp) / u.maxHp +
      "%'></span></div>" +
      "<div class='statrow'>HP " +
      u.hp +
      "/" +
      u.maxHp +
      (u.team === "player" ? "  ·  Lv " + u.level + "  EXP " + u.exp : "") +
      "</div>" +
      "<div class='statgrid'>" +
      "<span>힘 " +
      u.atk +
      "</span><span>방어 " +
      u.def +
      "</span><span>마법 " +
      u.mag +
      "</span><span>마방 " +
      u.res +
      "</span>" +
      "<span>이동 " +
      u.mov +
      "</span><span>사거리 " +
      u.rng +
      (u.healRng ? " / 치료 " + u.healRng : "") +
      "</span></div>" +
      "<div class='muted'>" +
      (t ? t.name : "") +
      (u.fly ? "  ·  비행" : "") +
      (u.cavalry ? "  ·  기병" : "") +
      (u.magic ? "  ·  마법" : "") +
      (u.vsFlyer ? "  ·  대공" : "") +
      (u.vsCavalry ? "  ·  대기병" : "") +
      (u.acted ? "  ·  행동 마침" : "") +
      "</div>" +
      dmgHint
    );
  },

  cmdSig: "",

  commandMenu: function (state) {
    const cmd = this.els.cmd;
    const unit = Game.Battle.unitById(state, state.selectedId);
    if (state.screen !== "battle" || state.mode !== "command" || !unit) {
      cmd.classList.add("hidden");
      cmd.innerHTML = "";
      this.cmdSig = "";
      return;
    }
    const field = document.getElementById("playfield");
    const fw = field ? field.clientWidth : 624;
    const fh = field ? field.clientHeight : 520;
    cmd.style.left = Math.min(fw - 128, ((unit.x + 1) / Game.COLS) * fw) + "px";
    cmd.style.top = Math.max(8, Math.min(fh - 130, (unit.y / Game.ROWS) * fh - 8)) + "px";
    const atk = Game.Path.attackTargets(state, unit, unit);
    const heal = Game.Path.healTargets(state, unit, unit);
    const sig = unit.id + "|" + atk.length + "|" + heal.length + "|" + unit.x + "," + unit.y;
    if (sig === this.cmdSig) {
      cmd.classList.remove("hidden");
      return;
    }
    this.cmdSig = sig;
    let html = "";
    if (atk.length) html += "<button data-act='attack'>공격</button>";
    if (heal.length) html += "<button data-act='heal'>치료</button>";
    html += "<button data-act='wait'>대기</button>";
    html += "<button data-act='cancel' class='ghost'>취소</button>";
    cmd.innerHTML = html;
    cmd.classList.remove("hidden");
  },

  alloc: function (state) {
    this.els.allocHint.textContent = "남은 포인트 " + state.allocPoints;
    this.els.allocGo.disabled = state.allocPoints !== 0;
    this.els.allocGo.textContent =
      state.stageIndex >= Game.STAGES.length - 1 ? "엔딩" : "다음 스테이지";
    this.els.allocGrid.innerHTML = state.party
      .map(function (p) {
        const on = state.allocTarget === p.id ? " on" : "";
        return (
          "<button class='alloc-card" +
          on +
          "' data-id='" +
          p.id +
          "'>" +
          "<div class='name'>" +
          Game.UI.escape(p.name) +
          " <small>" +
          Game.UI.escape(p.jobName) +
          "</small></div>" +
          "<div>Lv " +
          p.level +
          "  HP " +
          p.maxHp +
          "</div>" +
          "<div>힘 " +
          p.atk +
          "  방어 " +
          p.def +
          "  마법 " +
          p.mag +
          "</div></button>"
        );
      })
      .join("");
  },

  victory: function (state) {
    const last = state.stageIndex >= Game.STAGES.length - 1;
    const alive = Game.Battle.living(state, "player").length;
    const stars = alive >= 5 ? "★★★" : alive >= 3 ? "★★☆" : "★☆☆";
    const d = Game.getDifficulty(state.diff);
    if (Game.Sfx) Game.Sfx.victory();
    this.els.modal.innerHTML =
      "<div class='dialog'>" +
      "<h2>스테이지 클리어</h2>" +
      "<div class='stars'>" + stars + "</div>" +
      "<p>" + this.escape(Game.STAGES[state.stageIndex].title) + " · " + this.escape(d.label) +
      "<br />살아남은 전우 " + alive + "명 · 스탯 포인트 3개를 나눠 찍습니다.</p>" +
      "<button id='to-alloc'>" +
      (last ? "마지막 강화" : "강화하기") +
      "</button></div>";
    this.els.modal.classList.remove("hidden");
  },

  defeat: function () {
    if (Game.Sfx) Game.Sfx.defeat();
    this.els.modal.innerHTML =
      "<div class='dialog'>" +
      "<h2>전멸했다</h2>" +
      "<p>이번 스테이지 시작 능력치로 다시 싸울 수 있다.<br />난이도를 낮추려면 타이틀로 돌아가라.</p>" +
      "<button id='retry'>재도전</button>" +
      "<button id='to-title' class='ghost'>타이틀</button></div>";
    this.els.modal.classList.remove("hidden");
  },

  escape: function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  },
};
