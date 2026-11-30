window.Game = window.Game || {};

Game.Sprites = {};
Game.TIME = 0;

Game.loadSprites = function () {
  const names = [
    "warrior",
    "knight",
    "dragon",
    "mage",
    "healer",
    "slime",
    "goblin",
    "wolf",
    "spear",
    "archer",
    "boss",
  ];
  names.forEach(function (name) {
    const img = new Image();
    img.src = "assets/sprites/" + name + ".png?v=2";
    Game.Sprites[name] = img;
  });
};

Game.Render = {
  draw: function (state, canvas, ctx) {
    const T = Game.TILE;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const wantW = Math.round(Game.COLS * T * dpr);
    const wantH = Math.round(Game.ROWS * T * dpr);
    if (canvas.width !== wantW || canvas.height !== wantH) {
      canvas.width = wantW;
      canvas.height = wantH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    Game.TIME += 1;

    const sh = state.shake || 0;
    if (sh > 0.4) {
      ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
      state.shake = sh * 0.86;
    } else {
      state.shake = 0;
    }

    ctx.fillStyle = "#0d0b14";
    ctx.fillRect(0, 0, Game.COLS * T, Game.ROWS * T);
    this.drawTiles(state, ctx, T);
    this.drawOverlays(state, ctx, T);
    this.drawUnits(state, ctx, T);
    this.drawFx(state, ctx, T);
    this.drawCursor(state, ctx, T);
    this.drawPopups(state, ctx, T);
    this.drawPhaseBanner(state, ctx, { width: Game.COLS * T, height: Game.ROWS * T });
  },

  drawFx: function (state, ctx, T) {
    const list = state.hitFx || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i];
      f.t -= 0.055;
      if (f.t <= 0) {
        list.splice(i, 1);
        continue;
      }
      const cx = f.x * T + T / 2;
      const cy = f.y * T + T / 2;
      const p = 1 - f.t;
      if (f.kind === "hit") {
        ctx.save();
        ctx.strokeStyle = "rgba(255,140,130," + f.t.toFixed(3) + ")";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 20 + p * 10, cy - 20);
        ctx.lineTo(cx + 20 - p * 10, cy + 20);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 16, cy - 20);
        ctx.lineTo(cx - 16, cy + 20);
        ctx.strokeStyle = "rgba(255,220,190," + (f.t * 0.7).toFixed(3) + ")";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 8 + p * 28, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,230,200," + (f.t * 0.8).toFixed(3) + ")";
        ctx.stroke();
        ctx.restore();
      } else if (f.kind === "down") {
        ctx.save();
        for (let k = 0; k < 7; k++) {
          const a = k * 0.9;
          ctx.fillStyle = "rgba(255,200,120," + (f.t * 0.8).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * (10 + p * 30), cy + Math.sin(a) * (10 + p * 30), 3.2 * f.t, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (f.kind === "heal") {
        ctx.save();
        for (let k = 0; k < 6; k++) {
          const a = k * 1.25 + p * 2;
          ctx.fillStyle = "rgba(130,255,175," + f.t.toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * (14 + p * 18), cy - p * 24 + Math.sin(a) * 10, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (f.kind === "level") {
        ctx.save();
        ctx.strokeStyle = "rgba(255,227,120," + f.t.toFixed(3) + ")";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 10 + p * 36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  },

  hash: function (x, y) {
    return ((x * 73 + y * 149) >>> 0) % 6;
  },

  drawTiles: function (state, ctx, T) {
    const map = state.map;
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const ch = map.tiles[y][x];
        const t = Game.TERRAIN[ch];
        const px = x * T;
        const py = y * T;
        const h = this.hash(x, y);
        ctx.fillStyle = (x + y) % 2 === 0 ? t.fill : t.fill2;
        ctx.fillRect(px, py, T, T);

        if (ch === "." || ch === "F") {
          ctx.fillStyle = "rgba(255,255,255,0.05)";
          ctx.fillRect(px + ((x * 13) % 30) + 6, py + ((y * 17) % 26) + 8, 10, 2);
          ctx.fillRect(px + ((x * 7) % 26) + 14, py + ((y * 11) % 20) + 30, 8, 2);
          if (h > 3) {
            ctx.fillStyle = "rgba(255,255,255,0.10)";
            ctx.fillRect(px + 12, py + 34, 2, 5);
            ctx.fillRect(px + 16, py + 32, 2, 7);
            ctx.fillRect(px + 20, py + 36, 2, 3);
          }
          if (h === 0) {
            ctx.fillStyle = "rgba(255,242,150,0.55)";
            ctx.fillRect(px + 35, py + 15, 3, 3);
            ctx.fillStyle = "rgba(255,255,255,0.3)";
            ctx.fillRect(px + 34, py + 14, 1, 1);
          }
          if (h === 2) {
            ctx.fillStyle = "rgba(120,200,255,0.35)";
            ctx.fillRect(px + 22, py + 40, 3, 3);
          }
        }
        if (ch === "W") {
          const wig = Math.sin((Game.TIME + x * 8 + y * 5) / 18) * 3;
          ctx.fillStyle = "rgba(190,225,255,0.16)";
          ctx.fillRect(px + 6, py + 16 + wig, T - 12, 2);
          ctx.fillRect(px + 12, py + 34 - wig, T - 22, 2);
          ctx.fillStyle = "rgba(255,255,255,0.12)";
          ctx.fillRect(px + 20, py + 7 + wig, 9, 1);
        }
        if (ch === "F") {
          this.drawTree(ctx, px, py, T);
        }
        if (ch === "M") {
          ctx.fillStyle = "rgba(0,0,0,0.18)";
          ctx.beginPath();
          ctx.moveTo(px + T / 2 + 3, py + 9);
          ctx.lineTo(px + T - 4, py + T - 6);
          ctx.lineTo(px + 14, py + T - 6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#a8957d";
          ctx.beginPath();
          ctx.moveTo(px + T / 2, py + 6);
          ctx.lineTo(px + T - 7, py + T - 8);
          ctx.lineTo(px + 7, py + T - 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#e4dccb";
          ctx.beginPath();
          ctx.moveTo(px + T / 2, py + 6);
          ctx.lineTo(px + T / 2 + 9, py + 19);
          ctx.lineTo(px + T / 2 - 9, py + 19);
          ctx.closePath();
          ctx.fill();
        }
        if (ch === "H") {
          ctx.fillStyle = "#c99a52";
          ctx.fillRect(px + 8, py + 12, T - 16, T - 20);
          ctx.fillStyle = "#8f6e38";
          ctx.fillRect(px + 8, py + 12, T - 16, 5);
          for (let k = 0; k < 3; k++) {
            ctx.fillRect(px + 10 + k * 12, py + 5, 7, 8);
          }
          ctx.fillStyle = "#ffe9a8";
          ctx.fillRect(px + T / 2 - 1, py + 20, 2, 14);
          ctx.fillStyle = "#e04a4a";
          ctx.beginPath();
          ctx.moveTo(px + T / 2 + 1, py + 20);
          ctx.lineTo(px + T / 2 + 12, py + 25);
          ctx.lineTo(px + T / 2 + 1, py + 30);
          ctx.closePath();
          ctx.fill();
        }
        if (ch === "=") {
          ctx.fillStyle = "#6a4e32";
          ctx.fillRect(px, py + 9, T, 4);
          ctx.fillRect(px, py + T - 15, T, 4);
          ctx.fillStyle = "rgba(255,255,255,0.10)";
          for (let k = 0; k < 4; k++) ctx.fillRect(px + 4 + k * 13, py + 14, 2, T - 30);
        }
        if (ch === "R") {
          ctx.fillStyle = "rgba(0,0,0,0.18)";
          ctx.fillRect(px + 10, py + T - 20, 16, 14);
          ctx.fillStyle = "#a3968a";
          ctx.fillRect(px + 12, py + 16, 8, 26);
          ctx.fillStyle = "#8b7d70";
          ctx.fillRect(px + 30, py + 28, 11, 14);
          ctx.fillStyle = "rgba(255,255,255,0.12)";
          ctx.fillRect(px + 12, py + 16, 8, 3);
        }
        if (ch === "C") {
          ctx.fillStyle = "#6d687c";
          ctx.fillRect(px, py + 6, T, T - 6);
          ctx.fillStyle = "#8b86a0";
          for (let k = 0; k < 4; k++) ctx.fillRect(px + 3 + k * 13, py, 8, 8);
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          for (let k = 0; k < 2; k++) ctx.fillRect(px + 8 + k * 24, py + 14, 12, 10);
        }
        if (ch === "#") {
          ctx.fillStyle = "#15121c";
          ctx.fillRect(px, py, T, T);
          ctx.fillStyle = "#3a3448";
          ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
          ctx.fillStyle = "#2b2536";
          for (let by = 0; by < 3; by++) {
            const off = by % 2 ? 9 : 0;
            for (let bx = -1; bx < 3; bx++) {
              ctx.fillRect(px + 3 + bx * 17 + off, py + 3 + by * 17, 13, 12);
            }
          }
        }

        ctx.strokeStyle = "rgba(0,0,0,0.16)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
      }
    }
  },

  drawTree: function (ctx, px, py, T) {
    ctx.fillStyle = "#5a3a22";
    ctx.fillRect(px + T / 2 - 3, py + T - 16, 6, 12);
    ctx.fillStyle = "#1f5a28";
    ctx.beginPath();
    ctx.arc(px + T / 2, py + T / 2 - 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2f7a38";
    ctx.beginPath();
    ctx.arc(px + T / 2 - 4, py + T / 2 - 6, 8, 0, Math.PI * 2);
    ctx.fill();
  },

  tileSet: function (tiles) {
    const s = {};
    tiles.forEach(function (t) {
      s[t.x + "," + t.y] = t;
    });
    return s;
  },

  drawOverlays: function (state, ctx, T) {
    const unit = Game.Battle.unitById(state, state.selectedId);
    if (!unit) return;

    if (state.mode === "move") {
      state.moveTiles.forEach(function (t) {
        ctx.fillStyle = "rgba(70,130,255,0.38)";
        ctx.fillRect(t.x * T, t.y * T, T, T);
        ctx.strokeStyle = "rgba(160,200,255,0.8)";
        ctx.strokeRect(t.x * T + 1, t.y * T + 1, T - 2, T - 2);
      });
      Game.Path.threatenFromMoves(state, unit, state.moveTiles).forEach(function (t) {
        ctx.fillStyle = "rgba(220,50,50,0.32)";
        ctx.fillRect(t.x * T, t.y * T, T, T);
        ctx.strokeStyle = "rgba(255,160,160,0.85)";
        ctx.strokeRect(t.x * T + 1, t.y * T + 1, T - 2, T - 2);
      });
    }

    const from = state.mode === "move" ? state.cursor : unit;
    if (state.mode === "attack" || state.mode === "command") {
      Game.Path.attackTargets(state, unit, unit).forEach(function (t) {
        if (state.mode === "command") return;
        ctx.fillStyle = "rgba(220,50,50,0.42)";
        ctx.fillRect(t.x * T, t.y * T, T, T);
        ctx.strokeStyle = "rgba(255,160,160,0.9)";
        ctx.strokeRect(t.x * T + 1, t.y * T + 1, T - 2, T - 2);
      });
    }
    if (state.mode === "attack") {
      Game.Path.attackTargets(state, unit, unit).forEach(function (t) {
        ctx.fillStyle = "rgba(220,50,50,0.42)";
        ctx.fillRect(t.x * T, t.y * T, T, T);
      });
    }
    if (state.mode === "heal") {
      Game.Path.healTargets(state, unit, unit).forEach(function (t) {
        ctx.fillStyle = "rgba(50,200,110,0.42)";
        ctx.fillRect(t.x * T, t.y * T, T, T);
        ctx.strokeStyle = "rgba(160,255,190,0.9)";
        ctx.strokeRect(t.x * T + 1, t.y * T + 1, T - 2, T - 2);
      });
    }

    // keep from referenced for linters
    void from;
  },

  drawUnits: function (state, ctx, T) {
    const list = state.units.filter(function (u) {
      return u.hp > 0;
    });
    list.sort(function (a, b) {
      return a.y - b.y || (a.fly === b.fly ? a.x - b.x : a.fly ? 1 : -1);
    });
    const self = this;
    list.forEach(function (u) {
      const px = u.x * T;
      const py = u.y * T;
      const fly = !!u.fly;
      const bob = u.acted ? 0 : Math.sin(Game.TIME / (fly ? 9 : 12) + u.x) * (fly ? 3.5 : 1.5);
      const lift = fly ? 16 : 0;
      const img = Game.Sprites[u.sprite];
      const size = fly ? T + 8 : u.cavalry ? T + 2 : T - 4;
      if (fly) {
        ctx.fillStyle = "rgba(0,0,0,0.32)";
        ctx.beginPath();
        ctx.ellipse(px + T / 2, py + T - 7, 15, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (img && img.complete && img.naturalWidth) {
        ctx.drawImage(img, px + (T - size) / 2, py + 1 + bob - 8 - lift, size, size);
      } else {
        self.fallback(ctx, u, px, py + bob - lift, T);
      }
      if (u.acted) {
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.fillRect(px, py, T, T);
      }
      const team = u.team === "player" ? "#4aa3ff" : "#e25b5b";
      ctx.fillStyle = team;
      ctx.fillRect(px + 6, py + T - 7, T - 12, 4);
      const ratio = u.hp / u.maxHp;
      ctx.fillStyle = ratio > 0.4 ? "#4cdb7a" : "#e6c14a";
      if (ratio < 0.25) ctx.fillStyle = "#e85d5d";
      ctx.fillRect(px + 6, py + T - 7, (T - 12) * ratio, 4);
    });
  },

  fallback: function (ctx, u, px, py, T) {
    ctx.fillStyle = u.team === "player" ? "#d7c07a" : "#c45c5c";
    ctx.fillRect(px + 10, py + 14, T - 20, T - 24);
    ctx.beginPath();
    ctx.fillStyle = "#f3d7b0";
    ctx.arc(px + T / 2, py + 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1423";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(u.name[0], px + T / 2, py + T / 2 + 4);
  },

  drawCursor: function (state, ctx, T) {
    const x = state.cursor.x * T;
    const y = state.cursor.y * T;
    const pulse = 1 + Math.sin(Game.TIME / 8) * 0.5;
    ctx.strokeStyle = "#ffe27a";
    ctx.lineWidth = 2 + pulse;
    ctx.strokeRect(x + 3, y + 3, T - 6, T - 6);
  },

  drawPopups: function (state, ctx, T) {
    ctx.font = "bold 14px 'Galmuri11', sans-serif";
    ctx.textAlign = "center";
    state.popups.forEach(function (p) {
      const a = 1 - p.life / 48;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x * T + T / 2, p.y * T + 12 - p.life * 0.6);
      ctx.globalAlpha = 1;
    });
    state.popups = state.popups.filter(function (p) {
      p.life += 1;
      return p.life < 48;
    });
  },

  drawPhaseBanner: function (state, ctx, canvas) {
    if (state.phase !== "enemy") return;
    const pulse = 0.42 + 0.12 * Math.sin(Game.TIME / 6);
    const g = ctx.createLinearGradient(0, 0, canvas.width, 0);
    g.addColorStop(0, "rgba(90,20,24,0)");
    g.addColorStop(0.5, "rgba(120,26,30," + pulse + ")");
    g.addColorStop(1, "rgba(90,20,24,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, canvas.height / 2 - 26, canvas.width, 52);
    ctx.strokeStyle = "rgba(255,120,120,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2 - 26);
    ctx.lineTo(canvas.width, canvas.height / 2 - 26);
    ctx.moveTo(0, canvas.height / 2 + 26);
    ctx.lineTo(canvas.width, canvas.height / 2 + 26);
    ctx.stroke();
    ctx.fillStyle = "#ffd7d7";
    ctx.font = "bold 20px 'Galmuri11', sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "#ff5a5a";
    ctx.shadowBlur = 10;
    ctx.fillText("적 페이즈", canvas.width / 2, canvas.height / 2 + 7);
    ctx.shadowBlur = 0;
  },
};
