// main.js — Gobbleton: The Last Gobble. Bootstraps the game, runs the loop,
// and owns the screen state machine (title / play / paused / caught /
// escaped). Gameplay lives in world.js, farmer.js and hazards.js; drawing
// lives in render.js; sound lives in audio.js.

import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { World } from './world.js';
import { Farmer } from './farmer.js';
import { Hazards } from './hazards.js';
import { render } from './render.js';
import { buildShotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const audio = new SoundEngine();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1);

let game;
if (shotName) {
  // Screenshot mode: one frozen, deterministic state, rendered every frame.
  game = buildShotState(shotName, seed);
  game.shotMode = true;
} else {
  const world = new World();
  const farmer = new Farmer();
  farmer.resetForZone(world.zone, world);
  const hazards = new Hazards();
  hazards.resetForZone(world.zone);
  game = {
    screen: 'title', world, farmer, hazards,
    time: 0, shotMode: false, farmerBubble: null,
  };
}

const START_BUTTON = { x: 490, y: 610, w: 300, h: 56 };
const AGAIN_BUTTON = { x: 470, y: 560, w: 340, h: 56 };

function pointInButton(p, b) {
  return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}

function startRun() {
  audio.ensure();
  game.world.resetRun();
  game.farmer.resetForZone(game.world.zone, game.world);
  game.hazards.resetForZone(game.world.zone);
  game.screen = 'play';
  game.farmerBubble = null;
  input.clearQueues();
}

function updateGame(dt) {
  game.time += dt;
  if (input.wasPressed('KeyM')) audio.toggleMute();

  if (game.screen === 'title') {
    const start = input.wasPressed('Enter') ||
      input.drainClicks().some((c) => pointInButton(c, START_BUTTON));
    if (start) startRun();
    return;
  }

  if (game.screen === 'paused') {
    if (input.wasPressed('Escape')) {
      game.screen = 'play';
      input.clearQueues();
    }
    return;
  }

  if (game.screen === 'caught' || game.screen === 'escaped') {
    const again = input.wasPressed('KeyR') ||
      input.drainClicks().some((c) => pointInButton(c, AGAIN_BUTTON));
    if (again) startRun();
    return;
  }

  // --- play ---
  if (input.wasPressed('Escape')) {
    game.screen = 'paused';
    input.clearQueues();
    return;
  }

  const zoneBefore = game.world.zoneIndex;
  game.world.update(dt, input, game.hazards, audio);
  if (!game.world.result) {
    game.farmer.update(dt, game.world, audio);
    game.hazards.update(game.world.zoneTime, audio);
  }
  // A zone change re-seats the farmer and the hazards in the new zone.
  if (!game.world.result && game.world.zoneIndex !== zoneBefore) {
    game.farmer.resetForZone(game.world.zone, game.world);
    game.hazards.resetForZone(game.world.zone);
  }
  if (game.world.result === 'caught') {
    game.screen = 'caught';
    audio.caughtSting();
    input.clearQueues();
  } else if (game.world.result === 'escaped') {
    game.screen = 'escaped';
    input.clearQueues();
  }
}

// Fixed-step-friendly loop: dt clamped so a slow frame never teleports Pip.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!game.shotMode) updateGame(dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}

// Draw once synchronously so a headless screenshot never catches a blank canvas.
render(ctx, game);
requestAnimationFrame(frame);
