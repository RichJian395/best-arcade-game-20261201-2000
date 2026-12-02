// Star Salvage, the world: one ship, falling rocks, hunting drones, drifting star
// shards and the waves that keep throwing more at you. Everything the renderer
// paints comes from this state, and every step here is one fixed 1/60 s tick.
import {
  COLORS,
  COMBO_MAX,
  COMBO_WINDOW,
  LIVES,
  POINTS,
  POWERUP_CHANCE,
  SHIP,
  TRIPLE_SECONDS,
  VIEW_H,
  VIEW_W,
  waveDrones,
  waveQuota,
  waveRockSpeed,
  waveSpawnInterval,
} from './config.js';
import { pick, range } from './random.js';

export const EVENT_HIT = 'hit';
export const EVENT_OVER = 'over';
export const EVENT_WAVE = 'wave';
export const EVENT_SHARD = 'shard';
export const EVENT_BREAK = 'break';
export const EVENT_POWERUP = 'powerup';
export const EVENT_SHOOT = 'shoot';

const ROCK_SIZES = [
  { name: 'large', radius: 34, points: POINTS.rockLarge, speed: 0.7 },
  { name: 'medium', radius: 22, points: POINTS.rockMedium, speed: 1.0 },
  { name: 'small', radius: 13, points: POINTS.rockSmall, speed: 1.35 },
];

function makeRock(random, sizeIndex, x, y, wave) {
  const size = ROCK_SIZES[sizeIndex];
  const base = waveRockSpeed(wave) * size.speed;
  return {
    kind: 'rock',
    size: size.name,
    sizeIndex,
    x: x ?? range(random, 30, VIEW_W - 30),
    y: y ?? -size.radius,
    vx: range(random, -28, 28),
    vy: range(random, base * 0.8, base * 1.3),
    radius: size.radius,
    points: size.points,
    angle: range(random, 0, Math.PI * 2),
    spin: range(random, -0.9, 0.9),
    dents: Array.from({ length: 8 }, () => range(random, 0.75, 1.05)),
  };
}

function makeShard(random, x, y) {
  return {
    kind: 'shard',
    x: x ?? range(random, 30, VIEW_W - 30),
    y: y ?? -16,
    vx: range(random, -12, 12),
    vy: range(random, 55, 85),
    radius: 13,
    spin: range(random, 0, Math.PI * 2),
  };
}

function makeDrone(random, wave) {
  return {
    kind: 'drone',
    x: range(random, 60, VIEW_W - 60),
    y: -30,
    vx: 0,
    vy: range(random, 45, 65) + wave * 4,
    radius: 18,
    points: POINTS.drone,
    phase: range(random, 0, Math.PI * 2),
    fireTimer: range(random, 1.2, 2.2),
    hp: 2,
  };
}

function makePowerup(random, x, y) {
  return {
    kind: 'powerup',
    power: pick(random, ['triple', 'triple', 'shield']),
    x,
    y,
    vx: 0,
    vy: 60,
    radius: 14,
    spin: 0,
  };
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.random() * Math.PI * 2;
    const v = range(state.random, speed * 0.3, speed);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: range(state.random, 0.35, 0.8),
      maxLife: 0.8,
      size: range(state.random, 2, 5),
      color,
    });
  }
}

export function createWorld(random) {
  const state = {
    random,
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    tripleTimer: 0,
    shield: false,
    ship: { x: VIEW_W / 2, y: VIEW_H - 90, vx: 0, vy: 0, radius: SHIP.radius, invulnerable: 0, fireTimer: 0 },
    bullets: [],
    enemyBullets: [],
    rocks: [],
    drones: [],
    shards: [],
    powerups: [],
    particles: [],
    stars: [],
    spawned: 0,
    spawnTimer: 0,
    dronesSpawned: 0,
    waveBanner: 0,
    waveClear: false,
    events: [],
    over: false,
  };
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 42; i += 1) {
      state.stars.push({
        x: random() * VIEW_W,
        y: random() * VIEW_H,
        layer,
        size: layer === 0 ? 1 : layer === 1 ? 1.6 : 2.4,
        twinkle: random() * Math.PI * 2,
      });
    }
  }
  return state;
}

export function resetWorld(state, random) {
  const fresh = createWorld(random);
  Object.assign(state, fresh, { best: state.best, random });
}

function spawnRock(state) {
  state.rocks.push(makeRock(state.random, state.random() < 0.45 ? 0 : state.random() < 0.6 ? 1 : 2, undefined, undefined, state.wave));
  state.spawned += 1;
}

function splitRock(state, rock) {
  if (rock.sizeIndex >= 2) return;
  for (let i = 0; i < 2; i += 1) {
    const child = makeRock(state.random, rock.sizeIndex + 1, rock.x, rock.y, state.wave);
    child.vx = (i === 0 ? -1 : 1) * range(state.random, 40, 90);
    child.vy = Math.abs(child.vy) * 0.7;
    state.rocks.push(child);
  }
}

function dropShard(state, x, y) {
  state.shards.push(makeShard(state.random, x, y));
}

function dropPowerup(state, x, y) {
  state.powerups.push(makePowerup(state.random, x, y));
}

function hurtShip(state) {
  if (state.ship.invulnerable > 0 || state.over) return;
  if (state.shield) {
    state.shield = false;
    state.ship.invulnerable = 1.2;
    burst(state, state.ship.x, state.ship.y, COLORS.ship, 18, 180);
    state.events.push(EVENT_HIT);
    return;
  }
  state.lives -= 1;
  state.combo = 0;
  state.comboTimer = 0;
  state.tripleTimer = 0;
  burst(state, state.ship.x, state.ship.y, COLORS.flame, 34, 260);
  burst(state, state.ship.x, state.ship.y, COLORS.ship, 18, 180);
  state.events.push(EVENT_HIT);
  if (state.lives <= 0) {
    state.over = true;
    state.events.push(EVENT_OVER);
  } else {
    state.ship.invulnerable = SHIP.invulnerableSeconds;
    state.ship.x = VIEW_W / 2;
    state.ship.y = VIEW_H - 90;
  }
}

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function stepWorld(state, input, dt) {
  state.events = [];
  state.time += dt;
  const ship = state.ship;

  // --- ship: keys steer, the mouse leads ---
  if (!state.over) {
    let ax = 0;
    let ay = 0;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    if (ax !== 0 || ay !== 0) {
      const len = Math.sqrt(ax * ax + ay * ay);
      ship.x += (ax / len) * SHIP.speed * dt;
      ship.y += (ay / len) * SHIP.speed * dt;
      input.mouseActive = false;
    } else if (input.mouseActive && input.mouseX !== null && input.mouseY !== null) {
      const scaleX = VIEW_W / input.viewW;
      const scaleY = VIEW_H / input.viewH;
      const tx = Math.max(30, Math.min(VIEW_W - 30, input.mouseX * scaleX));
      const ty = Math.max(VIEW_H * 0.3, Math.min(VIEW_H - 40, input.mouseY * scaleY));
      ship.x += (tx - ship.x) * Math.min(1, dt * 14);
      ship.y += (ty - ship.y) * Math.min(1, dt * 14);
    }
    ship.x = Math.max(30, Math.min(VIEW_W - 30, ship.x));
    ship.y = Math.max(VIEW_H * 0.3, Math.min(VIEW_H - 40, ship.y));
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    if (state.tripleTimer > 0) state.tripleTimer -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    // --- firing: always on, triple spread while powered ---
    ship.fireTimer -= dt;
    if (ship.fireTimer <= 0) {
      ship.fireTimer = SHIP.fireInterval;
      const spread = state.tripleTimer > 0 ? [-0.22, 0, 0.22] : [0];
      for (const angle of spread) {
        state.bullets.push({
          x: ship.x + Math.sin(angle) * 18,
          y: ship.y - 18,
          vx: Math.sin(angle) * SHIP.bulletSpeed,
          vy: -Math.cos(angle) * SHIP.bulletSpeed,
          radius: 4,
        });
      }
      state.events.push(EVENT_SHOOT);
    }
  }

  // --- spawning: the wave's quota drips in, drones join from wave 3 ---
  if (!state.over && !state.waveClear) {
    state.spawnTimer -= dt;
    if (state.spawned < waveQuota(state.wave) && state.spawnTimer <= 0) {
      state.spawnTimer = waveSpawnInterval(state.wave);
      spawnRock(state);
      if (state.random() < 0.3) dropShard(state);
    }
    if (state.dronesSpawned < waveDrones(state.wave) && state.time > 6 + state.dronesSpawned * 9) {
      state.drones.push(makeDrone(state.random, state.wave));
      state.dronesSpawned += 1;
    }
    if (state.spawned >= waveQuota(state.wave) && state.rocks.length === 0 && state.drones.length === 0) {
      state.waveClear = true;
      state.waveBanner = 2.2;
      const bonus = POINTS.waveBonus * state.wave;
      state.score += bonus;
    }
  }
  if (state.waveClear) {
    state.waveBanner -= dt;
    if (state.waveBanner <= 0) {
      state.wave += 1;
      state.spawned = 0;
      state.dronesSpawned = 0;
      state.spawnTimer = 0.5;
      state.waveClear = false;
      state.events.push(EVENT_WAVE);
    }
  }

  // --- move everything ---
  for (const rock of state.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < -rock.radius) rock.x = VIEW_W + rock.radius;
    if (rock.x > VIEW_W + rock.radius) rock.x = -rock.radius;
  }
  state.rocks = state.rocks.filter((rock) => rock.y < VIEW_H + rock.radius + 10);
  for (const drone of state.drones) {
    drone.y += drone.vy * dt;
    drone.phase += dt * 2.2;
    drone.x += Math.sin(drone.phase) * 70 * dt;
    drone.fireTimer -= dt;
    if (drone.fireTimer <= 0 && drone.y > 0 && drone.y < VIEW_H * 0.6) {
      drone.fireTimer = range(state.random, 1.6, 2.6);
      const dx = ship.x - drone.x;
      const dy = ship.y - drone.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      state.enemyBullets.push({ x: drone.x, y: drone.y + 14, vx: (dx / len) * 170, vy: (dy / len) * 170, radius: 5 });
    }
  }
  state.drones = state.drones.filter((drone) => drone.y < VIEW_H + 40);
  for (const shard of state.shards) {
    shard.x += shard.vx * dt;
    shard.y += shard.vy * dt;
    shard.spin += dt * 2;
  }
  state.shards = state.shards.filter((shard) => shard.y < VIEW_H + 20);
  for (const power of state.powerups) {
    power.y += power.vy * dt;
    power.spin += dt * 2;
  }
  state.powerups = state.powerups.filter((power) => power.y < VIEW_H + 20);
  for (const bullet of state.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  }
  state.bullets = state.bullets.filter((bullet) => bullet.y > -12 && bullet.x > -12 && bullet.x < VIEW_W + 12);
  for (const bullet of state.enemyBullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  }
  state.enemyBullets = state.enemyBullets.filter((bullet) => bullet.y < VIEW_H + 12 && bullet.x > -12 && bullet.x < VIEW_W + 12);
  for (const star of state.stars) {
    star.y += (6 + star.layer * 14) * dt;
    star.twinkle += dt * 2;
    if (star.y > VIEW_H) {
      star.y = -2;
      star.x = state.random() * VIEW_W;
    }
  }
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // --- bullets vs rocks and drones ---
  for (const bullet of [...state.bullets]) {
    let spent = false;
    for (const rock of [...state.rocks]) {
      if (distance(bullet, rock) < bullet.radius + rock.radius * 0.92) {
        spent = true;
        state.score += rock.points;
        burst(state, rock.x, rock.y, COLORS.rock, 12, 140);
        state.events.push(EVENT_BREAK);
        splitRock(state, rock);
        if (state.random() < POWERUP_CHANCE) dropPowerup(state, rock.x, rock.y);
        else if (state.random() < 0.4) dropShard(state, rock.x, rock.y);
        state.rocks.splice(state.rocks.indexOf(rock), 1);
        break;
      }
    }
    if (!spent) {
      for (const drone of [...state.drones]) {
        if (distance(bullet, drone) < bullet.radius + drone.radius) {
          spent = true;
          drone.hp -= 1;
          burst(state, bullet.x, bullet.y, COLORS.drone, 8, 120);
          if (drone.hp <= 0) {
            state.score += drone.points;
            burst(state, drone.x, drone.y, COLORS.drone, 22, 200);
            state.events.push(EVENT_BREAK);
            dropShard(state, drone.x, drone.y);
            state.drones.splice(state.drones.indexOf(drone), 1);
          }
          break;
        }
      }
    }
    if (spent) state.bullets.splice(state.bullets.indexOf(bullet), 1);
  }

  // --- ship vs everything that hurts or helps ---
  if (!state.over && ship.invulnerable <= 0) {
    for (const rock of [...state.rocks]) {
      if (distance(ship, rock) < ship.radius + rock.radius * 0.85) {
        burst(state, rock.x, rock.y, COLORS.rock, 14, 150);
        state.rocks.splice(state.rocks.indexOf(rock), 1);
        hurtShip(state);
        break;
      }
    }
    if (!state.over && ship.invulnerable <= 0) {
      for (const drone of [...state.drones]) {
        if (distance(ship, drone) < ship.radius + drone.radius * 0.9) {
          state.drones.splice(state.drones.indexOf(drone), 1);
          hurtShip(state);
          break;
        }
      }
    }
    if (!state.over && ship.invulnerable <= 0) {
      for (const bullet of [...state.enemyBullets]) {
        if (distance(ship, bullet) < ship.radius + bullet.radius) {
          state.enemyBullets.splice(state.enemyBullets.indexOf(bullet), 1);
          hurtShip(state);
          break;
        }
      }
    }
  }
  if (!state.over) {
    for (const shard of [...state.shards]) {
      if (distance(ship, shard) < ship.radius + shard.radius + 6) {
        state.combo = Math.min(COMBO_MAX, state.combo + 1);
        state.comboTimer = COMBO_WINDOW;
        state.score += POINTS.shard * state.combo;
        burst(state, shard.x, shard.y, COLORS.shard, 10, 110);
        state.events.push(EVENT_SHARD);
        state.shards.splice(state.shards.indexOf(shard), 1);
      }
    }
    for (const power of [...state.powerups]) {
      if (distance(ship, power) < ship.radius + power.radius + 6) {
        if (power.power === 'triple') state.tripleTimer = TRIPLE_SECONDS;
        else state.shield = true;
        state.events.push(EVENT_POWERUP);
        state.powerups.splice(state.powerups.indexOf(power), 1);
      }
    }
  }

  // Rocks that slip past the bottom cost nothing; the wave still ends on its quota.
  return state.events;
}
