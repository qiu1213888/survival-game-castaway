// world.js — procedural island generation from a seed.
// One job: build the island (tiles + trees/rocks/bushes/pond) and answer
// queries about it (what tile is here? what can I gather nearby?).

import { CONFIG } from './config.js';
import { createRng } from './random.js';

// Tile ids.
export const TILE = {
  WATER: 0,
  SAND: 1,
  GRASS: 2,
  FOREST: 3,
  ROCK_GROUND: 4,
  POND: 5,
};

export function worldWidthPx() {
  return CONFIG.COLS * CONFIG.TILE;
}

export function worldHeightPx() {
  return CONFIG.ROWS * CONFIG.TILE;
}

// Build a fresh island for the given seed. Deterministic: same seed -> same island.
export function generateWorld(seed) {
  const rng = createRng(seed);
  const { COLS, ROWS } = CONFIG;
  const tiles = new Uint8Array(COLS * ROWS);

  const cx = COLS / 2;
  const cy = ROWS / 2;
  const rx = COLS / 2 - 1.5;
  const ry = ROWS / 2 - 1.5;

  // Base shape: an ellipse island with a sandy rim.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      let t = TILE.WATER;
      if (d <= 0.86) t = TILE.SAND;
      if (d <= 0.72) t = TILE.GRASS;
      tiles[y * COLS + x] = t;
    }
  }

  // Forest blobs: pick a few centres and paint forest floor around them.
  const forestCentres = [];
  for (let i = 0; i < 6; i++) {
    forestCentres.push({
      x: rng.range(cx - rx * 0.55, cx + rx * 0.55),
      y: rng.range(cy - ry * 0.55, cy + ry * 0.55),
      r: rng.range(2.5, 4.5),
    });
  }
  paintBlobs(tiles, forestCentres, TILE.FOREST, TILE.GRASS);

  // Rocky ground patches on the north-east side.
  const rockCentres = [];
  for (let i = 0; i < 3; i++) {
    rockCentres.push({
      x: rng.range(cx + 2, cx + rx * 0.6),
      y: rng.range(cy - ry * 0.6, cy - 1),
      r: rng.range(2, 3.5),
    });
  }
  paintBlobs(tiles, rockCentres, TILE.ROCK_GROUND, TILE.GRASS);

  // A pond: a small round patch of water inside the grass.
  const pond = {
    x: Math.floor(cx - rx * 0.35),
    y: Math.floor(cy + ry * 0.3),
    r: 2.6,
  };
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.hypot(x - pond.x, y - pond.y);
      if (d <= pond.r) tiles[y * COLS + x] = TILE.POND;
    }
  }

  const world = {
    seed,
    tiles,
    trees: [],
    rocks: [],
    bushes: [],
    pond: {
      x: (pond.x + 0.5) * CONFIG.TILE,
      y: (pond.y + 0.5) * CONFIG.TILE,
      r: pond.r * CONFIG.TILE,
    },
  };

  // Scatter gatherable nodes on matching ground.
  scatterNodes(world, rng, TILE.FOREST, 46, 'tree');
  scatterNodes(world, rng, TILE.GRASS, 16, 'tree');
  scatterNodes(world, rng, TILE.ROCK_GROUND, 18, 'rock');
  scatterNodes(world, rng, TILE.GRASS, 8, 'rock');
  scatterNodes(world, rng, TILE.GRASS, 22, 'bush');
  scatterNodes(world, rng, TILE.FOREST, 10, 'bush');

  return world;
}

// Paint circular blobs of `tile` over tiles that currently equal `onlyOver`.
function paintBlobs(tiles, centres, tile, onlyOver) {
  const { COLS, ROWS } = CONFIG;
  for (const c of centres) {
    const r = Math.ceil(c.r);
    for (let y = Math.floor(c.y - r); y <= Math.ceil(c.y + r); y++) {
      for (let x = Math.floor(c.x - r); x <= Math.ceil(c.x + r); x++) {
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        if (Math.hypot(x - c.x, y - c.y) <= c.r && tiles[y * COLS + x] === onlyOver) {
          tiles[y * COLS + x] = tile;
        }
      }
    }
  }
}

// Place `count` nodes of one kind on random tiles of `tileType`.
function scatterNodes(world, rng, tileType, count, kind) {
  const { COLS, ROWS, TILE: TS } = CONFIG;
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard++;
    const tx = rng.int(1, COLS - 2);
    const ty = rng.int(1, ROWS - 2);
    if (world.tiles[ty * COLS + tx] !== tileType) continue;
    const x = (tx + rng.range(0.2, 0.8)) * TS;
    const y = (ty + rng.range(0.2, 0.8)) * TS;
    if (tooCloseTo(world, x, y, 42)) continue;
    if (kind === 'tree') {
      world.trees.push({ x, y, hp: CONFIG.TREE_HITS, maxHp: CONFIG.TREE_HITS, sway: rng.range(0, Math.PI * 2) });
    } else if (kind === 'rock') {
      world.rocks.push({ x, y, hp: CONFIG.ROCK_HITS, maxHp: CONFIG.ROCK_HITS, size: rng.range(16, 24) });
    } else {
      world.bushes.push({ x, y, hp: CONFIG.BUSH_HITS, maxHp: CONFIG.BUSH_HITS, berries: true });
    }
    placed++;
  }
}

function tooCloseTo(world, x, y, dist) {
  for (const list of [world.trees, world.rocks, world.bushes]) {
    for (const n of list) {
      if (Math.hypot(n.x - x, n.y - y) < dist) return true;
    }
  }
  return false;
}

// Tile id at a pixel position; water outside the map.
export function tileAt(world, px, py) {
  const tx = Math.floor(px / CONFIG.TILE);
  const ty = Math.floor(py / CONFIG.TILE);
  if (tx < 0 || ty < 0 || tx >= CONFIG.COLS || ty >= CONFIG.ROWS) return TILE.WATER;
  return world.tiles[ty * CONFIG.COLS + tx];
}

// The player can walk on land, but not into sea or pond water.
export function isWalkable(world, px, py) {
  const t = tileAt(world, px, py);
  return t !== TILE.WATER && t !== TILE.POND;
}

// Find the nearest gatherable node within `range` of (px, py).
// Returns { kind: 'tree'|'rock'|'bush', node, dist } or null.
export function nearestInteractable(world, px, py, range) {
  let best = null;
  let bestDist = range;
  const check = (list, kind) => {
    for (const node of list) {
      const d = Math.hypot(node.x - px, node.y - py);
      if (d < bestDist) {
        bestDist = d;
        best = { kind, node, dist: d };
      }
    }
  };
  check(world.trees, 'tree');
  check(world.rocks, 'rock');
  check(world.bushes, 'bush');
  return best;
}

// Find a sandy beach tile near the island edge — the castaway's landing spot.
export function findBeachSpawn(world) {
  const { COLS, ROWS, TILE: TS } = CONFIG;
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (world.tiles[y * COLS + x] === TILE.SAND) {
        return { x: (x + 0.5) * TS, y: (y + 0.5) * TS };
      }
    }
  }
  return { x: worldWidthPx() / 2, y: worldHeightPx() / 2 };
}

// Find a grass tile close to the island centre — a good camp spot.
export function findCampSpot(world) {
  const { COLS, ROWS, TILE: TS } = CONFIG;
  const cx = Math.floor(COLS / 2);
  const cy = Math.floor(ROWS / 2);
  for (let r = 0; r < 8; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1) continue;
        if (world.tiles[y * COLS + x] === TILE.GRASS) {
          return { x: (x + 0.5) * TS, y: (y + 0.5) * TS };
        }
      }
    }
  }
  return { x: worldWidthPx() / 2, y: worldHeightPx() / 2 };
}
