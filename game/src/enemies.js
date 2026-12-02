// Enemy kinds for Prism Arena. Each kind has one readable behaviour the
// player learns by sight: Chasers hunt, Orbiters circle then lunge,
// Splitters burst into minis, Dashers telegraph then streak, and the Bloom
// boss fills the arena with ring bursts and a spiral. Spawning, damage and
// drawing live here; the wave director in world.js decides when they come.

import { ARENA, ENEMY_KINDS, clamp, dist2 } from './config.js';

let nextEnemyId = 1;

export function spawnEnemy(world, kind, x, y) {
  const def = ENEMY_KINDS[kind];
  const waveBoost = 1 + Math.min(0.35, (world.wave - 1) * 0.03);
  const enemy = {
    id: nextEnemyId++,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: kind === 'bloom' ? def.hp + world.wave * 7 : def.hp,
    maxHp: kind === 'bloom' ? def.hp + world.wave * 7 : def.hp,
    speed: def.speed * waveBoost,
    score: def.score,
    color: def.color,
    core: def.core,
    label: def.label,
    age: 0,
    flash: 0,
    phase: world.rng() * Math.PI * 2,
    state: 'enter',
    stateT: 0,
    orbitDir: world.rng() < 0.5 ? -1 : 1,
    targetX: x,
    targetY: y,
    attackT: kind === 'bloom' ? 1.4 : 0,
    spiralT: 0,
    spawnT: 5,
    grazeCooldown: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

export function spawnEnemyBullet(world, x, y, angle, speed) {
  world.enemyBullets.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 5,
    life: 4.5,
    grazed: false,
  });
}

function steerToward(enemy, tx, ty, speed, dt, responsiveness) {
  const dx = tx - enemy.x;
  const dy = ty - enemy.y;
  const len = Math.hypot(dx, dy) || 1;
  const wantX = (dx / len) * speed;
  const wantY = (dy / len) * speed;
  const k = Math.min(1, responsiveness * dt);
  enemy.vx += (wantX - enemy.vx) * k;
  enemy.vy += (wantY - enemy.vy) * k;
}

function keepInArena(enemy) {
  const dx = enemy.x - ARENA.cx;
  const dy = enemy.y - ARENA.cy;
  const d = Math.hypot(dx, dy);
  const max = ARENA.r - enemy.radius * 0.4;
  if (d > max && d > 0) {
    enemy.x = ARENA.cx + (dx / d) * max;
    enemy.y = ARENA.cy + (dy / d) * max;
  }
}

function updateChaser(world, enemy, dt) {
  const wobble = Math.sin(world.time * 3 + enemy.phase) * 26;
  const px = world.player.x + Math.cos(enemy.phase) * wobble * 0.3;
  const py = world.player.y + Math.sin(enemy.phase) * wobble * 0.3;
  steerToward(enemy, px, py, enemy.speed, dt, 3.2);
}

function updateOrbiter(world, enemy, dt) {
  enemy.stateT -= dt;
  const dx = world.player.x - enemy.x;
  const dy = world.player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (enemy.state === 'enter') {
    steerToward(enemy, world.player.x, world.player.y, enemy.speed, dt, 2.6);
    if (dist < 165) {
      enemy.state = 'orbit';
      enemy.stateT = 1.4 + world.rng() * 0.7;
    }
  } else if (enemy.state === 'orbit') {
    const radialX = dx / dist;
    const radialY = dy / dist;
    const tangentX = -radialY * enemy.orbitDir;
    const tangentY = radialX * enemy.orbitDir;
    const hold = clamp((dist - 150) / 60, -1, 1);
    enemy.vx = (tangentX * 150 + radialX * hold * 90);
    enemy.vy = (tangentY * 150 + radialY * hold * 90);
    if (enemy.stateT <= 0) {
      enemy.state = 'lunge';
      enemy.stateT = 0.62;
      enemy.targetX = world.player.x;
      enemy.targetY = world.player.y;
      steerToward(enemy, enemy.targetX, enemy.targetY, 350, dt, 30);
    }
  } else {
    if (enemy.stateT <= 0) {
      enemy.state = 'enter';
      enemy.orbitDir = world.rng() < 0.5 ? -1 : 1;
    }
  }
}

function updateDasher(world, enemy, dt) {
  enemy.stateT -= dt;
  const dist = Math.sqrt(dist2(enemy.x, enemy.y, world.player.x, world.player.y));
  if (enemy.state === 'enter') {
    steerToward(enemy, world.player.x, world.player.y, enemy.speed, dt, 2.4);
    if (dist < 215) {
      enemy.state = 'stalk';
      enemy.stateT = 0.7 + world.rng() * 0.5;
    }
  } else if (enemy.state === 'stalk') {
    const dx = world.player.x - enemy.x;
    const dy = world.player.y - enemy.y;
    const len = Math.hypot(dx, dy) || 1;
    enemy.vx = (-dy / len) * 70 * enemy.orbitDir;
    enemy.vy = (dx / len) * 70 * enemy.orbitDir;
    enemy.targetX = world.player.x;
    enemy.targetY = world.player.y;
    if (enemy.stateT <= 0) {
      enemy.state = 'telegraph';
      enemy.stateT = 0.55;
      enemy.vx = 0;
      enemy.vy = 0;
    }
  } else if (enemy.state === 'telegraph') {
    enemy.targetX = world.player.x;
    enemy.targetY = world.player.y;
    if (enemy.stateT <= 0) {
      const dx = enemy.targetX - enemy.x;
      const dy = enemy.targetY - enemy.y;
      const len = Math.hypot(dx, dy) || 1;
      enemy.vx = (dx / len) * 540;
      enemy.vy = (dy / len) * 540;
      enemy.state = 'dash';
      enemy.stateT = 0.42;
    }
  } else if (enemy.state === 'dash') {
    if (enemy.stateT <= 0) {
      enemy.state = 'enter';
      enemy.vx *= 0.3;
      enemy.vy *= 0.3;
    }
  }
}

function updateBloom(world, enemy, dt) {
  const orbitR = 120;
  const angle = world.time * 0.22 + enemy.phase;
  const tx = ARENA.cx + Math.cos(angle) * orbitR;
  const ty = ARENA.cy - 40 + Math.sin(angle) * orbitR * 0.55;
  steerToward(enemy, tx, ty, enemy.speed, dt, 1.4);

  enemy.attackT -= dt;
  enemy.spiralT -= dt;
  enemy.spawnT -= dt;
  if (enemy.attackT <= 0) {
    enemy.attackT = 2.7;
    enemy.spiralT = 1.5;
    const count = 14;
    const base = world.rng() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      spawnEnemyBullet(world, enemy.x, enemy.y, base + (i / count) * Math.PI * 2, 168);
    }
    world.particles.spawnRing(enemy.x, enemy.y, enemy.color, 70);
    world.audio.explosion(false);
  }
  if (enemy.spiralT > 0) {
    enemy.spiralAcc = (enemy.spiralAcc || 0) + dt;
    if (enemy.spiralAcc > 0.09) {
      enemy.spiralAcc = 0;
      const a = world.time * 4.2 + enemy.phase;
      spawnEnemyBullet(world, enemy.x, enemy.y, a, 205);
      spawnEnemyBullet(world, enemy.x, enemy.y, a + Math.PI, 205);
    }
  }
  if (enemy.spawnT <= 0) {
    enemy.spawnT = 6.5;
    const helpers = world.enemies.filter((e) => e.kind !== 'bloom').length;
    if (helpers < 4) {
      const a = world.rng() * Math.PI * 2;
      world.portals.push({ x: enemy.x + Math.cos(a) * 70, y: enemy.y + Math.sin(a) * 70, t: 0.6, kind: 'chaser' });
    }
  }
}

export function updateEnemies(world, dt) {
  for (const enemy of world.enemies) {
    enemy.age += dt;
    if (enemy.flash > 0) enemy.flash -= dt;
    if (enemy.grazeCooldown > 0) enemy.grazeCooldown -= dt;
    if (enemy.kind === 'chaser' || enemy.kind === 'mini' || enemy.kind === 'splitter') {
      updateChaser(world, enemy, dt);
    } else if (enemy.kind === 'orbiter') {
      updateOrbiter(world, enemy, dt);
    } else if (enemy.kind === 'dasher') {
      updateDasher(world, enemy, dt);
    } else if (enemy.kind === 'bloom') {
      updateBloom(world, enemy, dt);
    }
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    keepInArena(enemy);
  }
}

export function drawEnemy(ctx, enemy, time) {
  // Soft threat halo first, so the nearest danger reads at a glance even
  // when the frame is shrunk: a pulsing ring in the enemy's own colour.
  ctx.save();
  const haloPulse = 1 + Math.sin(time * 5 + enemy.phase) * 0.12;
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = enemy.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(enemy.x, enemy.y, enemy.radius * 1.45 * haloPulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  const flash = enemy.flash > 0;
  const fill = flash ? '#ffffff' : enemy.color;
  ctx.shadowColor = enemy.color;
  ctx.shadowBlur = enemy.kind === 'bloom' ? 26 : 14;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#0b0f22';
  ctx.fillStyle = fill;

  if (enemy.kind === 'chaser' || enemy.kind === 'mini') {
    const angle = Math.atan2(enemy.vy, enemy.vx) + Math.PI / 2;
    ctx.rotate(angle);
    const r = enemy.radius;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.85, r * 0.8);
    ctx.lineTo(0, r * 0.35);
    ctx.lineTo(-r * 0.85, r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = enemy.core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'orbiter') {
    const r = enemy.radius;
    const pulse = 1 + Math.sin(time * 6 + enemy.phase) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + time * 1.6;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = enemy.core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'splitter') {
    const r = enemy.radius;
    ctx.rotate(time * 0.9 + enemy.phase);
    ctx.beginPath();
    ctx.rect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = enemy.core;
    ctx.beginPath();
    ctx.arc(-r * 0.32, 0, r * 0.2, 0, Math.PI * 2);
    ctx.arc(r * 0.32, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'dasher') {
    const r = enemy.radius;
    const angle = Math.atan2(enemy.targetY - enemy.y, enemy.targetX - enemy.x);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(r * 1.25, 0);
    ctx.lineTo(-r * 0.7, r * 0.62);
    ctx.lineTo(-r * 0.35, 0);
    ctx.lineTo(-r * 0.7, -r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = enemy.core;
    ctx.beginPath();
    ctx.arc(r * 0.2, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    if (enemy.state === 'telegraph') {
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 77, 94, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(enemy.targetX, enemy.targetY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (enemy.kind === 'bloom') {
    const r = enemy.radius;
    const petals = 8;
    ctx.rotate(time * 0.35);
    ctx.beginPath();
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      const mx = Math.cos(a + Math.PI / petals) * r * 0.62;
      const my = Math.sin(a + Math.PI / petals) * r * 0.62;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.quadraticCurveTo(mx, my, px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-time * 0.7);
    ctx.fillStyle = enemy.core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b0f22';
    ctx.stroke();
    ctx.fillStyle = '#ff4d5e';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
