// farmer.js — Farmer Bramble: Patrol / Alert / Chase / Search, plus the
// scripted Cut-Off in the kitchen. Waypoint graph + BFS, never A*.
// Vision needs all three: range, cone angle, and a clear line of sight.

import {
  FARMER_RADIUS, FARMER_SPEED_PATROL, FARMER_SPEED_ALERT, FARMER_SPEED_CHASE,
  FARMER_SPEED_SEARCH, FARMER_SPEED_CUTOFF, VISION_RADIUS, VISION_CONE_DEG,
  CHASE_MEMORY, SEARCH_TIME, ECHO_HEARING, ECHO_INVESTIGATE, HIDE_DETECT_RADIUS,
  dist, angleTo, clamp,
} from './config.js';
import { bfsPath, pushCircleOutOfRect } from './world.js';

const CONE_HALF = (VISION_CONE_DEG * Math.PI) / 360;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export class Farmer {
  constructor() {
    this.resetForZone(null);
  }

  resetForZone(zone, world) {
    this.state = 'patrol'; // patrol | alert | chase | search | cutoff
    this.x = 0;
    this.y = 0;
    this.facing = Math.PI / 2;
    this.patrolIndex = 0;
    this.path = []; // waypoint indices to follow, then a final point
    this.pathTarget = null; // {x, y} final destination after the path
    this.stateTime = 0;
    this.alertTtl = 0;
    this.searchPoint = null;
    this.lastSeen = null;
    this.lostSightTime = 0;
    this.investigateEcho = null;
    this.walkPhase = 0;
    this.spottedFlash = 0;
    this.sawPipEnterCover = false;
    if (zone) {
      this.x = zone.farmerStart.x;
      this.y = zone.farmerStart.y;
      this.patrolIndex = 0;
    }
    this.world = world || null;
  }

  // Can Bramble see Pip right now? Range + cone + line of sight, and a
  // hidden Pip only counts when Bramble is within 140 px.
  canSeePip(world) {
    const pip = world.pip;
    const d = dist(this.x, this.y, pip.x, pip.y);
    if (pip.hidden && d > HIDE_DETECT_RADIUS) return false;
    if (d > VISION_RADIUS) return false;
    if (angleDiff(angleTo(this.x, this.y, pip.x, pip.y), this.facing) > CONE_HALF) return false;
    return world.hasLineOfSight(this.x, this.y, pip.x, pip.y);
  }

  // Follow a waypoint path (BFS) toward `target`, then the point itself.
  // Returns true when the target point is reached.
  followPath(world, target, speed, dt) {
    if (!this.pathTarget || this.pathTarget.x !== target.x || this.pathTarget.y !== target.y) {
      this.path = bfsPath(world.zone, { x: this.x, y: this.y }, target);
      this.pathTarget = { x: target.x, y: target.y };
    }
    let dest = null;
    if (this.path.length > 0) {
      const node = world.zone.waypoints[this.path[0]];
      dest = { x: node.x, y: node.y };
      if (dist(this.x, this.y, dest.x, dest.y) < 10) {
        this.path.shift();
        if (this.path.length === 0) dest = { x: target.x, y: target.y };
        else dest = world.zone.waypoints[this.path[0]];
      }
    } else {
      dest = { x: target.x, y: target.y };
    }
    const d = dist(this.x, this.y, dest.x, dest.y);
    if (d < 8) return true;
    const step = Math.min(d, speed * dt);
    const nx = this.x + ((dest.x - this.x) / d) * step;
    const ny = this.y + ((dest.y - this.y) / d) * step;
    this.facing = angleTo(this.x, this.y, dest.x, dest.y);
    this.x = nx;
    this.y = ny;
    this.walkPhase += dt * 8;
    return false;
  }

  // Walk straight at a point (used only for the scripted Cut-Off rush,
  // which is a straight dash to the exit door across open floor).
  rushAt(target, speed, dt) {
    const d = dist(this.x, this.y, target.x, target.y);
    if (d < 10) return true;
    const step = Math.min(d, speed * dt);
    this.facing = angleTo(this.x, this.y, target.x, target.y);
    this.x += ((target.x - this.x) / d) * step;
    this.y += ((target.y - this.y) / d) * step;
    this.walkPhase += dt * 10;
    return false;
  }

  setState(state) {
    if (this.state === state) return;
    this.state = state;
    this.stateTime = 0;
    this.pathTarget = null;
    this.path = [];
  }

  update(dt, world, audio) {
    this.stateTime += dt;
    if (this.spottedFlash > 0) this.spottedFlash -= dt;
    const pip = world.pip;
    const seesPip = world.result ? false : this.canSeePip(world);
    const zone = world.zone;

    // --- Cut-Off: once, the first time Pip enters the Roasting Room,
    // Bramble cuts across to the back door to head Pip off. ---
    if (
      world.zoneIndex === 2 && !world.cutoffDone &&
      this.state !== 'cutoff' && this.state !== 'chase'
    ) {
      world.cutoffDone = true;
      this.setState('cutoff');
      this.cutoffTarget = { x: zone.exit.x + zone.exit.w / 2, y: zone.exit.y + zone.exit.h + 40 };
    }

    // --- Gobble Echo: investigate the echo point, unless Bramble is
    // already looking straight at Pip (an echo never cancels a chase). ---
    if (world.echo && this.state !== 'chase' && this.state !== 'cutoff') {
      const echo = world.echo;
      if (dist(this.x, this.y, echo.x, echo.y) <= ECHO_HEARING) {
        if (this.state !== 'search' || !this.investigateEcho) {
          if (this.state === 'patrol' || this.state === 'alert') world.awardDivert();
          this.investigateEcho = { x: echo.x, y: echo.y };
          this.searchPoint = { x: echo.x, y: echo.y };
          this.setState('search');
        }
      }
    }

    // --- Vision: spotting Pip always wins over searching. ---
    if (seesPip) {
      this.lastSeen = { x: pip.x, y: pip.y };
      this.lostSightTime = 0;
      if (this.state === 'patrol' || this.state === 'search') {
        audio.alarm();
        this.spottedFlash = 0.5;
        this.setState('alert');
        this.alertTtl = 0.6;
        // Did Bramble watch Pip duck into cover? Then search that cover.
        const cover = world.coverAt(pip.x, pip.y);
        this.sawPipEnterCover = !!cover;
      }
    } else if (this.state === 'chase') {
      this.lostSightTime += dt;
      if (this.lostSightTime >= CHASE_MEMORY) {
        this.searchPoint = this.lastSeen ? { ...this.lastSeen } : { x: pip.x, y: pip.y };
        if (this.sawPipEnterCover && this.lastSeen) {
          const cover = world.coverAt(this.lastSeen.x, this.lastSeen.y);
          if (cover) this.searchPoint = { x: cover.x + cover.w / 2, y: cover.y + cover.h / 2 };
        }
        this.setState('search');
      }
    }

    // --- State behaviour ---
    switch (this.state) {
      case 'cutoff': {
        const done = this.rushAt(this.cutoffTarget, FARMER_SPEED_CUTOFF, dt);
        if (done || seesPip) this.setState(seesPip ? 'chase' : 'patrol');
        break;
      }
      case 'alert': {
        // A beat of surprise, facing the stimulus, then commit.
        this.alertTtl -= dt;
        if (this.alertTtl <= 0) {
          this.setState(seesPip ? 'chase' : 'search');
          if (this.state === 'search' && !this.searchPoint) {
            this.searchPoint = this.lastSeen ? { ...this.lastSeen } : { x: pip.x, y: pip.y };
          }
        }
        break;
      }
      case 'chase': {
        if (seesPip) {
          // Straight at Pip while visible (BFS path around obstacles).
          this.followPath(world, { x: pip.x, y: pip.y }, FARMER_SPEED_CHASE, dt);
        } else {
          // Push on toward the last seen point through the waypoint graph.
          this.followPath(world, this.lastSeen || { x: pip.x, y: pip.y }, FARMER_SPEED_CHASE, dt);
        }
        break;
      }
      case 'search': {
        const point = this.searchPoint || { x: pip.x, y: pip.y };
        const arrived = this.followPath(world, point, FARMER_SPEED_SEARCH, dt);
        if (arrived) {
          // Look around the spot, then give up and patrol again.
          this.facing += dt * 1.8;
          if (this.stateTime >= SEARCH_TIME) {
            this.investigateEcho = null;
            this.searchPoint = null;
            this.setState('patrol');
          }
        } else if (this.stateTime >= SEARCH_TIME + 2) {
          this.investigateEcho = null;
          this.searchPoint = null;
          this.setState('patrol');
        }
        break;
      }
      case 'patrol':
      default: {
        const nodes = zone.waypoints;
        const target = nodes[zone.patrol[this.patrolIndex]];
        const d = dist(this.x, this.y, target.x, target.y);
        if (d < 12) {
          this.patrolIndex = (this.patrolIndex + 1) % zone.patrol.length;
        } else {
          const step = Math.min(d, FARMER_SPEED_PATROL * dt);
          this.facing = angleTo(this.x, this.y, target.x, target.y);
          this.x += ((target.x - this.x) / d) * step;
          this.y += ((target.y - this.y) / d) * step;
          this.walkPhase += dt * 6;
        }
        break;
      }
    }

    // Keep Bramble out of the furniture.
    const body = { x: this.x, y: this.y };
    for (const o of zone.obstacles) pushCircleOutOfRect(body, FARMER_RADIUS, o);
    this.x = body.x;
    this.y = body.y;
    this.x = clamp(this.x, 28, 1252);
    this.y = clamp(this.y, 92, 692);
  }
}
