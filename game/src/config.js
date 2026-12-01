// Prism Arena tuning: canvas size, arena geometry, player and enemy numbers,
// wave recipes, colours, and the seeded random generator every system shares
// so screenshot staging replays the exact same fight every time.

export const VIEW_W = 1024;
export const VIEW_H = 640;

export const ARENA = { cx: 512, cy: 356, r: 252 };

export const PLAYER_TUNING = {
  radius: 11,
  speed: 268,
  turnSmoothing: 16,
  fireRate: 7,
  rapidFireRate: 14,
  bulletSpeed: 640,
  bulletRadius: 4,
  bulletLife: 0.95,
  dashSpeed: 740,
  dashTime: 0.16,
  dashCooldown: 1.1,
  hitInvulnerable: 1.5,
  startLives: 3,
  maxLives: 5,
};

export const SCORE_TUNING = {
  closeKillRange: 132,
  closeKillBonus: 0.6,
  grazeRange: 34,
  grazeBonus: 0.35,
  dashThroughRange: 52,
  dashThroughBonus: 0.5,
  multiplierMax: 9,
  decayDelay: 2.4,
  decayRate: 0.55,
  waveClearPerWave: 100,
};

export const ENEMY_KINDS = {
  chaser: { radius: 13, hp: 2, speed: 98, score: 100, color: '#ff3d81', core: '#ffd7e8', label: 'Chaser' },
  orbiter: { radius: 12, hp: 2, speed: 128, score: 150, color: '#ffb02e', core: '#fff1cf', label: 'Orbiter' },
  splitter: { radius: 18, hp: 3, speed: 72, score: 150, color: '#39e75f', core: '#dcffe4', label: 'Splitter' },
  mini: { radius: 8, hp: 1, speed: 158, score: 50, color: '#7dff9a', core: '#eaffef', label: 'Splitter mini' },
  dasher: { radius: 12, hp: 2, speed: 86, score: 200, color: '#3dd6ff', core: '#dff8ff', label: 'Dasher' },
  bloom: { radius: 46, hp: 64, speed: 34, score: 1500, color: '#c44dff', core: '#f3d9ff', label: 'Bloom' },
};

export const POWERUP_TUNING = {
  dropChance: 0.12,
  miniDropChance: 0.04,
  lifeChance: 0.15,
  shieldChance: 0.4,
  rapidSeconds: 8,
  lifetime: 9,
  pickupRadius: 27,
  magnetRange: 96,
};

export const PALETTE = {
  bgDeep: '#05070f',
  bgMid: '#0a1130',
  arenaRing: '#2ee6ff',
  arenaRingSoft: 'rgba(46, 230, 255, 0.35)',
  grid: 'rgba(90, 140, 255, 0.10)',
  player: '#eaffff',
  playerTrim: '#2ee6ff',
  playerBullet: '#9ffcff',
  enemyBullet: '#ff4dd2',
  enemyBulletCore: '#ffe3f7',
  hudText: '#f4fbff',
  hudDim: '#9fb8d8',
  multiplier: '#ffe14d',
  danger: '#ff4d5e',
  powerRapid: '#ffe14d',
  powerShield: '#4dc3ff',
  powerLife: '#ff6b9d',
};

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function waveRecipe(wave) {
  if (wave % 5 === 0) {
    return { boss: true, chaser: 2 + Math.floor(wave / 5), orbiter: 1, splitter: 0, dasher: wave >= 10 ? 1 : 0 };
  }
  const scale = Math.min(6, Math.floor(wave / 3));
  return {
    boss: false,
    chaser: 4 + wave + scale,
    orbiter: wave >= 2 ? 1 + Math.floor(wave / 2) : 0,
    splitter: wave >= 3 ? Math.floor(wave / 2) : 0,
    dasher: wave >= 4 ? Math.floor((wave - 2) / 2) : 0,
  };
}

export function spawnInterval(wave) {
  return Math.max(0.32, 0.95 - wave * 0.055);
}
