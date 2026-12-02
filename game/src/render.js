// Prism Arena scene drawing: a prism-nebula starfield behind a glowing
// circular arena, bold high-contrast sprites with threat halos, a visible
// graze ring around the ship so the risk rule can be seen, and the title,
// pause and game-over screens. The HUD itself lives in hud.js; this file
// owns the arena, the actors and the screens.

import { ARENA, PALETTE, SCORE_TUNING, VIEW_H, VIEW_W, makeRng } from './config.js';
import { drawEnemy } from './enemies.js';
import { drawPlayerShip } from './player.js';
import { RESTART_BUTTON, START_BUTTON, drawBanner, drawButton, drawHud } from './hud.js';

export { RESTART_BUTTON, START_BUTTON };

const starRng = makeRng(987654321);
const STARS = [];
for (let i = 0; i < 170; i++) {
  STARS.push({ x: starRng() * VIEW_W, y: starRng() * VIEW_H, r: 0.6 + starRng() * 1.9, tw: starRng() * Math.PI * 2 });
}
// Slow-drifting prism shards outside the arena: the signature backdrop.
const SHARDS = [];
for (let i = 0; i < 9; i++) {
  SHARDS.push({
    angle: (i / 9) * Math.PI * 2 + starRng() * 0.4,
    dist: ARENA.r + 78 + starRng() * 80,
    size: 11 + starRng() * 18,
    spin: 0.12 + starRng() * 0.25,
    color: ['#2ee6ff', '#ff3d81', '#c44dff', '#ffe14d'][i % 4],
  });
}

function drawBackground(ctx, time) {
  const grad = ctx.createRadialGradient(ARENA.cx, ARENA.cy, 60, ARENA.cx, ARENA.cy, 580);
  grad.addColorStop(0, PALETTE.bgMid);
  grad.addColorStop(1, PALETTE.bgDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Nebula blobs in the prism colours, kept dim so sprites stay king.
  const blobs = [
    { x: 180, y: 130, r: 190, c: 'rgba(46, 230, 255, 0.10)' },
    { x: 850, y: 480, r: 220, c: 'rgba(196, 77, 255, 0.10)' },
    { x: 820, y: 110, r: 150, c: 'rgba(255, 61, 129, 0.08)' },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  for (const star of STARS) {
    const a = 0.35 + Math.sin(time * 1.6 + star.tw) * 0.25;
    ctx.globalAlpha = Math.max(0.08, a);
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(star.x, star.y, star.r, star.r);
  }
  ctx.globalAlpha = 1;
  for (const shard of SHARDS) {
    const a = shard.angle + time * 0.03;
    const x = ARENA.cx + Math.cos(a) * shard.dist;
    const y = ARENA.cy + Math.sin(a) * shard.dist * 0.82;
    if (y < 155) continue; // keep the top HUD band clean
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * shard.spin + shard.angle);
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = shard.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -shard.size);
    ctx.lineTo(shard.size * 0.7, shard.size * 0.6);
    ctx.lineTo(-shard.size * 0.7, shard.size * 0.6);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

function drawArena(ctx, time) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(10, 18, 48, 0.55)';
  ctx.fillRect(ARENA.cx - ARENA.r, ARENA.cy - ARENA.r, ARENA.r * 2, ARENA.r * 2);
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  const step = 42;
  for (let x = ARENA.cx - ARENA.r; x <= ARENA.cx + ARENA.r; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA.cy - ARENA.r);
    ctx.lineTo(x, ARENA.cy + ARENA.r);
    ctx.stroke();
  }
  for (let y = ARENA.cy - ARENA.r; y <= ARENA.cy + ARENA.r; y += step) {
    ctx.beginPath();
    ctx.moveTo(ARENA.cx - ARENA.r, y);
    ctx.lineTo(ARENA.cx + ARENA.r, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = PALETTE.arenaRingSoft;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.r + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.arenaRing;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(46, 230, 255, 0.5)';
  ctx.lineWidth = 2;
  const sweep = (time * 0.5) % (Math.PI * 2);
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.r - 10, sweep, sweep + 1.1);
  ctx.stroke();
  ctx.restore();
}

function drawPortals(ctx, world) {
  for (const portal of world.portals) {
    const colors = { chaser: '#ff3d81', orbiter: '#ffb02e', splitter: '#39e75f', dasher: '#3dd6ff', bloom: '#c44dff', mini: '#7dff9a' };
    const color = colors[portal.kind] || '#ffffff';
    const t = 1 - Math.max(0, portal.t) / 0.6;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.5 + t * 0.5;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, 12 + t * 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
}

// The graze ring: danger inside this circle pays RISK. Drawing it makes
// the core scoring rule visible in every frame.
function drawGrazeRing(ctx, world, time) {
  const p = world.player;
  if (!p.alive) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 225, 77, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.lineDashOffset = -time * 22;
  ctx.beginPath();
  ctx.arc(p.x, p.y, SCORE_TUNING.grazeRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBullets(ctx, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.shadowColor = PALETTE.playerBullet;
    ctx.shadowBlur = 8;
    ctx.fillStyle = PALETTE.playerBullet;
    ctx.fillRect(-9, -3, 18, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -1.8, 9, 3.6);
    ctx.restore();
  }
  for (const b of world.enemyBullets) {
    ctx.shadowColor = PALETTE.enemyBullet;
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.enemyBullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.enemyBulletCore;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPowerups(ctx, world, time) {
  for (const item of world.powerups) {
    if (item.life < 2 && Math.floor(time * 8) % 2 === 0) continue;
    const bob = Math.sin(time * 4 + item.phase) * 3;
    const colors = { rapid: PALETTE.powerRapid, shield: PALETTE.powerShield, life: PALETTE.powerLife };
    const letters = { rapid: 'R', shield: 'S', life: '+' };
    ctx.save();
    ctx.translate(item.x, item.y + bob);
    ctx.shadowColor = colors[item.kind];
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#0b0f22';
    ctx.strokeStyle = colors[item.kind];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = colors[item.kind];
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letters[item.kind], 0, 1);
    ctx.restore();
  }
}

function drawTitle(ctx, world, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#2ee6ff';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 88px Arial, sans-serif';
  ctx.fillText('PRISM', VIEW_W / 2, 118);
  ctx.shadowColor = '#ff3d81';
  ctx.fillStyle = '#ff3d81';
  ctx.fillText('ARENA', VIEW_W / 2, 200);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.multiplier;
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillText('Danger pays: graze, close kills and dash-throughs raise your RISK multiplier to x9', VIEW_W / 2, 258);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText('Move: WASD / Arrows      Aim: Mouse      Shoot: Hold click / Space', VIEW_W / 2, 296);
  ctx.fillText('Dash: Shift / Right click      Pause: P      Mute: M', VIEW_W / 2, 326);
  ctx.font = '17px Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('Chasers hunt · Orbiters lunge · Splitters burst into minis · Dashers telegraph, then streak', VIEW_W / 2, 362);
  ctx.fillText('Survive the waves. Break the Bloom boss every fifth wave.', VIEW_W / 2, 390);
  if (world.bestScore > 0) {
    ctx.fillStyle = PALETTE.multiplier;
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText('BEST THIS SESSION: ' + world.bestScore, VIEW_W / 2, 424);
  }
  drawButton(ctx, START_BUTTON, 'START', time);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('or press ENTER', VIEW_W / 2, START_BUTTON.y + START_BUTTON.h + 24);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 280);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('P or Esc to resume      M to mute', VIEW_W / 2, 332);
  ctx.restore();
}

function drawGameOver(ctx, world, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 4, 14, 0.74)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff4d5e';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#ff4d5e';
  ctx.font = 'bold 80px Arial, sans-serif';
  ctx.fillText('GAME OVER', VIEW_W / 2, 140);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 208);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 66px Arial, sans-serif';
  ctx.fillText(String(world.finalScore), VIEW_W / 2, 252);
  ctx.font = 'bold 25px Arial, sans-serif';
  ctx.fillStyle = PALETTE.multiplier;
  ctx.fillText('WAVE ' + world.finalWave + ' REACHED', VIEW_W / 2, 306);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '21px Arial, sans-serif';
  ctx.fillText(world.deathReason, VIEW_W / 2, 340);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText(
    'Kills: ' + world.kills + '      Grazes: ' + world.grazes + '      Best RISK: x' + world.bestMultiplier.toFixed(1) + '      Best score: ' + world.bestScore,
    VIEW_W / 2,
    378,
  );
  drawButton(ctx, RESTART_BUTTON, 'PLAY AGAIN', time);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('or press ENTER / R for an instant restart', VIEW_W / 2, RESTART_BUTTON.y + RESTART_BUTTON.h + 24);
  ctx.restore();
}

export function drawScene(ctx, world, uiState) {
  const time = world.time;
  ctx.save();
  if (world.shakeT > 0) {
    const mag = world.shakeT * 16;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawBackground(ctx, time);
  drawArena(ctx, time);
  drawPortals(ctx, world);
  drawPowerups(ctx, world, time);
  drawGrazeRing(ctx, world, time);
  for (const enemy of world.enemies) drawEnemy(ctx, enemy, time);
  drawBullets(ctx, world);
  if (world.player.alive) drawPlayerShip(ctx, world.player, time);
  world.particles.draw(ctx);
  ctx.restore();

  if (world.hitFlashT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.4, world.hitFlashT * 1.2);
    ctx.fillStyle = '#ff2038';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }

  if (uiState !== 'title') drawHud(ctx, world);
  if (uiState === 'playing') drawBanner(ctx, world);
  if (uiState === 'title') drawTitle(ctx, world, time);
  if (uiState === 'paused') drawPause(ctx);
  if (uiState === 'gameover') drawGameOver(ctx, world, time);
}
