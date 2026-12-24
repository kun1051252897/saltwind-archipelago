// The Saltwind Archipelago itself: islands, landmarks, docks, people and
// everything scattered across them. Terrain queries live here too, so walking,
// sailing, the minimap and the full chart all agree about where land is.
import { WORLD_W, WORLD_H, makeRng, dist } from "./config.js";

export const ISLANDS = [
  { id: "brinehaven", name: "Brinehaven Isle", x: 600, y: 1280, rx: 500, ry: 340, rot: -0.12, seed: 11, tone: 0 },
  { id: "gullspire", name: "Gullspire Rock", x: 520, y: 460, rx: 285, ry: 225, rot: 0.18, seed: 23, tone: 1 },
  { id: "cinder", name: "Cinder Cay", x: 1600, y: 1150, rx: 425, ry: 305, rot: 0.08, seed: 37, tone: 2 },
  { id: "mistral", name: "Mistral Holm", x: 1720, y: 380, rx: 335, ry: 225, rot: 0.22, seed: 41, tone: 0 },
  { id: "tideglass", name: "Tideglass Isle", x: 2560, y: 540, rx: 505, ry: 345, rot: -0.1, seed: 53, tone: 1 },
  { id: "coralwatch", name: "Coralwatch Isle", x: 2680, y: 1420, rx: 425, ry: 295, rot: 0.14, seed: 67, tone: 2 },
  { id: "pebble", name: "Pebble Atoll", x: 1120, y: 720, rx: 195, ry: 135, rot: -0.2, seed: 71, tone: 0 },
  { id: "shoal", name: "Lantern Shoal", x: 2180, y: 980, rx: 185, ry: 125, rot: 0.3, seed: 83, tone: 1 },
  { id: "kelp", name: "Kelp Hollow", x: 1020, y: 1690, rx: 215, ry: 130, rot: 0.1, seed: 97, tone: 2 },
];

export const LANDMARKS = [
  { id: "port", name: "Brinehaven Port", x: 640, y: 1260, kind: "port", island: "brinehaven" },
  { id: "lighthouse", name: "Gullspire Lighthouse", x: 520, y: 405, kind: "lighthouse", island: "gullspire" },
  { id: "market", name: "Cinder Cay Market", x: 1600, y: 1110, kind: "market", island: "cinder" },
  { id: "windmill", name: "Mistral Windmill Shrine", x: 1720, y: 345, kind: "windmill", island: "mistral" },
  { id: "temple", name: "Tideglass Temple", x: 2560, y: 500, kind: "temple", island: "tideglass" },
  { id: "festival", name: "Coralwatch Festival Green", x: 2680, y: 1390, kind: "fort", island: "coralwatch" },
  { id: "atoll", name: "Pebble Atoll", x: 1120, y: 705, kind: "atoll", island: "pebble" },
  { id: "shoal", name: "Lantern Shoal", x: 2180, y: 965, kind: "shoal", island: "shoal" },
  { id: "kelp", name: "Kelp Hollow", x: 1020, y: 1675, kind: "atoll", island: "kelp" },
];

export const DOCKS = [
  { id: "brine-dock", name: "Brinehaven Dock", x: 1015, y: 1345, landX: 930, landY: 1320 },
  { id: "gull-dock", name: "Gullspire Landing", x: 560, y: 745, landX: 550, landY: 650 },
  { id: "cinder-dock", name: "Cinder Cay Dock", x: 1115, y: 1215, landX: 1210, landY: 1200 },
  { id: "mistral-dock", name: "Mistral Landing", x: 1745, y: 665, landX: 1735, landY: 575 },
  { id: "temple-dock", name: "Tideglass Landing", x: 2185, y: 835, landX: 2260, landY: 780 },
  { id: "coral-dock", name: "Coralwatch Dock", x: 2195, y: 1470, landX: 2290, landY: 1455 },
];

// The dotted sea route painted on the water and on both charts.
export const SEA_ROUTE = [
  [1015, 1345], [1115, 1215], [1450, 900], [1745, 665], [1980, 760],
  [2185, 835], [2400, 1080], [2195, 1470],
];
export const SEA_ROUTE_WEST = [[1015, 1345], [820, 1020], [560, 745]];

export const NPCS = [
  { id: "mira", name: "Mira, Harbor Keeper", x: 762, y: 1242, homeX: 762, homeY: 1242, color: "#c75146", hat: "#ffc857", wander: 26,
    lines: ["You came on the salt wind, lantern-bearer. Good. The Lantern Tide is tonight, and our Great Lantern is dark.",
            "Three lantern shards scattered across Brinehaven when the storm bell rang. Gather them, and the skiff at the east dock is yours."] },
  { id: "pell", name: "Pell the Fisher", x: 905, y: 1305, homeX: 905, homeY: 1305, color: "#38618c", hat: "#f2d492", wander: 34,
    lines: ["Mind the reef teeth and the jellies out there. A sting costs a heart, but the market sells stew that mends you.",
            "Hold the mouse to steer toward your marker, or sail with WASD. Shift catches a gust."] },
  { id: "odo", name: "Odo of the Ember Stalls", x: 1608, y: 1152, homeX: 1608, homeY: 1152, color: "#e07a2f", hat: "#7a3b2e", wander: 30,
    lines: ["Shards! Real storm-glass. I'll set them in a brass frame and stitch you a swift-sail while I work.",
            "Next, the Mistral shrine. Ring its wind chimes so the tide knows your name, then east to the Tideglass Temple."] },
  { id: "wren", name: "Wren, Shell Collector", x: 1458, y: 1082, homeX: 1458, homeY: 1082, color: "#ef6f6c", hat: "#15917b", wander: 70,
    lines: ["Golden shells hide on beaches and in the shallows. I counted thirty. Find them all and you're richer than the tide.",
            "Press M for the big chart. The gold star is always your next task."] },
  { id: "sef", name: "Sef, Tideglass Keeper", x: 2475, y: 585, homeX: 2475, homeY: 585, color: "#6c5ce7", hat: "#b8e6e0", wander: 22,
    lines: ["The chimes sang, so the bell will answer. Ring the Tide Bell, lantern-bearer.",
            "Then gather the four star embers it shakes loose around this isle. Carry them to Gullspire before the tide turns."] },
  { id: "juno", name: "Juno, Lighthouse Keeper", x: 590, y: 500, homeX: 590, homeY: 500, color: "#0b5e63", hat: "#fff3d6", wander: 30,
    lines: ["All these years I've kept the stairs swept for one bright night. Bring the embers up, and we light her together.",
            "When the Great Lantern burns, every boat in the archipelago can find its way home."] },
  { id: "tam", name: "Tam of Coralwatch", x: 2610, y: 1465, homeX: 2610, homeY: 1465, color: "#2f7d5b", hat: "#c75146", wander: 80,
    lines: ["Festival green's ready: banners, cider, a fiddler who only knows one tune. All we lack is the light.",
            "Crabs on the south beach pinch first and ask questions later. Dash with Space."] },
];

export const SHARD_SPOTS = [
  { x: 375, y: 1055 }, { x: 805, y: 1015 }, { x: 465, y: 1490 },
];
export const EMBER_SPOTS = [
  { x: 2265, y: 430 }, { x: 2620, y: 300 }, { x: 2920, y: 560 }, { x: 2450, y: 760 },
];
export const HEART_SPOTS = [
  { x: 1715, y: 1245 }, { x: 2380, y: 640 }, { x: 1120, y: 720 }, { x: 2680, y: 1520 },
];

export const REEFS = [
  { x: 1240, y: 980, r: 34 }, { x: 1420, y: 760, r: 28 }, { x: 1960, y: 620, r: 32 },
  { x: 2050, y: 1180, r: 36 }, { x: 900, y: 880, r: 26 }, { x: 760, y: 1620, r: 30 },
  { x: 2350, y: 1240, r: 28 }, { x: 1520, y: 1520, r: 34 }, { x: 2850, y: 1020, r: 30 },
];

export const HOUSES = [
  // Brinehaven Port
  { x: 500, y: 1175, w: 92, h: 66, roof: "#c75146", wall: "#fff1d6" },
  { x: 655, y: 1125, w: 84, h: 60, roof: "#38618c", wall: "#ffe7c2" },
  { x: 820, y: 1185, w: 88, h: 62, roof: "#c75146", wall: "#fff1d6" },
  { x: 545, y: 1395, w: 96, h: 68, roof: "#2f7d5b", wall: "#ffedcb" },
  { x: 735, y: 1425, w: 82, h: 58, roof: "#e07a2f", wall: "#fff6e0" },
  { x: 390, y: 1310, w: 78, h: 56, roof: "#38618c", wall: "#ffe7c2" },
  // Cinder Cay Market ring
  { x: 1410, y: 1025, w: 84, h: 58, roof: "#e07a2f", wall: "#fff1d6" },
  { x: 1795, y: 1035, w: 84, h: 58, roof: "#c75146", wall: "#ffedcb" },
  { x: 1450, y: 1285, w: 80, h: 56, roof: "#38618c", wall: "#fff6e0" },
  { x: 1780, y: 1275, w: 88, h: 60, roof: "#2f7d5b", wall: "#ffe7c2" },
  // Coralwatch village
  { x: 2505, y: 1320, w: 84, h: 58, roof: "#c75146", wall: "#fff1d6" },
  { x: 2865, y: 1345, w: 80, h: 56, roof: "#38618c", wall: "#ffedcb" },
  { x: 2790, y: 1565, w: 88, h: 60, roof: "#e07a2f", wall: "#fff6e0" },
  // Gullspire cottage, Mistral barn, Tideglass dormitory
  { x: 640, y: 560, w: 76, h: 54, roof: "#38618c", wall: "#fff1d6" },
  { x: 1565, y: 455, w: 80, h: 56, roof: "#c75146", wall: "#ffedcb" },
  { x: 2775, y: 690, w: 92, h: 62, roof: "#6c5ce7", wall: "#efeaff" },
];

export const STALLS = [
  { x: 1505, y: 1135, color: "#ef6f6c" }, { x: 1695, y: 1130, color: "#15917b" },
  { x: 1545, y: 1215, color: "#ffc857" }, { x: 1670, y: 1220, color: "#6c5ce7" },
  { x: 665, y: 1320, color: "#15917b" }, { x: 2620, y: 1395, color: "#ef6f6c" },
  { x: 2745, y: 1400, color: "#ffc857" },
];

export const LAMPS = [
  [640, 1210], [760, 1290], [880, 1280], [560, 480], [1600, 1060], [1520, 1180],
  [1685, 1185], [1720, 430], [2480, 560], [2650, 560], [2680, 1460], [1120, 760],
];

// Normalised ellipse distance: <1 is inside the island's rim.
export function islandDistance(island, x, y) {
  const dx = x - island.x, dy = y - island.y;
  const c = Math.cos(-island.rot), s = Math.sin(-island.rot);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.hypot(lx / island.rx, ly / island.ry);
}

export function nearestIsland(x, y) {
  let best = null, bestD = Infinity;
  for (const island of ISLANDS) {
    const d = islandDistance(island, x, y);
    if (d < bestD) { bestD = d; best = island; }
  }
  return { island: best, d: bestD };
}

export const isLand = (x, y) => nearestIsland(x, y).d < 0.93;
export const isShallow = (x, y) => nearestIsland(x, y).d < 1.1;
export const inWorld = (x, y) => x > 30 && y > 30 && x < WORLD_W - 30 && y < WORLD_H - 30;

// Blob outline for an island: a wobbled ellipse, stable for a given scale.
export function islandOutline(island, scale = 1, points = 34) {
  const rng = makeRng(island.seed * 7919);
  const wobble = [];
  for (let i = 0; i < points; i++) wobble.push(0.94 + rng() * 0.1);
  const pts = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const w = (wobble[i] + wobble[(i + 1) % points]) / 2;
    const lx = Math.cos(a) * island.rx * scale * w;
    const ly = Math.sin(a) * island.ry * scale * w;
    const c = Math.cos(island.rot), s = Math.sin(island.rot);
    pts.push([island.x + lx * c - ly * s, island.y + lx * s + ly * c]);
  }
  return pts;
}

// Deterministic decoration: trees, palms, rocks, flowers and grass tufts,
// kept clear of landmark plazas so towns stay readable.
export function buildDecor() {
  const rng = makeRng(20261224);
  const decor = [];
  for (const island of ISLANDS) {
    const tries = Math.floor(island.rx * island.ry / 1350);
    for (let i = 0; i < tries; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * 0.86;
      const x = island.x + Math.cos(a) * island.rx * r;
      const y = island.y + Math.sin(a) * island.ry * r;
      if (!isLand(x, y)) continue;
      if (LANDMARKS.some((l) => dist(x, y, l.x, l.y) < 120)) continue;
      if (HOUSES.some((h) => Math.abs(x - h.x) < 80 && Math.abs(y - h.y) < 70)) continue;
      const roll = rng();
      const kind = r > 0.68 && roll < 0.45 ? "palm" : roll < 0.62 ? "tree" : roll < 0.78 ? "rock" : roll < 0.9 ? "flowers" : "tuft";
      decor.push({ kind, x, y, s: 0.75 + rng() * 0.7, seed: rng() * 10, tone: island.tone });
    }
  }
  decor.sort((a, b) => a.y - b.y);
  return decor;
}

// Thirty golden shells: half on beaches, half glinting in the shallows.
export function buildShells() {
  const rng = makeRng(424242);
  const shells = [];
  let guard = 0;
  while (shells.length < 30 && guard++ < 4000) {
    const island = ISLANDS[Math.floor(rng() * ISLANDS.length)];
    const a = rng() * Math.PI * 2;
    const r = shells.length % 2 === 0 ? 0.72 + rng() * 0.18 : 0.98 + rng() * 0.16;
    const x = island.x + Math.cos(a) * island.rx * r;
    const y = island.y + Math.sin(a) * island.ry * r;
    if (!inWorld(x, y)) continue;
    if (shells.some((s) => dist(x, y, s.x, s.y) < 150)) continue;
    shells.push({ x, y, taken: false, seed: rng() * 10 });
  }
  return shells;
}
