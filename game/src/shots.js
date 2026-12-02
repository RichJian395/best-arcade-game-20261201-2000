// Screenshot scenes: deterministic staged states, so the 3-4 screenshots are real
// renders of the game's own code. ?shot=start|play|play2|end with &seed=N stages
// the scene, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** An autopilot that flies like a decent player: chase the nearest shard, dodge the nearest rock. */
function autopilot(state) {
  const ship = state.ship;
  let target = null;
  let targetScore = Infinity;
  for (const shard of state.shards) {
    const d = Math.abs(shard.x - ship.x) + Math.abs(shard.y - ship.y);
    if (d < targetScore) {
      targetScore = d;
      target = shard;
    }
  }
  if (target === null) {
    let danger = null;
    let dangerScore = Infinity;
    for (const rock of state.rocks) {
      if (rock.y < ship.y && rock.y > ship.y - 260) {
        const d = Math.abs(rock.x - ship.x);
        if (d < dangerScore) {
          dangerScore = d;
          danger = rock;
        }
      }
    }
    if (danger !== null) target = { x: danger.x > ship.x ? ship.x - 120 : ship.x + 120, y: ship.y };
  }
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: true,
    mouseX: null,
    mouseY: null,
    mouseActive: false,
    viewW: 960,
    viewH: 640,
  };
  if (target !== null) {
    if (target.x < ship.x - 8) input.left = true;
    else if (target.x > ship.x + 8) input.right = true;
    if (target.y < ship.y - 120) input.up = true;
    else if (target.y > ship.y + 40) input.down = true;
  }
  return input;
}

function simulate(state, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.over) break;
    stepWorld(state, autopilot(state), STEP);
  }
}

export function stageShot(name, world, random) {
  if (name === 'start') {
    resetWorld(world, random);
    return { screen: SCREEN_TITLE, best: 1240 };
  }
  if (name === 'play') {
    resetWorld(world, random);
    simulate(world, 8);
    return { screen: SCREEN_PLAY, best: 1240 };
  }
  if (name === 'play2') {
    resetWorld(world, random);
    world.wave = 3;
    world.spawned = 0;
    simulate(world, 12);
    return { screen: SCREEN_PLAY, best: 1240 };
  }
  // end: a finished run — wave 3, a real score, no lives left.
  resetWorld(world, random);
  simulate(world, 6);
  world.score = 1240;
  world.wave = 3;
  world.lives = 0;
  world.over = true;
  return { screen: SCREEN_OVER, best: 1240 };
}
