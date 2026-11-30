// config.js — all tuning constants for Castaway 荒岛余生.
// One job: hold the numbers so the rest of the game never hard-codes them.
export const CONFIG = {
  CANVAS_W: 1280,
  CANVAS_H: 720,

  // World grid. The island is bigger than one screen; the camera follows the player.
  TILE: 48,
  COLS: 40,
  ROWS: 30,

  // A full day lasts about 90 seconds.
  DAY_LENGTH_S: 90,
  DAYS_TO_WIN: 3,

  PLAYER_SPEED: 230,
  PLAYER_RADIUS: 16,
  INTERACT_RANGE: 110,

  // Hunger drains 100 -> 0 in about 200 seconds without food.
  HUNGER_DRAIN_PER_S: 0.5,
  STARVE_DAMAGE_PER_S: 4,
  BERRY_FOOD: 25,
  BERRY_HEAL: 4,

  // Wolves.
  WOLF_SPEED: 150,
  WOLF_DAMAGE: 12,
  WOLF_ATTACK_COOLDOWN_S: 1.0,
  WOLVES_PER_NIGHT: 3,
  CAMPFIRE_REPEL_RADIUS: 190,

  // Campfire light radius (visual + wolf repel uses the same number).
  CAMPFIRE_LIGHT_RADIUS: 190,
  SHELTER_HEAL_PER_S: 3,
  CAMPFIRE_WARMTH_HEAL_PER_S: 1,

  // Gathering: hits needed to finish a node.
  TREE_HITS: 3,
  ROCK_HITS: 3,
  BUSH_HITS: 2,
  WOOD_PER_TREE: 3,
  STONE_PER_ROCK: 3,
  BERRIES_PER_BUSH: 3,
  FIBER_PER_BUSH: 1,

  // Crafting costs.
  COSTS: {
    campfire: { wood: 5, stone: 3 },
    shelter: { wood: 8, stone: 0 },
    torch: { wood: 2, fiber: 2 },
    spear: { wood: 3, stone: 2 },
  },

  // Palettes: day is warm and bright, night is deep blue.
  PALETTE: {
    waterDeep: '#1d5f8a',
    waterShallow: '#2f86b8',
    pond: '#3f9ec4',
    sand: '#e8d29a',
    grass: '#69a84f',
    grassLight: '#7cbf5e',
    forestFloor: '#4d8a3d',
    rockGround: '#8a8a86',
    treeTrunk: '#7a4a2b',
    treeLeaves: '#2f7a33',
    treeLeavesLight: '#4da34a',
    rock: '#9a9a94',
    rockDark: '#6f6f6a',
    berryBush: '#3c7a2e',
    berry: '#d43d5e',
    playerSkin: '#f2c89b',
    playerShirt: '#e2574c',
    playerPants: '#3b5b8c',
    wolf: '#5a5a66',
    wolfEye: '#ffcf3d',
    campfireStone: '#8d8d88',
    fireCore: '#ffd23d',
    fireMid: '#ff7a1a',
    fireOuter: '#e23d1a',
    shelterWood: '#8a5a2e',
    shelterRoof: '#5d7a3a',
    hudBg: 'rgba(10, 18, 10, 0.72)',
    hudText: '#ffffff',
    hudAccent: '#ffd23d',
  },
};

// Hotbar slots shown at the bottom of the screen (keys 1-4).
export const HOTBAR_SLOTS = [
  { key: 'wood', label: '木头', icon: '🪵' },
  { key: 'stone', label: '石头', icon: '🪨' },
  { key: 'berries', label: '浆果', icon: '🫐' },
  { key: 'fiber', label: '纤维', icon: '🌿' },
];

// Crafting recipes shown in the B menu.
export const RECIPES = [
  { id: 'campfire', name: '篝火', desc: '照明取暖，驱赶野狼', cost: { wood: 5, stone: 3 } },
  { id: 'shelter', name: '庇护所', desc: '靠近可缓慢回血', cost: { wood: 8, stone: 0 } },
  { id: 'torch', name: '火把', desc: '夜里随身照明', cost: { wood: 2, fiber: 2 } },
  { id: 'spear', name: '长矛', desc: '按 E 可击退野狼', cost: { wood: 3, stone: 2 } },
];
