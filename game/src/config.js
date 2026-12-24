// Saltwind Archipelago — shared constants, palette and small math helpers.
// The whole game is drawn and synthesised in code: no images, fonts or audio
// files are loaded, so the page plays offline from its own static files.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3300;
export const WORLD_H = 1950;

export const PALETTE = {
  ink: "#12303e",
  parchment: "#fff3d6",
  parchmentDim: "#e8d9b0",
  gold: "#ffc857",
  ember: "#ff8c42",
  teal: "#15917b",
  deepTeal: "#0b5e63",
  sea: "#0e6e96",
  seaDeep: "#084a73",
  sand: "#f2d492",
  grass: "#57a773",
  grassDark: "#2f7d5b",
  roof: "#c75146",
  roofBlue: "#38618c",
  wood: "#8a5a33",
  woodDark: "#5d3a1e",
  cream: "#fff8e7",
  coral: "#ef6f6c",
  violet: "#6c5ce7",
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// Deterministic seeded RNG so the archipelago, its trees and its shells are
// the same world on every visit (and in every screenshot).
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function formatClock(dayT) {
  const hours = Math.floor(dayT * 24);
  const mins = Math.floor((dayT * 24 - hours) * 60);
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function formatElapsed(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Daylight curve: 0 at midnight, 1 at noon, smooth through dawn and dusk.
export function daylight(dayT) {
  return clamp(Math.sin((dayT - 0.25) * Math.PI * 2) * 0.5 + 0.5, 0, 1);
}
