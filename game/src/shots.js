// shots.js — deterministic scene/shot mode for reproducible screenshots.
// One job: given a shot name (?shot=start|gather|night|built&seed=n),
// rebuild the world from a fixed seed and place the player, time of day,
// inventory and structures so every screenshot of the same shot looks the same.
// The game is frozen in shot mode (no clock, hunger or wolf movement).

import { CONFIG } from './config.js';
import { generateWorld, findBeachSpawn, findCampSpot, nearestInteractable } from './world.js';
import { createPlayer, createWolf, burstChips, spawnEmber } from './entities.js';

export const SHOT_NAMES = ['start', 'gather', 'night', 'built'];

export function applyShot(state, name, seed) {
  const s = seed || 20261129;
  state.world = generateWorld(s);
  state.seed = s;
  state.wolves = [];
  state.particles = [];
  state.campfires = [];
  state.shelters = [];
  state.hasTorch = false;
  state.hasSpear = false;
  state.craftingOpen = false;
  state.chopTarget = null;
  state.message = '';
  state.messageTimer = 0;
  state.frozen = true;
  state.mode = 'playing';
  state.nightSpawned = false;

  const beach = findBeachSpawn(state.world);
  const camp = findCampSpot(state.world);

  if (name === 'gather') {
    // Day 1, mid-morning. Player stands beside a tree, mid-chop,
    // wood chips flying, a few pieces of wood already in the bag.
    state.day = 1;
    state.timeOfDay = 0.3;
    state.inventory = { wood: 3, stone: 0, berries: 2, fiber: 1 };
    const tree = state.world.trees[0];
    state.player = createPlayer(tree.x - 62, tree.y + 10);
    state.player.facingX = 1;
    state.player.facingY = 0;
    tree.hp = 2; // already hit once — the durability bar shows
    state.chopTarget = { kind: 'tree', node: tree };
    burstChips(state.particles, tree.x, tree.y - 10, '#c89b5e');
    burstChips(state.particles, tree.x, tree.y - 20, '#4da34a');
  } else if (name === 'night') {
    // Night, day 1. A lit campfire with embers, wolves circling just
    // outside the light radius.
    state.day = 1;
    state.timeOfDay = 0.72;
    state.inventory = { wood: 6, stone: 4, berries: 3, fiber: 2 };
    state.player = createPlayer(camp.x, camp.y + 40);
    const fire = { x: camp.x + 30, y: camp.y - 10, lit: true };
    state.campfires.push(fire);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const r = CONFIG.CAMPFIRE_REPEL_RADIUS + 25;
      const wolf = createWolf(fire.x + Math.cos(a) * r, fire.y + Math.sin(a) * r);
      wolf.state = 'flee';
      state.wolves.push(wolf);
    }
    for (let i = 0; i < 8; i++) spawnEmber(state.particles, fire.x, fire.y);
  } else if (name === 'built') {
    // Day 3 morning. Shelter + campfire built, a full pack, torch and spear.
    state.day = 3;
    state.timeOfDay = 0.12;
    state.inventory = { wood: 12, stone: 8, berries: 6, fiber: 5 };
    state.hasTorch = true;
    state.hasSpear = true;
    state.player = createPlayer(camp.x, camp.y + 50);
    state.campfires.push({ x: camp.x + 40, y: camp.y - 10, lit: true });
    state.shelters.push({ x: camp.x - 60, y: camp.y - 20 });
    const fire = state.campfires[0];
    for (let i = 0; i < 6; i++) spawnEmber(state.particles, fire.x, fire.y);
  } else {
    // 'start' (default): day 1 morning, the castaway on the beach,
    // the whole island and HUD visible.
    state.day = 1;
    state.timeOfDay = 0.12;
    state.inventory = { wood: 0, stone: 0, berries: 2, fiber: 0 };
    state.player = createPlayer(beach.x, beach.y);
  }
  return state;
}

// Parse ?shot=...&seed=... from the page URL. Returns null when absent.
export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot || !SHOT_NAMES.includes(shot)) return null;
  const seed = parseInt(params.get('seed') || '20261129', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 20261129 };
}

// Find the nearest tree to a point (used by the gather shot fallback).
export function nearestTreeTo(world, x, y) {
  const hit = nearestInteractable(world, x, y, 100000);
  return hit && hit.kind === 'tree' ? hit.node : world.trees[0];
}
