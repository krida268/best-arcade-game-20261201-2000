// Prism Arena world state and rules: the wave director with telegraphed
// portals, risk-paid scoring (close kills, grazes and dash-throughs raise
// the multiplier, a hit resets it), lives, powerups, collisions, and the
// game-over reason every death carries. One update runs the whole fight.

import { ARENA, POWERUP_TUNING, SCORE_TUNING, clamp, dist2, makeRng, spawnInterval, waveRecipe } from './config.js';
import { spawnEnemy, updateEnemies } from './enemies.js';
import { createParticles } from './particles.js';
import { createPlayer, isInvulnerable, resetPlayer, updatePlayer } from './player.js';

export function createWorld(seed, audio) {
  const world = {
    seed,
    rng: makeRng(seed),
    audio,
    particles: createParticles(),
    player: createPlayer(),
    enemies: [],
    bullets: [],
    enemyBullets: [],
    portals: [],
    powerups: [],
    spawnQueue: [],
    spawnT: 0,
    state: 'title',
    time: 0,
    score: 0,
    bestScore: 0,
    lives: 3,
    wave: 1,
    multiplier: 1,
    multiplierIdleT: 0,
    banner: '',
    bannerSub: '',
    bannerT: 0,
    hitFlashT: 0,
    shakeT: 0,
    intermissionT: 0,
    finalScore: 0,
    finalWave: 1,
    deathReason: '',
    kills: 0,
    grazes: 0,
    bestMultiplier: 1,
    hitStopT: 0,
    killChain: 0,
    killChainT: 0,
  };
  return world;
}

export function startRun(world) {
  world.rng = makeRng(world.seed ^ (Date.now() % 100000));
  world.enemies.length = 0;
  world.bullets.length = 0;
  world.enemyBullets.length = 0;
  world.portals.length = 0;
  world.powerups.length = 0;
  world.particles.clear();
  resetPlayer(world.player);
  world.score = 0;
  world.lives = 3;
  world.wave = 1;
  world.multiplier = 1;
  world.multiplierIdleT = 0;
  world.kills = 0;
  world.grazes = 0;
  world.bestMultiplier = 1;
  world.hitStopT = 0;
  world.killChain = 0;
  world.killChainT = 0;
  world.deathReason = '';
  world.hitFlashT = 0;
  world.shakeT = 0;
  world.state = 'playing';
  beginWave(world, 1);
}

export function beginWave(world, wave) {
  world.wave = wave;
  const recipe = waveRecipe(wave);
  const queue = [];
  for (let i = 0; i < recipe.chaser; i++) queue.push('chaser');
  for (let i = 0; i < recipe.orbiter; i++) queue.push('orbiter');
  for (let i = 0; i < recipe.splitter; i++) queue.push('splitter');
  for (let i = 0; i < recipe.dasher; i++) queue.push('dasher');
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(world.rng() * (i + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  world.spawnQueue = queue;
  world.spawnT = 0.4;
  world.intermissionT = 0;
  if (recipe.boss) {
    world.portals.push({ x: ARENA.cx, y: ARENA.cy - 150, t: 0.9, kind: 'bloom' });
    showBanner(world, 'WAVE ' + wave, 'The Bloom has opened');
    world.audio.bossWarn();
  } else {
    showBanner(world, 'WAVE ' + wave, waveHint(wave));
    world.audio.waveStart();
  }
}

function waveHint(wave) {
  if (wave === 1) return 'Chasers hunt you. Stay close for bonus points';
  if (wave === 2) return 'Orbiters circle, then lunge';
  if (wave === 3) return 'Splitters burst into minis';
  if (wave === 4) return 'Dashers flash a line before they streak';
  if (wave % 5 === 0) return 'Break the Bloom';
  return 'Patterns stack. Graze danger to raise your multiplier';
}

export function showBanner(world, text, sub) {
  world.banner = text;
  world.bannerSub = sub || '';
  world.bannerT = 2.0;
}

export function raiseMultiplier(world, amount, x, y, label) {
  const before = world.multiplier;
  world.multiplier = clamp(world.multiplier + amount, 1, SCORE_TUNING.multiplierMax);
  world.multiplierIdleT = 0;
  if (world.multiplier > world.bestMultiplier) world.bestMultiplier = world.multiplier;
  if (world.multiplier > before && label) {
    world.particles.spawnText(x, y - 18, label, '#ffe14d', 16);
  }
}

// Kills in quick succession build a visible chain; every fifth link pays
// a bonus and says so, so aggressive play reads on screen.
export function awardKill(world, enemy) {
  const p = world.player;
  const d = Math.sqrt(dist2(p.x, p.y, enemy.x, enemy.y));
  const close = d <= SCORE_TUNING.closeKillRange;
  const gained = Math.round(enemy.score * world.multiplier);
  world.score += gained;
  world.kills++;
  world.killChain++;
  world.killChainT = 2.2;
  world.particles.spawnText(enemy.x, enemy.y - 14, '+' + gained, close ? '#ffe14d' : '#f4fbff', close ? 20 : 16);
  if (world.killChain > 0 && world.killChain % 5 === 0) {
    const bonus = Math.round(100 * world.multiplier);
    world.score += bonus;
    world.particles.spawnText(p.x, p.y - 34, 'CHAIN x' + world.killChain + ' +' + bonus, '#2ee6ff', 19);
  }
  if (close) {
    raiseMultiplier(world, SCORE_TUNING.closeKillBonus, enemy.x, enemy.y, 'CLOSE x' + world.multiplier.toFixed(1));
  }
}

export function maybeDropPowerup(world, enemy) {
  const chance = enemy.kind === 'mini' ? POWERUP_TUNING.miniDropChance : POWERUP_TUNING.dropChance;
  const bossDrop = enemy.kind === 'bloom';
  if (!bossDrop && world.rng() >= chance) return;
  const roll = world.rng();
  let kind = 'rapid';
  if (roll < POWERUP_TUNING.lifeChance && world.lives < 5) kind = 'life';
  else if (roll < POWERUP_TUNING.lifeChance + POWERUP_TUNING.shieldChance) kind = 'shield';
  world.powerups.push({ x: enemy.x, y: enemy.y, vx: (world.rng() - 0.5) * 40, vy: (world.rng() - 0.5) * 40, kind, life: POWERUP_TUNING.lifetime, phase: world.rng() * Math.PI * 2 });
}

export function damagePlayer(world, reason) {
  const p = world.player;
  if (!p.alive || isInvulnerable(p)) return false;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invulnerableT = 1.0;
    world.multiplier = 1;
    world.multiplierIdleT = 0;
    world.hitFlashT = 0.18;
    world.shakeT = 0.22;
    showBanner(world, 'SHIELD DOWN', reason);
    world.audio.shieldDown();
    world.particles.spawnRing(p.x, p.y, '#4dc3ff', 44);
    clearBulletsNear(world, 130);
    return true;
  }
  world.lives -= 1;
  world.multiplier = 1;
  world.multiplierIdleT = 0;
  world.killChain = 0;
  world.killChainT = 0;
  world.hitFlashT = 0.3;
  world.shakeT = 0.4;
  // A short hit-stop: the world slows for a beat so the player sees
  // exactly what killed them before the fight resumes.
  world.hitStopT = 0.35;
  world.deathReason = reason;
  world.audio.hit();
  world.particles.spawnExplosion(world.rng, p.x, p.y, '#ff4d5e', 26, 260);
  world.particles.spawnRing(p.x, p.y, '#ff4d5e', 52);
  clearBulletsNear(world, 150);
  if (world.lives <= 0) {
    gameOver(world, reason);
  } else {
    p.invulnerableT = 1.5;
    showBanner(world, reason.toUpperCase(), world.lives + (world.lives === 1 ? ' life left' : ' lives left'));
  }
  return true;
}

function clearBulletsNear(world, range) {
  const p = world.player;
  const r2 = range * range;
  world.enemyBullets = world.enemyBullets.filter((b) => {
    if (dist2(p.x, p.y, b.x, b.y) < r2) {
      world.particles.spawnSparks(world.rng, b.x, b.y, '#ff4dd2', 3);
      return false;
    }
    return true;
  });
}

export function gameOver(world, reason) {
  const p = world.player;
  p.alive = false;
  world.state = 'gameover';
  world.finalScore = world.score;
  world.finalWave = world.wave;
  world.deathReason = reason;
  if (world.score > world.bestScore) world.bestScore = world.score;
  world.particles.spawnExplosion(world.rng, p.x, p.y, '#eaffff', 60, 340);
  world.particles.spawnExplosion(world.rng, p.x, p.y, '#2ee6ff', 40, 220);
  world.particles.spawnRing(p.x, p.y, '#eaffff', 90);
  world.audio.explosion(true);
  world.audio.gameOver();
  world.audio.stopMusic();
}

function portalSpot(world) {
  for (let tries = 0; tries < 12; tries++) {
    const angle = world.rng() * Math.PI * 2;
    const radius = ARENA.r * (0.55 + world.rng() * 0.38);
    const x = ARENA.cx + Math.cos(angle) * radius;
    const y = ARENA.cy + Math.sin(angle) * radius;
    if (dist2(x, y, world.player.x, world.player.y) > 150 * 150) return { x, y };
  }
  return { x: ARENA.cx, y: ARENA.cy - ARENA.r * 0.8 };
}

function updateSpawning(world, dt) {
  if (world.spawnQueue.length > 0) {
    world.spawnT -= dt;
    if (world.spawnT <= 0) {
      world.spawnT = spawnInterval(world.wave);
      const kind = world.spawnQueue.shift();
      const spot = portalSpot(world);
      world.portals.push({ x: spot.x, y: spot.y, t: 0.6, kind });
    }
  }
  for (let i = world.portals.length - 1; i >= 0; i--) {
    const portal = world.portals[i];
    portal.t -= dt;
    if (portal.t <= 0) {
      world.portals.splice(i, 1);
      const enemy = spawnEnemy(world, portal.kind, portal.x, portal.y);
      world.particles.spawnSparks(world.rng, portal.x, portal.y, enemy.color, 10);
      world.particles.spawnRing(portal.x, portal.y, enemy.color, 30);
    }
  }
}

function updateBullets(world, dt) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || dist2(b.x, b.y, ARENA.cx, ARENA.cy) > (ARENA.r + 8) * (ARENA.r + 8)) {
      world.bullets.splice(i, 1);
    }
  }
  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    const b = world.enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || dist2(b.x, b.y, ARENA.cx, ARENA.cy) > (ARENA.r + 8) * (ARENA.r + 8)) {
      world.enemyBullets.splice(i, 1);
    }
  }
}

function killEnemy(world, enemy) {
  awardKill(world, enemy);
  const big = enemy.kind === 'bloom' || enemy.kind === 'splitter';
  world.particles.spawnExplosion(world.rng, enemy.x, enemy.y, enemy.color, big ? 42 : 20, big ? 300 : 230);
  world.particles.spawnRing(enemy.x, enemy.y, enemy.color, big ? 70 : 36);
  world.audio.explosion(big);
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const mini = spawnEnemy(world, 'mini', enemy.x + (i === 0 ? -12 : 12), enemy.y + (i === 0 ? 6 : -6));
      mini.vx = (i === 0 ? -1 : 1) * 120;
      mini.vy = (world.rng() - 0.5) * 120;
    }
  }
  maybeDropPowerup(world, enemy);
}

function updateCollisions(world) {
  const p = world.player;
  for (let bi = world.bullets.length - 1; bi >= 0; bi--) {
    const b = world.bullets[bi];
    let consumed = false;
    for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
      const e = world.enemies[ei];
      const rr = e.radius + b.radius;
      if (dist2(b.x, b.y, e.x, e.y) <= rr * rr) {
        consumed = true;
        e.hp -= 1;
        e.flash = 0.08;
        world.particles.spawnSparks(world.rng, b.x, b.y, e.color, 4);
        if (e.hp <= 0) {
          world.enemies.splice(ei, 1);
          killEnemy(world, e);
        }
        break;
      }
    }
    if (consumed) world.bullets.splice(bi, 1);
  }

  if (!p.alive) return;

  for (const b of world.enemyBullets) {
    const d2 = dist2(p.x, p.y, b.x, b.y);
    const hitR = p.radius + b.radius - 2;
    if (d2 <= hitR * hitR) {
      b.life = 0;
      damagePlayer(world, 'Hit by Bloom burst');
      if (!p.alive) return;
      continue;
    }
    if (!b.grazed && d2 <= SCORE_TUNING.grazeRange * SCORE_TUNING.grazeRange) {
      b.grazed = true;
      world.grazes++;
      raiseMultiplier(world, SCORE_TUNING.grazeBonus, p.x, p.y, 'GRAZE x' + world.multiplier.toFixed(1));
      world.audio.graze();
      world.particles.spawnSparks(world.rng, b.x, b.y, '#ffe14d', 3);
    }
    if (p.dashT > 0 && !p.dashDangerPaid && d2 <= SCORE_TUNING.dashThroughRange * SCORE_TUNING.dashThroughRange) {
      p.dashDangerPaid = true;
      raiseMultiplier(world, SCORE_TUNING.dashThroughBonus, p.x, p.y, 'DASH THROUGH x' + world.multiplier.toFixed(1));
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => b.life > 0);

  for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
    const e = world.enemies[ei];
    const d2 = dist2(p.x, p.y, e.x, e.y);
    const hitR = p.radius + e.radius - 3;
    if (d2 <= hitR * hitR) {
      if (isInvulnerable(p)) {
        if (p.dashT > 0 && !p.dashDangerPaid) {
          p.dashDangerPaid = true;
          raiseMultiplier(world, SCORE_TUNING.dashThroughBonus, p.x, p.y, 'DASH THROUGH x' + world.multiplier.toFixed(1));
        }
        continue;
      }
      const reasons = {
        chaser: 'Hit by Chaser',
        orbiter: 'Hit by Orbiter lunge',
        splitter: 'Crashed into Splitter',
        mini: 'Hit by Splitter mini',
        dasher: 'Hit by Dasher',
        bloom: 'Hit by Bloom burst',
      };
      const tookHit = damagePlayer(world, reasons[e.kind] || 'Hit by ' + e.label);
      if (tookHit && e.kind !== 'bloom') {
        world.enemies.splice(ei, 1);
        world.particles.spawnExplosion(world.rng, e.x, e.y, e.color, 18, 220);
      }
      if (!p.alive) return;
      continue;
    }
    if (!isInvulnerable(p) && e.grazeCooldown <= 0 && d2 <= (SCORE_TUNING.grazeRange + e.radius) * (SCORE_TUNING.grazeRange + e.radius)) {
      e.grazeCooldown = 0.6;
      world.grazes++;
      raiseMultiplier(world, SCORE_TUNING.grazeBonus, p.x, p.y, 'GRAZE x' + world.multiplier.toFixed(1));
      world.audio.graze();
    }
  }
}

function updatePowerups(world, dt) {
  const p = world.player;
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const item = world.powerups[i];
    item.life -= dt;
    if (item.life <= 0) {
      world.powerups.splice(i, 1);
      continue;
    }
    const d2 = dist2(p.x, p.y, item.x, item.y);
    if (p.alive && d2 < POWERUP_TUNING.magnetRange * POWERUP_TUNING.magnetRange) {
      const d = Math.sqrt(d2) || 1;
      item.vx += ((p.x - item.x) / d) * 900 * dt;
      item.vy += ((p.y - item.y) / d) * 900 * dt;
    }
    item.vx *= Math.max(0, 1 - 2.4 * dt);
    item.vy *= Math.max(0, 1 - 2.4 * dt);
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    if (p.alive && d2 <= POWERUP_TUNING.pickupRadius * POWERUP_TUNING.pickupRadius) {
      world.powerups.splice(i, 1);
      applyPowerup(world, item);
    }
  }
}

function applyPowerup(world, item) {
  const p = world.player;
  world.audio.powerup();
  if (item.kind === 'rapid') {
    p.rapidT = POWERUP_TUNING.rapidSeconds;
    world.particles.spawnText(p.x, p.y - 24, 'RAPID FIRE', '#ffe14d', 18);
  } else if (item.kind === 'shield') {
    p.shield = Math.min(2, p.shield + 1);
    world.particles.spawnText(p.x, p.y - 24, 'SHIELD UP', '#4dc3ff', 18);
  } else {
    world.lives = Math.min(5, world.lives + 1);
    world.particles.spawnText(p.x, p.y - 24, '+1 LIFE', '#ff6b9d', 18);
  }
  world.particles.spawnRing(p.x, p.y, '#f4fbff', 34);
}

function updateWaveFlow(world, dt) {
  if (world.spawnQueue.length === 0 && world.portals.length === 0 && world.enemies.length === 0) {
    if (world.intermissionT <= 0) {
      const bonus = SCORE_TUNING.waveClearPerWave * world.wave;
      world.score += bonus;
      showBanner(world, 'WAVE ' + world.wave + ' CLEAR', 'Bonus +' + bonus);
      world.intermissionT = 1.7;
      world.audio.waveStart();
    } else {
      world.intermissionT -= dt;
      if (world.intermissionT <= 0) beginWave(world, world.wave + 1);
    }
  }
}

function updateMultiplierDecay(world, dt) {
  world.multiplierIdleT += dt;
  if (world.multiplierIdleT > SCORE_TUNING.decayDelay && world.multiplier > 1) {
    world.multiplier = Math.max(1, world.multiplier - SCORE_TUNING.decayRate * dt);
  }
}

export function updateWorld(world, dt, input) {
  world.time += dt;
  if (world.bannerT > 0) world.bannerT -= dt;
  if (world.hitFlashT > 0) world.hitFlashT -= dt;
  if (world.shakeT > 0) world.shakeT -= dt;
  if (world.killChainT > 0) {
    world.killChainT -= dt;
    if (world.killChainT <= 0) world.killChain = 0;
  }
  world.particles.update(dt);
  if (world.state !== 'playing') return;
  updatePlayer(world, dt, input);
  updateSpawning(world, dt);
  updateEnemies(world, dt);
  updateBullets(world, dt);
  updateCollisions(world);
  updatePowerups(world, dt);
  updateMultiplierDecay(world, dt);
  if (world.state === 'playing') updateWaveFlow(world, dt);
}

export function updateAttract(world, dt) {
  world.time += dt;
  world.particles.update(dt);
  updateEnemies(world, dt);
  updateBullets(world, dt);
}

export function enemiesRemaining(world) {
  return world.enemies.length + world.portals.length + world.spawnQueue.length;
}

export function findBoss(world) {
  for (const e of world.enemies) if (e.kind === 'bloom') return e;
  return null;
}
