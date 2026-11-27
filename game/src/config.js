// config.js — every frozen number of Gobbleton: The Last Gobble (FINAL LOCK v2.1).
// One place holds the tuning so the judge's outline and the game agree.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Palette: paper-cut harvest diorama.
export const PALETTE = {
  orange: '#D97736',
  gold: '#F2C14E',
  cranberry: '#9F3A38',
  pine: '#244B3B',
  cream: '#F4E7CF',
  brown: '#6B4226',
  darkBrown: '#3E2A1A',
  grass: '#7C9A4E',
  grassDark: '#5E7A38',
  wood: '#A9743F',
  woodDark: '#7D5230',
  tile: '#E8D9B8',
  tileDark: '#D9C49A',
  flour: '#FBF3DF',
};

// Pip the turkey.
export const PIP_SPEED = 210;            // px per second
export const PIP_RADIUS = 18;
export const DASH_TIME = 0.25;           // seconds of dash
export const DASH_MULT = 1.85;           // dash speed = 210 * 1.85 = 388.5 px/s
export const DASH_COOLDOWN = 2.2;        // seconds
export const FLOUR_SLOW = 0.75;          // Pip speed on the Flour Chute strip

// Gobble Echo (the turkey's trick voice).
export const ECHO_RANGE = 320;           // px from Pip to the clicked point
export const ECHO_COOLDOWN = 6.0;        // seconds
export const ECHO_HEARING = 520;         // px: farmer hears an echo inside this radius
export const ECHO_INVESTIGATE = 2.5;     // seconds the farmer studies the echo point
export const ECHO_CHARGES_PER_ZONE = 2;  // refilled on every zone start and every respawn
export const ECHO_MAX_CHARGES = 3;       // Golden Corn can push it to 3

// Natural hiding: stop inside cover and Pip ducks down.
export const HIDE_STILL_TIME = 0.25;     // seconds standing still inside cover
export const HIDE_DETECT_RADIUS = 140;   // px: closer than this, the farmer spots a hidden Pip

// Farmer Bramble.
export const FARMER_RADIUS = 22;
export const FARMER_SPEED_PATROL = 95;
export const FARMER_SPEED_ALERT = 120;
export const FARMER_SPEED_CHASE = 198;
export const FARMER_SPEED_SEARCH = 115;
export const FARMER_SPEED_CUTOFF = 212;
export const VISION_RADIUS = 250;
export const VISION_CONE_DEG = 70;       // full cone angle
export const CHASE_MEMORY = 3.0;         // seconds of lost sight before giving up the chase
export const SEARCH_TIME = 4.0;          // seconds spent searching one spot

// Kitchen hazards: fully deterministic cycles (no randomness).
export const OVEN_CYCLE = 5.0;
export const OVEN_WARN = 0.8;
export const OVEN_ACTIVE = 1.2;
export const KNIFE_CYCLE = 3.6;
export const KNIFE_WARN = 0.6;
export const KNIFE_ACTIVE = 0.7;
export const NEAR_MISS_RADIUS = 40;      // px from an active hazard, no damage taken

// Lives, respawn, run.
export const START_LIVES = 3;
export const RESPAWN_GRACE = 1.0;        // seconds of invulnerability after respawn
export const TARGET_RUN_SECONDS = [60, 85];

// Score table — frozen. Max total is exactly 3600:
//   zones 900 + kernels 300 + diverts 600 + near misses 450
//   + no-damage 400 + escape 500 + lives left 450 = 3600.
export const SCORE = {
  ZONE_CLEAR: 300,
  KERNEL: 100,
  ECHO_DIVERT: 100,
  NEAR_MISS: 50,
  NO_DAMAGE: 400,
  ESCAPE: 500,
  LIFE_LEFT: 150,
};
export const SCORE_CAPS = {
  ZONES: 3,
  KERNELS: 3,
  DIVERTS: 6,
  NEAR_MISSES: 9,
};
export const SCORE_MAX = 3600;

// Small helpers shared by the modules.
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

// Deterministic PRNG (mulberry32). Gameplay never calls Math.random;
// ambient leaves and shot scenes draw from a seeded stream instead.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
