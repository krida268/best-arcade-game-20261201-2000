// The prism ship: WASD or arrows move it, the mouse aims it, held click or
// Space fires, and Shift or right click dashes through danger with a brief
// invulnerable window. Movement answers in the same frame the key lands.

import { ARENA, PLAYER_TUNING, clamp } from './config.js';

export function createPlayer() {
  return {
    x: ARENA.cx,
    y: ARENA.cy + 60,
    vx: 0,
    vy: 0,
    radius: PLAYER_TUNING.radius,
    aimAngle: -Math.PI / 2,
    fireT: 0,
    dashT: 0,
    dashCooldownT: 0,
    dashDirX: 0,
    dashDirY: -1,
    dashDangerPaid: false,
    invulnerableT: 0,
    rapidT: 0,
    shield: 0,
    alive: true,
    trailT: 0,
  };
}

export function resetPlayer(player) {
  player.x = ARENA.cx;
  player.y = ARENA.cy + 60;
  player.vx = 0;
  player.vy = 0;
  player.fireT = 0;
  player.dashT = 0;
  player.dashCooldownT = 0;
  player.invulnerableT = 0;
  player.rapidT = 0;
  player.shield = 0;
  player.alive = true;
}

export function isInvulnerable(player) {
  return player.dashT > 0 || player.invulnerableT > 0;
}

export function firePlayerBullet(world, angle) {
  const p = world.player;
  const spread = (world.rng() - 0.5) * 0.045;
  const a = angle + spread;
  world.bullets.push({
    x: p.x + Math.cos(a) * (p.radius + 6),
    y: p.y + Math.sin(a) * (p.radius + 6),
    vx: Math.cos(a) * PLAYER_TUNING.bulletSpeed,
    vy: Math.sin(a) * PLAYER_TUNING.bulletSpeed,
    radius: PLAYER_TUNING.bulletRadius,
    life: PLAYER_TUNING.bulletLife,
    angle: a,
  });
  world.particles.spawnSparks(world.rng, p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 16, '#9ffcff', 2);
  world.audio.shoot();
}

export function tryDash(world, move) {
  const p = world.player;
  if (p.dashCooldownT > 0 || p.dashT > 0 || !p.alive) return false;
  let dx = move.x;
  let dy = move.y;
  if (dx === 0 && dy === 0) {
    dx = Math.cos(p.aimAngle);
    dy = Math.sin(p.aimAngle);
  }
  const len = Math.hypot(dx, dy) || 1;
  p.dashDirX = dx / len;
  p.dashDirY = dy / len;
  p.dashT = PLAYER_TUNING.dashTime;
  p.dashCooldownT = PLAYER_TUNING.dashCooldown;
  p.dashDangerPaid = false;
  world.audio.dash();
  world.particles.spawnRing(p.x, p.y, '#2ee6ff', 26);
  return true;
}

function nearestEnemy(world) {
  let best = null;
  let bestD = Infinity;
  for (const e of world.enemies) {
    const dx = e.x - world.player.x;
    const dy = e.y - world.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

export function updatePlayer(world, dt, input) {
  const p = world.player;
  if (!p.alive) return;

  if (p.invulnerableT > 0) p.invulnerableT -= dt;
  if (p.dashCooldownT > 0) p.dashCooldownT -= dt;
  if (p.rapidT > 0) p.rapidT -= dt;
  if (p.fireT > 0) p.fireT -= dt;

  let move;
  let shooting;
  if (input.autoAim) {
    const target = nearestEnemy(world);
    if (target) {
      const lead = 0.12;
      p.aimAngle = Math.atan2(target.y + target.vy * lead - p.y, target.x + target.vx * lead - p.x);
    }
    const orbit = world.time * 1.7;
    move = { x: Math.cos(orbit), y: Math.sin(orbit) * 0.7 };
    shooting = true;
  } else {
    move = input.moveVector();
    p.aimAngle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
    shooting = input.wantsShoot();
    if (input.takeDash()) tryDash(world, move);
  }

  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dashDirX * PLAYER_TUNING.dashSpeed;
    p.vy = p.dashDirY * PLAYER_TUNING.dashSpeed;
    p.trailT -= dt;
    if (p.trailT <= 0) {
      p.trailT = 0.016;
      world.particles.spawnTrail(p.x, p.y, '#2ee6ff');
    }
  } else {
    const k = Math.min(1, PLAYER_TUNING.turnSmoothing * dt);
    p.vx += (move.x * PLAYER_TUNING.speed - p.vx) * k;
    p.vy += (move.y * PLAYER_TUNING.speed - p.vy) * k;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  const dx = p.x - ARENA.cx;
  const dy = p.y - ARENA.cy;
  const d = Math.hypot(dx, dy);
  const max = ARENA.r - p.radius - 2;
  if (d > max && d > 0) {
    p.x = ARENA.cx + (dx / d) * max;
    p.y = ARENA.cy + (dy / d) * max;
  }

  if (shooting && p.fireT <= 0) {
    const rate = p.rapidT > 0 ? PLAYER_TUNING.rapidFireRate : PLAYER_TUNING.fireRate;
    p.fireT = 1 / rate;
    firePlayerBullet(world, p.aimAngle);
  }

  p.x = clamp(p.x, p.radius, 1024 - p.radius);
  p.y = clamp(p.y, p.radius, 640 - p.radius);
}

export function drawPlayerShip(ctx, player, time) {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.aimAngle + Math.PI / 2);
  const blink = player.invulnerableT > 0 && player.dashT <= 0 && Math.floor(time * 14) % 2 === 0;
  ctx.globalAlpha = blink ? 0.35 : 1;
  // Engine flame: longer while dashing, flickering otherwise, so motion
  // direction reads instantly.
  const flame = player.dashT > 0 ? 26 : 12 + Math.sin(time * 31) * 3;
  ctx.fillStyle = player.dashT > 0 ? '#ffe14d' : '#ff9d3d';
  ctx.beginPath();
  ctx.moveTo(-4, 11);
  ctx.lineTo(0, 11 + flame);
  ctx.lineTo(4, 11);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = '#2ee6ff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#eaffff';
  ctx.strokeStyle = '#0b0f22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 6);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#2ee6ff';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(5.5, 7);
  ctx.lineTo(-5.5, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff3d81';
  ctx.beginPath();
  ctx.arc(0, -2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (player.shield > 0) {
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(time * 5) * 0.15;
    ctx.strokeStyle = '#4dc3ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
