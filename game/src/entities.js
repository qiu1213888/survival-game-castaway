// entities.js — player, wolves and particles.
// One job: create and update the moving things (the castaway, night wolves,
// and short-lived particles like embers, fireflies and wood chips).

import { CONFIG } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    r: CONFIG.PLAYER_RADIUS,
    health: 100,
    hunger: 100,
    facingX: 0,
    facingY: 1,
    moving: false,
    attackCooldown: 0,
    hurtFlash: 0,
  };
}

export function createWolf(x, y) {
  return {
    x,
    y,
    r: 14,
    health: 30,
    speed: CONFIG.WOLF_SPEED,
    state: 'chase', // 'chase' | 'flee'
    attackCooldown: 0,
    animPhase: Math.random() * Math.PI * 2,
  };
}

// Spawn wolves at the island edge for the night. Returns the new wolves.
export function spawnNightWolves(world, player, count) {
  const wolves = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const dist = 420 + Math.random() * 120;
    const wolf = createWolf(
      player.x + Math.cos(angle) * dist,
      player.y + Math.sin(angle) * dist,
    );
    // Keep wolves inside the world bounds.
    wolf.x = Math.max(60, Math.min(CONFIG.COLS * CONFIG.TILE - 60, wolf.x));
    wolf.y = Math.max(60, Math.min(CONFIG.ROWS * CONFIG.TILE - 60, wolf.y));
    wolves.push(wolf);
  }
  return wolves;
}

// Move wolves: chase the player, unless a lit campfire is close —
// then they keep their distance and circle at the edge of the light.
export function updateWolves(wolves, player, campfires, dt) {
  for (const wolf of wolves) {
    wolf.animPhase += dt * 10;
    wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);

    let nearestFireDist = Infinity;
    for (const fire of campfires) {
      if (!fire.lit) continue;
      nearestFireDist = Math.min(nearestFireDist, Math.hypot(fire.x - wolf.x, fire.y - wolf.y));
    }
    const repelled = nearestFireDist < CONFIG.CAMPFIRE_REPEL_RADIUS + 30;

    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    if (repelled) {
      wolf.state = 'flee';
      // Back away from the fire, circling the player at a safe distance.
      const fx = wolf.x - player.x;
      const fy = wolf.y - player.y;
      const fd = Math.hypot(fx, fy) || 1;
      wolf.x += (fx / fd) * wolf.speed * 0.6 * dt;
      wolf.y += (fy / fd) * wolf.speed * 0.6 * dt;
    } else {
      wolf.state = 'chase';
      wolf.x += ux * wolf.speed * dt;
      wolf.y += uy * wolf.speed * dt;
    }

    // Bite when close enough.
    if (dist < player.r + wolf.r + 6 && wolf.attackCooldown <= 0) {
      player.health -= CONFIG.WOLF_DAMAGE;
      player.hurtFlash = 0.4;
      wolf.attackCooldown = CONFIG.WOLF_ATTACK_COOLDOWN_S;
      // The wolf steps back after a bite so it does not stick to the player.
      wolf.x -= ux * 26;
      wolf.y -= uy * 26;
    }
  }
  return wolves;
}

// ---- Particles -------------------------------------------------------------

export function createParticles() {
  return [];
}

export function addParticle(particles, p) {
  particles.push({
    x: p.x,
    y: p.y,
    vx: p.vx || 0,
    vy: p.vy || 0,
    life: p.life || 0.6,
    maxLife: p.life || 0.6,
    size: p.size || 3,
    color: p.color || '#ffffff',
    gravity: p.gravity || 0,
    shrink: p.shrink !== false,
  });
}

// Wood chips flying when a tree is chopped.
export function burstChips(particles, x, y, color) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 120;
    addParticle(particles, {
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      life: 0.5 + Math.random() * 0.4,
      size: 2 + Math.random() * 3,
      color: color || '#c89b5e',
      gravity: 260,
    });
  }
}

// Leaves drifting off a tree.
export function burstLeaves(particles, x, y) {
  for (let i = 0; i < 6; i++) {
    addParticle(particles, {
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 30,
      vy: 20 + Math.random() * 30,
      life: 0.9 + Math.random() * 0.6,
      size: 3 + Math.random() * 3,
      color: Math.random() < 0.5 ? '#4da34a' : '#7cbf5e',
      gravity: 12,
    });
  }
}

// One ember rising from a campfire.
export function spawnEmber(particles, x, y) {
  addParticle(particles, {
    x: x + (Math.random() - 0.5) * 18,
    y: y - 6,
    vx: (Math.random() - 0.5) * 14,
    vy: -30 - Math.random() * 30,
    life: 0.7 + Math.random() * 0.7,
    size: 2 + Math.random() * 2.5,
    color: Math.random() < 0.5 ? '#ffd23d' : '#ff7a1a',
    gravity: -20,
  });
}

// Fireflies wandering at night.
export function spawnFirefly(particles, x, y) {
  addParticle(particles, {
    x,
    y,
    vx: (Math.random() - 0.5) * 24,
    vy: (Math.random() - 0.5) * 24,
    life: 1.6 + Math.random() * 1.2,
    size: 2.5,
    color: '#d8ff7a',
    gravity: 0,
  });
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}
