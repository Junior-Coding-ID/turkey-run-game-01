// shots.js — deterministic screenshot states for ?shot=cover|title|play|escaped
// (&seed=1). Each shot renders ONE real state of the actual game with fixed
// numbers: no Date.now, no Math.random, no live input. The same URL always
// renders the same frame, so the screenshots are repeatable byte for byte.

import { ECHO_INVESTIGATE } from './config.js';
import { World } from './world.js';
import { Farmer } from './farmer.js';
import { Hazards } from './hazards.js';

// A silent stand-in for the audio engine: shot renders must not need sound.
const SILENT_AUDIO = {
  gobble() {}, step() {}, alarm() {}, dash() {}, ovenHiss() {},
  knifeWhoosh() {}, damage() {}, pickup() {}, zoneClear() {},
  escapeJingle() {}, caughtSting() {},
};

function baseGame(screen, zoneIndex) {
  const world = new World();
  world.startZone(zoneIndex);
  const farmer = new Farmer();
  farmer.resetForZone(world.zone, world);
  const hazards = new Hazards();
  hazards.resetForZone(world.zone);
  return {
    screen, world, farmer, hazards,
    time: 0, shotMode: true, farmerBubble: null,
    audio: SILENT_AUDIO, input: null,
  };
}

// 01 — COVER: the kitchen escape. "Segitiga Tipuan": the oven (top-left),
// Pip dashing for the back door, Bramble going "HUH?!", the GOBBLE! ring
// at (765, 495), and the green EXIT latch reading OPEN.
function coverShot() {
  const game = baseGame('play', 2);
  const { world, farmer, hazards } = game;
  game.time = 0.4; // oven + knife both in their warning phase
  world.zoneTime = 0.4;
  hazards.update(0.4, SILENT_AUDIO);
  world.score = 2450;
  world.lives = 2;
  world.grace = 0; // no respawn blink in a frozen shot: Pip must be visible
  world.echoCharges = 1;
  world.echoCooldown = 0;
  world.echo = { x: 765, y: 495, ttl: ECHO_INVESTIGATE, label: 'GOBBLE!' };
  world.cutoffDone = true;
  const pip = world.pip;
  pip.x = 640; pip.y = 600;
  pip.facing = Math.atan2(124 - 600, 1236 - 640); // dashing at the back door
  pip.moving = true;
  pip.walkPhase = 2.0;
  pip.dashTime = 0.15;
  pip.dashX = Math.cos(pip.facing);
  pip.dashY = Math.sin(pip.facing);
  farmer.x = 930; farmer.y = 470;
  farmer.state = 'alert';
  farmer.facing = Math.atan2(545 - 470, 700 - 930);
  farmer.spottedFlash = 0.4;
  game.farmerBubble = { x: 960, y: 485, text: 'HUH?!' };
  return game;
}

// 02 — TITLE: the title screen, untouched.
function titleShot() {
  return baseGame('title', 0);
}

// 03 — PLAY: one real gameplay frame in the barn (never a composite):
// Pip mid-run, Bramble on patrol, a Gobble Echo ringing out.
function playShot() {
  const game = baseGame('play', 1);
  const { world, farmer } = game;
  game.time = 1.0;
  world.zoneTime = 12.3;
  world.score = 1250;
  world.lives = 3;
  world.grace = 0; // no respawn blink in a frozen shot: Pip must be visible
  world.echoCharges = 1;
  world.echoCooldown = 0;
  world.echo = { x: 820, y: 300, ttl: ECHO_INVESTIGATE, label: 'GOBBLE!' };
  const pip = world.pip;
  pip.x = 520; pip.y = 430;
  pip.facing = 0;
  pip.moving = true;
  pip.walkPhase = 1.2;
  farmer.x = 640; farmer.y = 280;
  farmer.state = 'patrol';
  farmer.facing = Math.atan2(430 - 280, 520 - 640);
  farmer.walkPhase = 0.8;
  return game;
}

// 04 — ESCAPED: the end screen with a plausible finished run.
function escapedShot() {
  const game = baseGame('escaped', 2);
  const { world } = game;
  world.counters = { zones: 3, kernels: 2, diverts: 4, nearMisses: 5 };
  world.kernelTaken = [true, true, false];
  world.score = 900 + 200 + 400 + 250 + 400 + 500 + 300; // = 2950
  world.lives = 2;
  world.tookDamage = false;
  world.runTime = 74;
  world.result = 'escaped';
  return game;
}

export function buildShotState(shot, seed) {
  void seed; // shots are fixed by design; the seed is accepted and ignored.
  switch (shot) {
    case 'cover': return coverShot();
    case 'title': return titleShot();
    case 'play': return playShot();
    case 'escaped': return escapedShot();
    default: return titleShot();
  }
}
