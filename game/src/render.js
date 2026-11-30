// render.js — everything drawn on screen.
// One job: turn the game state into pixels — world, characters, campfire
// light, day/night, particles, HUD, menus and end screens. Visuals are kept
// big and high-contrast so they still read at small screenshot sizes.

import { CONFIG, HOTBAR_SLOTS, RECIPES } from './config.js';
import { TILE } from './world.js';

const P = CONFIG.PALETTE;

// How dark the night overlay is at a given time of day (0..1).
// 0.00 dawn, 0.25 noon, 0.50 dusk, 0.55-0.95 night, 1.00 next dawn.
export function darknessAt(t) {
  if (t < 0.5) return 0;
  if (t < 0.58) return ((t - 0.5) / 0.08) * 0.7;
  if (t < 0.9) return 0.7;
  if (t < 0.98) return 0.7 * (1 - (t - 0.9) / 0.08);
  return 0;
}

export function isNight(t) {
  return darknessAt(t) > 0.25;
}

// Camera follows the player, clamped to the island bounds.
function cameraFor(state) {
  const w = CONFIG.COLS * CONFIG.TILE;
  const h = CONFIG.ROWS * CONFIG.TILE;
  const x = Math.max(0, Math.min(w - CONFIG.CANVAS_W, state.player.x - CONFIG.CANVAS_W / 2));
  const y = Math.max(0, Math.min(h - CONFIG.CANVAS_H, state.player.y - CONFIG.CANVAS_H / 2));
  return { x, y };
}

export function draw(ctx, state) {
  const { timeOfDay } = state;
  ctx.clearRect(0, 0, CONFIG.CANVAS_W, CONFIG.CANVAS_H);

  if (state.mode === 'title') {
    drawIslandBackdrop(ctx, state);
    drawTitle(ctx, state);
    return;
  }

  const cam = cameraFor(state);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  drawTiles(ctx, state, cam);
  drawPond(ctx, state);
  drawStructures(ctx, state);
  drawNodes(ctx, state);
  drawWolves(ctx, state);
  drawPlayer(ctx, state);
  drawParticles(ctx, state);
  drawInteractPrompt(ctx, state);

  ctx.restore();

  // Night darkness + warm light pools (drawn in screen space).
  const dark = darknessAt(timeOfDay);
  if (dark > 0) {
    ctx.fillStyle = `rgba(6, 10, 38, ${dark})`;
    ctx.fillRect(0, 0, CONFIG.CANVAS_W, CONFIG.CANVAS_H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fire of state.campfires) {
      if (!fire.lit) continue;
      const sx = fire.x - cam.x;
      const sy = fire.y - cam.y;
      const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, CONFIG.CAMPFIRE_LIGHT_RADIUS);
      g.addColorStop(0, 'rgba(255, 190, 60, 0.55)');
      g.addColorStop(0.5, 'rgba(255, 120, 30, 0.22)');
      g.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, CONFIG.CAMPFIRE_LIGHT_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.hasTorch) {
      const sx = state.player.x - cam.x;
      const sy = state.player.y - cam.y;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 110);
      g.addColorStop(0, 'rgba(255, 200, 90, 0.45)');
      g.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, 110, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSunMoon(ctx, state);
  drawHUD(ctx, state);
  if (state.craftingOpen) drawCraftingMenu(ctx, state);
  if (state.mode === 'win') drawWin(ctx, state);
  if (state.mode === 'gameover') drawGameOver(ctx, state);
}

// ---- World ---------------------------------------------------------------

function drawIslandBackdrop(ctx, state) {
  // Title screen shows the island from above, centred.
  const cam = { x: (CONFIG.COLS * CONFIG.TILE - CONFIG.CANVAS_W) / 2, y: (CONFIG.ROWS * CONFIG.TILE - CONFIG.CANVAS_H) / 2 };
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawTiles(ctx, state, cam);
  drawPond(ctx, state);
  drawNodes(ctx, state);
  ctx.restore();
  ctx.fillStyle = 'rgba(6, 14, 30, 0.45)';
  ctx.fillRect(0, 0, CONFIG.CANVAS_W, CONFIG.CANVAS_H);
}

function drawTiles(ctx, state, cam) {
  const T = CONFIG.TILE;
  const x0 = Math.max(0, Math.floor(cam.x / T));
  const y0 = Math.max(0, Math.floor(cam.y / T));
  const x1 = Math.min(CONFIG.COLS - 1, Math.ceil((cam.x + CONFIG.CANVAS_W) / T));
  const y1 = Math.min(CONFIG.ROWS - 1, Math.ceil((cam.y + CONFIG.CANVAS_H) / T));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = state.world.tiles[y * CONFIG.COLS + x];
      const px = x * T;
      const py = y * T;
      if (t === TILE.WATER) {
        ctx.fillStyle = ((x + y) % 2 === 0) ? P.waterDeep : P.waterShallow;
        ctx.fillRect(px, py, T, T);
        // Gentle wave lines.
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + T / 2);
        ctx.lineTo(px + T - 8, py + T / 2);
        ctx.stroke();
      } else if (t === TILE.SAND) {
        ctx.fillStyle = P.sand;
        ctx.fillRect(px, py, T, T);
      } else if (t === TILE.GRASS) {
        ctx.fillStyle = ((x * 7 + y * 13) % 3 === 0) ? P.grassLight : P.grass;
        ctx.fillRect(px, py, T, T);
      } else if (t === TILE.FOREST) {
        ctx.fillStyle = P.forestFloor;
        ctx.fillRect(px, py, T, T);
      } else if (t === TILE.ROCK_GROUND) {
        ctx.fillStyle = P.rockGround;
        ctx.fillRect(px, py, T, T);
        ctx.fillStyle = P.rockDark;
        ctx.beginPath();
        ctx.arc(px + 12, py + 14, 3, 0, Math.PI * 2);
        ctx.arc(px + 34, py + 30, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === TILE.POND) {
        ctx.fillStyle = P.pond;
        ctx.fillRect(px, py, T, T);
      }
    }
  }
}

function drawPond(ctx, state) {
  const pond = state.world.pond;
  ctx.fillStyle = P.pond;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.r, pond.r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.r * 0.6, pond.r * 0.45, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawNodes(ctx, state) {
  // Rocks first (low), then bushes, then trees (tall, drawn last).
  for (const rock of state.world.rocks) {
    ctx.fillStyle = P.rockDark;
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.size, rock.y + 8);
    ctx.lineTo(rock.x - rock.size * 0.5, rock.y - rock.size);
    ctx.lineTo(rock.x + rock.size * 0.6, rock.y - rock.size * 0.8);
    ctx.lineTo(rock.x + rock.size, rock.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = P.rock;
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.size * 0.7, rock.y + 6);
    ctx.lineTo(rock.x - rock.size * 0.3, rock.y - rock.size * 0.7);
    ctx.lineTo(rock.x + rock.size * 0.5, rock.y - rock.size * 0.5);
    ctx.lineTo(rock.x + rock.size * 0.7, rock.y + 6);
    ctx.closePath();
    ctx.fill();
    drawHpBar(ctx, rock.x, rock.y - rock.size - 12, rock.hp, rock.maxHp);
  }
  for (const bush of state.world.bushes) {
    ctx.fillStyle = P.berryBush;
    ctx.beginPath();
    ctx.arc(bush.x - 10, bush.y, 13, 0, Math.PI * 2);
    ctx.arc(bush.x + 10, bush.y, 13, 0, Math.PI * 2);
    ctx.arc(bush.x, bush.y - 10, 14, 0, Math.PI * 2);
    ctx.fill();
    if (bush.berries) {
      ctx.fillStyle = P.berry;
      for (const [ox, oy] of [[-8, -4], [6, -8], [0, 4], [10, 2]]) {
        ctx.beginPath();
        ctx.arc(bush.x + ox, bush.y + oy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawHpBar(ctx, bush.x, bush.y - 26, bush.hp, bush.maxHp);
  }
  for (const tree of state.world.trees) {
    const sway = Math.sin(state.time * 1.2 + tree.sway) * 3;
    ctx.fillStyle = P.treeTrunk;
    ctx.fillRect(tree.x - 5, tree.y - 6, 10, 26);
    ctx.fillStyle = P.treeLeaves;
    ctx.beginPath();
    ctx.arc(tree.x + sway, tree.y - 26, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.treeLeavesLight;
    ctx.beginPath();
    ctx.arc(tree.x + sway - 8, tree.y - 32, 15, 0, Math.PI * 2);
    ctx.fill();
    drawHpBar(ctx, tree.x, tree.y - 56, tree.hp, tree.maxHp);
  }
}

// Small durability bar above a node, only while it has been hit.
function drawHpBar(ctx, x, y, hp, maxHp) {
  if (hp >= maxHp) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 18, y, 36, 6);
  ctx.fillStyle = '#ffd23d';
  ctx.fillRect(x - 17, y + 1, 34 * (hp / maxHp), 4);
}

function drawStructures(ctx, state) {
  for (const shelter of state.shelters) {
    ctx.fillStyle = P.shelterWood;
    ctx.fillRect(shelter.x - 34, shelter.y - 6, 68, 8);
    ctx.fillStyle = P.shelterRoof;
    ctx.beginPath();
    ctx.moveTo(shelter.x - 38, shelter.y - 4);
    ctx.lineTo(shelter.x, shelter.y - 46);
    ctx.lineTo(shelter.x + 38, shelter.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.moveTo(shelter.x - 14, shelter.y - 4);
    ctx.lineTo(shelter.x, shelter.y - 28);
    ctx.lineTo(shelter.x + 14, shelter.y - 4);
    ctx.closePath();
    ctx.fill();
  }
  for (const fire of state.campfires) {
    // Stone ring.
    ctx.fillStyle = P.campfireStone;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fire.x - 12, fire.y + 4);
    ctx.lineTo(fire.x + 12, fire.y - 4);
    ctx.moveTo(fire.x + 12, fire.y + 4);
    ctx.lineTo(fire.x - 12, fire.y - 4);
    ctx.stroke();
    if (fire.lit) {
      // Animated flame: two flickering layers.
      const flick = Math.sin(state.time * 9 + fire.x) * 4;
      ctx.fillStyle = P.fireOuter;
      ctx.beginPath();
      ctx.moveTo(fire.x - 13, fire.y);
      ctx.quadraticCurveTo(fire.x - 8, fire.y - 26 - flick, fire.x, fire.y - 34 - flick);
      ctx.quadraticCurveTo(fire.x + 8, fire.y - 26 - flick, fire.x + 13, fire.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = P.fireCore;
      ctx.beginPath();
      ctx.moveTo(fire.x - 7, fire.y);
      ctx.quadraticCurveTo(fire.x - 4, fire.y - 16 - flick, fire.x, fire.y - 22 - flick);
      ctx.quadraticCurveTo(fire.x + 4, fire.y - 16 - flick, fire.x + 7, fire.y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// ---- Characters ------------------------------------------------------------

function drawPlayer(ctx, state) {
  const p = state.player;
  const bob = p.moving ? Math.sin(state.time * 12) * 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 16, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = P.playerShirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 4 + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  ctx.fillStyle = P.playerSkin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = '#4a2f1d';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 15 + bob, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  // Facing tick.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(p.x + p.facingX * 6, p.y - 12 + bob + p.facingY * 4, 2, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand.
  if (state.hasSpear) {
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + 12, p.y + 14);
    ctx.lineTo(p.x + 22, p.y - 18);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(p.x + 22, p.y - 18);
    ctx.lineTo(p.x + 18, p.y - 8);
    ctx.lineTo(p.x + 26, p.y - 10);
    ctx.closePath();
    ctx.fill();
  }
  // Torch glow dot.
  if (state.hasTorch) {
    ctx.fillStyle = P.fireCore;
    ctx.beginPath();
    ctx.arc(p.x - 14, p.y - 4 + bob, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hurt flash ring.
  if (p.hurtFlash > 0) {
    ctx.strokeStyle = `rgba(255, 40, 40, ${Math.min(1, p.hurtFlash * 2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolves(ctx, state) {
  for (const wolf of state.wolves) {
    const bob = Math.sin(wolf.animPhase) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + 10, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.wolf;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + bob, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head + ears.
    const dir = wolf.x < state.player.x ? 1 : -1;
    ctx.beginPath();
    ctx.arc(wolf.x + dir * 16, wolf.y - 4 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x + dir * 12, wolf.y - 10 + bob);
    ctx.lineTo(wolf.x + dir * 10, wolf.y - 18 + bob);
    ctx.lineTo(wolf.x + dir * 18, wolf.y - 11 + bob);
    ctx.closePath();
    ctx.fill();
    // Tail.
    ctx.strokeStyle = P.wolf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wolf.x - dir * 16, wolf.y + bob);
    ctx.lineTo(wolf.x - dir * 26, wolf.y - 6 + bob);
    ctx.stroke();
    // Glowing eyes.
    ctx.fillStyle = P.wolfEye;
    ctx.beginPath();
    ctx.arc(wolf.x + dir * 18, wolf.y - 6 + bob, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.shrink ? p.size * a + 0.5 : p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawInteractPrompt(ctx, state) {
  const t = state.chopTarget;
  if (!t) return;
  const labels = { tree: '砍树', rock: '采矿', bush: '采浆果' };
  const label = labels[t.kind] || '互动';
  ctx.font = 'bold 20px sans-serif';
  const text = `按 E / 点击：${label}`;
  const w = ctx.measureText(text).width + 20;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, t.node.x - w / 2, t.node.y - 78, w, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, t.node.x, t.node.y - 62);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// ---- Sky, HUD, menus, screens --------------------------------------------

function drawSunMoon(ctx, state) {
  const t = state.timeOfDay;
  const cx = CONFIG.CANVAS_W - 90;
  const cy = 86;
  const r = 60;
  // Sun arcs across the day, moon across the night.
  if (t <= 0.55) {
    const a = Math.PI * (t / 0.55);
    const x = cx - Math.cos(a) * r;
    const y = cy + 40 - Math.sin(a) * 55;
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 61, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 27, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const a = Math.PI * ((t - 0.55) / 0.45);
    const x = cx - Math.cos(a) * r;
    const y = cy + 40 - Math.sin(a) * 55;
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9c2d4';
    ctx.beginPath();
    ctx.arc(x - 5, y - 3, 4, 0, Math.PI * 2);
    ctx.arc(x + 5, y + 5, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHUD(ctx, state) {
  const p = state.player;
  // Top-left status panel.
  ctx.fillStyle = P.hudBg;
  roundRect(ctx, 16, 14, 420, 108, 12);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`第 ${state.day} 天 / 共 3 天`, 32, 40);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#cfe8c0';
  ctx.fillText(objectiveText(state), 32, 68);

  // Health bar.
  bar(ctx, 32, 84, 190, 22, p.health / 100, '#e23d3d', '生命');
  // Hunger bar.
  bar(ctx, 238, 84, 180, 22, p.hunger / 100, '#ff9f1a', '饥饿');

  // Inventory grid, bottom-left.
  const inv = state.inventory;
  ctx.fillStyle = P.hudBg;
  roundRect(ctx, 16, CONFIG.CANVAS_H - 118, 250, 102, 12);
  ctx.fill();
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('背包', 32, CONFIG.CANVAS_H - 96);
  ctx.font = '20px sans-serif';
  const items = [
    ['🪵 木头', inv.wood],
    ['🪨 石头', inv.stone],
    ['🫐 浆果', inv.berries],
    ['🌿 纤维', inv.fiber],
  ];
  items.forEach(([label, count], i) => {
    const x = 32 + (i % 2) * 120;
    const y = CONFIG.CANVAS_H - 66 + Math.floor(i / 2) * 30;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${label} × ${count}`, x, y);
  });

  // Hotbar, bottom-centre.
  const slotW = 86;
  const totalW = slotW * HOTBAR_SLOTS.length + 10 * (HOTBAR_SLOTS.length - 1);
  let hx = (CONFIG.CANVAS_W - totalW) / 2;
  const hy = CONFIG.CANVAS_H - 84;
  HOTBAR_SLOTS.forEach((slot, i) => {
    const selected = i === state.selectedSlot;
    ctx.fillStyle = selected ? 'rgba(255, 210, 61, 0.9)' : P.hudBg;
    roundRect(ctx, hx, hy, slotW, 68, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, hx, hy, slotW, 68, 10);
    ctx.stroke();
    ctx.fillStyle = selected ? '#1a1a1a' : '#fff';
    ctx.font = '26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(slot.icon, hx + slotW / 2, hy + 28);
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`${slot.label} ×${inv[slot.key]}`, hx + slotW / 2, hy + 54);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = selected ? '#1a1a1a' : '#bbb';
    ctx.fillText(`[${i + 1}]`, hx + slotW / 2, hy + 12);
    hx += slotW + 10;
  });
  ctx.textAlign = 'left';

  // Controls hint, bottom-right.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, CONFIG.CANVAS_W - 316, CONFIG.CANVAS_H - 52, 300, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText('WASD 移动 · E 互动 · B 合成 · 3 吃浆果', CONFIG.CANVAS_W - 304, CONFIG.CANVAS_H - 34);

  // Toast message.
  if (state.messageTimer > 0 && state.message) {
    ctx.font = 'bold 24px sans-serif';
    const w = ctx.measureText(state.message).width + 32;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    roundRect(ctx, (CONFIG.CANVAS_W - w) / 2, 138, w, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, CONFIG.CANVAS_W / 2, 161);
    ctx.textAlign = 'left';
  }

  // Night warning.
  if (isNight(state.timeOfDay) && state.wolves.length > 0) {
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ff6b6b';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ 夜里有野狼出没！靠近篝火！', CONFIG.CANVAS_W / 2, 200);
    ctx.textAlign = 'left';
  }
}

function objectiveText(state) {
  if (state.day <= 3) {
    const need = [];
    if (state.campfires.length === 0) need.push('造一个篝火');
    if (state.shelters.length === 0) need.push('搭一个庇护所');
    if (need.length > 0) return `目标：活过 3 天 · ${need.join('、')}`;
    return '目标：活过 3 天，守住营地';
  }
  return '目标：活过 3 天';
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${Math.ceil(frac * 100)}`, x + 8, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawCraftingMenu(ctx, state) {
  const w = 560;
  const h = 400;
  const x = (CONFIG.CANVAS_W - w) / 2;
  const y = (CONFIG.CANVAS_H - h) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, CONFIG.CANVAS_W, CONFIG.CANVAS_H);
  ctx.fillStyle = '#1d2b1a';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23d';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('🔨 合成 (B 关闭)', x + w / 2, y + 48);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#cfe8c0';
  ctx.fillText('按 1-4 合成 · 材料不足会提示', x + w / 2, y + 82);

  RECIPES.forEach((r, i) => {
    const ry = y + 110 + i * 66;
    const owned = r.id === 'campfire' ? state.campfires.length : r.id === 'shelter' ? state.shelters.length : 0;
    const canAfford = canAffordCost(state.inventory, r.cost);
    ctx.fillStyle = canAfford ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 24, ry, w - 48, 56, 10);
    ctx.fill();
    ctx.fillStyle = canAfford ? '#fff' : '#999';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${i + 1}] ${r.name}  ${r.desc}`, x + 44, ry + 24);
    ctx.font = '19px sans-serif';
    ctx.fillStyle = canAfford ? '#ffd23d' : '#c66';
    const costText = Object.entries(r.cost)
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${k === 'wood' ? '木头' : k === 'stone' ? '石头' : '纤维'} ${v}`)
      .join(' + ');
    ctx.fillText(costText + (owned ? ` · 已有 ${owned}` : ''), x + 44, ry + 46);
    if (r.id === 'torch' && state.hasTorch) {
      ctx.fillStyle = '#7cbf5e';
      ctx.fillText('已拥有', x + w - 110, ry + 24);
    }
    if (r.id === 'spear' && state.hasSpear) {
      ctx.fillStyle = '#7cbf5e';
      ctx.fillText('已拥有', x + w - 110, ry + 24);
    }
  });
  ctx.textAlign = 'left';
}

function canAffordCost(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
}

function drawTitle(ctx, state) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('🏝️ Castaway', CONFIG.CANVAS_W / 2, 210);
  ctx.font = 'bold 54px sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('荒岛余生', CONFIG.CANVAS_W / 2, 285);
  ctx.font = '26px sans-serif';
  ctx.fillStyle = '#e8f5e0';
  ctx.fillText('流落荒岛，收集木材石头，造篝火搭庇护所，躲过夜里的野狼，活过 3 天！', CONFIG.CANVAS_W / 2, 345);

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, CONFIG.CANVAS_W / 2 - 330, 390, 660, 150, 14);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '23px sans-serif';
  const lines = [
    'WASD / 方向键：移动　　E / 鼠标点击：砍树 · 采矿 · 采浆果',
    '1-4：切换物品栏　　按 3 再按空格：吃浆果',
    'B：合成菜单（篝火 / 庇护所 / 火把 / 长矛）',
    '夜里野狼出没，待在篝火光圈里就安全',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, CONFIG.CANVAS_W / 2, 428 + i * 32);
  });

  const pulse = 0.6 + Math.sin(state.time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('点击或按 Enter 开始', CONFIG.CANVAS_W / 2, 600);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawWin(ctx, state) {
  overlayScreen(ctx, '🎉 你活下来了！', '你在荒岛上活过了 3 天，获救的船正在靠近……', '#ffd23d', state);
}

function drawGameOver(ctx, state) {
  overlayScreen(
    ctx,
    '💀 游戏结束',
    `你在荒岛上坚持了 ${Math.max(1, state.day)} 天。收集更多物资、早点造篝火，再试一次吧！`,
    '#ff6b6b',
    state,
  );
}

function overlayScreen(ctx, title, subtitle, color, state) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, CONFIG.CANVAS_W, CONFIG.CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(title, CONFIG.CANVAS_W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '28px sans-serif';
  ctx.fillText(subtitle, CONFIG.CANVAS_W / 2, 360);
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#cfe8c0';
  ctx.fillText(`存活天数：第 ${Math.max(1, state.day)} 天 · 木头 ${state.inventory.wood} · 石头 ${state.inventory.stone} · 浆果 ${state.inventory.berries}`, CONFIG.CANVAS_W / 2, 420);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('按 R 重新开始', CONFIG.CANVAS_W / 2, 500);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
