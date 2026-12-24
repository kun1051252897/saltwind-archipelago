// Saltwind Archipelago — The Lantern Tide.
// A complete open-world game: walk and sail a nine-island archipelago,
// follow a seven-step main quest from Brinehaven Port to the Gullspire
// Lighthouse, talk to its keepers, gather shards, embers and golden shells,
// chart your course on the minimap or the full M-key map, and light the
// Great Lantern before the tide turns. Static files, canvas art and
// synthesised sound only — no network, no assets to load.
import { VIEW_W, VIEW_H, clamp, dist, angleLerp, makeRng } from "./config.js";
import {
  NPCS, SHARD_SPOTS, EMBER_SPOTS, HEART_SPOTS, REEFS,
  buildDecor, buildShells, nearestIsland, isLand, inWorld,
} from "./world.js";
import { questAt } from "./quests.js";
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";
import { Renderer } from "./render.js";
import { Hud } from "./hud.js";

const CHIMES = { x: 1794, y: 405, label: "Mistral Wind Chimes" };
const BELL = { x: 2560, y: 545, label: "Tide Bell · Tideglass Temple" };
const LANTERN = { x: 520, y: 455, label: "Great Lantern · Gullspire" };
const PORT_SPAWN = { x: 680, y: 1245 };
const DOCK_HOME = { x: 1045, y: 1375 };

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.input = new Input(canvas);
    this.sound = new SoundBank();
    this.renderer = new Renderer(this.ctx);
    this.hud = new Hud(this.ctx);
    this.rng = makeRng(987654);
    this.reset();
    const shot = new URLSearchParams(location.search).get("shot");
    if (shot) this.applyShot(shot);
    this.lastTs = performance.now();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  reset() {
    this.state = {
      time: 0,
      dayT: 0.36,
      stage: 0,
      progress: 0,
      progressTotal: 0,
      objective: null,
      objectiveText: "",
      questNpcId: "mira",
      player: {
        x: PORT_SPAWN.x, y: PORT_SPAWN.y, vx: 0, vy: 0, face: 1, walk: 0,
        mode: "foot", health: 5, maxHealth: 5, stamina: 1, shells: 0,
      },
      boat: { x: DOCK_HOME.x, y: DOCK_HOME.y, vx: 0, vy: 0, angle: -0.5, speed: 0 },
      camera: { x: PORT_SPAWN.x + 60, y: PORT_SPAWN.y - 40, zoom: 0.78 },
      baseZoom: 0.78,
      cameraLock: false,
      npcs: NPCS.map((n) => ({ ...n, face: 1, walk: 0, phase: this.rng() * 10 })),
      decor: buildDecor(),
      shells: buildShells(),
      shards: SHARD_SPOTS.map((s) => ({ ...s, taken: false })),
      embers: EMBER_SPOTS.map((s) => ({ ...s, taken: false })),
      hearts: HEART_SPOTS.map((s) => ({ ...s, taken: false })),
      jellies: [
        { x: 1300, y: 860, phase: 0 }, { x: 1900, y: 900, phase: 2 },
        { x: 980, y: 1080, phase: 4 }, { x: 2280, y: 1120, phase: 1 },
        { x: 860, y: 760, phase: 3 }, { x: 2050, y: 520, phase: 5 },
      ].map((j) => ({ ...j, homeX: j.x, homeY: j.y })),
      crabs: [
        { x: 430, y: 1520 }, { x: 1830, y: 1330 }, { x: 2900, y: 720 },
        { x: 2330, y: 700 }, { x: 2520, y: 1600 }, { x: 700, y: 620 },
      ].map((c) => ({ ...c, homeX: c.x, homeY: c.y, face: 1, phase: this.rng() * 10, pinchCd: 0 })),
      gulls: Array.from({ length: 9 }, (_, i) => ({
        cx: 500 + this.rng() * 2300, cy: 300 + this.rng() * 1300,
        r: 90 + this.rng() * 160, phase: this.rng() * 10, speed: 0.12 + this.rng() * 0.12,
        x: 0, y: 0,
      })),
      particles: [],
      floaters: [],
      dialogue: null,
      banner: null,
      prompt: null,
      waypoint: null,
      mapOpen: false,
      helpOpen: false,
      paused: false,
      won: false,
      freeRoam: false,
      lanternLit: false,
      swiftSail: false,
      galeRibbon: false,
      bellSwing: 0,
      hurtFlash: 0,
      invuln: 0,
      dashCd: 0,
      started: false,
      elapsed: 0,
      fireworkTimer: 0,
    };
    this.showBanner("THE LANTERN TIDE", "Saltwind Archipelago",
      "Meet Mira in Brinehaven Port — follow the gold star", 5);
    this.refreshObjective();
  }

  // Deterministic scenes for the entry screenshots: real gameplay states,
  // framed so the map, character, route, landmarks and task all read.
  applyShot(name) {
    const s = this.state;
    s.banner = null;
    s.started = true;
    s.shotFreeze = true;
    if (name === "cover") {
      s.stage = 2;
      s.shards.forEach((sh) => { sh.taken = true; });
      s.player.x = 668; s.player.y = 1308; s.player.face = 1; s.player.walk = 2.2;
      s.player.shells = 7;
      s.boat.x = 1045; s.boat.y = 1360; s.boat.angle = -0.45;
      s.dayT = 0.67;
      s.camera = { x: 1030, y: 940, zoom: 0.64 };
      s.cameraLock = true;
      s.elapsed = 214;
    } else if (name === "sail") {
      s.stage = 2;
      s.shards.forEach((sh) => { sh.taken = true; });
      s.player.mode = "boat";
      s.player.shells = 11;
      s.boat.x = 1232; s.boat.y = 1422; s.boat.angle = -0.62; s.boat.speed = 265;
      s.boat.vx = Math.cos(-0.62) * 265; s.boat.vy = Math.sin(-0.62) * 265;
      s.player.x = s.boat.x; s.player.y = s.boat.y;
      s.dayT = 0.755;
      s.camera = { x: 1400, y: 1150, zoom: 0.68 };
      s.cameraLock = true;
      s.elapsed = 342;
      for (let i = 0; i < 42; i++) {
        this.spawnParticle(s.boat.x - Math.cos(s.boat.angle) * (40 + i * 4) + (this.rng() - 0.5) * 46,
          s.boat.y - Math.sin(s.boat.angle) * (40 + i * 4) + (this.rng() - 0.5) * 30,
          { color: "#ffffff", size: 3 + this.rng() * 4, life: 0.8 + this.rng() });
      }
    } else if (name === "map") {
      s.stage = 3;
      s.shards.forEach((sh) => { sh.taken = true; });
      s.swiftSail = true;
      s.player.x = 1600; s.player.y = 1195; s.player.shells = 14;
      s.boat.x = 1115; s.boat.y = 1215; s.boat.angle = 0.2;
      s.dayT = 0.43;
      s.camera = { x: 1600, y: 1110, zoom: 0.78 };
      s.cameraLock = true;
      s.mapOpen = true;
      s.elapsed = 486;
    } else if (name === "temple") {
      s.stage = 5;
      s.shards.forEach((sh) => { sh.taken = true; });
      s.swiftSail = true;
      s.galeRibbon = true;
      s.bellSwing = 4;
      s.player.x = 2396; s.player.y = 642; s.player.face = 1; s.player.walk = 1.4;
      s.player.shells = 19;
      s.boat.x = 2185; s.boat.y = 835; s.boat.angle = -0.7;
      s.dayT = 0.775;
      s.camera = { x: 2500, y: 545, zoom: 0.78 };
      s.cameraLock = true;
      s.elapsed = 812;
      const sef = s.npcs.find((n) => n.id === "sef");
      sef.x = 2475; sef.y = 625; sef.face = -1;
      this.startDialogue(sef, sef.lines, null);
      s.dialogue.chars = 9999;
      this.showBanner("QUEST COMPLETE", "The Tide Bell Rings",
        "Four star embers scattered around Tideglass Isle", 30);
      s.banner.life = 19;
    } else if (name === "win") {
      s.stage = 7;
      s.won = true;
      s.lanternLit = true;
      s.shards.forEach((sh) => { sh.taken = true; });
      s.embers.forEach((e) => { e.taken = true; });
      s.player.x = 585; s.player.y = 520; s.player.shells = 23;
      s.dayT = 0.86;
      s.camera = { x: 620, y: 520, zoom: 0.8 };
      s.cameraLock = true;
      s.elapsed = 1094;
      for (let i = 0; i < 5; i++) this.launchFirework();
    }
    this.refreshObjective();
  }

  showBanner(kicker, title, sub, seconds = 4.2) {
    this.state.banner = { kicker, title, sub, life: seconds, maxLife: seconds };
  }

  spawnParticle(x, y, opts = {}) {
    const s = this.state;
    if (s.particles.length > 420) s.particles.shift();
    s.particles.push({
      x, y,
      vx: opts.vx ?? (this.rng() - 0.5) * 60,
      vy: opts.vy ?? (this.rng() - 0.5) * 60 - 24,
      life: opts.life ?? 0.9,
      maxLife: opts.life ?? 0.9,
      color: opts.color ?? "#ffc857",
      size: opts.size ?? 4,
      grav: opts.grav ?? 30,
    });
  }

  burst(x, y, color, count = 22, speed = 130) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.35 + this.rng() * 0.85);
      this.spawnParticle(x, y, {
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 36,
        color, size: 3 + this.rng() * 4.5, life: 0.7 + this.rng() * 0.8,
      });
    }
  }

  floater(x, y, text, color = "#ffc857") {
    this.state.floaters.push({ x, y, text, color, life: 1.7, maxLife: 1.7 });
  }

  launchFirework() {
    const s = this.state;
    const spots = [[520, 240], [2680, 1180], [1600, 880], [2560, 300], [700, 900]];
    const [x, y] = spots[Math.floor(this.rng() * spots.length)];
    const colors = ["#ffc857", "#ef6f6c", "#2ec4b6", "#c77dff", "#ff8c42"];
    this.burst(x + (this.rng() - 0.5) * 260, y + (this.rng() - 0.5) * 140,
      colors[Math.floor(this.rng() * colors.length)], 46, 230);
  }

  startDialogue(npc, lines, onDone) {
    this.state.dialogue = {
      name: npc.name, color: npc.color, hat: npc.hat,
      lines, index: 0, text: lines[0], chars: 0, onDone,
    };
    this.sound.talk();
  }

  refreshObjective() {
    const s = this.state;
    const quest = questAt(s.stage);
    s.questNpcId = s.stage === 0 ? "mira" : s.stage === 2 ? "odo" : null;
    if (s.stage === 1) {
      const left = s.shards.filter((sh) => !sh.taken);
      const got = 3 - left.length;
      s.progress = got; s.progressTotal = 3;
      s.objectiveText = `Gather lantern shards across Brinehaven Isle (${got} / 3)`;
      const near = left.sort((a, b) =>
        dist(s.player.x, s.player.y, a.x, a.y) - dist(s.player.x, s.player.y, b.x, b.y))[0];
      s.objective = near ? { x: near.x, y: near.y, label: "Lantern Shard" } : null;
    } else if (s.stage === 5) {
      const left = s.embers.filter((e) => !e.taken);
      const got = 4 - left.length;
      s.progress = got; s.progressTotal = 4;
      s.objectiveText = `Gather the star embers around Tideglass Isle (${got} / 4)`;
      const near = left.sort((a, b) =>
        dist(s.player.x, s.player.y, a.x, a.y) - dist(s.player.x, s.player.y, b.x, b.y))[0];
      s.objective = near ? { x: near.x, y: near.y, label: "Star Ember" } : null;
    } else {
      s.progress = 0; s.progressTotal = 0;
      s.objectiveText = quest.objective;
      s.objective = s.stage === 3 ? { ...CHIMES }
        : s.stage === 4 ? { ...BELL }
        : s.stage === 6 ? { ...LANTERN }
        : quest.target ? { ...quest.target } : null;
    }
  }

  advanceQuest(kicker, title, sub) {
    const s = this.state;
    s.stage++;
    this.sound.questDone();
    this.showBanner(kicker, title, sub);
    this.burst(s.player.x, s.player.y - 30, "#ffc857", 34, 170);
    this.refreshObjective();
  }

  frame(ts) {
    const dt = clamp((ts - this.lastTs) / 1000, 0, 0.05);
    this.lastTs = ts;
    this.update(dt);
    this.renderer.draw(this.state);
    this.hud.draw(this.state);
    this.input.endFrame();
    requestAnimationFrame(this.frame);
  }

  update(dt) {
    const s = this.state;
    const input = this.input;
    if (input.anyGesture) this.sound.ensure();
    if (input.hit("n")) {
      const muted = this.sound.toggleMute();
      this.floater(s.player.x, s.player.y - 70, muted ? "Music off" : "Music on", "#fff3d6");
    }
    if (input.hit("m")) { s.mapOpen = !s.mapOpen; s.helpOpen = false; }
    if (input.hit("h")) { s.helpOpen = !s.helpOpen; s.mapOpen = false; }
    if (input.hit("p")) s.paused = !s.paused;
    if (input.hit("escape")) {
      if (s.mapOpen) s.mapOpen = false;
      else if (s.helpOpen) s.helpOpen = false;
      else s.paused = !s.paused;
    }
    if (input.hit("r")) { this.reset(); return; }
    if (s.won && !s.freeRoam && input.hit("enter")) {
      s.freeRoam = true;
      this.showBanner("FREE ROAM", "The Lit Archipelago",
        "Find all 30 golden shells, or press R to sail again");
    }

    s.time += dt;
    if (s.banner && !s.shotFreeze) {
      s.banner.life -= dt;
      if (s.banner.life <= 0) s.banner = null;
    }
    const hadDialogue = !!s.dialogue;
    if (s.dialogue) {
      s.dialogue.chars += dt * 55;
      if (input.hit("e", " ", "enter")) this.advanceDialogue();
    }
    this.updateParticles(dt);
    if (s.paused || s.helpOpen || s.mapOpen || s.dialogue) {
      this.sound.updateMusic(false);
      return;
    }

    if (!s.shotFreeze) s.dayT = (s.dayT + dt / 300) % 1;
    if (s.started && !s.won) s.elapsed += dt;
    s.hurtFlash = Math.max(0, s.hurtFlash - dt * 2.2);
    s.invuln = Math.max(0, s.invuln - dt);
    s.dashCd = Math.max(0, s.dashCd - dt);
    s.bellSwing = Math.max(0, s.bellSwing - dt);
    if (input.wheel) s.baseZoom = clamp(s.baseZoom - input.wheel * 0.07, 0.52, 1.12);

    if (!s.shotFreeze) {
      this.updatePlayer(dt);
      this.updateNpcs(dt);
      this.updateCreatures(dt);
      this.updatePickups();
      if (input.hit("e") && !hadDialogue) this.interact();
    }
    this.updatePrompt();
    if (s.shotFreeze) s.prompt = null;
    this.refreshObjective();
    this.updateCamera(dt);
    if (s.won) {
      s.fireworkTimer -= dt;
      if (s.fireworkTimer <= 0) {
        s.fireworkTimer = 0.55;
        this.launchFirework();
      }
    }
    this.sound.updateMusic(s.player.mode === "boat");
  }

  advanceDialogue() {
    const s = this.state;
    const d = s.dialogue;
    if (!d) return;
    if (d.chars < d.text.length) { d.chars = d.text.length; return; }
    if (d.index < d.lines.length - 1) {
      d.index++;
      d.text = d.lines[d.index];
      d.chars = 0;
      this.sound.talk();
    } else {
      const done = d.onDone;
      s.dialogue = null;
      if (done) done();
    }
  }

  mouseWorld() {
    const s = this.state;
    const m = this.input.mouse;
    return {
      x: s.camera.x + (m.x - VIEW_W / 2) / s.camera.zoom,
      y: s.camera.y + (m.y - VIEW_H / 2) / s.camera.zoom,
    };
  }

  updatePlayer(dt) {
    const s = this.state;
    const p = s.player;
    const input = this.input;
    const axis = input.axis();
    if (input.mouse.clicked || input.mouse.down) {
      const w = this.mouseWorld();
      if (inWorld(w.x, w.y)) s.waypoint = w;
    }
    let want = { ...axis };
    if (axis.x || axis.y) {
      s.waypoint = null;
      s.started = true;
    } else if (s.waypoint) {
      const d = dist(p.x, p.y, s.waypoint.x, s.waypoint.y);
      if (d < 26) s.waypoint = null;
      else {
        want = { x: (s.waypoint.x - p.x) / d, y: (s.waypoint.y - p.y) / d };
        s.started = true;
      }
    }
    const sprinting = input.down("shift") && p.stamina > 0.02 && (want.x || want.y);
    if (p.mode === "foot") this.updateOnFoot(dt, want, sprinting);
    else this.updateSailing(dt, want, sprinting);
    // Stamina.
    if (sprinting) p.stamina = clamp(p.stamina - dt * 0.32, 0, 1);
    else p.stamina = clamp(p.stamina + dt * (s.galeRibbon ? 0.34 : 0.2), 0, 1);
  }

  canStand(x, y) {
    return inWorld(x, y) && nearestIsland(x, y).d < 1.05;
  }

  updateOnFoot(dt, want, sprinting) {
    const s = this.state;
    const p = s.player;
    const input = this.input;
    const shallow = !isLand(p.x, p.y);
    let speed = (sprinting ? 318 : 208) * (shallow ? 0.55 : 1);
    // Dash.
    if (input.hit(" ") && s.dashCd <= 0 && p.stamina > 0.18) {
      const dir = (want.x || want.y) ? want : { x: p.face, y: 0 };
      p.vx = dir.x * 640;
      p.vy = dir.y * 640;
      p.stamina -= 0.18;
      s.dashCd = s.galeRibbon ? 0.45 : 0.9;
      this.burst(p.x, p.y + 14, "#bfe6ef", 12, 90);
      this.sound.splash();
    }
    const accel = 1500;
    p.vx += clamp(want.x * speed - p.vx, -accel * dt, accel * dt);
    p.vy += clamp(want.y * speed - p.vy, -accel * dt, accel * dt);
    if (!want.x && !want.y) {
      const drag = Math.exp(-7 * dt);
      p.vx *= drag; p.vy *= drag;
    }
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    if (this.canStand(nx, p.y)) p.x = nx; else p.vx = 0;
    if (this.canStand(p.x, ny)) p.y = ny; else p.vy = 0;
    const moving = Math.hypot(p.vx, p.vy);
    if (moving > 24) {
      p.walk += dt * moving * 0.055;
      if (Math.abs(p.vx) > 18) p.face = p.vx > 0 ? 1 : -1;
      if (shallow && this.rng() < dt * 9) {
        this.spawnParticle(p.x, p.y + 20, { color: "#dff6ff", size: 3.4, life: 0.55, vy: -46 });
      }
    }
  }

  boatBlocked(x, y) {
    if (!inWorld(x, y)) return true;
    if (nearestIsland(x, y).d < 0.86) return true;
    return REEFS.some((r) => dist(x, y, r.x, r.y) < r.r + 24);
  }

  updateSailing(dt, want, gusting) {
    const s = this.state;
    const p = s.player;
    const boat = s.boat;
    const maxSpeed = (s.swiftSail ? 318 : 252) * (gusting ? 1.42 : 1);
    if (want.x || want.y) {
      boat.vx += want.x * 300 * dt;
      boat.vy += want.y * 300 * dt;
    }
    const drag = Math.exp(-(want.x || want.y ? 0.55 : 1.15) * dt);
    boat.vx *= drag;
    boat.vy *= drag;
    const speed = Math.hypot(boat.vx, boat.vy);
    if (speed > maxSpeed) {
      boat.vx *= maxSpeed / speed;
      boat.vy *= maxSpeed / speed;
    }
    boat.speed = Math.hypot(boat.vx, boat.vy);
    if (boat.speed > 26) {
      boat.angle = angleLerp(boat.angle, Math.atan2(boat.vy, boat.vx), clamp(dt * 3.4, 0, 1));
      if (this.rng() < dt * (4 + boat.speed * 0.05)) {
        this.spawnParticle(
          boat.x - Math.cos(boat.angle) * 48 + (this.rng() - 0.5) * 30,
          boat.y - Math.sin(boat.angle) * 48 + (this.rng() - 0.5) * 22,
          { color: "#ffffff", size: 3 + this.rng() * 3.5, life: 0.9, vy: -8 });
      }
    }
    const nx = boat.x + boat.vx * dt;
    const ny = boat.y + boat.vy * dt;
    let bumped = false;
    if (!this.boatBlocked(nx, boat.y)) boat.x = nx;
    else { bumped = Math.abs(boat.vx) > 150; boat.vx *= -0.22; }
    if (!this.boatBlocked(boat.x, ny)) boat.y = ny;
    else { bumped = bumped || Math.abs(boat.vy) > 150; boat.vy *= -0.22; }
    if (bumped) {
      this.sound.splash();
      this.burst(boat.x, boat.y, "#ffffff", 16, 110);
      this.damage(1, "Reef teeth! The hull groans.");
    }
    p.x = boat.x;
    p.y = boat.y;
    p.vx = boat.vx;
    p.vy = boat.vy;
    p.face = Math.cos(boat.angle) >= 0 ? 1 : -1;
  }

  updateNpcs(dt) {
    const s = this.state;
    for (const npc of s.npcs) {
      const tx = npc.homeX + Math.sin(s.time * 0.24 + npc.phase) * npc.wander;
      const ty = npc.homeY + Math.cos(s.time * 0.19 + npc.phase * 1.7) * npc.wander * 0.55;
      const d = dist(npc.x, npc.y, tx, ty);
      const nearPlayer = dist(npc.x, npc.y, s.player.x, s.player.y) < 130 && s.player.mode === "foot";
      if (nearPlayer) {
        npc.face = s.player.x >= npc.x ? 1 : -1;
      } else if (d > 8) {
        const step = Math.min(d, 42 * dt);
        npc.x += ((tx - npc.x) / d) * step;
        npc.y += ((ty - npc.y) / d) * step;
        npc.face = tx >= npc.x ? 1 : -1;
        npc.walk += dt * 5.2;
      }
    }
  }

  updateCreatures(dt) {
    const s = this.state;
    const p = s.player;
    for (const jelly of s.jellies) {
      jelly.x = jelly.homeX + Math.sin(s.time * 0.32 + jelly.phase) * 90;
      jelly.y = jelly.homeY + Math.cos(s.time * 0.26 + jelly.phase * 1.4) * 64;
      if (dist(p.x, p.y, jelly.x, jelly.y) < 46) {
        this.damage(1, "A jelly sting! Hearts mend at market stew and temple springs.");
      }
    }
    for (const crab of s.crabs) {
      crab.pinchCd = Math.max(0, crab.pinchCd - dt);
      const d = dist(crab.x, crab.y, p.x, p.y);
      let tx = crab.homeX + Math.sin(s.time * 0.5 + crab.phase) * 56;
      let ty = crab.homeY + Math.cos(s.time * 0.42 + crab.phase) * 30;
      let speed = 34;
      if (p.mode === "foot" && d < 185) {
        tx = p.x; ty = p.y; speed = 92;
      }
      const td = dist(crab.x, crab.y, tx, ty);
      if (td > 6) {
        crab.x += ((tx - crab.x) / td) * Math.min(td, speed * dt);
        crab.y += ((ty - crab.y) / td) * Math.min(td, speed * dt);
        crab.face = tx >= crab.x ? 1 : -1;
      }
      if (p.mode === "foot" && d < 40 && crab.pinchCd <= 0) {
        crab.pinchCd = 1.6;
        this.damage(1, "Pinched! Dash away with Space.");
      }
    }
    for (const gull of s.gulls) {
      const a = s.time * gull.speed + gull.phase;
      gull.x = gull.cx + Math.cos(a) * gull.r;
      gull.y = gull.cy + Math.sin(a) * gull.r * 0.55;
    }
  }

  damage(amount, message) {
    const s = this.state;
    if (s.invuln > 0 || s.won) return;
    s.invuln = 1.3;
    s.hurtFlash = 1;
    s.player.health -= amount;
    this.sound.hurt();
    this.burst(s.player.x, s.player.y - 16, "#ef476f", 18, 130);
    this.floater(s.player.x, s.player.y - 76, "-1 heart", "#ff8fab");
    if (s.player.health <= 0) {
      // Washed ashore: a soft defeat that costs shells, never the story.
      s.player.health = s.player.maxHealth;
      s.player.shells = Math.max(0, s.player.shells - 5);
      s.player.mode = "foot";
      s.player.x = PORT_SPAWN.x;
      s.player.y = PORT_SPAWN.y;
      s.player.vx = 0; s.player.vy = 0;
      s.boat.x = DOCK_HOME.x; s.boat.y = DOCK_HOME.y;
      s.boat.vx = 0; s.boat.vy = 0; s.boat.speed = 0;
      s.waypoint = null;
      this.showBanner("WASHED ASHORE", "The tide returns you to Brinehaven",
        "You lose 5 golden shells. The skiff waits at the east dock.");
      this.sound.horn();
    } else if (message) {
      this.floater(s.player.x, s.player.y - 104, message, "#fff3d6");
    }
  }

  updatePickups() {
    const s = this.state;
    const p = s.player;
    const reach = p.mode === "boat" ? 62 : 46;
    for (const shell of s.shells) {
      if (!shell.taken && dist(p.x, p.y, shell.x, shell.y) < reach) {
        shell.taken = true;
        p.shells++;
        this.sound.pickup();
        this.burst(shell.x, shell.y, "#ffc857", 14, 100);
        this.floater(shell.x, shell.y - 34, `Shell ${p.shells} / 30`);
        if (p.shells === 30) {
          this.showBanner("TREASURE OF THE TIDE", "All 30 Golden Shells",
            "Wren owes you a cider. The archipelago is yours.");
          this.sound.fanfare();
        }
      }
    }
    if (p.mode !== "foot") return;
    if (s.stage === 1) {
      for (const shard of s.shards) {
        if (!shard.taken && dist(p.x, p.y, shard.x, shard.y) < 52) {
          shard.taken = true;
          this.sound.shard();
          this.burst(shard.x, shard.y, "#ffb84d", 26, 150);
          const got = s.shards.filter((sh) => sh.taken).length;
          this.floater(shard.x, shard.y - 44, `Lantern shard ${got} / 3`, "#ffb84d");
          if (got === 3) {
            this.advanceQuest("QUEST COMPLETE", "Storm-Glass Gathered",
              "Board the skiff at the east dock and sail to Cinder Cay Market");
          } else this.refreshObjective();
        }
      }
    }
    if (s.stage === 5) {
      for (const ember of s.embers) {
        if (!ember.taken && dist(p.x, p.y, ember.x, ember.y) < 52) {
          ember.taken = true;
          this.sound.shard();
          this.burst(ember.x, ember.y, "#ff8c42", 28, 160);
          const got = s.embers.filter((e) => e.taken).length;
          this.floater(ember.x, ember.y - 44, `Star ember ${got} / 4`, "#ffab73");
          if (got === 4) {
            p.maxHealth += 1;
            p.health = p.maxHealth;
            this.advanceQuest("QUEST COMPLETE", "Embers in Hand",
              "Lantern-heart gained. Sail west to Gullspire Lighthouse");
          } else this.refreshObjective();
        }
      }
    }
    for (const heart of s.hearts) {
      if (!heart.taken && dist(p.x, p.y, heart.x, heart.y) < 48) {
        heart.taken = true;
        p.health = Math.min(p.maxHealth, p.health + 2);
        this.sound.pickup();
        this.burst(heart.x, heart.y, "#ef476f", 18, 110);
        this.floater(heart.x, heart.y - 40, "+2 hearts", "#ff8fab");
      }
    }
  }

  nearestNpc() {
    const s = this.state;
    let best = null, bestD = 92;
    for (const npc of s.npcs) {
      const d = dist(s.player.x, s.player.y, npc.x, npc.y);
      if (d < bestD) { bestD = d; best = npc; }
    }
    return best;
  }

  canLandAshore() {
    const s = this.state;
    return nearestIsland(s.boat.x, s.boat.y).d < 1.28;
  }

  updatePrompt() {
    const s = this.state;
    const p = s.player;
    s.prompt = null;
    if (s.dialogue || s.won && !s.freeRoam) return;
    if (p.mode === "boat") {
      if (this.canLandAshore()) s.prompt = "Land ashore";
      return;
    }
    if (s.stage === 3 && dist(p.x, p.y, CHIMES.x, CHIMES.y) < 105) s.prompt = "Ring the wind chimes";
    else if (s.stage === 4 && dist(p.x, p.y, BELL.x, BELL.y) < 130) s.prompt = "Ring the Tide Bell";
    else if (s.stage === 6 && dist(p.x, p.y, LANTERN.x, LANTERN.y) < 125) s.prompt = "Light the Great Lantern";
    else {
      const npc = this.nearestNpc();
      if (npc) s.prompt = `Talk to ${npc.name.split(",")[0]}`;
      else if (dist(p.x, p.y, s.boat.x, s.boat.y) < 118) s.prompt = "Board the skiff";
    }
  }

  interact() {
    const s = this.state;
    const p = s.player;
    if (s.dialogue) return;
    s.started = true;
    if (p.mode === "boat") {
      if (this.canLandAshore()) this.landAshore();
      return;
    }
    if (s.stage === 3 && dist(p.x, p.y, CHIMES.x, CHIMES.y) < 105) {
      s.galeRibbon = true;
      this.sound.chimes();
      this.burst(CHIMES.x, CHIMES.y - 20, "#b8e6e0", 36, 170);
      this.advanceQuest("QUEST COMPLETE", "The Wind Knows Your Name",
        "Gale ribbon tied: dash recharges twice as fast. Sail east to the Tideglass Temple");
      return;
    }
    if (s.stage === 4 && dist(p.x, p.y, BELL.x, BELL.y) < 130) {
      s.bellSwing = 5;
      this.sound.bell();
      this.burst(BELL.x, BELL.y - 60, "#2ec4b6", 42, 200);
      this.advanceQuest("QUEST COMPLETE", "The Tide Bell Rings",
        "Four star embers scattered around Tideglass Isle");
      return;
    }
    if (s.stage === 6 && dist(p.x, p.y, LANTERN.x, LANTERN.y) < 125) {
      this.lightLantern();
      return;
    }
    const npc = this.nearestNpc();
    if (npc) { this.talkTo(npc); return; }
    if (dist(p.x, p.y, s.boat.x, s.boat.y) < 118) this.boardBoat();
  }

  talkTo(npc) {
    const s = this.state;
    if (npc.id === "mira" && s.stage === 0) {
      this.startDialogue(npc, npc.lines, () => {
        this.advanceQuest("QUEST UPDATED", "Storm-Glass Shards",
          "Gather 3 glowing shards across Brinehaven Isle");
      });
    } else if (npc.id === "odo" && s.stage === 2) {
      this.startDialogue(npc, npc.lines, () => {
        s.swiftSail = true;
        this.advanceQuest("QUEST COMPLETE", "Swift-Sail Fitted",
          "Faster sailing. Next: the Mistral Windmill Shrine, north across the channel");
      });
    } else if (npc.id === "sef" && (s.stage === 4 || s.stage === 5)) {
      this.startDialogue(npc, npc.lines, null);
    } else if (npc.id === "juno" && s.stage === 6) {
      this.startDialogue(npc, npc.lines, null);
    } else {
      const quest = questAt(s.stage);
      const lines = [npc.lines[0], `Your task: ${quest.objective}. ${quest.hint}`];
      this.startDialogue(npc, lines, null);
    }
  }

  boardBoat() {
    const s = this.state;
    s.player.mode = "boat";
    s.player.x = s.boat.x;
    s.player.y = s.boat.y;
    s.waypoint = null;
    this.sound.board();
    this.floater(s.boat.x, s.boat.y - 70, "WASD to sail · Shift for a gust", "#fff3d6");
  }

  landAshore() {
    const s = this.state;
    const { island } = nearestIsland(s.boat.x, s.boat.y);
    const dx = island.x - s.boat.x, dy = island.y - s.boat.y;
    const len = Math.hypot(dx, dy) || 1;
    let placed = false;
    for (let step = 30; step <= 260; step += 12) {
      const x = s.boat.x + (dx / len) * step;
      const y = s.boat.y + (dy / len) * step;
      if (isLand(x, y)) {
        s.player.x = x;
        s.player.y = y;
        placed = true;
        break;
      }
    }
    if (!placed) return;
    s.player.mode = "foot";
    s.player.vx = 0;
    s.player.vy = 0;
    s.boat.vx = 0;
    s.boat.vy = 0;
    s.boat.speed = 0;
    s.waypoint = null;
    this.sound.splash();
    this.burst(s.player.x, s.player.y + 16, "#dff6ff", 14, 90);
  }

  lightLantern() {
    const s = this.state;
    s.lanternLit = true;
    s.won = true;
    s.stage = 7;
    if (s.dayT > 0.3 && s.dayT < 0.72) s.dayT = 0.8;
    this.sound.fanfare();
    this.sound.horn();
    for (let i = 0; i < 6; i++) this.launchFirework();
    this.burst(LANTERN.x, LANTERN.y - 120, "#ffc857", 60, 240);
    this.refreshObjective();
  }

  updateCamera(dt) {
    const s = this.state;
    if (s.cameraLock) return;
    const p = s.player;
    const tx = p.x + clamp(p.vx * 0.32, -90, 90);
    const ty = p.y + clamp(p.vy * 0.32, -70, 70) - 26;
    const k = clamp(dt * 3.6, 0, 1);
    s.camera.x += (tx - s.camera.x) * k;
    s.camera.y += (ty - s.camera.y) * k;
    const targetZoom = s.baseZoom * (p.mode === "boat" ? 0.92 : 1);
    s.camera.zoom += (targetZoom - s.camera.zoom) * clamp(dt * 2.4, 0, 1);
    const halfW = VIEW_W / 2 / s.camera.zoom;
    const halfH = VIEW_H / 2 / s.camera.zoom;
    s.camera.x = clamp(s.camera.x, halfW - 240, 3300 - halfW + 240);
    s.camera.y = clamp(s.camera.y, halfH - 200, 1950 - halfH + 200);
  }

  updateParticles(dt) {
    const s = this.state;
    for (const p of s.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt;
      p.vx *= Math.exp(-1.4 * dt);
    }
    s.particles = s.particles.filter((p) => p.life > 0);
    for (const f of s.floaters) {
      f.life -= dt;
      f.y -= dt * 34;
    }
    s.floaters = s.floaters.filter((f) => f.life > 0);
  }
}

const canvas = document.getElementById("game");
if (canvas && canvas.getContext) {
  const game = new Game(canvas);
  window.__saltwind = game;
  document.body.dataset.ready = "true";
} else {
  document.getElementById("fallback").style.display = "block";
}
