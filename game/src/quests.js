// The Lantern Tide: a seven-step main quest chain that walks and sails the
// player across the whole archipelago, plus the free-roam epilogue.
// Each step names its objective, its reward and where the gold star points.

export const QUESTS = [
  {
    id: "meet-mira",
    title: "The Dark Lantern",
    objective: "Meet Mira, the Harbor Keeper, in Brinehaven Port",
    hint: "Follow the gold star north through the port. Press E to talk.",
    target: { x: 762, y: 1242, label: "Mira" },
    reward: "The east-dock skiff is promised to you",
  },
  {
    id: "gather-shards",
    title: "Storm-Glass Shards",
    objective: "Gather 3 lantern shards scattered across Brinehaven Isle",
    hint: "Shards glow gold. Sprint with Shift, dash with Space.",
    target: null, // nearest remaining shard, resolved by the game
    reward: "+30 golden shells' worth of storm-glass",
  },
  {
    id: "sail-to-market",
    title: "Across the Saltwind",
    objective: "Board the skiff and sail east to Odo at Cinder Cay Market",
    hint: "E boards at the dock. WASD sails, Shift catches a gust, E lands ashore.",
    target: { x: 1608, y: 1152, label: "Odo · Cinder Cay Market" },
    reward: "Swift-sail fitted: faster, kinder steering",
  },
  {
    id: "ring-chimes",
    title: "The Wind Knows Your Name",
    objective: "Sail north to the Mistral Windmill Shrine and ring the wind chimes",
    hint: "Land at the south landing and climb to the shrine. Press E at the chimes.",
    target: { x: 1720, y: 405, label: "Mistral Wind Chimes" },
    reward: "Gale ribbon: your dash recharges twice as fast",
  },
  {
    id: "ring-bell",
    title: "The Tide Bell",
    objective: "Sail east to the Tideglass Temple and ring the Tide Bell",
    hint: "Sef keeps the temple steps. The bell hangs in the teal dome.",
    target: { x: 2560, y: 545, label: "Tide Bell · Tideglass Temple" },
    reward: "The bell shakes four star embers loose",
  },
  {
    id: "gather-embers",
    title: "Star Embers",
    objective: "Gather the 4 star embers scattered around Tideglass Isle",
    hint: "Embers burn orange and drift with sparks. Mind the beach crabs.",
    target: null, // nearest remaining ember
    reward: "A lantern-heart: +1 max heart, fully mended",
  },
  {
    id: "light-lantern",
    title: "Light the Great Lantern",
    objective: "Sail west to Gullspire Lighthouse and light the Great Lantern",
    hint: "Land at Gullspire's south landing, climb to Juno, press E at the lamp.",
    target: { x: 520, y: 430, label: "Great Lantern · Gullspire" },
    reward: "The Lantern Tide: every boat finds its way home",
  },
  {
    id: "free-roam",
    title: "The Lantern Tide",
    objective: "The archipelago is lit. Free-roam: find all 30 golden shells",
    hint: "Visit Coralwatch's festival green, or press R to sail the story again.",
    target: { x: 2680, y: 1390, label: "Coralwatch Festival Green" },
    reward: "A lit horizon, wherever you sail",
  },
];

export function questAt(stage) {
  return QUESTS[Math.min(stage, QUESTS.length - 1)];
}
