// Prism Arena drawing: a dark starfield behind a glowing circular arena,
// bold high-contrast sprites, and a HUD built to stay readable when the
// frame is shrunk — big score at the top centre, lives top-left, wave
// top-right, multiplier under the score, boss health when the Bloom lives.
// Title, pause and game-over screens draw over the same arena.

import { ARENA, PALETTE, VIEW_H, VIEW_W, makeRng } from './config.js';
import { drawEnemy } from './enemies.js';
import { drawPlayerShip } from './player.js';
import { enemiesRemaining, findBoss } from './world.js';

export const START_BUTTON = { x: VIEW_W / 2 - 120, y: 452, w: 240, h: 56 };
export const RESTART_BUTTON = { x: VIEW_W / 2 - 130, y: 478, w: 260, h: 54 };

const starRng = makeRng(987654321);
const STARS = [];
for (let i = 0; i < 130; i++) {
  STARS.push({ x: starRng() * VIEW_W, y: starRng() * VIEW_H, r: 0.6 + starRng() * 1.7, tw: starRng() * Math.PI * 2 });
}

function drawBackground(ctx, time) {
  const grad = ctx.createRadialGradient(ARENA.cx, ARENA.cy, 60, ARENA.cx, ARENA.cy, 560);
  grad.addColorStop(0, PALETTE.bgMid);
  grad.addColorStop(1, PALETTE.bgDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const star of STARS) {
    const a = 0.35 + Math.sin(time * 1.6 + star.tw) * 0.25;
    ctx.globalAlpha = Math.max(0.08, a);
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(star.x, star.y, star.r, star.r);
  }
  ctx.globalAlpha = 1;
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
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.r + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.arenaRing;
  ctx.lineWidth = 3;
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
    const def = portal.kind;
    const colors = { chaser: '#ff3d81', orbiter: '#ffb02e', splitter: '#39e75f', dasher: '#3dd6ff', bloom: '#c44dff', mini: '#7dff9a' };
    const color = colors[def] || '#ffffff';
    const t = 1 - Math.max(0, portal.t) / 0.6;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.5 + t * 0.5;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, 10 + t * 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
}

function drawBullets(ctx, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = PALETTE.playerBullet;
    ctx.fillRect(-7, -2.4, 14, 4.8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2, -1.4, 7, 2.8);
    ctx.restore();
  }
  for (const b of world.enemyBullets) {
    ctx.fillStyle = PALETTE.enemyBullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.enemyBulletCore;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.5, 0, Math.PI * 2);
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
    ctx.fillStyle = '#0b0f22';
    ctx.strokeStyle = colors[item.kind];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colors[item.kind];
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letters[item.kind], 0, 1);
    ctx.restore();
  }
}

function drawLifeIcons(ctx, x, y, lives) {
  for (let i = 0; i < lives; i++) {
    const ix = x + i * 30;
    ctx.save();
    ctx.translate(ix, y);
    ctx.fillStyle = '#eaffff';
    ctx.strokeStyle = '#0b0f22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawHud(ctx, world) {
  ctx.save();
  ctx.textBaseline = 'top';

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('LIVES', 22, 12);
  drawLifeIcons(ctx, 34, 52, Math.max(0, world.lives));
  if (world.player.shield > 0) {
    ctx.fillStyle = PALETTE.powerShield;
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('SHIELD x' + world.player.shield, 22, 72);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('S C O R E', VIEW_W / 2, 10);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillText(String(world.score), VIEW_W / 2, 28);
  ctx.fillStyle = PALETTE.multiplier;
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('x' + world.multiplier.toFixed(1), VIEW_W / 2, 76);
  const decayW = 110;
  const decayFrac = world.multiplier <= 1 ? 0 : Math.max(0, 1 - Math.max(0, world.multiplierIdleT - 2.4) / 2);
  ctx.fillStyle = 'rgba(255, 225, 77, 0.25)';
  ctx.fillRect(VIEW_W / 2 - decayW / 2, 106, decayW, 5);
  ctx.fillStyle = PALETTE.multiplier;
  ctx.fillRect(VIEW_W / 2 - decayW / 2, 106, decayW * decayFrac, 5);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('WAVE', VIEW_W - 22, 12);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 36px Arial, sans-serif';
  ctx.fillText(String(world.wave), VIEW_W - 22, 28);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText(enemiesRemaining(world) + ' LEFT', VIEW_W - 22, 72);

  const boss = findBoss(world);
  if (boss) {
    const bw = 420;
    const bx = VIEW_W / 2 - bw / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3d9ff';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('BLOOM', VIEW_W / 2, 118);
    ctx.fillStyle = 'rgba(196, 77, 255, 0.3)';
    ctx.fillRect(bx, 140, bw, 12);
    ctx.fillStyle = '#c44dff';
    ctx.fillRect(bx, 140, bw * Math.max(0, boss.hp / boss.maxHp), 12);
    ctx.strokeStyle = '#f3d9ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, 140, bw, 12);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('DASH', 22, VIEW_H - 40);
  const dashFrac = world.player.dashCooldownT <= 0 ? 1 : 1 - world.player.dashCooldownT / 1.1;
  ctx.fillStyle = 'rgba(46, 230, 255, 0.25)';
  ctx.fillRect(22, VIEW_H - 22, 96, 7);
  ctx.fillStyle = '#2ee6ff';
  ctx.fillRect(22, VIEW_H - 22, 96 * Math.max(0, Math.min(1, dashFrac)), 7);
  if (world.player.rapidT > 0) {
    ctx.fillStyle = PALETTE.powerRapid;
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.fillText('RAPID ' + world.player.rapidT.toFixed(1) + 's', 22, VIEW_H - 62);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(world.audio.isMuted() ? 'MUTED (M)' : 'SOUND ON (M)', VIEW_W - 22, VIEW_H - 24);
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.bannerT <= 0 || !world.banner) return;
  const alpha = Math.min(1, world.bannerT / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(world.banner, VIEW_W / 2, 196);
  if (world.bannerSub) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText(world.bannerSub, VIEW_W / 2, 232);
  }
  ctx.restore();
}

function drawButton(ctx, rect, label, time) {
  ctx.save();
  const pulse = 0.85 + Math.sin(time * 4) * 0.15;
  ctx.fillStyle = '#123a5e';
  ctx.strokeStyle = '#2ee6ff';
  ctx.lineWidth = 3;
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#eaffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

function drawTitle(ctx, world, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText('PRISM', VIEW_W / 2, 150);
  ctx.fillStyle = '#ff3d81';
  ctx.fillText('ARENA', VIEW_W / 2, 232);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('Close kills, grazes and dash-throughs raise your multiplier', VIEW_W / 2, 292);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '19px Arial, sans-serif';
  ctx.fillText('Move: WASD / Arrows      Aim: Mouse      Shoot: Hold click / Space', VIEW_W / 2, 336);
  ctx.fillText('Dash: Shift / Right click      Pause: P      Mute: M', VIEW_W / 2, 366);
  ctx.fillText('Survive the waves. Break the Bloom every fifth wave.', VIEW_W / 2, 396);
  if (world.bestScore > 0) {
    ctx.fillStyle = PALETTE.multiplier;
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText('BEST THIS SESSION: ' + world.bestScore, VIEW_W / 2, 428);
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
  ctx.fillStyle = 'rgba(10, 4, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff4d5e';
  ctx.font = 'bold 78px Arial, sans-serif';
  ctx.fillText('GAME OVER', VIEW_W / 2, 168);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 232);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText(String(world.finalScore), VIEW_W / 2, 278);
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = PALETTE.multiplier;
  ctx.fillText('WAVE ' + world.finalWave + ' REACHED', VIEW_W / 2, 336);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText(world.deathReason, VIEW_W / 2, 372);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText('Kills: ' + world.kills + '      Grazes: ' + world.grazes + '      Best: ' + world.bestScore, VIEW_W / 2, 406);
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

  drawHud(ctx, world);
  if (uiState === 'playing') drawBanner(ctx, world);
  if (uiState === 'title') drawTitle(ctx, world, time);
  if (uiState === 'paused') drawPause(ctx);
  if (uiState === 'gameover') drawGameOver(ctx, world, time);
}
