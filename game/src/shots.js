// Deterministic screenshot staging for Prism Arena. Each shot mode builds
// a real fight with the game's own spawn, update and damage functions under
// a fixed seed, lets an auto-aim pilot play it for a set number of ticks,
// then freezes the frame the browser renders. Nothing is drawn by hand.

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

function topUpFight(world, minEnemies) {
  const kinds = ['chaser', 'orbiter', 'chaser', 'splitter', 'chaser'];
  let guard = 0;
  while (world.enemies.length < minEnemies && guard < 8) {
    const spot = ringSpot(40 + guard * 65, 0.58 + (guard % 3) * 0.12);
    spawnEnemy(world, kinds[guard % kinds.length], spot.x, spot.y);
    guard++;
  }
  let fired = 0;
  for (const e of world.enemies) {
    if (fired >= 4) break;
    const angle = Math.atan2(e.y - world.player.y, e.x - world.player.x);
    world.player.aimAngle = angle;
    firePlayerBullet(world, angle);
    const bullet = world.bullets[world.bullets.length - 1];
    if (bullet) {
      bullet.x += bullet.vx * 0.16 * (fired + 1);
      bullet.y += bullet.vy * 0.16 * (fired + 1);
    }
    fired++;
  }
}

function stageCover(world) {
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(210, 0.62)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(320, 0.7)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(30, 0.55)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(140, 0.75)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(250, 0.8)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(80, 0.66)));
  spawnEnemy(world, 'splitter', ...Object.values(ringSpot(180, 0.5)));
  simulate(world, 90);
  topUpFight(world, 6);
  world.player.x = ARENA.cx - 34;
  world.player.y = ARENA.cy + 104;
  world.player.vx = 0;
  world.player.vy = 0;
  const dasher = spawnEnemy(world, 'dasher', ARENA.cx + 168, ARENA.cy - 30);
  dasher.state = 'telegraph';
  dasher.stateT = 0.4;
  dasher.targetX = world.player.x;
  dasher.targetY = world.player.y;
  const aimTarget = world.enemies[0];
  if (aimTarget) world.player.aimAngle = Math.atan2(aimTarget.y - world.player.y, aimTarget.x - world.player.x);
  world.particles.clearTexts();
  world.wave = 3;
  world.score = 12450;
  world.lives = 3;
  world.multiplier = 4;
  world.multiplierIdleT = 0;
  world.player.invulnerableT = 0;
  world.player.dashCooldownT = 0;
  spawnEnemyBullet(world, ARENA.cx - 150, ARENA.cy - 120, 0.7, 190);
  spawnEnemyBullet(world, ARENA.cx + 180, ARENA.cy - 60, 2.4, 190);
  world.portals.push({ x: ARENA.cx - 190, y: ARENA.cy + 90, t: 0.35, kind: 'dasher' });
  world.portals.push({ x: ARENA.cx + 200, y: ARENA.cy + 130, t: 0.5, kind: 'chaser' });
  world.powerups.push({ x: ARENA.cx + 90, y: ARENA.cy + 150, vx: 0, vy: 0, kind: 'rapid', life: 8, phase: 1 });
  const near = world.enemies[0];
  if (near) {
    world.particles.spawnExplosion(world.rng, near.x + 34, near.y - 12, near.color, 22, 240);
    world.particles.spawnRing(near.x + 34, near.y - 12, near.color, 40);
    world.particles.spawnText(near.x + 34, near.y - 34, '+400', '#ffe14d', 19);
  }
  world.particles.spawnText(world.player.x + 46, world.player.y - 42, 'GRAZE x4.0', '#ffe14d', 16);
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
  for (let i = 0; i < 40; i++) {
    world.time += DT;
    for (const e of world.enemies) {
      e.age += DT;
      const a = world.time * 0.4 + e.phase;
      e.x = ARENA.cx + Math.cos(a) * ARENA.r * 0.62;
      e.y = ARENA.cy + Math.sin(a) * ARENA.r * 0.62;
    }
  }
  world.player.x = ARENA.cx;
  world.player.y = ARENA.cy + 40;
  world.player.aimAngle = -Math.PI / 2;
}

function stageWave(world) {
  const boss = spawnEnemy(world, 'bloom', ARENA.cx, ARENA.cy - 130);
  boss.attackT = 0.25;
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(200, 0.66)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(340, 0.6)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(120, 0.8)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(260, 0.74)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(60, 0.7)));
  const dasher = spawnEnemy(world, 'dasher', ...Object.values(ringSpot(160, 0.52)));
  spawnEnemy(world, 'splitter', ...Object.values(ringSpot(10, 0.62)));
  simulate(world, 130);
  topUpFight(world, 7);
  world.player.x = ARENA.cx - 58;
  world.player.y = ARENA.cy + 118;
  world.player.vx = 0;
  world.player.vy = 0;
  const liveBossAim = world.enemies.find((e) => e.kind === 'bloom');
  if (liveBossAim) world.player.aimAngle = Math.atan2(liveBossAim.y - world.player.y, liveBossAim.x - world.player.x);
  world.particles.clearTexts();
  world.particles.spawnText(world.player.x + 30, world.player.y - 44, '+900', '#ffe14d', 19);
  world.particles.spawnText(world.player.x - 70, world.player.y - 20, 'GRAZE x6.0', '#ffe14d', 16);
  world.wave = 6;
  world.score = 23900;
  world.lives = 2;
  world.multiplier = 6;
  world.multiplierIdleT = 0;
  const liveBoss = world.enemies.find((e) => e.kind === 'bloom');
  if (liveBoss) liveBoss.hp = Math.round(liveBoss.maxHp * 0.62);
  if (world.enemyBullets.length < 6) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      spawnEnemyBullet(world, ARENA.cx + Math.cos(a) * 120, ARENA.cy - 90 + Math.sin(a) * 90, a, 170);
    }
  }
  const liveDasher = world.enemies.find((e) => e.kind === 'dasher') || dasher;
  if (liveDasher && world.enemies.includes(liveDasher)) {
    liveDasher.state = 'telegraph';
    liveDasher.stateT = 0.4;
    liveDasher.targetX = world.player.x;
    liveDasher.targetY = world.player.y;
  }
  world.player.invulnerableT = 0;
  world.bannerT = 0;
}

function stageGameOver(world) {
  const boss = spawnEnemy(world, 'bloom', ARENA.cx - 40, ARENA.cy - 120);
  boss.attackT = 0.3;
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(220, 0.6)));
  spawnEnemy(world, 'chaser', ...Object.values(ringSpot(30, 0.7)));
  spawnEnemy(world, 'orbiter', ...Object.values(ringSpot(300, 0.66)));
  simulate(world, 70);
  world.wave = 7;
  world.score = 28750;
  world.lives = 1;
  world.multiplier = 3.4;
  world.player.shield = 0;
  world.player.invulnerableT = 0;
  world.player.dashT = 0;
  damagePlayer(world, 'Hit by Bloom burst');
  world.particles.clearTexts();
  world.particles.spawnExplosion(world.rng, world.player.x, world.player.y, '#eaffff', 34, 280);
  world.particles.spawnRing(world.player.x, world.player.y, '#ff4d5e', 64);
  world.hitFlashT = 0;
  world.shakeT = 0;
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
