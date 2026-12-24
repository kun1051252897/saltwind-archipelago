// Heads-up display and overlays: the quest card, compass clock, minimap and
// full chart (M), hearts and counters, context prompts, NPC dialogue,
// banners, help and the Lantern Tide victory panel.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, PALETTE, clamp, daylight, formatClock, formatElapsed } from "./config.js";
import { ISLANDS, LANDMARKS, DOCKS, SEA_ROUTE, SEA_ROUTE_WEST, islandOutline } from "./world.js";
import { questAt } from "./quests.js";
import { roundedRect } from "./render.js";

function panel(ctx, x, y, w, h, r = 16) {
  ctx.save();
  ctx.shadowColor = "rgba(2,20,32,0.5)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = "rgba(10,42,58,0.88)";
  roundedRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,200,87,0.75)";
  ctx.lineWidth = 2;
  roundedRect(ctx, x, y, w, h, r);
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      line = word;
      if (lines >= maxLines) return lines;
    } else line = trial;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineHeight); lines++; }
  return lines;
}

function drawStar(ctx, x, y, r, fill = PALETTE.gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = "#8a5a10";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawHeart(ctx, x, y, filled, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = filled ? "#ef476f" : "rgba(255,255,255,0.22)";
  ctx.strokeStyle = filled ? "#ffd6e0" : "rgba(255,255,255,0.4)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-15, -2, -10, -14, 0, -6);
  ctx.bezierCurveTo(10, -14, 15, -2, 0, 10);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// The chart: one drawing routine serves the corner minimap and the full
// M-key map, so the map always matches the world the player is crossing.
export function drawChart(ctx, state, x, y, w, h, full) {
  const sx = (wx) => x + (wx / WORLD_W) * w;
  const sy = (wy) => y + (wy / WORLD_H) * h;
  ctx.save();
  roundedRect(ctx, x, y, w, h, full ? 18 : 14);
  ctx.clip();
  const sea = ctx.createLinearGradient(x, y, x, y + h);
  sea.addColorStop(0, "#0f74a3");
  sea.addColorStop(1, "#084a73");
  ctx.fillStyle = sea;
  ctx.fillRect(x, y, w, h);
  // Sea routes.
  ctx.strokeStyle = "rgba(255,243,214,0.65)";
  ctx.lineWidth = full ? 3 : 2;
  ctx.setLineDash([2, full ? 10 : 6]);
  ctx.lineCap = "round";
  for (const route of [SEA_ROUTE, SEA_ROUTE_WEST]) {
    ctx.beginPath();
    route.forEach(([wx, wy], i) => (i === 0 ? ctx.moveTo(sx(wx), sy(wy)) : ctx.lineTo(sx(wx), sy(wy))));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Islands.
  for (const island of ISLANDS) {
    for (const [scale, fill] of [[1.1, "rgba(94,209,201,0.45)"], [1, "#f2d492"], [0.88, "#57a773"], [0.6, "#79c27e"]]) {
      const pts = islandOutline(island, scale, 26);
      ctx.beginPath();
      pts.forEach(([wx, wy], i) => (i === 0 ? ctx.moveTo(sx(wx), sy(wy)) : ctx.lineTo(sx(wx), sy(wy))));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }
  // Docks and landmarks.
  ctx.fillStyle = "#8a5a33";
  for (const dock of DOCKS) {
    ctx.beginPath(); ctx.arc(sx(dock.x), sy(dock.y), full ? 5 : 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const landmark of LANDMARKS) {
    const lx = sx(landmark.x), ly = sy(landmark.y);
    ctx.fillStyle = "#fff3d6";
    ctx.strokeStyle = "#12303e";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(lx, ly, full ? 6 : 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (full) {
      ctx.font = "700 17px Georgia, serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(8,44,64,0.85)";
      ctx.strokeText(landmark.name, lx, ly - 14);
      ctx.fillStyle = "#fff3d6";
      ctx.fillText(landmark.name, lx, ly - 14);
    }
  }
  // Route from player to objective.
  const p = state.player, o = state.objective;
  if (o && !state.won) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = full ? 4 : 2.6;
    ctx.setLineDash([1, full ? 13 : 8]);
    ctx.lineDashOffset = -state.time * 30;
    ctx.beginPath();
    ctx.moveTo(sx(p.x), sy(p.y));
    ctx.lineTo(sx(o.x), sy(o.y));
    ctx.stroke();
    ctx.setLineDash([]);
    drawStar(ctx, sx(o.x), sy(o.y), full ? 15 : 10);
  }
  // Player arrow.
  ctx.save();
  ctx.translate(sx(p.x), sy(p.y));
  ctx.rotate(p.mode === "boat" ? state.boat.angle : Math.atan2(p.vy, p.vx) || 0);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0b5e63";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(full ? 13 : 9, 0);
  ctx.lineTo(full ? -9 : -7, full ? 8 : 6);
  ctx.lineTo(full ? -4 : -3, 0);
  ctx.lineTo(full ? -9 : -7, full ? -8 : -6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,200,87,0.85)";
  ctx.lineWidth = 2.5;
  roundedRect(ctx, x, y, w, h, full ? 18 : 14);
  ctx.stroke();
}

export class Hud {
  constructor(ctx) { this.ctx = ctx; }

  draw(state) {
    this.drawQuestCard(state);
    this.drawTitleClock(state);
    this.drawMinimap(state);
    this.drawVitals(state);
    this.drawEdgeArrow(state);
    if (state.prompt && !state.dialogue && !state.mapOpen) this.drawPrompt(state);
    this.drawControlsHint(state);
    if (state.banner) this.drawBanner(state);
    if (state.dialogue) this.drawDialogue(state);
    if (state.mapOpen) this.drawFullMap(state);
    if (state.helpOpen) this.drawHelp(state);
    if (state.paused && !state.helpOpen) this.drawPaused(state);
    if (state.won && !state.freeRoam) this.drawVictory(state);
  }

  drawQuestCard(state) {
    const { ctx } = this;
    const quest = questAt(state.stage);
    panel(ctx, 18, 16, 408, 132);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    drawStar(ctx, 44, 44, 13);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 15px Georgia, serif";
    ctx.fillText(state.stage >= 7 ? "FREE ROAM" : `MAIN QUEST ${Math.min(state.stage + 1, 7)} / 7`, 66, 40);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = "900 24px Georgia, serif";
    ctx.fillText(quest.title, 66, 66);
    ctx.font = "600 17.5px Georgia, serif";
    ctx.fillStyle = "#ffe9bd";
    const objective = state.objectiveText || quest.objective;
    wrapText(ctx, objective, 34, 94, 376, 21, 2);
    // Progress pips for gathering steps.
    if (state.progressTotal > 0) {
      for (let i = 0; i < state.progressTotal; i++) {
        ctx.fillStyle = i < state.progress ? PALETTE.gold : "rgba(255,255,255,0.25)";
        ctx.strokeStyle = "rgba(255,220,150,0.8)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(392 - (state.progressTotal - 1 - i) * 22, 40, 7.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }
    if (state.objective) {
      const d = Math.round(Math.hypot(state.objective.x - state.player.x, state.objective.y - state.player.y) / 10);
      ctx.fillStyle = "rgba(255,243,214,0.85)";
      ctx.font = "700 15px Georgia, serif";
      ctx.fillText(`${state.objective.label} · ${d} m`, 34, 136);
    }
  }

  drawTitleClock(state) {
    const { ctx } = this;
    ctx.textAlign = "center";
    ctx.font = "900 21px Georgia, serif";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(6,36,52,0.75)";
    const title = "SALTWIND ARCHIPELAGO";
    ctx.strokeText(title, VIEW_W / 2, 34);
    ctx.fillStyle = "rgba(255,243,214,0.95)";
    ctx.fillText(title, VIEW_W / 2, 34);
    // Day clock with sun / moon.
    const cx = VIEW_W / 2, cy = 66;
    panel(ctx, cx - 102, cy - 20, 204, 40, 20);
    const light = daylight(state.dayT);
    ctx.fillStyle = light > 0.35 ? PALETTE.gold : "#dfe9ff";
    ctx.beginPath(); ctx.arc(cx - 52, cy, 10, 0, Math.PI * 2); ctx.fill();
    if (light <= 0.35) {
      ctx.fillStyle = "rgba(10,42,58,0.95)";
      ctx.beginPath(); ctx.arc(cx - 47, cy - 3, 8.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + state.time * 0.2;
        ctx.beginPath();
        ctx.moveTo(cx - 52 + Math.cos(a) * 14, cy + Math.sin(a) * 14);
        ctx.lineTo(cx - 52 + Math.cos(a) * 19, cy + Math.sin(a) * 19);
        ctx.stroke();
      }
    }
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = "900 19px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(formatClock(state.dayT), cx - 30, cy + 7);
    ctx.font = "700 14px Georgia, serif";
    ctx.fillStyle = "rgba(255,243,214,0.8)";
    ctx.fillText(state.player.mode === "boat" ? "SAILING" : "ASHORE", cx + 28, cy + 6);
  }

  drawMinimap(state) {
    const { ctx } = this;
    const w = 252, h = 158, x = VIEW_W - w - 18, y = 16;
    panel(ctx, x - 8, y - 8, w + 16, h + 38, 16);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 14px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText("SALTWIND CHART", x, y + 4);
    ctx.fillStyle = "rgba(255,243,214,0.75)";
    ctx.font = "700 13px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillText("M — map", x + w, y + 4);
    drawChart(ctx, state, x, y + 14, w, h, false);
    // Compass rose.
    ctx.save();
    ctx.translate(x + w - 20, y + 38);
    ctx.fillStyle = "#fff3d6";
    ctx.font = "900 14px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("N", 0, -12);
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(5, 4); ctx.lineTo(0, 0); ctx.lineTo(-5, 4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  drawVitals(state) {
    const { ctx } = this;
    const p = state.player;
    panel(ctx, 18, VIEW_H - 104, 300, 88);
    for (let i = 0; i < p.maxHealth; i++) {
      drawHeart(ctx, 46 + i * 34, VIEW_H - 76, i < p.health, 1.15);
    }
    // Stamina / sail-wind bar.
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    roundedRect(ctx, 34, VIEW_H - 52, 190, 13, 7);
    ctx.fill();
    const frac = clamp(p.stamina, 0, 1);
    const grad = ctx.createLinearGradient(34, 0, 224, 0);
    grad.addColorStop(0, "#2ec4b6");
    grad.addColorStop(1, "#57b06a");
    ctx.fillStyle = grad;
    if (frac > 0.02) {
      roundedRect(ctx, 34, VIEW_H - 52, 190 * frac, 13, 7);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,243,214,0.85)";
    ctx.font = "700 13px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(p.mode === "boat" ? "WIND" : "STAMINA", 232, VIEW_H - 41);
    // Counters.
    ctx.font = "900 19px Georgia, serif";
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`Shells ${p.shells} / 30`, 34, VIEW_H - 24);
    ctx.fillStyle = "#ffb84d";
    const carried = state.stage <= 2 ? `Shards ${state.shards.filter((s) => s.taken).length} / 3`
      : `Embers ${state.embers.filter((s) => s.taken).length} / 4`;
    ctx.fillText(carried, 196, VIEW_H - 24);
  }

  drawEdgeArrow(state) {
    const { ctx } = this;
    const o = state.objective;
    if (!o || state.won || state.mapOpen) return;
    const cam = state.camera;
    const sx = VIEW_W / 2 + (o.x - cam.x) * cam.zoom;
    const sy = VIEW_H / 2 + (o.y - cam.y) * cam.zoom;
    if (sx > 60 && sx < VIEW_W - 60 && sy > 60 && sy < VIEW_H - 60) return;
    const cx = VIEW_W / 2, cy = VIEW_H / 2;
    const angle = Math.atan2(sy - cy, sx - cx);
    const ex = clamp(sx, 74, VIEW_W - 74);
    const ey = clamp(sy, 150, VIEW_H - 130);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = "#8a5a10";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(-14, 15); ctx.lineTo(-6, 0); ctx.lineTo(-14, -15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    drawStar(ctx, ex, ey - 34, 11);
    ctx.font = "800 14px Georgia, serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(6,36,52,0.8)";
    ctx.strokeText(o.label, ex, ey + 38);
    ctx.fillStyle = "#ffe9bd";
    ctx.fillText(o.label, ex, ey + 38);
  }

  drawPrompt(state) {
    const { ctx } = this;
    ctx.font = "800 19px Georgia, serif";
    const w = ctx.measureText(state.prompt).width + 84;
    const x = VIEW_W / 2 - w / 2, y = VIEW_H - 92;
    panel(ctx, x, y, w, 48, 24);
    ctx.fillStyle = PALETTE.gold;
    roundedRect(ctx, x + 12, y + 9, 34, 30, 8);
    ctx.fill();
    ctx.fillStyle = "#5d3a10";
    ctx.textAlign = "center";
    ctx.font = "900 19px Georgia, serif";
    ctx.fillText("E", x + 29, y + 31);
    ctx.fillStyle = PALETTE.parchment;
    ctx.textAlign = "left";
    ctx.font = "800 19px Georgia, serif";
    ctx.fillText(state.prompt, x + 58, y + 31);
  }

  drawControlsHint(state) {
    const { ctx } = this;
    if (state.dialogue || state.mapOpen) return;
    ctx.font = "700 14.5px Georgia, serif";
    ctx.textAlign = "right";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(6,36,52,0.75)";
    const text = state.player.mode === "boat"
      ? "WASD sail · Shift gust · E land ashore · M map · H help"
      : "WASD walk · Shift sprint · Space dash · E talk / board · M map · H help";
    ctx.strokeText(text, VIEW_W - 20, VIEW_H - 20);
    ctx.fillStyle = "rgba(255,243,214,0.92)";
    ctx.fillText(text, VIEW_W - 20, VIEW_H - 20);
  }

  drawBanner(state) {
    const { ctx } = this;
    const b = state.banner;
    const t = clamp(b.life / b.maxLife, 0, 1);
    const alpha = Math.min(1, (1 - t) * 10, b.life / 0.55);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const w = 640, x = VIEW_W / 2 - w / 2, y = 118;
    panel(ctx, x, y, w, 92, 18);
    drawStar(ctx, x + 48, y + 46, 20);
    drawStar(ctx, x + w - 48, y + 46, 20);
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 16px Georgia, serif";
    ctx.fillText(b.kicker, VIEW_W / 2, y + 30);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = "900 29px Georgia, serif";
    ctx.fillText(b.title, VIEW_W / 2, y + 62);
    ctx.font = "700 16.5px Georgia, serif";
    ctx.fillStyle = "#ffe9bd";
    ctx.fillText(b.sub, VIEW_W / 2, y + 84);
    ctx.restore();
  }

  drawDialogue(state) {
    const { ctx } = this;
    const d = state.dialogue;
    const x = 190, y = VIEW_H - 196, w = VIEW_W - 380, h = 158;
    panel(ctx, x, y, w, h, 20);
    // Portrait medallion with the speaker's initial.
    ctx.save();
    ctx.beginPath(); ctx.arc(x + 72, y + 72, 46, 0, Math.PI * 2); ctx.clip();
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, d.color);
    grad.addColorStop(1, "#12303e");
    ctx.fillStyle = grad;
    ctx.fillRect(x + 20, y + 20, 104, 104);
    ctx.fillStyle = "#f2c49b";
    ctx.beginPath(); ctx.arc(x + 72, y + 66, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d.hat;
    ctx.beginPath(); ctx.ellipse(x + 72, y + 48, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 72, y + 48, 20, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#26313a";
    ctx.beginPath(); ctx.arc(x + 63, y + 66, 3, 0, Math.PI * 2); ctx.arc(x + 81, y + 66, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#b06a45";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 72, y + 74, 9, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 72, y + 72, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 23px Georgia, serif";
    ctx.fillText(d.name, x + 140, y + 44);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = "600 20.5px Georgia, serif";
    const shown = d.text.slice(0, Math.floor(d.chars));
    wrapText(ctx, shown, x + 140, y + 78, w - 176, 27, 3);
    ctx.fillStyle = "rgba(255,233,189,0.9)";
    ctx.font = "800 15px Georgia, serif";
    ctx.textAlign = "right";
    const more = d.index < d.lines.length - 1 ? "E — continue" : "E — close";
    ctx.fillText(more, x + w - 26, y + h - 18);
  }

  drawFullMap(state) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(4,26,40,0.72)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 1020, h = 560, x = VIEW_W / 2 - w / 2, y = 64;
    panel(ctx, x - 14, y - 46, w + 28, h + 96, 22);
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 27px Georgia, serif";
    ctx.fillText("CHART OF THE SALTWIND ARCHIPELAGO", VIEW_W / 2, y - 14);
    drawChart(ctx, state, x, y, w, h, true);
    ctx.font = "700 16.5px Georgia, serif";
    ctx.fillStyle = "#ffe9bd";
    const quest = questAt(state.stage);
    ctx.fillText(`Gold star: ${state.objective ? state.objective.label : quest.title}   ·   White arrow: you   ·   Dotted line: sea route   ·   M / Esc: close`, VIEW_W / 2, y + h + 34);
  }

  drawHelp(state) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(4,26,40,0.66)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 720, h = 500, x = VIEW_W / 2 - w / 2, y = VIEW_H / 2 - h / 2;
    panel(ctx, x, y, w, h, 22);
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 30px Georgia, serif";
    ctx.fillText("How to cross the Saltwind", VIEW_W / 2, y + 52);
    ctx.font = "600 19px Georgia, serif";
    ctx.fillStyle = PALETTE.parchment;
    const rows = [
      ["WASD / Arrows", "Walk, or sail the skiff"],
      ["Mouse hold / click", "Set a marker and steer toward it"],
      ["Mouse wheel", "Zoom the camera"],
      ["Shift", "Sprint ashore · catch a gust at sea"],
      ["Space", "Dash (uses stamina)"],
      ["E", "Talk · board · land ashore · ring · light"],
      ["M", "Full chart of the archipelago"],
      ["P / Esc", "Pause"],
      ["N", "Mute the harbour music"],
      ["R", "Restart the Lantern Tide story"],
    ];
    ctx.textAlign = "left";
    rows.forEach(([key, what], i) => {
      const ry = y + 102 + i * 36;
      ctx.fillStyle = PALETTE.gold;
      ctx.font = "900 18px Georgia, serif";
      ctx.fillText(key, x + 64, ry);
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = "600 18px Georgia, serif";
      ctx.fillText(what, x + 300, ry);
    });
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe9bd";
    ctx.font = "700 16px Georgia, serif";
    ctx.fillText("Follow the gold route and star. Gather shells, mind reefs, jellies and crabs.", VIEW_W / 2, y + h - 28);
  }

  drawPaused(state) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(4,26,40,0.55)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, VIEW_W / 2 - 220, VIEW_H / 2 - 74, 440, 148, 20);
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = "900 36px Georgia, serif";
    ctx.fillText("Paused", VIEW_W / 2, VIEW_H / 2 - 8);
    ctx.font = "700 17px Georgia, serif";
    ctx.fillStyle = "#ffe9bd";
    ctx.fillText("P or Esc to keep sailing · H for help", VIEW_W / 2, VIEW_H / 2 + 32);
  }

  drawVictory(state) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(6,24,48,0.45)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 700, h = 392, x = VIEW_W / 2 - w / 2, y = VIEW_H / 2 - h / 2 + 26;
    panel(ctx, x, y, w, h, 24);
    drawStar(ctx, VIEW_W / 2, y + 58, 30);
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 17px Georgia, serif";
    ctx.fillText("THE GREAT LANTERN BURNS", VIEW_W / 2, y + 112);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = "900 42px Georgia, serif";
    ctx.fillText("The Lantern Tide", VIEW_W / 2, y + 156);
    ctx.font = "600 19px Georgia, serif";
    ctx.fillStyle = "#ffe9bd";
    wrapText(ctx, "Every harbour lamp answers Gullspire's light, and every boat in the archipelago can find its way home. You crossed the Saltwind on foot and by sail.", x + 70, y + 192, w - 140, 26, 3);
    ctx.font = "900 21px Georgia, serif";
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(`Time ${formatElapsed(state.elapsed)}    ·    Shells ${state.player.shells} / 30    ·    Hearts ${state.player.health} / ${state.player.maxHealth}`, VIEW_W / 2, y + 292);
    ctx.font = "800 18px Georgia, serif";
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText("Enter — keep free-roaming the lit archipelago      R — sail the story again", VIEW_W / 2, y + 340);
  }
}
