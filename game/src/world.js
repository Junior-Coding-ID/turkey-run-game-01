// world.js — the three zones, collision, line-of-sight, waypoint BFS,
// Pip's movement/dash/hiding/echo, and ALL score logic (frozen table, caps,
// anti-farming). Nothing outside this file awards a point.

import {
  PIP_SPEED, PIP_RADIUS, DASH_TIME, DASH_MULT, DASH_COOLDOWN, FLOUR_SLOW,
  ECHO_RANGE, ECHO_COOLDOWN, ECHO_INVESTIGATE, ECHO_CHARGES_PER_ZONE, ECHO_MAX_CHARGES,
  HIDE_STILL_TIME, START_LIVES, RESPAWN_GRACE, NEAR_MISS_RADIUS,
  SCORE, SCORE_CAPS, clamp, dist,
} from './config.js';

// ---------------------------------------------------------------- geometry

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function circleHitsRect(cx, cy, radius, r) {
  const nx = clamp(cx, r.x, r.x + r.w);
  const ny = clamp(cy, r.y, r.y + r.h);
  return dist(cx, cy, nx, ny) < radius;
}

// Push a circle out of a rect it overlaps. Returns true when a push happened.
export function pushCircleOutOfRect(pos, radius, r) {
  const nx = clamp(pos.x, r.x, r.x + r.w);
  const ny = clamp(pos.y, r.y, r.y + r.h);
  const dx = pos.x - nx;
  const dy = pos.y - ny;
  const d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return false;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    pos.x = nx + (dx / d) * radius;
    pos.y = ny + (dy / d) * radius;
  } else {
    // Centre inside the rect: push out along the smallest penetration.
    const left = pos.x - r.x, right = r.x + r.w - pos.x;
    const top = pos.y - r.y, bottom = r.y + r.h - pos.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) pos.x = r.x - radius;
    else if (m === right) pos.x = r.x + r.w + radius;
    else if (m === top) pos.y = r.y - radius;
    else pos.y = r.y + r.h + radius;
  }
  return true;
}

// Does the segment (x1,y1)-(x2,y2) cross rect r? (Line-of-sight test.)
export function segmentHitsRect(x1, y1, x2, y2, r) {
  if (pointInRect(x1, y1, r) || pointInRect(x2, y2, r)) return true;
  const edges = [
    [r.x, r.y, r.x + r.w, r.y],
    [r.x + r.w, r.y, r.x + r.w, r.y + r.h],
    [r.x + r.w, r.y + r.h, r.x, r.y + r.h],
    [r.x, r.y + r.h, r.x, r.y],
  ];
  for (const [ax, ay, bx, by] of edges) {
    const d = (x2 - x1) * (by - ay) - (y2 - y1) * (bx - ax);
    if (Math.abs(d) < 1e-9) continue;
    const t = ((ax - x1) * (by - ay) - (ay - y1) * (bx - ax)) / d;
    const u = ((ax - x1) * (y2 - y1) - (ay - y1) * (x2 - x1)) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}

// ---------------------------------------------------------------- zones

// Each zone is one fixed 1280x720 screen. Two forks in the whole run:
// zone 1 Hedge Trail (high, covered) vs Gravel Gate (low, open);
// zone 2 Pantry Shelves (long, covered) vs Flour Chute (short, slippery).
export const ZONES = [
  {
    name: 'THE GOLDEN YARD',
    floor: 'yard',
    entrance: { x: 90, y: 650 },
    exit: { x: 1200, y: 76, w: 72, h: 96 },
    obstacles: [
      { x: 200, y: 150, w: 230, h: 170, kind: 'corn' },
      { x: 540, y: 300, w: 260, h: 24, kind: 'fence' },
      { x: 960, y: 150, w: 150, h: 90, kind: 'pumpkin' },
      { x: 880, y: 470, w: 200, h: 24, kind: 'fence' },
    ],
    covers: [
      { x: 470, y: 110, w: 110, h: 70, kind: 'hay' },
      { x: 760, y: 430, w: 110, h: 70, kind: 'hay' },
      { x: 1050, y: 560, w: 120, h: 70, kind: 'bush' },
    ],
    flour: [],
    kernel: { x: 1120, y: 620 },
    oven: null,
    knife: null,
    farmerStart: { x: 640, y: 210 },
    waypoints: [
      { x: 640, y: 210 }, { x: 980, y: 210 }, { x: 980, y: 540 },
      { x: 560, y: 560 }, { x: 300, y: 400 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 3]],
    patrol: [0, 1, 2, 3, 4],
  },
  {
    name: 'THE CROOKED BARN',
    floor: 'barn',
    entrance: { x: 90, y: 650 },
    exit: { x: 1200, y: 76, w: 72, h: 96 },
    obstacles: [
      { x: 420, y: 110, w: 64, h: 300, kind: 'shelf' },
      { x: 700, y: 300, w: 64, h: 300, kind: 'shelf' },
      { x: 950, y: 110, w: 190, h: 90, kind: 'sacks' },
      { x: 250, y: 220, w: 110, h: 80, kind: 'crate' },
    ],
    covers: [
      { x: 300, y: 430, w: 110, h: 70, kind: 'hay' },
      { x: 880, y: 520, w: 110, h: 70, kind: 'hay' },
      { x: 1120, y: 420, w: 100, h: 60, kind: 'crate' },
    ],
    flour: [{ x: 520, y: 580, w: 280, h: 60 }],
    kernel: { x: 170, y: 150 },
    oven: null,
    knife: null,
    farmerStart: { x: 500, y: 200 },
    waypoints: [
      { x: 500, y: 200 }, { x: 860, y: 200 }, { x: 1060, y: 420 },
      { x: 640, y: 540 }, { x: 300, y: 300 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 3]],
    patrol: [0, 1, 2, 3, 4],
  },
  {
    name: 'THE ROASTING ROOM',
    floor: 'kitchen',
    entrance: { x: 90, y: 650 },
    exit: { x: 1200, y: 76, w: 72, h: 96 },
    obstacles: [
      { x: 560, y: 130, w: 320, h: 70, kind: 'counter' },
      { x: 560, y: 500, w: 320, h: 70, kind: 'counter' },
      { x: 920, y: 300, w: 180, h: 110, kind: 'table' },
    ],
    covers: [
      { x: 300, y: 480, w: 110, h: 70, kind: 'crate' },
      { x: 1000, y: 580, w: 110, h: 70, kind: 'crate' },
    ],
    flour: [],
    kernel: { x: 180, y: 620 },
    oven: { x: 120, y: 120, w: 230, h: 190, heat: { x: 120, y: 310, w: 230, h: 90 } },
    knife: { x: 600, y: 300, w: 300, h: 90 },
    farmerStart: { x: 640, y: 360 },
    waypoints: [
      { x: 400, y: 360 }, { x: 700, y: 240 }, { x: 1060, y: 240 },
      { x: 1060, y: 560 }, { x: 480, y: 600 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 2]],
    patrol: [0, 1, 2, 3, 4],
  },
];

// Breadth-first search over a zone's waypoint graph. Returns the list of
// waypoint indices from the nearest node to `from` to the nearest node to
// `to` (excluding the start node, including the target node).
export function bfsPath(zone, from, to) {
  const nodes = zone.waypoints;
  const adj = nodes.map(() => []);
  for (const [a, b] of zone.edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const nearest = (p) => {
    let best = 0, bd = Infinity;
    nodes.forEach((n, i) => {
      const d = dist(p.x, p.y, n.x, n.y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  const start = nearest(from);
  const goal = nearest(to);
  if (start === goal) return [goal];
  const prev = new Array(nodes.length).fill(-1);
  const queue = [start];
  prev[start] = start;
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur === goal) break;
    for (const nb of adj[cur]) {
      if (prev[nb] === -1) { prev[nb] = cur; queue.push(nb); }
    }
  }
  if (prev[goal] === -1) return [goal];
  const path = [];
  let cur = goal;
  while (cur !== start) { path.unshift(cur); cur = prev[cur]; }
  return path;
}

// ---------------------------------------------------------------- the run

export class World {
  constructor() {
    this.resetRun();
  }

  resetRun() {
    this.zoneIndex = 0;
    this.lives = START_LIVES;
    this.score = 0;
    this.tookDamage = false;
    this.result = null; // 'escaped' | 'caught'
    this.runTime = 0;
    this.counters = { zones: 0, kernels: 0, diverts: 0, nearMisses: 0 };
    this.kernelTaken = [false, false, false];
    this.nearMissPending = { oven: -1, knife: -1 };
    this.nearMissSeenCycle = { oven: -1, knife: -1 };
    this.cutoffDone = false;
    this.startZone(0);
  }

  get zone() { return ZONES[this.zoneIndex]; }

  startZone(i) {
    this.zoneIndex = i;
    const z = this.zone;
    this.pip = {
      x: z.entrance.x, y: z.entrance.y,
      facing: 0, moving: false, hidden: false,
      stillTime: 0, dashTime: 0, dashCd: 0, dashX: 1, dashY: 0,
      stepTime: 0, walkPhase: 0,
    };
    this.echoCharges = ECHO_CHARGES_PER_ZONE;
    this.echoCooldown = 0;
    this.echo = null; // {x, y, ttl} — the active Gobble Echo
    this.grace = RESPAWN_GRACE;
    this.zoneTime = 0;
    this.exitFlash = 0;
  }

  // Exit progress 0..1: how close Pip is to the exit door, from the entrance.
  exitProgress() {
    const z = this.zone;
    const ex = z.exit.x + z.exit.w / 2;
    const ey = z.exit.y + z.exit.h / 2;
    const total = dist(z.entrance.x, z.entrance.y, ex, ey);
    const left = dist(this.pip.x, this.pip.y, ex, ey);
    return clamp(1 - left / total, 0, 1);
  }

  onFlour() {
    return this.zone.flour.some((f) => pointInRect(this.pip.x, this.pip.y, f));
  }

  coverAt(x, y) {
    return this.zone.covers.find((c) => pointInRect(x, y, c)) || null;
  }

  // --- score: the only place points are awarded. Every bonus is capped. ---
  awardZone() {
    if (this.counters.zones >= SCORE_CAPS.ZONES) return;
    this.counters.zones++;
    this.score += SCORE.ZONE_CLEAR;
  }

  awardKernel() {
    if (this.kernelTaken[this.zoneIndex]) return;
    this.kernelTaken[this.zoneIndex] = true;
    this.counters.kernels++;
    this.score += SCORE.KERNEL;
    this.echoCharges = Math.min(ECHO_MAX_CHARGES, this.echoCharges + 1);
  }

  awardDivert() {
    if (this.counters.diverts >= SCORE_CAPS.DIVERTS) return;
    this.counters.diverts++;
    this.score += SCORE.ECHO_DIVERT;
  }

  awardNearMiss() {
    if (this.counters.nearMisses >= SCORE_CAPS.NEAR_MISSES) return;
    this.counters.nearMisses++;
    this.score += SCORE.NEAR_MISS;
  }

  awardEscape() {
    this.score += SCORE.ESCAPE;
    if (!this.tookDamage) this.score += SCORE.NO_DAMAGE;
    this.score += this.lives * SCORE.LIFE_LEFT;
  }

  // Score breakdown lines for the Escaped screen.
  breakdown() {
    return [
      { label: 'Zones cleared', value: this.counters.zones * SCORE.ZONE_CLEAR },
      { label: 'Golden Corn kernels', value: this.counters.kernels * SCORE.KERNEL },
      { label: 'Farmer diverted', value: this.counters.diverts * SCORE.ECHO_DIVERT },
      { label: 'Near misses', value: this.counters.nearMisses * SCORE.NEAR_MISS },
      { label: 'No damage bonus', value: this.tookDamage ? 0 : SCORE.NO_DAMAGE },
      { label: 'Escape!', value: SCORE.ESCAPE },
      { label: 'Feathers left', value: this.lives * SCORE.LIFE_LEFT },
    ];
  }

  // --- damage / respawn ---

  loseLife() {
    if (this.grace > 0 || this.result) return false;
    this.lives--;
    this.tookDamage = true;
    if (this.lives <= 0) {
      this.result = 'caught';
      return true;
    }
    this.respawn();
    return true;
  }

  respawn() {
    const z = this.zone;
    this.pip.x = z.entrance.x;
    this.pip.y = z.entrance.y;
    this.pip.hidden = false;
    this.pip.stillTime = 0;
    this.pip.dashTime = 0;
    this.pip.dashCd = 0;
    this.echo = null;
    this.echoCharges = ECHO_CHARGES_PER_ZONE; // refilled on respawn, per lock
    this.grace = RESPAWN_GRACE;
  }

  // --- per-frame update (play screen only) ---

  update(dt, input, hazards, audio) {
    if (this.result) return;
    this.runTime += dt;
    this.zoneTime += dt;
    if (this.grace > 0) this.grace -= dt;
    if (this.echoCooldown > 0) this.echoCooldown -= dt;
    if (this.pip.dashCd > 0) this.pip.dashCd -= dt;
    if (this.exitFlash > 0) this.exitFlash -= dt;
    if (this.echo) {
      this.echo.ttl -= dt;
      if (this.echo.ttl <= 0) this.echo = null;
    }

    // Gobble Echo: left-click a point within range of Pip.
    for (const click of input.drainClicks()) {
      if (
        this.echoCharges > 0 && this.echoCooldown <= 0 && !this.echo &&
        dist(click.x, click.y, this.pip.x, this.pip.y) <= ECHO_RANGE
      ) {
        this.echo = { x: click.x, y: click.y, ttl: ECHO_INVESTIGATE };
        this.echoCharges--;
        this.echoCooldown = ECHO_COOLDOWN;
        audio.gobble();
      }
    }

    // Movement + Feather Dash (no invulnerability, no wall phasing).
    const mv = input.moveVector();
    const moving = mv.x !== 0 || mv.y !== 0;
    this.pip.moving = moving;
    if (moving) {
      this.pip.facing = Math.atan2(mv.y, mv.x);
      this.pip.walkPhase += dt * 10;
    }
    if (input.dashHeld && this.pip.dashCd <= 0 && this.pip.dashTime <= 0 && moving) {
      this.pip.dashTime = DASH_TIME;
      this.pip.dashCd = DASH_COOLDOWN;
      this.pip.dashX = mv.x;
      this.pip.dashY = mv.y;
      audio.dash();
    }
    let speed = PIP_SPEED;
    if (this.onFlour()) speed *= FLOUR_SLOW;
    let vx = 0, vy = 0;
    if (this.pip.dashTime > 0) {
      this.pip.dashTime -= dt;
      vx = this.pip.dashX * speed * DASH_MULT;
      vy = this.pip.dashY * speed * DASH_MULT;
    } else if (moving) {
      vx = mv.x * speed;
      vy = mv.y * speed;
    }
    this.moveCircle(this.pip, vx * dt, vy * dt, PIP_RADIUS);

    // Footsteps.
    if (moving) {
      this.pip.stepTime -= dt;
      if (this.pip.stepTime <= 0) {
        this.pip.stepTime = this.pip.dashTime > 0 ? 0.09 : 0.22;
        audio.step();
      }
    }

    // Natural hiding: stand still 0.25 s inside cover.
    const cover = this.coverAt(this.pip.x, this.pip.y);
    if (cover && !moving) {
      this.pip.stillTime += dt;
      if (this.pip.stillTime >= HIDE_STILL_TIME) this.pip.hidden = true;
    } else {
      this.pip.stillTime = 0;
      if (moving) this.pip.hidden = false;
    }

    // Golden Corn kernel pickup.
    const k = this.zone.kernel;
    if (!this.kernelTaken[this.zoneIndex] && dist(this.pip.x, this.pip.y, k.x, k.y) < 30) {
      this.awardKernel();
      audio.pickup();
    }

    // Hazard damage + near-miss tracking (deterministic cycles from hazards.js).
    this.checkHazard(hazards.oven, 'oven', audio);
    this.checkHazard(hazards.knife, 'knife', audio);

    // Exit door: clear the zone, or escape from the kitchen.
    const z = this.zone;
    if (circleHitsRect(this.pip.x, this.pip.y, PIP_RADIUS, z.exit)) {
      if (this.zoneIndex === ZONES.length - 1) {
        this.awardZone();
        this.awardEscape();
        this.result = 'escaped';
        audio.escapeJingle();
      } else {
        this.awardZone();
        this.exitFlash = 0.6;
        audio.zoneClear();
        this.startZone(this.zoneIndex + 1);
      }
    }
  }

  // One hazard's damage and near-miss bookkeeping for this frame.
  checkHazard(hazard, key, audio) {
    if (!hazard) return;
    const danger = hazard.dangerRect;
    if (!danger) return;
    const inside = circleHitsRect(this.pip.x, this.pip.y, PIP_RADIUS, danger);
    if (hazard.phase === 'active') {
      if (inside) {
        if (this.loseLife()) audio.damage();
        this.nearMissPending[key] = -1;
      } else if (this.nearMissSeenCycle[key] !== hazard.cycle) {
        // Pip survived within 40 px of an active hazard this cycle.
        const nx = clamp(this.pip.x, danger.x, danger.x + danger.w);
        const ny = clamp(this.pip.y, danger.y, danger.y + danger.h);
        if (dist(this.pip.x, this.pip.y, nx, ny) <= NEAR_MISS_RADIUS) {
          this.nearMissPending[key] = hazard.cycle;
        }
      }
    } else if (hazard.phase === 'idle' && this.nearMissPending[key] !== -1) {
      // The cycle ended with Pip close but unharmed: one near miss, once.
      this.nearMissSeenCycle[key] = this.nearMissPending[key];
      this.nearMissPending[key] = -1;
      this.awardNearMiss();
    }
  }

  // Move a circle with axis-separated collision against every obstacle.
  moveCircle(body, dx, dy, radius) {
    body.x += dx;
    for (const o of this.zone.obstacles) pushCircleOutOfRect(body, radius, o);
    body.y += dy;
    for (const o of this.zone.obstacles) pushCircleOutOfRect(body, radius, o);
    body.x = clamp(body.x, 28, 1252);
    body.y = clamp(body.y, 92, 692);
  }

  // Line of sight between two points: blocked by any obstacle rect.
  hasLineOfSight(ax, ay, bx, by) {
    for (const o of this.zone.obstacles) {
      if (segmentHitsRect(ax, ay, bx, by, o)) return false;
    }
    return true;
  }
}
