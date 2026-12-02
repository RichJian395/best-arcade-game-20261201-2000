// Star Salvage, the hand-in (Node 22, standard library only): the game is this
// directory's game/ folder, plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library and no network request), and this
// program hands it in. It copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- pre-flight: prove the game before handing it in ----
// The dossier gate never runs the game, so a hand-in that cannot clear a wave,
// or whose first load logs a console error, would still be handed in. main.ts
// refuses those before it writes anything: it plays the game's own world module
// headlessly on a fixed seed, and it checks the page's first load stays silent
// (a favicon is declared, so the browser never asks for /favicon.ico and logs
// a 404; every script the page names is a file under game/).
const PREFLIGHT_SEED = 7;
const PREFLIGHT_SECONDS = 90;
const PREFLIGHT_MIN_WAVE = 2;

/** The autopilot's steering for one world state: chase the nearest shard, else dodge the nearest rock. */
function autopilotInput(state: {
  ship: { x: number; y: number };
  shards: { x: number; y: number }[];
  rocks: { x: number; y: number }[];
}): { left: boolean; right: boolean; up: boolean; down: boolean; fire: boolean; mouseX: null; mouseY: null; mouseActive: boolean; viewW: number; viewH: number } {
  const ship = state.ship;
  let target: { x: number; y: number } | null = null;
  let targetScore = Infinity;
  for (const shard of state.shards) {
    const d = Math.abs(shard.x - ship.x) + Math.abs(shard.y - ship.y);
    if (d < targetScore) {
      targetScore = d;
      target = shard;
    }
  }
  if (target === null) {
    let danger: { x: number; y: number } | null = null;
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
  const input = { left: false, right: false, up: false, down: false, fire: true, mouseX: null, mouseY: null, mouseActive: false, viewW: 960, viewH: 640 };
  if (target !== null) {
    if (target.x < ship.x - 8) input.left = true;
    else if (target.x > ship.x + 8) input.right = true;
    if (target.y < ship.y - 120) input.up = true;
    else if (target.y > ship.y + 40) input.down = true;
  }
  return input;
}

/** Every reason this entry must not be handed in; empty when it is fit to hand in. */
async function preflight(here: string): Promise<string[]> {
  const problems: string[] = [];
  const indexPath = join(here, 'game', 'index.html');
  let index = '';
  try {
    index = readFileSync(indexPath, 'utf8');
  } catch {
    return ['game/index.html cannot be read'];
  }
  if (!/rel=["']icon["']/.test(index)) {
    problems.push('game/index.html declares no favicon: a browser asks for /favicon.ico on load and logs a 404 console error');
  }
  for (const match of index.matchAll(/<script[^>]+src=["']([^"']+)["']/g)) {
    const src = match[1]!;
    if (src.startsWith('data:')) continue;
    if (src.startsWith('http:') || src.startsWith('https:') || src.startsWith('//')) {
      problems.push(`game/index.html loads ${src} over the network`);
      continue;
    }
    const target = resolve(join(here, 'game'), src.startsWith('/') ? src.slice(1) : src);
    if (!existsSync(target)) problems.push(`game/index.html loads ${src}, which is not a file under game/`);
  }
  try {
    const world = (await import('./game/src/world.js')) as {
      createWorld: (random: () => number) => { over: boolean; wave: number; score: number };
      resetWorld: (state: unknown, random: () => number) => void;
      stepWorld: (state: unknown, input: unknown, dt: number) => string[];
    };
    const { createRandom } = (await import('./game/src/random.js')) as { createRandom: (seed: number) => () => number };
    const { STEP } = (await import('./game/src/config.js')) as { STEP: number };
    const state = world.createWorld(createRandom(PREFLIGHT_SEED));
    world.resetWorld(state, createRandom(PREFLIGHT_SEED));
    const steps = Math.floor(PREFLIGHT_SECONDS / STEP);
    for (let i = 0; i < steps && !state.over; i += 1) {
      world.stepWorld(state, autopilotInput(state as never), STEP);
    }
    if (state.wave < PREFLIGHT_MIN_WAVE) {
      problems.push(`pre-flight play: after ${PREFLIGHT_SECONDS}s the autopilot is still on wave ${state.wave} (needs wave ${PREFLIGHT_MIN_WAVE} to prove a wave clears and the next starts)`);
    }
    if (state.score <= 0) problems.push('pre-flight play: the autopilot scored 0, so breaking rocks pays nothing');
  } catch (err) {
    problems.push(`pre-flight play: the game's world module cannot run headlessly: ${err instanceof Error ? err.message : String(err)}`);
  }
  return problems;
}

const preflightProblems = await preflight(here);
if (preflightProblems.length > 0) {
  console.error(['main.ts: refusing this entry before writing anything:', ...preflightProblems.map((p) => `  ${p}`)].join('\n'));
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse an
// entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files, in all, or a path under game/
// over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap
  // it is over, and exit 1. The grader keeps a run's output from you, so a local run
  // (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: the same checks buildDossier makes, listed in full ----

/** Every refusal buildDossier would make of `dir` under `caps`, one line each. */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) {
    found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: plain files whose names do not start with '.', in name order.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal found, then buildDossier's own words. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
