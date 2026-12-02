// Star Salvage: the numbers that tune the game. One place, every magic number.
export const VIEW_W = 960;
export const VIEW_H = 640;
export const STEP = 1 / 60;
export const LIVES = 3;
export const BEST_KEY = 'star-salvage-best';

// Player ship.
export const SHIP = {
  radius: 16,
  speed: 340,
  fireInterval: 0.13,
  bulletSpeed: 620,
  invulnerableSeconds: 2.0,
};

// Points.
export const POINTS = {
  shard: 50,
  rockSmall: 20,
  rockMedium: 40,
  rockLarge: 60,
  drone: 100,
  waveBonus: 100,
};

// Waves: how many rocks a wave throws at you and how fast they come.
export function waveQuota(wave) {
  return 8 + wave * 3;
}
export function waveSpawnInterval(wave) {
  return Math.max(0.35, 1.05 - wave * 0.08);
}
export function waveRockSpeed(wave) {
  return 55 + wave * 12;
}
export function waveDrones(wave) {
  return wave >= 3 ? 1 + Math.floor(wave / 2) : 0;
}

// Combo: shards chained within this many seconds raise the multiplier, to x5.
export const COMBO_WINDOW = 3;
export const COMBO_MAX = 5;

// Power-ups.
export const POWERUP_CHANCE = 0.09;
export const TRIPLE_SECONDS = 12;

// The palette: deep-space blues, neon cyan ship, gold shards, magenta drones.
export const COLORS = {
  skyTop: '#070b1a',
  skyBottom: '#101a3d',
  nebulaA: '#2b1e5e',
  nebulaB: '#0e3a4a',
  ship: '#39e6ff',
  shipDark: '#0e7fa8',
  flame: '#ff9a3d',
  rock: '#8a7f74',
  rockDark: '#5d554e',
  shard: '#ffd23d',
  drone: '#ff4fd8',
  droneDark: '#a3138f',
  bullet: '#7df9ff',
  enemyBullet: '#ff6fa5',
  text: '#eaf6ff',
  dim: '#9db4d6',
  gold: '#ffd23d',
  danger: '#ff5d5d',
};
