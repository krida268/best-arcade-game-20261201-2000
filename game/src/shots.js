// Deterministic screenshot staging for Prism Arena. Each shot mode builds
// a real fight with the game's own spawn, update and damage functions
// under a fixed seed, lets an auto-aim pilot play it for a set number of
// ticks, then freezes the frame the browser renders. The cover stages
// the densest readable moment the game offers: a Bloom boss wave with
// the full HUD, the RISK meter high, and danger inside the graze ring.
// Nothing is drawn by hand.

import { ARENA, makeRng } from './config.js';
import { spawnEnemy, spawnEnemyBullet } from './enemies.js';
import { firePlayerBullet } from './player.js';
import { damagePlayer, startRun, updateWorld } from './world.js';

const DT = 1 / 60;

function ringSpot(angleDeg, radiusFrac) {
  const a = (angleDeg * Math.PI) / 180;
  return {
    x: ARENA.cx + Math.cos(a) * ARENA.r * radiusFrac,
    y: ARENA.cy + Math.sin(a) * ARENA.r * radiusFrac,
  };
}

function simulate(world, ticks) {
  const pilot = { autoAim: true };
  for (let i = 0; i < ticks; i++) updateWorld(world, DT, pilot);
}

function freshRun(world, seed) {
  world.seed = seed;
  startRun(world);
  world.rng = makeRng(seed);
  world.enemies.length = 0;
  world.bullets.length = 0;
  world.enemyBullets.length = 0;
  world.portals.length = 0;
  world.powerups.length = 0;
  world.spawnQueue.length = 0;
  world.particles.clear();
  world.player.x = ARENA.cx;
  world.player.y = ARENA.cy + 70;
  world.player.vx = 0;
  world.player.vy = 0;
  world.bannerT = 0;
}

// Fire a short fan of real player bullets toward the nearest threats so
// the frozen frame shows shooting, not just standing.
function fireFan(world, count) {
  const sorted = [...world.enemies].sort((a, b) => {
    const da = (a.x - world.player.x) ** 2 + (a.y - world.player.y) ** 2;
    const db = (b.x - world.player.x) ** 2 + (b.y - world.player.y) ** 2;
    return da - db;
  });
  for (let i = 0; i < Math.min(count, sorted.length); i++) {
    const e = sorted[i];
    const angle = Math.atan2(e.y - world.player.y, e.x - world.player.x);
    world.player.aimAngle = angle;
    firePlayerBullet(world, angle);
    const bullet = world.bullets[world.bullets.length - 1];
    if (bullet) {
      bullet.x += bullet.vx * 0.14 * (i + 1);
      bullet.y += bullet.vy * 0.14 * (i + 1);
    }
  }
}

// Cover: wave 5, the Bloom boss mid-ring-burst, a full house of every
// enemy kind, the player inside graze range at RISK x7.5.
function stageCover(world) {
  const boss = spawnEnemy(world, 'bloom', ARENA.cx + 30, ARENA.cy - 118);
  boss.attackT = 0.2;
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(205, 0.6)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(330, 0.68)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(35, 0.52)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(150, 0.74)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(255, 0.78)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(85, 0.64)));
  spawnEnemy(world, 'splitter', ...Object.values(ringSpot(175, 0.48)));
  spawnEnemy(world, 'mini', ...Object.values(ringSpot(120, 0.4)));
  spawnEnemy(world, 'mini', ...Object.values(ringSpot(300, 0.44)));
  simulate(world, 110);
  world.player.x = ARENA.cx - 30;
  world.player.y = ARENA.cy + 96;
  world.player.vx = 0;
  world.player.vy = 0;
  const dasher = spawnEnemy(world, 'dasher', ARENA.cx + 172, ARENA.cy - 24);
  dasher.state = 'telegraph';
  dasher.stateT = 0.4;
  dasher.targetX = world.player.x;
  dasher.targetY = world.player.y;
  const liveBoss = world.enemies.find((e) => e.kind === 'bloom') || boss;
  if (world.enemies.includes(liveBoss)) liveBoss.hp = Math.round(liveBoss.maxHp * 0.58);
  world.player.aimAngle = Math.atan2(liveBoss.y - world.player.y, liveBoss.x - world.player.x);
  fireFan(world, 4);
  world.particles.clearTexts();
  world.wave = 5;
  world.score = 31240;
  world.bestScore = 41200;
  world.lives = 3;
  world.multiplier = 7.5;
  world.bestMultiplier = 7.5;
  world.multiplierIdleT = 0;
  world.kills = 46;
  world.grazes = 19;
  world.player.invulnerableT = 0;
  world.player.dashCooldownT = 0;
  world.player.shield = 1;
  // A ring of boss bullets closing in, two of them inside the graze ring.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.25;
    spawnEnemyBullet(world, liveBoss.x + Math.cos(a) * 96, liveBoss.y + Math.sin(a) * 96, a, 150);
  }
  spawnEnemyBullet(world, world.player.x + 30, world.player.y - 26, 2.2, 120);
  spawnEnemyBullet(world, world.player.x - 34, world.player.y + 14, 0.4, 120);
  world.portals.push({ x: ARENA.cx - 196, y: ARENA.cy + 96, t: 0.35, kind: 'dasher' });
  world.portals.push({ x: ARENA.cx + 204, y: ARENA.cy + 132, t: 0.5, kind: 'chaser' });
  world.powerups.push({ x: ARENA.cx + 96, y: ARENA.cy + 150, vx: 0, vy: 0, kind: 'rapid', life: 8, phase: 1 });
  world.powerups.push({ x: ARENA.cx - 150, y: ARENA.cy - 40, vx: 0, vy: 0, kind: 'shield', life: 8, phase: 3 });
  const near = world.enemies.find((e) => e.kind === 'chaser') || world.enemies[0];
  if (near) {
    world.particles.spawnExplosion(world.rng, near.x + 36, near.y - 10, near.color, 26, 260);
    world.particles.spawnRing(near.x + 36, near.y - 10, near.color, 44);
    world.particles.spawnText(near.x + 36, near.y - 36, '+750', '#ffe14d', 20);
  }
  world.particles.spawnText(world.player.x + 52, world.player.y - 46, 'GRAZE x7.5', '#ffe14d', 17);
  world.particles.spawnText(world.player.x - 84, world.player.y - 24, 'CHAIN x10 +750', '#2ee6ff', 17);
  world.bannerT = 0;
}

function stageTitle(world) {
  world.state = 'title';
  world.score = 0;
  world.lives = 3;
  world.wave = 1;
  world.multiplier = 1;
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(200, 0.6)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(330, 0.72)));
  spawnEnemy(world, 'splitter', ...Object.values(ringSpot(90, 0.58)));
  spawnEnemy(world, 'dasher', ...Object.values(ringSpot(20, 0.78)));
  spawnEnemy(world, 'bloom', ARENA.cx, ARENA.cy - 130);
  for (let i = 0; i < 40; i++) {
    world.time += DT;
    for (const e of world.enemies) {
      e.age += DT;
      const a = world.time * 0.4 + e.phase;
      const r = e.kind === 'bloom' ? 0.34 : 0.62;
      e.x = ARENA.cx + Math.cos(a) * ARENA.r * r;
      e.y = ARENA.cy + Math.sin(a) * ARENA.r * r;
    }
  }
  world.player.x = ARENA.cx;
  world.player.y = ARENA.cy + 40;
  world.player.aimAngle = -Math.PI / 2;
}

// Wave shot: the WAVE 4 banner moment — dashers telegraphing their lines,
// a splitter mid-burst, minis swarming, RISK climbing.
function stageWave(world) {
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(200, 0.66)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(340, 0.6)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(120, 0.8)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(260, 0.74)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(60, 0.7)));
  spawnEnemy(world, 'splitter', ...Object.values(ringSpot(10, 0.56)));
  spawnEnemy(world, 'mini', ...Object.values(ringSpot(150, 0.42)));
  spawnEnemy(world, 'mini', ...Object.values(ringSpot(285, 0.46)));
  spawnEnemy(world, 'mini', ...Object.values(ringSpot(95, 0.5)));
  simulate(world, 100);
  world.player.x = ARENA.cx - 52;
  world.player.y = ARENA.cy + 112;
  world.player.vx = 0;
  world.player.vy = 0;
  for (const spot of [ringSpot(160, 0.52), ringSpot(20, 0.62)]) {
    const d = spawnEnemy(world, 'dasher', spot.x, spot.y);
    d.state = 'telegraph';
    d.stateT = 0.4;
    d.targetX = world.player.x;
    d.targetY = world.player.y;
  }
  fireFan(world, 3);
  world.particles.clearTexts();
  world.particles.spawnText(world.player.x + 34, world.player.y - 48, '+900', '#ffe14d', 20);
  world.particles.spawnText(world.player.x - 76, world.player.y - 22, 'GRAZE x5.2', '#ffe14d', 16);
  world.wave = 4;
  world.score = 18760;
  world.bestScore = 41200;
  world.lives = 2;
  world.multiplier = 5.2;
  world.bestMultiplier = 5.2;
  world.multiplierIdleT = 0;
  world.kills = 31;
  world.grazes = 12;
  world.player.invulnerableT = 0;
  world.banner = 'WAVE 4';
  world.bannerSub = 'Dashers flash a line before they streak';
  world.bannerT = 1.6;
}

// Game over: a real death by the game's own damage path at the end of a
// long run, so the final score, wave and stats tell the whole story.
function stageGameOver(world) {
  const boss = spawnEnemy(world, 'bloom', ARENA.cx - 40, ARENA.cy - 120);
  boss.attackT = 0.3;
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(220, 0.6)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(30, 0.7)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(300, 0.66)));
  simulate(world, 70);
  world.wave = 10;
  world.score = 68940;
  world.bestScore = 68940;
  world.lives = 1;
  world.multiplier = 6.8;
  world.bestMultiplier = 8.4;
  world.kills = 128;
  world.grazes = 37;
  world.player.shield = 0;
  world.player.invulnerableT = 0;
  world.player.dashT = 0;
  damagePlayer(world, 'Hit by Bloom burst');
  world.particles.clearTexts();
  world.particles.spawnExplosion(world.rng, world.player.x, world.player.y, '#eaffff', 34, 280);
  world.particles.spawnRing(world.player.x, world.player.y, '#ff4d5e', 64);
  world.hitFlashT = 0;
  world.shakeT = 0;
  world.hitStopT = 0;
  world.bannerT = 0;
}

export function applyShot(world, name, seed) {
  freshRun(world, seed);
  if (name === 'cover') stageCover(world);
  else if (name === 'title') stageTitle(world);
  else if (name === 'wave') stageWave(world);
  else if (name === 'gameover') stageGameOver(world);
  else stageCover(world);
  return world.state;
}
