// main.js — game loop and state machine.
// One job: own the game state, run the loop, and wire input to the rules
// (move, gather, craft, hunger/health, day counter, win / game over).

import { CONFIG, HOTBAR_SLOTS, RECIPES } from './config.js';
import { generateWorld, findBeachSpawn, isWalkable, nearestInteractable } from './world.js';
import {
  createPlayer,
  spawnNightWolves,
  updateWolves,
  createParticles,
  burstChips,
  burstLeaves,
  spawnEmber,
  spawnFirefly,
  updateParticles,
} from './entities.js';
import { createInput, wasPressed, wasClicked, moveDirection, endFrame } from './input.js';
import { draw, isNight } from './render.js';
import { applyShot, readShotParams } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

// ---- Game state ------------------------------------------------------------

function freshState(seed) {
  const world = generateWorld(seed);
  const beach = findBeachSpawn(world);
  return {
    mode: 'title', // 'title' | 'playing' | 'win' | 'gameover'
    seed,
    world,
    player: createPlayer(beach.x, beach.y),
    wolves: [],
    particles: createParticles(),
    day: 1,
    timeOfDay: 0.08, // morning of day 1
    time: 0, // total elapsed seconds (drives animations)
    inventory: { wood: 0, stone: 0, berries: 2, fiber: 0 },
    campfires: [],
    shelters: [],
    hasTorch: false,
    hasSpear: false,
    selectedSlot: 2, // berries — the edible slot
    craftingOpen: false,
    message: '',
    messageTimer: 0,
    chopTarget: null,
    nightSpawned: false,
    frozen: false, // true in ?shot= mode: the scene never advances
    stats: { chopped: 0, mined: 0, picked: 0 },
  };
}

let state = freshState((Math.random() * 1e9) | 0);

// Deterministic shot mode: ?shot=start|gather|night|built&seed=n
const shotParams = readShotParams();
if (shotParams) {
  applyShot(state, shotParams.shot, shotParams.seed);
}

function showMessage(text) {
  state.message = text;
  state.messageTimer = 2.5;
}

// ---- Gathering -------------------------------------------------------------

function tryInteract() {
  const p = state.player;
  // Spear attack: if a wolf is close and we hold a spear, drive it off.
  if (state.hasSpear) {
    for (let i = state.wolves.length - 1; i >= 0; i--) {
      const wolf = state.wolves[i];
      if (Math.hypot(wolf.x - p.x, wolf.y - p.y) < 80) {
        wolf.health -= 20;
        wolf.x += (wolf.x - p.x) * 0.6;
        wolf.y += (wolf.y - p.y) * 0.6;
        if (wolf.health <= 0) {
          state.wolves.splice(i, 1);
          showMessage('你用长矛赶走了野狼！');
        } else {
          showMessage('你用长矛击退了野狼！');
        }
        return;
      }
    }
  }

  const hit = nearestInteractable(state.world, p.x, p.y, CONFIG.INTERACT_RANGE);
  if (!hit) {
    showMessage('附近没有可采集的东西');
    return;
  }
  hit.node.hp -= 1;
  if (hit.kind === 'tree') {
    burstChips(state.particles, hit.node.x, hit.node.y - 10, '#c89b5e');
    burstLeaves(state.particles, hit.node.x, hit.node.y - 30);
  } else if (hit.kind === 'rock') {
    burstChips(state.particles, hit.node.x, hit.node.y - 8, '#9a9a94');
  } else {
    burstLeaves(state.particles, hit.node.x, hit.node.y - 8);
  }

  if (hit.node.hp > 0) return;

  // Node exhausted — collect the yield and remove it.
  if (hit.kind === 'tree') {
    state.inventory.wood += CONFIG.WOOD_PER_TREE;
    state.stats.chopped += 1;
    state.world.trees = state.world.trees.filter((t) => t !== hit.node);
    showMessage(`砍倒一棵树，获得木头 ×${CONFIG.WOOD_PER_TREE}`);
  } else if (hit.kind === 'rock') {
    state.inventory.stone += CONFIG.STONE_PER_ROCK;
    state.stats.mined += 1;
    state.world.rocks = state.world.rocks.filter((r) => r !== hit.node);
    showMessage(`开采了石头 ×${CONFIG.STONE_PER_ROCK}`);
  } else {
    state.inventory.berries += CONFIG.BERRIES_PER_BUSH;
    state.inventory.fiber += CONFIG.FIBER_PER_BUSH;
    state.stats.picked += 1;
    state.world.bushes = state.world.bushes.filter((b) => b !== hit.node);
    showMessage(`采到浆果 ×${CONFIG.BERRIES_PER_BUSH}、纤维 ×${CONFIG.FIBER_PER_BUSH}`);
  }
}

// ---- Crafting --------------------------------------------------------------

function tryCraft(recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return;
  if ((recipeId === 'torch' && state.hasTorch) || (recipeId === 'spear' && state.hasSpear)) {
    showMessage('你已经拥有这个了');
    return;
  }
  for (const [key, cost] of Object.entries(recipe.cost)) {
    if ((state.inventory[key] || 0) < cost) {
      showMessage('材料不足！');
      return;
    }
  }
  for (const [key, cost] of Object.entries(recipe.cost)) {
    state.inventory[key] -= cost;
  }
  const p = state.player;
  if (recipeId === 'campfire') {
    state.campfires.push({ x: p.x + p.facingX * 46, y: p.y + p.facingY * 46, lit: true });
    showMessage('篝火点燃了！野狼不敢靠近光圈');
  } else if (recipeId === 'shelter') {
    state.shelters.push({ x: p.x + p.facingX * 60, y: p.y + p.facingY * 60 });
    showMessage('庇护所搭好了！靠近它可以回血');
  } else if (recipeId === 'torch') {
    state.hasTorch = true;
    showMessage('火把做好了，夜里随身照明');
  } else if (recipeId === 'spear') {
    state.hasSpear = true;
    showMessage('长矛做好了，按 E 可以击退野狼');
  }
}

// Use the selected hotbar item (Space / Enter). Berries are food.
function useSelectedSlot() {
  const slot = HOTBAR_SLOTS[state.selectedSlot];
  if (!slot) return;
  if (slot.key === 'berries') {
    if (state.inventory.berries <= 0) {
      showMessage('没有浆果了，去灌木丛采一些');
      return;
    }
    state.inventory.berries -= 1;
    state.player.hunger = Math.min(100, state.player.hunger + CONFIG.BERRY_FOOD);
    state.player.health = Math.min(100, state.player.health + CONFIG.BERRY_HEAL);
    showMessage('吃了浆果，恢复了体力');
  } else {
    showMessage(`${slot.label}是建筑材料，按 B 打开合成菜单`);
  }
}

// ---- Update ----------------------------------------------------------------

function update(dt) {
  state.time += dt;
  const p = state.player;
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  state.messageTimer = Math.max(0, state.messageTimer - dt);

  // Title screen: any click or Enter starts.
  if (state.mode === 'title') {
    if (wasPressed(input, 'Enter') || wasClicked(input)) {
      state.mode = 'playing';
      showMessage('收集木材和石头，造一个篝火！');
    }
    endFrame(input);
    return;
  }

  // Win / game over: R restarts.
  if (state.mode === 'win' || state.mode === 'gameover') {
    if (wasPressed(input, 'KeyR') || wasClicked(input)) {
      state = freshState((Math.random() * 1e9) | 0);
      showMessage('新的一天开始了！');
    }
    endFrame(input);
    return;
  }

  // --- Playing ---
  if (!state.frozen) {
    // Day clock.
    state.timeOfDay += dt / CONFIG.DAY_LENGTH_S;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day += 1;
      state.nightSpawned = false;
      state.wolves = [];
      if (state.day > CONFIG.DAYS_TO_WIN) {
        state.mode = 'win';
        endFrame(input);
        return;
      }
      showMessage(`第 ${state.day} 天开始了`);
    }

    // Hunger drains; starving hurts.
    p.hunger = Math.max(0, p.hunger - CONFIG.HUNGER_DRAIN_PER_S * dt);
    if (p.hunger <= 0) {
      p.health -= CONFIG.STARVE_DAMAGE_PER_S * dt;
      if (Math.random() < dt * 0.5) showMessage('你快饿晕了！吃点浆果！');
    }

    // Resting near shelter or campfire slowly heals.
    let nearShelter = false;
    for (const s of state.shelters) {
      if (Math.hypot(s.x - p.x, s.y - p.y) < 130) nearShelter = true;
    }
    let nearFire = false;
    for (const f of state.campfires) {
      if (f.lit && Math.hypot(f.x - p.x, f.y - p.y) < 120) nearFire = true;
    }
    if (nearShelter) p.health = Math.min(100, p.health + CONFIG.SHELTER_HEAL_PER_S * dt);
    else if (nearFire) p.health = Math.min(100, p.health + CONFIG.CAMPFIRE_WARMTH_HEAL_PER_S * dt);

    // Night falls: wolves arrive once per night, leave at dawn.
    if (isNight(state.timeOfDay) && !state.nightSpawned) {
      state.nightSpawned = true;
      const pack = spawnNightWolves(state.world, p, CONFIG.WOLVES_PER_NIGHT);
      state.wolves.push(...pack);
      showMessage('夜幕降临……野狼来了！');
    }
    if (!isNight(state.timeOfDay) && state.wolves.length > 0) {
      state.wolves = [];
    }

    // Ambient particles: embers from fires, fireflies at night.
    for (const f of state.campfires) {
      if (f.lit && Math.random() < dt * 8) spawnEmber(state.particles, f.x, f.y);
    }
    if (isNight(state.timeOfDay) && Math.random() < dt * 2) {
      spawnFirefly(state.particles, p.x + (Math.random() - 0.5) * 500, p.y + (Math.random() - 0.5) * 300);
    }
  }

  updateWolves(state.wolves, p, state.campfires, state.frozen ? 0 : dt);
  updateParticles(state.particles, dt);

  // Crafting menu.
  if (wasPressed(input, 'KeyB')) {
    state.craftingOpen = !state.craftingOpen;
  }
  if (wasPressed(input, 'Escape')) {
    state.craftingOpen = false;
  }
  if (state.craftingOpen) {
    for (let i = 0; i < RECIPES.length; i++) {
      if (wasPressed(input, `Digit${i + 1}`)) tryCraft(RECIPES[i].id);
    }
    endFrame(input);
    return; // paused while crafting
  }

  // Hotbar selection (1-4) and use (Space / Enter).
  for (let i = 0; i < HOTBAR_SLOTS.length; i++) {
    if (wasPressed(input, `Digit${i + 1}`)) state.selectedSlot = i;
  }
  if (wasPressed(input, 'Space') || wasPressed(input, 'Enter')) {
    useSelectedSlot();
  }

  // Movement (WASD / arrows), blocked by water.
  const dir = moveDirection(input);
  p.moving = dir.x !== 0 || dir.y !== 0;
  if (p.moving) {
    p.facingX = dir.x;
    p.facingY = dir.y;
    const step = CONFIG.PLAYER_SPEED * dt;
    const nx = p.x + dir.x * step;
    const ny = p.y + dir.y * step;
    if (isWalkable(state.world, nx + Math.sign(dir.x) * p.r, p.y)) p.x = nx;
    if (isWalkable(state.world, p.x, ny + Math.sign(dir.y) * p.r)) p.y = ny;
    // Clamp to the world.
    p.x = Math.max(p.r, Math.min(CONFIG.COLS * CONFIG.TILE - p.r, p.x));
    p.y = Math.max(p.r, Math.min(CONFIG.ROWS * CONFIG.TILE - p.r, p.y));
  }

  // Interact: E key, or a mouse click (converted to world coordinates).
  let clickedWorld = null;
  if (wasClicked(input)) {
    const camX = Math.max(0, Math.min(CONFIG.COLS * CONFIG.TILE - CONFIG.CANVAS_W, p.x - CONFIG.CANVAS_W / 2));
    const camY = Math.max(0, Math.min(CONFIG.ROWS * CONFIG.TILE - CONFIG.CANVAS_H, p.y - CONFIG.CANVAS_H / 2));
    clickedWorld = { x: input.mouse.clickX + camX, y: input.mouse.clickY + camY };
  }
  if (wasPressed(input, 'KeyE') || clickedWorld) {
    tryInteract();
  }

  // Highlight the nearest gatherable node (frozen shot scenes keep the
  // target the shot set, so the prompt never covers the campfire/shelter).
  if (!state.frozen) state.chopTarget = nearestInteractable(state.world, p.x, p.y, CONFIG.INTERACT_RANGE);

  // Death.
  if (p.health <= 0) {
    p.health = 0;
    state.mode = 'gameover';
  }

  endFrame(input);
}

// ---- Main loop --------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
