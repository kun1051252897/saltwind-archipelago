// Rendering the archipelago: animated sea, wobbled island shores, towns,
// landmarks with nameplates, the dotted route to your task, characters,
// the skiff, particles, and the day-night light that falls over it all.
// Everything is canvas vector art drawn from the world data.
import { VIEW_W, VIEW_H, PALETTE, clamp, lerp, daylight, hash2 } from "./config.js";
import {
  ISLANDS, LANDMARKS, DOCKS, SEA_ROUTE, SEA_ROUTE_WEST, HOUSES, STALLS,
  LAMPS, REEFS, islandOutline,
} from "./world.js";

const GRASS_TONES = ["#5cab74", "#4ea36f", "#67b06a"];
const MEADOW_TONES = ["#79c27e", "#6cb877", "#8cc47a"];
const PATHS = [
  [[640, 1260], [800, 1290], [930, 1320]], [[640, 1260], [560, 1150], [465, 1490]],
  [[640, 1260], [700, 1120], [805, 1015]], [[640, 1260], [500, 1130], [375, 1055]],
  [[1600, 1110], [1400, 1160], [1210, 1200]], [[1720, 345], [1730, 470], [1735, 575]],
  [[2560, 500], [2400, 650], [2260, 780]], [[520, 405], [540, 540], [550, 650]],
  [[2680, 1390], [2480, 1430], [2290, 1455]],
];

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function blobPath(ctx, pts) {
  ctx.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const mx = (x + nx) / 2, my = (y + ny) / 2;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.quadraticCurveTo(x, y, mx, my);
  }
  ctx.closePath();
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.outlines = new Map();
    for (const island of ISLANDS) {
      this.outlines.set(island.id, {
        shallow: islandOutline(island, 1.14),
        sand: islandOutline(island, 1.0),
        grass: islandOutline(island, 0.9),
        meadow: islandOutline(island, 0.62),
      });
    }
  }

  draw(state) {
    const { ctx } = this;
    const cam = state.camera;
    const view = {
      x0: cam.x - VIEW_W / 2 / cam.zoom - 80, x1: cam.x + VIEW_W / 2 / cam.zoom + 80,
      y0: cam.y - VIEW_H / 2 / cam.zoom - 80, y1: cam.y + VIEW_H / 2 / cam.zoom + 80,
    };
    ctx.save();
    ctx.translate(VIEW_W / 2, VIEW_H / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    this.drawSea(state, view);
    this.drawSeaRoutes(state);
    for (const island of ISLANDS) this.drawIsland(state, island, view);
    this.drawPaths();
    this.drawDocks(state);
    this.drawReefs(state, view);
    this.drawRouteToObjective(state);
    this.drawPickups(state, view);
    this.drawDecor(state, view);
    this.drawTown(state, view);
    for (const landmark of LANDMARKS) this.drawLandmark(state, landmark);
    this.drawCreatures(state, view);
    this.drawPeople(state);
    this.drawParticles(state);
    this.drawBeacon(state);
    this.drawLabels(state, view);
    ctx.restore();
    this.drawLight(state);
  }

  drawSea(state, view) {
    const { ctx } = this;
    const light = daylight(state.dayT);
    const grad = ctx.createLinearGradient(0, view.y0, 0, view.y1);
    grad.addColorStop(0, light > 0.45 ? "#1283ad" : "#0a4d75");
    grad.addColorStop(1, light > 0.45 ? "#0a5d8c" : "#063a5e");
    ctx.fillStyle = grad;
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    // Animated wave strokes on a jittered grid.
    ctx.strokeStyle = "rgba(210,245,255,0.35)";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    const step = 76;
    const gx0 = Math.floor(view.x0 / step), gx1 = Math.ceil(view.x1 / step);
    const gy0 = Math.floor(view.y0 / step), gy1 = Math.ceil(view.y1 / step);
    ctx.beginPath();
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const h = hash2(gx, gy);
        if (h < 0.2) continue;
        const x = gx * step + h * 60 + Math.sin(state.time * 0.7 + h * 9) * 7;
        const y = gy * step + hash2(gy, gx) * 60;
        const w = 16 + h * 22;
        ctx.moveTo(x - w / 2, y);
        ctx.quadraticCurveTo(x, y - 5, x + w / 2, y);
      }
    }
    ctx.stroke();
    // Sun glitter.
    ctx.fillStyle = `rgba(255,240,190,${0.25 * light})`;
    for (let i = 0; i < 46; i++) {
      const gx = gx0 + Math.floor(hash2(i, 77) * Math.max(1, gx1 - gx0));
      const gy = gy0 + Math.floor(hash2(31, i) * Math.max(1, gy1 - gy0));
      const tw = 0.5 + 0.5 * Math.sin(state.time * 2.4 + i * 1.7);
      ctx.globalAlpha = tw * 0.8;
      ctx.fillRect(gx * step + hash2(i, 5) * 80, gy * step + hash2(9, i) * 80, 14, 2.6);
    }
    ctx.globalAlpha = 1;
  }

  drawSeaRoutes(state) {
    const { ctx } = this;
    for (const route of [SEA_ROUTE, SEA_ROUTE_WEST]) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,243,214,0.55)";
      ctx.lineWidth = 4;
      ctx.setLineDash([3, 17]);
      ctx.lineCap = "round";
      ctx.lineDashOffset = -state.time * 26;
      ctx.beginPath();
      route.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.restore();
    }
  }

  drawIsland(state, island, view) {
    if (island.x + island.rx < view.x0 || island.x - island.rx > view.x1 ||
        island.y + island.ry < view.y0 || island.y - island.ry > view.y1) return;
    const { ctx } = this;
    const o = this.outlines.get(island.id);
    blobPath(ctx, o.shallow);
    ctx.fillStyle = "rgba(94,209,201,0.4)";
    ctx.fill();
    ctx.save();
    ctx.translate(10, 16);
    blobPath(ctx, o.sand);
    ctx.fillStyle = "rgba(4,40,60,0.35)";
    ctx.fill();
    ctx.restore();
    blobPath(ctx, o.sand);
    const sand = ctx.createLinearGradient(island.x, island.y - island.ry, island.x, island.y + island.ry);
    sand.addColorStop(0, "#f7e0a3");
    sand.addColorStop(1, "#eac37c");
    ctx.fillStyle = sand;
    ctx.fill();
    blobPath(ctx, o.grass);
    const grass = ctx.createLinearGradient(island.x, island.y - island.ry, island.x, island.y + island.ry);
    grass.addColorStop(0, GRASS_TONES[island.tone]);
    grass.addColorStop(1, "#2f7d5b");
    ctx.fillStyle = grass;
    ctx.fill();
    blobPath(ctx, o.meadow);
    ctx.fillStyle = MEADOW_TONES[island.tone] + "cc";
    ctx.fill();
    // Foam lapping the shore.
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.25 * Math.sin(state.time * 1.6 + island.seed)})`;
    ctx.lineWidth = 3.5;
    blobPath(ctx, o.sand);
    ctx.stroke();
    ctx.restore();
  }

  drawPaths() {
    const { ctx } = this;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const path of PATHS) {
      ctx.strokeStyle = "rgba(222,192,138,0.95)";
      ctx.lineWidth = 30;
      ctx.beginPath();
      path.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.strokeStyle = "rgba(190,152,96,0.8)";
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 26]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawDocks(state) {
    const { ctx } = this;
    for (const dock of DOCKS) {
      const dx = dock.x - dock.landX, dy = dock.y - dock.landY;
      const len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len;
      ctx.save();
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 26;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(dock.landX, dock.landY);
      ctx.lineTo(dock.x + ux * 34, dock.y + uy * 34);
      ctx.stroke();
      ctx.strokeStyle = "#a9743f";
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(dock.landX, dock.landY);
      ctx.lineTo(dock.x + ux * 34, dock.y + uy * 34);
      ctx.stroke();
      ctx.strokeStyle = "rgba(70,42,18,0.65)";
      ctx.lineWidth = 3;
      for (let t = 0.08; t < 1.15; t += 0.14) {
        const px = lerp(dock.landX, dock.x, t), py = lerp(dock.landY, dock.y, t);
        ctx.beginPath();
        ctx.moveTo(px - uy * 11, py + ux * 11);
        ctx.lineTo(px + uy * 11, py - ux * 11);
        ctx.stroke();
      }
      // Mooring posts with bobbing floats.
      for (const side of [-1, 1]) {
        const px = dock.x + ux * 26 - uy * 20 * side;
        const py = dock.y + uy * 26 + ux * 20 * side + Math.sin(state.time * 2 + side) * 2;
        ctx.fillStyle = PALETTE.woodDark;
        ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath(); ctx.arc(px, py - 5, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  drawReefs(state, view) {
    const { ctx } = this;
    for (const reef of REEFS) {
      if (reef.x < view.x0 || reef.x > view.x1 || reef.y < view.y0 || reef.y > view.y1) continue;
      ctx.save();
      ctx.translate(reef.x, reef.y);
      ctx.strokeStyle = `rgba(255,255,255,${0.45 + 0.2 * Math.sin(state.time * 2 + reef.x)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 6, reef.r + 14, (reef.r + 14) * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (const [ox, oy, s, c] of [[-14, 4, 1, "#5b7a86"], [12, 8, 0.8, "#486a76"], [0, -8, 1.15, "#6d8b95"]]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(ox - reef.r * 0.55 * s, oy + 12 * s);
        ctx.lineTo(ox - reef.r * 0.2 * s, oy - reef.r * 0.75 * s);
        ctx.lineTo(ox + reef.r * 0.28 * s, oy - reef.r * 0.45 * s);
        ctx.lineTo(ox + reef.r * 0.55 * s, oy + 12 * s);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath();
        ctx.moveTo(ox - reef.r * 0.2 * s, oy - reef.r * 0.75 * s);
        ctx.lineTo(ox + reef.r * 0.05 * s, oy - reef.r * 0.2 * s);
        ctx.lineTo(ox - reef.r * 0.3 * s, oy + 2 * s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // The gold dotted route from the player to the current task: the single
  // most important readability cue in the game.
  drawRouteToObjective(state) {
    const { ctx } = this;
    const p = state.player;
    const o = state.objective;
    if (!o || state.won) return;
    const mx = (p.x + o.x) / 2, my = (p.y + o.y) / 2 - Math.min(150, Math.hypot(o.x - p.x, o.y - p.y) * 0.14);
    ctx.save();
    ctx.strokeStyle = "rgba(90,52,10,0.55)";
    ctx.lineWidth = 9;
    ctx.setLineDash([1, 24]);
    ctx.lineCap = "round";
    ctx.lineDashOffset = -state.time * 60;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(mx, my, o.x, o.y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
    if (state.waypoint) {
      const w = state.waypoint;
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 14 + Math.sin(state.time * 5) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(w.x, w.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  drawPickups(state, view) {
    const { ctx } = this;
    for (const shell of state.shells) {
      if (shell.taken || shell.x < view.x0 || shell.x > view.x1 || shell.y < view.y0 || shell.y > view.y1) continue;
      const bob = Math.sin(state.time * 2.2 + shell.seed * 7) * 2.5;
      ctx.save();
      ctx.translate(shell.x, shell.y + bob);
      ctx.fillStyle = "rgba(60,40,10,0.3)";
      ctx.beginPath(); ctx.ellipse(0, 9 - bob, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = "#b97e14";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.bezierCurveTo(-16, 2, -13, -13, 0, -15);
      ctx.bezierCurveTo(13, -13, 16, 2, 0, 10);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(146,92,10,0.8)";
      for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) {
        ctx.beginPath();
        ctx.moveTo(0, 9);
        ctx.lineTo(Math.sin(a) * 13, -Math.cos(a) * 13);
        ctx.stroke();
      }
      ctx.restore();
    }
    const drawCrystal = (spot, color, glow) => {
      const bob = Math.sin(state.time * 2.6 + spot.x * 0.01) * 5;
      ctx.save();
      ctx.translate(spot.x, spot.y + bob);
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
      halo.addColorStop(0, glow);
      halo.addColorStop(1, "rgba(255,200,80,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -30); ctx.lineTo(15, -6); ctx.lineTo(8, 24); ctx.lineTo(-8, 24); ctx.lineTo(-15, -6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.moveTo(0, -30); ctx.lineTo(7, -6); ctx.lineTo(0, 16); ctx.lineTo(-7, -6);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    if (state.stage === 1) for (const s of state.shards) if (!s.taken) drawCrystal(s, "#ffb84d", "rgba(255,190,80,0.55)");
    if (state.stage === 5) for (const s of state.embers) if (!s.taken) drawCrystal(s, "#ff7a3c", "rgba(255,130,60,0.6)");
    for (const heart of state.hearts) {
      if (heart.taken) continue;
      const bob = Math.sin(state.time * 3 + heart.x) * 3;
      ctx.save();
      ctx.translate(heart.x, heart.y + bob);
      ctx.fillStyle = "#ef476f";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.bezierCurveTo(-20, -2, -13, -18, 0, -8);
      ctx.bezierCurveTo(13, -18, 20, -2, 0, 14);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  drawDecor(state, view) {
    const { ctx } = this;
    for (const d of state.decor) {
      if (d.x < view.x0 || d.x > view.x1 || d.y < view.y0 || d.y > view.y1) continue;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.s, d.s);
      if (d.kind === "flowers") {
        const colors = ["#ff8fab", "#ffd166", "#ffffff", "#c77dff"];
        for (let i = 0; i < 7; i++) {
          ctx.fillStyle = colors[(i + Math.floor(d.seed)) % colors.length];
          ctx.beginPath();
          ctx.arc(Math.sin(d.seed * 9 + i * 2.4) * 16, Math.cos(d.seed * 7 + i * 1.9) * 10, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.kind === "tuft") {
        ctx.strokeStyle = "#2f7d5b";
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 5, 4);
          ctx.quadraticCurveTo(i * 7, -8, i * 9 + Math.sin(state.time * 1.8 + d.seed) * 2, -15);
          ctx.stroke();
        }
      } else if (d.kind === "rock") {
        ctx.fillStyle = "rgba(40,60,50,0.3)";
        ctx.beginPath(); ctx.ellipse(3, 8, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#8a9a94";
        ctx.beginPath();
        ctx.moveTo(-19, 8); ctx.lineTo(-10, -13); ctx.lineTo(6, -18); ctx.lineTo(19, 4); ctx.lineTo(12, 9);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath();
        ctx.moveTo(-10, -13); ctx.lineTo(6, -18); ctx.lineTo(2, -2); ctx.lineTo(-8, 0);
        ctx.closePath(); ctx.fill();
      } else if (d.kind === "palm") {
        ctx.fillStyle = "rgba(40,60,50,0.3)";
        ctx.beginPath(); ctx.ellipse(8, 6, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#8a5a33";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.quadraticCurveTo(7, -22, 16, -42);
        ctx.stroke();
        ctx.strokeStyle = "#2e9e62";
        ctx.lineWidth = 5;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + d.seed;
          const sway = Math.sin(state.time * 1.4 + d.seed + i) * 3;
          ctx.beginPath();
          ctx.moveTo(16, -42);
          ctx.quadraticCurveTo(16 + Math.cos(a) * 24, -52 + Math.sin(a) * 10,
            16 + Math.cos(a) * 40, -38 + Math.sin(a) * 16 + sway);
          ctx.stroke();
        }
        ctx.fillStyle = "#6d4c2f";
        ctx.beginPath(); ctx.arc(12, -38, 5, 0, Math.PI * 2); ctx.arc(20, -37, 5, 0, Math.PI * 2); ctx.fill();
      } else { // tree
        ctx.fillStyle = "rgba(30,70,45,0.35)";
        ctx.beginPath(); ctx.ellipse(7, 7, 27, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#6d4c2f";
        ctx.fillRect(-4, -16, 8, 22);
        const greens = ["#2f8f5b", "#3aa564", "#57b06a"];
        const blobs = [[0, -38, 27], [-20, -24, 19], [20, -25, 20], [0, -18, 21]];
        blobs.forEach(([bx, by, r], i) => {
          ctx.fillStyle = greens[(i + Math.floor(d.seed)) % greens.length];
          ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = "rgba(255,255,220,0.28)";
        ctx.beginPath(); ctx.arc(-9, -46, 13, 0, Math.PI * 2); ctx.fill();
        if (d.seed > 7.5) {
          ctx.fillStyle = "#ffb84d";
          for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(Math.sin(d.seed * 13 + i * 2.1) * 20, -32 + Math.cos(d.seed * 11 + i * 1.7) * 15, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }
  }

  drawHouse(house, state) {
    const { ctx } = this;
    const { x, y, w, h } = house;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(50,60,40,0.32)";
    ctx.beginPath(); ctx.ellipse(8, h / 2 + 8, w * 0.58, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = house.wall;
    ctx.strokeStyle = "rgba(93,58,30,0.55)";
    ctx.lineWidth = 2.5;
    roundedRect(ctx, -w / 2, -h / 2 + 12, w, h, 6);
    ctx.fill(); ctx.stroke();
    // Roof with a lit ridge and shaded slope.
    ctx.fillStyle = house.roof;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 12, -h / 2 + 18);
    ctx.lineTo(0, -h / 2 - 30);
    ctx.lineTo(w / 2 + 12, -h / 2 + 18);
    ctx.lineTo(w / 2 - 4, -h / 2 + 30);
    ctx.lineTo(-w / 2 + 4, -h / 2 + 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(70,30,20,0.45)";
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-w / 2 - 8, -h / 2 + 16); ctx.lineTo(0, -h / 2 - 27); ctx.stroke();
    // Door and glowing windows.
    ctx.fillStyle = PALETTE.woodDark;
    roundedRect(ctx, -10, h / 2 - 30, 20, 32, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(6, h / 2 - 14, 2.6, 0, Math.PI * 2); ctx.fill();
    const lit = daylight(state.dayT) < 0.6;
    for (const wx of [-w / 2 + 14, w / 2 - 30]) {
      ctx.fillStyle = lit ? "#ffd97a" : "#bfe6ef";
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 2;
      roundedRect(ctx, wx, -2, 16, 18, 3);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx + 8, -2); ctx.lineTo(wx + 8, 16);
      ctx.moveTo(wx, 7); ctx.lineTo(wx + 16, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTown(state, view) {
    const { ctx } = this;
    for (const house of HOUSES) {
      if (house.x < view.x0 - 80 || house.x > view.x1 + 80 || house.y < view.y0 - 80 || house.y > view.y1 + 80) continue;
      this.drawHouse(house, state);
    }
    for (const stall of STALLS) {
      if (stall.x < view.x0 || stall.x > view.x1 || stall.y < view.y0 || stall.y > view.y1) continue;
      ctx.save();
      ctx.translate(stall.x, stall.y);
      ctx.fillStyle = "rgba(50,60,40,0.3)";
      ctx.beginPath(); ctx.ellipse(5, 26, 46, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#a9743f";
      ctx.fillRect(-38, 2, 76, 24);
      ctx.fillStyle = "#8a5a33";
      ctx.fillRect(-38, 2, 76, 7);
      // Goods: fruit, cloth and jars.
      const goods = ["#ff8c42", "#ef476f", "#ffd166", "#57b06a", "#6c5ce7"];
      goods.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(-28 + i * 14, -2, 7, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-40, 24); ctx.lineTo(-40, -26);
      ctx.moveTo(40, 24); ctx.lineTo(40, -26);
      ctx.stroke();
      // Striped awning.
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#fff8e7" : stall.color;
        ctx.beginPath();
        ctx.moveTo(-48 + i * 16, -22);
        ctx.lineTo(-32 + i * 16, -22);
        ctx.lineTo(-26 + i * 16, -44);
        ctx.lineTo(-42 + i * 16, -44);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // Lamp posts.
    for (const [x, y] of LAMPS) {
      if (x < view.x0 || x > view.x1 || y < view.y0 || y > view.y1) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = "#33424e";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -30); ctx.stroke();
      const glow = daylight(state.dayT) < 0.65;
      if (glow) {
        const halo = ctx.createRadialGradient(0, -36, 2, 0, -36, 58);
        halo.addColorStop(0, "rgba(255,205,110,0.75)");
        halo.addColorStop(1, "rgba(255,205,110,0)");
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, -36, 58, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = glow ? "#ffe29a" : "#e9f4f6";
      ctx.strokeStyle = "#33424e";
      ctx.lineWidth = 2.5;
      roundedRect(ctx, -8, -46, 16, 20, 5);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  drawLandmark(state, landmark) {
    const { ctx } = this;
    const { x, y, kind } = landmark;
    ctx.save();
    ctx.translate(x, y);
    if (kind === "lighthouse") {
      ctx.fillStyle = "rgba(40,60,70,0.35)";
      ctx.beginPath(); ctx.ellipse(16, 78, 74, 20, 0, 0, Math.PI * 2); ctx.fill();
      // Rotating beam at dusk, night, or once lit for the festival.
      const beamOn = daylight(state.dayT) < 0.62 || state.lanternLit;
      if (beamOn) {
        const a = state.time * 0.45;
        for (const dir of [0, Math.PI]) {
          const grad = ctx.createLinearGradient(0, -118, Math.cos(a + dir) * 620, -118 + Math.sin(a + dir) * 620);
          grad.addColorStop(0, "rgba(255,226,150,0.5)");
          grad.addColorStop(1, "rgba(255,226,150,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, -118);
          ctx.lineTo(Math.cos(a + dir - 0.09) * 620, -118 + Math.sin(a + dir - 0.09) * 620);
          ctx.lineTo(Math.cos(a + dir + 0.09) * 620, -118 + Math.sin(a + dir + 0.09) * 620);
          ctx.closePath(); ctx.fill();
        }
      }
      // Striped tower.
      for (let i = 0; i < 5; i++) {
        const ty = 74 - i * 38;
        const wTop = 34 - i * 3.4, wBot = 38 - i * 3.4;
        ctx.fillStyle = i % 2 ? "#fff8e7" : "#d64541";
        ctx.beginPath();
        ctx.moveTo(-wBot, ty); ctx.lineTo(-wTop, ty - 38);
        ctx.lineTo(wTop, ty - 38); ctx.lineTo(wBot, ty);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(90,40,30,0.35)";
        ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.fillStyle = "#33424e";
      ctx.fillRect(-30, -126, 60, 12);
      const lampGlow = ctx.createRadialGradient(0, -140, 3, 0, -140, state.lanternLit ? 120 : 62);
      lampGlow.addColorStop(0, state.lanternLit ? "rgba(255,230,160,0.95)" : "rgba(255,226,150,0.55)");
      lampGlow.addColorStop(1, "rgba(255,226,150,0)");
      ctx.fillStyle = lampGlow;
      ctx.beginPath(); ctx.arc(0, -140, state.lanternLit ? 120 : 62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe9a8";
      ctx.strokeStyle = "#33424e";
      ctx.lineWidth = 3;
      roundedRect(ctx, -19, -158, 38, 34, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d64541";
      ctx.beginPath();
      ctx.moveTo(-28, -158); ctx.lineTo(0, -192); ctx.lineTo(28, -158);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.woodDark;
      roundedRect(ctx, -11, 38, 22, 36, 9); ctx.fill();
    } else if (kind === "temple") {
      ctx.fillStyle = "rgba(40,60,70,0.32)";
      ctx.beginPath(); ctx.ellipse(14, 92, 150, 30, 0, 0, Math.PI * 2); ctx.fill();
      // Stepped marble platform.
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ["#d9e6e2", "#c8dcd6", "#b7d0c9"][i];
        roundedRect(ctx, -128 + i * 16, 58 - i * 16, 256 - i * 32, 34, 8);
        ctx.fill();
      }
      // Pillars and entablature.
      for (let i = -3; i <= 3; i++) {
        const px = i * 34;
        ctx.fillStyle = "#f4efe2";
        ctx.strokeStyle = "rgba(90,110,105,0.5)";
        ctx.lineWidth = 2;
        roundedRect(ctx, px - 9, -62, 18, 96, 5);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#15917b";
        ctx.fillRect(px - 12, -70, 24, 10);
        ctx.fillRect(px - 12, 26, 24, 9);
      }
      ctx.fillStyle = "#efe7d2";
      roundedRect(ctx, -132, -88, 264, 24, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(90,110,105,0.5)";
      ctx.stroke();
      // Teal dome with the Tide Bell beneath its arch.
      const dome = ctx.createLinearGradient(0, -190, 0, -84);
      dome.addColorStop(0, "#2ec4b6");
      dome.addColorStop(1, "#0b7a78");
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.moveTo(-96, -86);
      ctx.bezierCurveTo(-92, -168, -40, -196, 0, -196);
      ctx.bezierCurveTo(40, -196, 92, -168, 96, -86);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.4)";
      ctx.lineWidth = 3;
      for (const fx of [-58, -28, 0, 28, 58]) {
        ctx.beginPath();
        ctx.moveTo(fx, -88);
        ctx.quadraticCurveTo(fx * 0.72, -150, fx * 0.25, -190);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(0, -204, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -215); ctx.lineTo(0, -232); ctx.stroke();
      const swing = Math.sin(state.time * 2.2) * (state.bellSwing > 0 ? 0.5 : 0.07);
      ctx.save();
      ctx.translate(0, -60);
      ctx.rotate(swing);
      ctx.fillStyle = "#e8a93d";
      ctx.strokeStyle = "#9a6a14";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-24, 34);
      ctx.bezierCurveTo(-20, 2, -12, -16, 0, -16);
      ctx.bezierCurveTo(12, -16, 20, 2, 24, 34);
      ctx.lineTo(28, 44); ctx.lineTo(-28, 44);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#9a6a14";
      ctx.beginPath(); ctx.arc(0, 50, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (kind === "windmill") {
      ctx.fillStyle = "rgba(40,60,50,0.32)";
      ctx.beginPath(); ctx.ellipse(14, 76, 82, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f7ead0";
      ctx.strokeStyle = "rgba(120,90,50,0.5)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-46, 74); ctx.lineTo(-30, -72); ctx.lineTo(30, -72); ctx.lineTo(46, 74);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#c75146";
      ctx.beginPath();
      ctx.moveTo(-44, -70); ctx.lineTo(0, -118); ctx.lineTo(44, -70);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.woodDark;
      roundedRect(ctx, -12, 34, 24, 40, 10); ctx.fill();
      ctx.fillStyle = "#bfe6ef";
      roundedRect(ctx, -10, -34, 20, 24, 4); ctx.fill();
      // Rotating sails.
      ctx.save();
      ctx.translate(0, -66);
      ctx.rotate(state.time * 0.55);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.strokeStyle = PALETTE.woodDark;
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -104); ctx.stroke();
        ctx.fillStyle = "rgba(255,248,231,0.95)";
        ctx.strokeStyle = "rgba(120,90,50,0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(4, -100); ctx.lineTo(34, -88); ctx.lineTo(30, -34); ctx.lineTo(4, -30);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Wind chimes post beside the shrine.
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(74, 60); ctx.lineTo(74, -6); ctx.moveTo(48, -6); ctx.lineTo(100, -6); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const cx = 56 + i * 9;
        const sway = Math.sin(state.time * 2.4 + i * 1.3) * 3;
        ctx.strokeStyle = "#8a6a3a";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, -6); ctx.lineTo(cx + sway, 16 + i * 3); ctx.stroke();
        ctx.fillStyle = ["#ffc857", "#2ec4b6", "#ef6f6c", "#b8e6e0", "#ffc857"][i];
        roundedRect(ctx, cx + sway - 3.5, 16 + i * 3, 7, 20, 3);
        ctx.fill();
      }
    } else if (kind === "market") {
      // Plaza ring and fountain.
      ctx.fillStyle = "rgba(222,192,138,0.9)";
      ctx.beginPath(); ctx.ellipse(0, 26, 132, 74, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(170,128,74,0.8)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 26, 112, 60, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#7fc8d8";
      ctx.strokeStyle = "#d9e6e2";
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(0, 22, 52, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d9e6e2";
      ctx.fillRect(-6, -26, 12, 44);
      ctx.beginPath(); ctx.ellipse(0, -28, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(220,250,255,0.9)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let i = -2; i <= 2; i++) {
        const drop = (state.time * 46 + i * 17) % 30;
        ctx.beginPath();
        ctx.moveTo(i * 9, -44);
        ctx.quadraticCurveTo(i * 15, -58, i * 19, -44 + drop);
        ctx.stroke();
      }
      // Bunting across the plaza.
      for (const [x0, y0, x1, y1] of [[-150, -70, 150, -86], [-140, 60, 145, 44]]) {
        ctx.strokeStyle = "rgba(70,50,30,0.6)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(0, Math.max(y0, y1) + 42, x1, y1);
        ctx.stroke();
        const colors = ["#ef6f6c", "#ffc857", "#15917b", "#6c5ce7", "#ff8c42"];
        for (let i = 1; i < 12; i++) {
          const t = i / 12;
          const bx = lerp(x0, x1, t);
          const by = lerp(y0, y1, t) + Math.sin(t * Math.PI) * 34;
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.moveTo(bx - 8, by); ctx.lineTo(bx + 8, by); ctx.lineTo(bx, by + 17);
          ctx.closePath(); ctx.fill();
        }
      }
    } else if (kind === "port") {
      // Plaza, crates, barrels and the harbour crane.
      ctx.fillStyle = "rgba(222,192,138,0.85)";
      ctx.beginPath(); ctx.ellipse(10, 30, 150, 80, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(170,128,74,0.75)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(10, 30, 128, 64, 0, 0, Math.PI * 2); ctx.stroke();
      for (const [cx, cy, s] of [[150, 62, 1], [182, 78, 0.8], [158, 30, 0.7], [-120, 74, 0.9]]) {
        ctx.fillStyle = "#b07f45";
        ctx.strokeStyle = PALETTE.woodDark;
        ctx.lineWidth = 2.5;
        ctx.fillRect(cx - 17 * s, cy - 17 * s, 34 * s, 34 * s);
        ctx.strokeRect(cx - 17 * s, cy - 17 * s, 34 * s, 34 * s);
        ctx.beginPath();
        ctx.moveTo(cx - 17 * s, cy - 17 * s); ctx.lineTo(cx + 17 * s, cy + 17 * s);
        ctx.moveTo(cx + 17 * s, cy - 17 * s); ctx.lineTo(cx - 17 * s, cy + 17 * s);
        ctx.stroke();
      }
      for (const [cx, cy] of [[196, 44], [-88, 92], [120, 96]]) {
        ctx.fillStyle = "#8a5a33";
        ctx.beginPath(); ctx.ellipse(cx, cy, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#5d3a1e";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(cx, cy - 6, 15, 6, 0, 0, Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(cx, cy + 7, 15, 6, 0, 0, Math.PI); ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(238, 96); ctx.lineTo(238, -72); ctx.lineTo(330, -40);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(316, -44); ctx.lineTo(316, 6 + Math.sin(state.time * 1.2) * 4); ctx.stroke();
      ctx.fillStyle = "#b07f45";
      ctx.fillRect(298, 6 + Math.sin(state.time * 1.2) * 4, 36, 30);
    } else if (kind === "fort") {
      ctx.fillStyle = "rgba(222,192,138,0.8)";
      ctx.beginPath(); ctx.ellipse(0, 44, 138, 72, 0, 0, Math.PI * 2); ctx.fill();
      for (const tx of [-118, 118]) {
        ctx.fillStyle = "#cfc4ae";
        ctx.strokeStyle = "rgba(100,90,70,0.6)";
        ctx.lineWidth = 2.5;
        roundedRect(ctx, tx - 30, -78, 60, 132, 8);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#b8ab90";
        for (let i = -1; i <= 1; i++) ctx.fillRect(tx + i * 20 - 8, -96, 16, 20);
        ctx.fillStyle = "#38618c";
        ctx.beginPath();
        ctx.moveTo(tx - 34, -94); ctx.lineTo(tx, -136); ctx.lineTo(tx + 34, -94);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#33424e";
        roundedRect(ctx, tx - 8, -52, 16, 26, 7); ctx.fill();
        // Festival banner.
        ctx.fillStyle = tx < 0 ? "#ef6f6c" : "#15917b";
        ctx.beginPath();
        ctx.moveTo(tx - 13, -14); ctx.lineTo(tx + 13, -14);
        ctx.lineTo(tx + 13, 34); ctx.lineTo(tx, 22); ctx.lineTo(tx - 13, 34);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath(); ctx.arc(tx, 2, 7, 0, Math.PI * 2); ctx.fill();
      }
      // Maypole with ribbons.
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(0, -92); ctx.stroke();
      const colors = ["#ef6f6c", "#ffc857", "#15917b", "#6c5ce7", "#ff8c42", "#2ec4b6"];
      colors.forEach((c, i) => {
        const a = (i / colors.length) * Math.PI * 2 + state.time * 0.25;
        ctx.strokeStyle = c;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -88);
        ctx.quadraticCurveTo(Math.cos(a) * 42, -46, Math.cos(a) * 66, 18);
        ctx.stroke();
      });
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(0, -98, 9, 0, Math.PI * 2); ctx.fill();
    } else if (kind === "atoll" || kind === "shoal") {
      // A ring of standing lanterns on the little isles.
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        const lx = Math.cos(a) * 58, ly = Math.sin(a) * 36 + 18;
        ctx.strokeStyle = "#33424e";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(lx, ly + 14); ctx.lineTo(lx, ly - 22); ctx.stroke();
        const lit = daylight(state.dayT) < 0.7 || state.lanternLit;
        if (lit) {
          const halo = ctx.createRadialGradient(lx, ly - 28, 2, lx, ly - 28, 42);
          halo.addColorStop(0, "rgba(255,210,120,0.8)");
          halo.addColorStop(1, "rgba(255,210,120,0)");
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(lx, ly - 28, 42, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = lit ? "#ffe29a" : "#e9f4f6";
        roundedRect(ctx, lx - 7, ly - 38, 14, 18, 4);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawCreatures(state, view) {
    const { ctx } = this;
    for (const jelly of state.jellies) {
      if (jelly.x < view.x0 || jelly.x > view.x1 || jelly.y < view.y0 || jelly.y > view.y1) continue;
      const pulse = 1 + Math.sin(state.time * 3 + jelly.phase) * 0.12;
      ctx.save();
      ctx.translate(jelly.x, jelly.y);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = "rgba(255,160,220,0.75)";
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 8, 8);
        ctx.quadraticCurveTo(i * 11 + Math.sin(state.time * 4 + i) * 5, 24, i * 8, 40);
        ctx.stroke();
      }
      const dome = ctx.createRadialGradient(-6, -12, 3, 0, 0, 30);
      dome.addColorStop(0, "rgba(255,214,245,0.95)");
      dome.addColorStop(1, "rgba(240,110,200,0.75)");
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.arc(0, 4, 24, Math.PI, 0);
      ctx.quadraticCurveTo(12, 14, 0, 10);
      ctx.quadraticCurveTo(-12, 14, -24, 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath(); ctx.arc(-8, -10, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const crab of state.crabs) {
      if (crab.x < view.x0 || crab.x > view.x1 || crab.y < view.y0 || crab.y > view.y1) continue;
      ctx.save();
      ctx.translate(crab.x, crab.y);
      ctx.scale(crab.face || 1, 1);
      ctx.strokeStyle = "#b33a2e";
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const wig = Math.sin(state.time * 14 + i * 2 + crab.phase) * 3;
        ctx.beginPath();
        ctx.moveTo(-8 + i * 8, 8);
        ctx.lineTo(-16 + i * 10, 17 + wig);
        ctx.stroke();
      }
      ctx.fillStyle = "#e04f3a";
      ctx.beginPath(); ctx.ellipse(0, 0, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f0715c";
      ctx.beginPath(); ctx.ellipse(-3, -4, 12, 7, -0.3, 0, Math.PI * 2); ctx.fill();
      for (const side of [-1, 1]) {
        const snap = Math.sin(state.time * 6 + crab.phase + side) * 0.25;
        ctx.save();
        ctx.translate(17, side * 11);
        ctx.rotate(side * (0.5 + snap));
        ctx.fillStyle = "#e04f3a";
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(17, -8); ctx.lineTo(19, 2); ctx.lineTo(8, 6);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(8, -9, 4.6, 0, Math.PI * 2); ctx.arc(15, -7, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#222";
      ctx.beginPath(); ctx.arc(9.5, -9, 2.2, 0, Math.PI * 2); ctx.arc(16.5, -7, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Gulls wheeling over the water.
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (const gull of state.gulls) {
      const flap = Math.sin(state.time * 7 + gull.phase) * 7;
      ctx.beginPath();
      ctx.moveTo(gull.x - 15, gull.y + flap);
      ctx.quadraticCurveTo(gull.x - 5, gull.y - 6, gull.x, gull.y);
      ctx.quadraticCurveTo(gull.x + 5, gull.y - 6, gull.x + 15, gull.y + flap);
      ctx.stroke();
    }
  }

  drawBoat(state) {
    const { ctx } = this;
    const boat = state.boat;
    const bob = Math.sin(state.time * 2 + boat.x * 0.01) * 2.5;
    ctx.save();
    ctx.translate(boat.x, boat.y + bob);
    // Wake.
    if (Math.abs(boat.speed) > 12) {
      ctx.save();
      ctx.rotate(boat.angle);
      const wake = ctx.createLinearGradient(-40, 0, -150, 0);
      wake.addColorStop(0, "rgba(255,255,255,0.65)");
      wake.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = wake;
      ctx.beginPath();
      ctx.moveTo(-38, -12);
      ctx.lineTo(-150 - Math.abs(boat.speed) * 0.35, -34);
      ctx.lineTo(-150 - Math.abs(boat.speed) * 0.35, 34);
      ctx.lineTo(-38, 12);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.rotate(boat.angle);
    ctx.fillStyle = "rgba(4,40,60,0.35)";
    ctx.beginPath(); ctx.ellipse(4, 14, 58, 20, 0, 0, Math.PI * 2); ctx.fill();
    // Hull.
    const hull = ctx.createLinearGradient(0, -24, 0, 24);
    hull.addColorStop(0, "#a9743f");
    hull.addColorStop(1, "#6d4520");
    ctx.fillStyle = hull;
    ctx.strokeStyle = "#4c2d12";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.bezierCurveTo(40, -26, -30, -28, -52, -16);
    ctx.lineTo(-52, 16);
    ctx.bezierCurveTo(-30, 28, 40, 26, 64, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d9b078";
    ctx.beginPath();
    ctx.moveTo(52, 0);
    ctx.bezierCurveTo(32, -18, -26, -19, -42, -11);
    ctx.lineTo(-42, 11);
    ctx.bezierCurveTo(-26, 19, 32, 18, 52, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(109,69,32,0.7)";
    ctx.lineWidth = 2.5;
    for (const px of [-28, -4, 20]) {
      ctx.beginPath(); ctx.moveTo(px, -15); ctx.lineTo(px, 15); ctx.stroke();
    }
    // Sail: cream with a teal stripe and a gold lantern emblem.
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6, -96); ctx.stroke();
    const billow = 14 + Math.min(22, Math.abs(boat.speed) * 0.09) + Math.sin(state.time * 2.4) * 3;
    ctx.fillStyle = "#fff6e0";
    ctx.strokeStyle = "rgba(140,110,70,0.6)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(9, -94);
    ctx.quadraticCurveTo(9 + billow + 30, -58, 9, -14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#15917b";
    ctx.beginPath();
    ctx.moveTo(9, -66);
    ctx.quadraticCurveTo(9 + billow + 20, -50, 9, -38);
    ctx.lineTo(9, -52);
    ctx.quadraticCurveTo(9 + billow + 12, -58, 9, -66);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(24 + billow * 0.4, -76, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#b97e14";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Pennant.
    ctx.fillStyle = "#ef6f6c";
    const wave = Math.sin(state.time * 6) * 4;
    ctx.beginPath();
    ctx.moveTo(6, -96); ctx.lineTo(38, -90 + wave); ctx.lineTo(6, -82);
    ctx.closePath(); ctx.fill();
    // Bow lantern.
    const lit = daylight(state.dayT) < 0.7 || state.lanternLit;
    if (lit) {
      const halo = ctx.createRadialGradient(56, 0, 2, 56, 0, 54);
      halo.addColorStop(0, "rgba(255,215,130,0.85)");
      halo.addColorStop(1, "rgba(255,215,130,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(56, 0, 54, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = lit ? "#ffe29a" : "#e9f4f6";
    ctx.strokeStyle = "#33424e";
    ctx.lineWidth = 2.5;
    roundedRect(ctx, 49, -8, 14, 16, 4);
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // The sailor, standing at the tiller.
    if (state.player.mode === "boat") {
      this.drawCharacter(state, boat.x - Math.cos(boat.angle) * 26, boat.y + bob - Math.sin(boat.angle) * 26 - 6,
        { face: Math.cos(boat.angle) >= 0 ? 1 : -1, walk: 0, player: true, sailing: true });
    }
  }

  drawCharacter(state, x, y, opts) {
    const { ctx } = this;
    const face = opts.face || 1;
    const walk = opts.walk || 0;
    const bob = Math.abs(Math.sin(walk)) * 3.5;
    const cloak = opts.player ? "#0e7c86" : opts.color;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(30,50,45,0.35)";
    ctx.beginPath(); ctx.ellipse(3, 26, 19, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(face, 1);
    // Legs and boots.
    if (!opts.sailing) {
      ctx.strokeStyle = "#3c4a56";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      const swing = Math.sin(walk) * 11;
      ctx.beginPath(); ctx.moveTo(-3, 12 - bob); ctx.lineTo(-3 + swing, 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, 12 - bob); ctx.lineTo(5 - swing, 26); ctx.stroke();
    }
    // Cloak body.
    const body = ctx.createLinearGradient(0, -26, 0, 20);
    body.addColorStop(0, cloak);
    body.addColorStop(1, opts.player ? "#09525e" : cloak);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-15, 18 - bob);
    ctx.quadraticCurveTo(-19, -12 - bob, -8, -24 - bob);
    ctx.lineTo(10, -24 - bob);
    ctx.quadraticCurveTo(19, -10 - bob, 15, 18 - bob);
    ctx.quadraticCurveTo(0, 24 - bob, -15, 18 - bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(10,40,50,0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Belt and satchel.
    ctx.fillStyle = "#8a5a33";
    ctx.fillRect(-13, 4 - bob, 27, 6);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, 4 - bob, 7, 6);
    if (opts.player) {
      ctx.fillStyle = "#b07f45";
      roundedRect(ctx, -19, 2 - bob, 13, 15, 4);
      ctx.fill();
    }
    // Scarf flowing behind.
    if (opts.player) {
      ctx.fillStyle = "#ffc857";
      const flutter = Math.sin(state.time * 6) * 4;
      ctx.beginPath();
      ctx.moveTo(-6, -22 - bob);
      ctx.quadraticCurveTo(-30, -18 - bob + flutter, -40, -4 - bob + flutter);
      ctx.quadraticCurveTo(-24, -6 - bob, -8, -12 - bob);
      ctx.closePath(); ctx.fill();
    }
    // Arm holding the lantern (player) or at rest (NPC).
    ctx.strokeStyle = cloak;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(10, -14 - bob);
    ctx.lineTo(22, -2 - bob + Math.sin(walk) * 3);
    ctx.stroke();
    ctx.fillStyle = "#f2c49b";
    ctx.beginPath(); ctx.arc(23, -1 - bob + Math.sin(walk) * 3, 5, 0, Math.PI * 2); ctx.fill();
    if (opts.player) {
      const lx = 27, ly = 8 - bob + Math.sin(walk) * 3;
      const lit = daylight(state.dayT) < 0.75 || state.lanternLit;
      if (lit) {
        const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 66);
        halo.addColorStop(0, "rgba(255,215,130,0.8)");
        halo.addColorStop(1, "rgba(255,215,130,0)");
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(lx, ly, 66, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "#33424e";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(23, -1 - bob); ctx.lineTo(lx, ly - 10); ctx.stroke();
      ctx.fillStyle = lit ? "#ffe29a" : "#e9f4f6";
      roundedRect(ctx, lx - 8, ly - 10, 16, 20, 5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff9f43";
      ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    // Head, hood or hat, and face.
    ctx.fillStyle = "#f2c49b";
    ctx.beginPath(); ctx.arc(2, -36 - bob, 13.5, 0, Math.PI * 2); ctx.fill();
    if (opts.player) {
      ctx.fillStyle = "#0e7c86";
      ctx.beginPath();
      ctx.arc(0, -38 - bob, 16, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(16, -26 - bob, 8, -24 - bob);
      ctx.quadraticCurveTo(2, -32 - bob, -8, -24 - bob);
      ctx.quadraticCurveTo(-16, -28 - bob, -15, -36 - bob);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#5d3a1e";
      ctx.beginPath(); ctx.arc(4, -42 - bob, 10, Math.PI, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = opts.hat || "#ffc857";
      ctx.beginPath(); ctx.ellipse(1, -45 - bob, 19, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(1, -46 - bob, 11, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5d3a1e";
      ctx.beginPath(); ctx.arc(-4, -34 - bob, 8, Math.PI * 0.6, Math.PI * 1.5); ctx.fill();
    }
    ctx.fillStyle = "#26313a";
    ctx.beginPath(); ctx.arc(8, -36 - bob, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#b06a45";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(8, -30 - bob, 4.5, 0.15, Math.PI * 0.75); ctx.stroke();
    ctx.fillStyle = "rgba(240,130,110,0.55)";
    ctx.beginPath(); ctx.arc(11, -31 - bob, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawPeople(state) {
    const actors = [];
    for (const npc of state.npcs) actors.push({ y: npc.y, npc });
    if (state.player.mode === "foot") actors.push({ y: state.player.y, player: true });
    actors.sort((a, b) => a.y - b.y);
    // The moored or sailed skiff sits under its sailor but over the water.
    this.drawBoat(state);
    for (const actor of actors) {
      if (actor.player) {
        const p = state.player;
        if (state.hurtFlash > 0 && Math.floor(state.time * 14) % 2 === 0) this.ctx.globalAlpha = 0.45;
        this.drawCharacter(state, p.x, p.y, { face: p.face, walk: p.walk, player: true });
        this.ctx.globalAlpha = 1;
        // A soft ring so the hero reads at a glance when zoomed out.
        const { ctx } = this;
        ctx.save();
        ctx.strokeStyle = "rgba(255,200,87,0.85)";
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -state.time * 22;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 24, 27, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        const npc = actor.npc;
        this.drawCharacter(state, npc.x, npc.y, {
          face: npc.face, walk: npc.walk, color: npc.color, hat: npc.hat,
        });
        // Quest marker over the person the story needs next.
        if (state.questNpcId === npc.id) {
          const { ctx } = this;
          const bob = Math.sin(state.time * 3.4) * 5;
          ctx.save();
          ctx.translate(npc.x, npc.y - 86 + bob);
          ctx.fillStyle = PALETTE.gold;
          ctx.strokeStyle = "#8a5a10";
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#5d3a10";
          ctx.font = "900 21px Georgia, serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("!", 0, 1);
          ctx.restore();
        }
      }
    }
  }

  drawParticles(state) {
    const { ctx } = this;
    for (const p of state.particles) {
      const t = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    for (const f of state.floaters) {
      const t = clamp(f.life / f.maxLife, 0, 1);
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = "900 25px Georgia, serif";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(40,26,8,0.75)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawBeacon(state) {
    const { ctx } = this;
    const o = state.objective;
    if (!o || state.won) return;
    const pulse = 1 + Math.sin(state.time * 3) * 0.14;
    ctx.save();
    const pillar = ctx.createLinearGradient(0, o.y - 230, 0, o.y);
    pillar.addColorStop(0, "rgba(255,200,87,0)");
    pillar.addColorStop(1, "rgba(255,200,87,0.4)");
    ctx.fillStyle = pillar;
    ctx.beginPath();
    ctx.moveTo(o.x - 17, o.y);
    ctx.lineTo(o.x - 7, o.y - 230);
    ctx.lineTo(o.x + 7, o.y - 230);
    ctx.lineTo(o.x + 17, o.y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,200,87,0.9)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(o.x, o.y + 6, 34 * pulse, 14 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Bouncing gold star.
    const sy = o.y - 92 + Math.sin(state.time * 3.2) * 9;
    ctx.translate(o.x, sy);
    ctx.rotate(Math.sin(state.time * 2) * 0.18);
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = "#8a5a10";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 25;
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  drawLabels(state, view) {
    const { ctx } = this;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = (x, y, text, size, strong) => {
      ctx.font = `${strong ? "900" : "700"} ${size}px Georgia, serif`;
      const w = ctx.measureText(text).width + 22;
      ctx.fillStyle = strong ? "rgba(18,48,62,0.88)" : "rgba(18,48,62,0.72)";
      ctx.strokeStyle = strong ? "rgba(255,200,87,0.9)" : "rgba(255,243,214,0.45)";
      ctx.lineWidth = strong ? 2.5 : 1.6;
      roundedRect(ctx, x - w / 2, y - size * 0.78, w, size * 1.56, size * 0.78);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = PALETTE.parchment;
      ctx.fillText(text, x, y + 1);
    };
    for (const landmark of LANDMARKS) {
      if (landmark.x < view.x0 || landmark.x > view.x1 || landmark.y < view.y0 || landmark.y > view.y1) continue;
      const lift = { lighthouse: 238, temple: 262, windmill: 196, market: 138, port: 128, fort: 182, atoll: 104, shoal: 104 }[landmark.kind] || 120;
      label(landmark.x, landmark.y - lift, landmark.name, 25, true);
    }
    for (const dock of DOCKS) {
      if (dock.x < view.x0 || dock.x > view.x1 || dock.y < view.y0 || dock.y > view.y1) continue;
      if (Math.hypot(dock.x - state.player.x, dock.y - state.player.y) > 640) continue;
      label(dock.x, dock.y + 52, dock.name, 19, false);
    }
    for (const npc of state.npcs) {
      if (npc.x < view.x0 || npc.x > view.x1 || npc.y < view.y0 || npc.y > view.y1) continue;
      if (Math.hypot(npc.x - state.player.x, npc.y - state.player.y) > 340 && state.questNpcId !== npc.id) continue;
      label(npc.x, npc.y - 66, npc.name.split(",")[0], 19, false);
    }
  }

  // Day-night grade, warm dusk wash, night veil and a soft vignette.
  drawLight(state) {
    const { ctx } = this;
    const light = daylight(state.dayT);
    const dusk = clamp(1 - Math.abs(light - 0.42) * 3.2, 0, 1);
    if (dusk > 0.03) {
      ctx.fillStyle = `rgba(255,138,76,${dusk * 0.16})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    const night = clamp(0.55 - light, 0, 0.55) / 0.55;
    if (night > 0.02) {
      ctx.fillStyle = `rgba(10,22,64,${night * 0.42})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      // Stars.
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 90; i++) {
        const x = hash2(i, 3) * VIEW_W;
        const y = hash2(7, i) * VIEW_H * 0.55;
        ctx.globalAlpha = night * (0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.6 + i)));
        ctx.fillRect(x, y, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
    }
    const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.52, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98);
    vignette.addColorStop(0, "rgba(4,24,38,0)");
    vignette.addColorStop(1, "rgba(4,24,38,0.34)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (state.hurtFlash > 0) {
      ctx.fillStyle = `rgba(220,50,40,${state.hurtFlash * 0.22})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }
}
