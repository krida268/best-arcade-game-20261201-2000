// Prism Arena HUD: everything the player reads at a glance. Score sits at
// the top centre with the session best under it, lives count in the
// top-left corner, the wave number and enemies left sit top-right, and
// the RISK multiplier — the score system that pays for danger — gets its
// own labelled meter under the score, with the Bloom boss bar below it.
// Wave banners and the title / game-over buttons also live here.

import { PALETTE, SCORE_TUNING, VIEW_H, VIEW_W } from './config.js';
import { enemiesRemaining, findBoss } from './world.js';

export const START_BUTTON = { x: VIEW_W / 2 - 120, y: 452, w: 240, h: 56 };
export const RESTART_BUTTON = { x: VIEW_W / 2 - 130, y: 478, w: 260, h: 54 };

export function drawLifeIcons(ctx, x, y, lives) {
  for (let i = 0; i < lives; i++) {
    const ix = x + i * 32;
    ctx.save();
    ctx.translate(ix, y);
    ctx.shadowColor = '#2ee6ff';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#eaffff';
    ctx.strokeStyle = '#0b0f22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 5);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2ee6ff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4, 6);
    ctx.lineTo(-4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// The RISK meter: multiplier value, a bar filling toward the x9 cap, and
// the decay sliver that shows how long the player has before it drains.
export function drawRiskMeter(ctx, world) {
  const cx = VIEW_W / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.multiplier;
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('RISK x' + world.multiplier.toFixed(1), cx, 74);
  const barW = 190;
  const frac = Math.max(0, Math.min(1, (world.multiplier - 1) / (SCORE_TUNING.multiplierMax - 1)));
  ctx.fillStyle = 'rgba(255, 225, 77, 0.22)';
  ctx.fillRect(cx - barW / 2, 110, barW, 9);
  ctx.fillStyle = PALETTE.multiplier;
  ctx.fillRect(cx - barW / 2, 110, barW * frac, 9);
  ctx.strokeStyle = 'rgba(244, 251, 255, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - barW / 2, 110, barW, 9);
  if (world.multiplier > 1) {
    const decayFrac = Math.max(0, 1 - Math.max(0, world.multiplierIdleT - SCORE_TUNING.decayDelay) / 2);
    ctx.fillStyle = '#ff9d3d';
    ctx.fillRect(cx - barW / 2, 122, barW * decayFrac, 4);
  }
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText('GRAZE · CLOSE KILL · DASH THROUGH = MORE RISK', cx, 130);
  ctx.restore();
}

export function drawBossBar(ctx, world) {
  const boss = findBoss(world);
  if (!boss) return;
  const bw = 440;
  const bx = VIEW_W / 2 - bw / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f3d9ff';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('BLOOM — WAVE ' + world.wave + ' BOSS', VIEW_W / 2, 150);
  ctx.fillStyle = 'rgba(196, 77, 255, 0.3)';
  ctx.fillRect(bx, 172, bw, 14);
  ctx.fillStyle = '#c44dff';
  ctx.fillRect(bx, 172, bw * Math.max(0, boss.hp / boss.maxHp), 14);
  ctx.strokeStyle = '#f3d9ff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx, 172, bw, 14);
  ctx.restore();
}

export function drawHud(ctx, world) {
  ctx.save();
  ctx.textBaseline = 'top';

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('LIVES', 22, 12);
  drawLifeIcons(ctx, 36, 54, Math.max(0, world.lives));
  if (world.lives === 1 && world.state === 'playing') {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('LAST LIFE!', 22, 74);
  }
  if (world.player.shield > 0) {
    ctx.fillStyle = PALETTE.powerShield;
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('SHIELD x' + world.player.shield, 22, 94);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('S C O R E', VIEW_W / 2, 10);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText(String(world.score), VIEW_W / 2, 28);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('WAVE', VIEW_W - 22, 12);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(String(world.wave), VIEW_W - 22, 28);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText(enemiesRemaining(world) + ' LEFT', VIEW_W - 22, 74);
  if (world.bestScore > 0) {
    ctx.fillStyle = PALETTE.multiplier;
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('BEST ' + world.bestScore, VIEW_W - 22, 96);
  }

  drawRiskMeter(ctx, world);
  if (world.state === 'playing') drawBossBar(ctx, world);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('DASH', 22, VIEW_H - 42);
  const dashFrac = world.player.dashCooldownT <= 0 ? 1 : 1 - world.player.dashCooldownT / 1.1;
  ctx.fillStyle = 'rgba(46, 230, 255, 0.25)';
  ctx.fillRect(22, VIEW_H - 24, 110, 8);
  ctx.fillStyle = '#2ee6ff';
  ctx.fillRect(22, VIEW_H - 24, 110 * Math.max(0, Math.min(1, dashFrac)), 8);
  if (world.player.rapidT > 0) {
    ctx.fillStyle = PALETTE.powerRapid;
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('RAPID ' + world.player.rapidT.toFixed(1) + 's', 22, VIEW_H - 66);
  }
  if (world.state === 'playing' && world.wave === 1) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.fillText('WASD move · mouse aim · click shoot · SHIFT dash', 150, VIEW_H - 24);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText(world.audio.isMuted() ? 'MUTED (M)' : 'SOUND ON (M)', VIEW_W - 22, VIEW_H - 24);
  ctx.restore();
}

// Wave and event banners: a dark band behind big text so the message
// survives any background and any shrink.
export function drawBanner(ctx, world) {
  if (world.bannerT <= 0 || !world.banner) return;
  const alpha = Math.min(1, world.bannerT / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.fillRect(0, 188, VIEW_W, world.bannerSub ? 92 : 62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 48px Arial, sans-serif';
  ctx.fillText(world.banner, VIEW_W / 2, 220);
  if (world.bannerSub) {
    ctx.fillStyle = PALETTE.multiplier;
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText(world.bannerSub, VIEW_W / 2, 258);
  }
  ctx.restore();
}

export function drawButton(ctx, rect, label, time) {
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
