// render.js — all Canvas drawing: paper-cut harvest diorama art, the HUD,
// and the title / caught / escaped screens. No assets, no images: every
// shape is drawn from the palette in config.js.

import { VIEW_W, VIEW_H, PALETTE, mulberry32, clamp } from './config.js';

// ---------------------------------------------------------------- helpers

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A paper-cut shape: a darker offset copy underneath, then the shape itself.
function paper(ctx, x, y, w, h, r, fill, shadow = 'rgba(62,42,26,0.35)') {
  ctx.fillStyle = shadow;
  rr(ctx, x + 4, y + 5, w, h, r);
  ctx.fill();
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
}

function text(ctx, s, x, y, size, color, weight = 'bold', align = 'left', font = 'Arial, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- floors

function drawFloor(ctx, zone) {
  const rng = mulberry32(1000 + zone.name.length * 77);
  if (zone.floor === 'yard') {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Mown paper patches.
    for (let i = 0; i < 14; i++) {
      const x = rng() * VIEW_W, y = 90 + rng() * 600, w = 90 + rng() * 160, h = 40 + rng() * 70;
      ctx.fillStyle = rng() > 0.5 ? PALETTE.grassDark : '#8AA85C';
      ctx.globalAlpha = 0.5;
      rr(ctx, x, y, w, h, 18);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Gravel Gate: the pale dirt path along the low fork.
    ctx.fillStyle = '#D9C49A';
    ctx.beginPath();
    ctx.moveTo(60, 700); ctx.lineTo(560, 640); ctx.lineTo(900, 660); ctx.lineTo(1240, 620);
    ctx.lineTo(1240, 690); ctx.lineTo(900, 700); ctx.lineTo(560, 700); ctx.lineTo(60, 720);
    ctx.closePath();
    ctx.fill();
    // Fallen leaves.
    for (let i = 0; i < 26; i++) {
      ellipse(ctx, rng() * VIEW_W, 90 + rng() * 600, 7, 4, i % 3 === 0 ? PALETTE.gold : PALETTE.orange);
    }
  } else if (zone.floor === 'barn') {
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let y = 88; y < VIEW_H; y += 52) {
      ctx.fillStyle = 'rgba(62,42,26,0.25)';
      ctx.fillRect(0, y, VIEW_W, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, y + 4, VIEW_W, 3);
    }
    // Straw scattered on the planks.
    for (let i = 0; i < 22; i++) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      const x = rng() * VIEW_W, y = 100 + rng() * 580;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 16 + rng() * 14, y + (rng() - 0.5) * 10);
      ctx.stroke();
    }
  } else {
    // Kitchen: warm checker tiles.
    for (let ty = 0; ty < 9; ty++) {
      for (let tx = 0; tx < 16; tx++) {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? PALETTE.tile : PALETTE.tileDark;
        ctx.fillRect(tx * 80, 80 + ty * 80, 80, 80);
      }
    }
    ctx.fillStyle = PALETTE.tile;
    ctx.fillRect(0, 0, VIEW_W, 80);
  }
  // The Flour Chute: a pale slippery strip on the barn floor.
  for (const f of zone.flour) {
    ctx.fillStyle = PALETTE.flour;
    ctx.globalAlpha = 0.9;
    rr(ctx, f.x, f.y, f.w, f.h, 14);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.pine;
    text(ctx, 'FLOUR CHUTE — SLIPPERY!', f.x + f.w / 2, f.y + f.h / 2 + 6, 15, PALETTE.pine, 'bold', 'center');
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, f.x + 30 + i * 55, f.y + 16, 6, 3, '#E4D5B0');
      ellipse(ctx, f.x + 46 + i * 55, f.y + f.h - 16, 6, 3, '#E4D5B0');
    }
  }
}

// ---------------------------------------------------------------- obstacles & covers

function drawObstacle(ctx, o, time) {
  if (o.kind === 'corn') {
    paper(ctx, o.x, o.y, o.w, o.h, 16, '#4E6B2F');
    ctx.strokeStyle = '#7C9A4E';
    ctx.lineWidth = 5;
    for (let i = 0; i < 7; i++) {
      const x = o.x + 20 + i * 30;
      ctx.beginPath();
      ctx.moveTo(x, o.y + o.h - 8);
      ctx.lineTo(x + 6, o.y + 16);
      ctx.stroke();
      ellipse(ctx, x + 6, o.y + 26, 7, 12, PALETTE.gold);
    }
  } else if (o.kind === 'fence') {
    paper(ctx, o.x, o.y, o.w, o.h, 6, PALETTE.woodDark);
    ctx.fillStyle = PALETTE.wood;
    for (let x = o.x + 6; x < o.x + o.w - 8; x += 26) ctx.fillRect(x, o.y + 3, 14, o.h - 6);
  } else if (o.kind === 'pumpkin') {
    paper(ctx, o.x, o.y, o.w, o.h, 16, '#C97A2E');
    for (const [px, py, r] of [[o.x + 34, o.y + 44, 26], [o.x + 78, o.y + 40, 30], [o.x + 118, o.y + 48, 24]]) {
      ellipse(ctx, px, py, r, r * 0.85, PALETTE.orange);
      ctx.strokeStyle = PALETTE.brown;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py - r * 0.8); ctx.lineTo(px, py + r * 0.8); ctx.stroke();
    }
  } else if (o.kind === 'shelf') {
    paper(ctx, o.x, o.y, o.w, o.h, 10, PALETTE.woodDark);
    ctx.fillStyle = '#8A5A33';
    for (let y = o.y + 22; y < o.y + o.h - 10; y += 56) ctx.fillRect(o.x + 5, y, o.w - 10, 8);
    const cols = ['#9F3A38', '#F2C14E', '#244B3B', '#D97736'];
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, o.x + o.w / 2, o.y + 44 + i * 56, 10, 13, cols[i % 4]);
    }
  } else if (o.kind === 'sacks') {
    paper(ctx, o.x, o.y, o.w, o.h, 16, '#C9A86A');
    for (const [sx, sy] of [[o.x + 40, o.y + 34], [o.x + 100, o.y + 30], [o.x + 150, o.y + 38], [o.x + 70, o.y + 66], [o.x + 130, o.y + 68]]) {
      ellipse(ctx, sx, sy, 34, 20, '#E4D5B0');
      ctx.strokeStyle = '#A98B54';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx - 24, sy); ctx.lineTo(sx + 24, sy); ctx.stroke();
    }
  } else if (o.kind === 'crate') {
    paper(ctx, o.x, o.y, o.w, o.h, 8, PALETTE.wood);
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 4;
    ctx.strokeRect(o.x + 5, o.y + 5, o.w - 10, o.h - 10);
    ctx.beginPath();
    ctx.moveTo(o.x + 5, o.y + 5); ctx.lineTo(o.x + o.w - 5, o.y + o.h - 5);
    ctx.moveTo(o.x + o.w - 5, o.y + 5); ctx.lineTo(o.x + 5, o.y + o.h - 5);
    ctx.stroke();
  } else if (o.kind === 'counter') {
    paper(ctx, o.x, o.y, o.w, o.h, 10, '#B9C4C9');
    ctx.fillStyle = '#8FA3AD';
    ctx.fillRect(o.x + 8, o.y + 8, o.w - 16, 14);
    ellipse(ctx, o.x + 70, o.y + 34, 22, 12, '#5E6B73');
    ellipse(ctx, o.x + 170, o.y + 36, 26, 12, PALETTE.cranberry);
    ellipse(ctx, o.x + 260, o.y + 34, 20, 12, '#5E6B73');
  } else if (o.kind === 'table') {
    paper(ctx, o.x, o.y, o.w, o.h, 12, PALETTE.woodDark);
    ctx.fillStyle = '#EFE3C8';
    ellipse(ctx, o.x + 45, o.y + 50, 26, 18, '#EFE3C8');
    ellipse(ctx, o.x + 125, o.y + 46, 26, 18, '#EFE3C8');
    ellipse(ctx, o.x + 45, o.y + 50, 12, 8, PALETTE.cranberry);
    ellipse(ctx, o.x + 125, o.y + 46, 12, 8, PALETTE.gold);
  }
}

function drawCover(ctx, c) {
  if (c.kind === 'hay') {
    ellipse(ctx, c.x + c.w / 2 + 3, c.y + c.h / 2 + 5, c.w / 2, c.h / 2, 'rgba(62,42,26,0.3)');
    ctx.fillStyle = '#E9C25A';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(c.x + 14 + i * 20, c.y + c.h - 6, 20, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = '#F2C14E';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(c.x + 20 + i * 20, c.y + c.h - 12, 16, Math.PI, 0);
      ctx.fill();
    }
  } else if (c.kind === 'bush') {
    ellipse(ctx, c.x + c.w / 2, c.y + c.h / 2, c.w / 2, c.h / 2, '#3E6B34');
    ellipse(ctx, c.x + c.w / 2 - 18, c.y + c.h / 2 - 8, 22, 16, '#5E8A46');
    ellipse(ctx, c.x + c.w / 2 + 20, c.y + c.h / 2 + 4, 20, 14, '#5E8A46');
    ellipse(ctx, c.x + c.w / 2, c.y + c.h / 2 - 12, 18, 12, PALETTE.cranberry);
    ellipse(ctx, c.x + c.w / 2 + 26, c.y + c.h / 2 - 6, 12, 9, PALETTE.cranberry);
  } else {
    drawObstacle(ctx, { ...c, kind: 'crate' }, 0);
  }
}

// ---------------------------------------------------------------- characters

export function drawPip(ctx, pip, time, opts = {}) {
  const { x, y, facing, moving, hidden, walkPhase, dashTime } = pip;
  const big = opts.big || 1; // scale for the title screen
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(big, big);
  // Shadow.
  ellipse(ctx, 0, 12, 20, 7, 'rgba(62,42,26,0.3)');
  if (hidden) {
    // Ducked down under the cover: just a hay tuft and two eyes.
    ctx.fillStyle = '#E9C25A';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(i * 9, -2, 10, Math.PI, 0);
      ctx.fill();
    }
    ellipse(ctx, -6, -8, 3.5, 4.5, '#1F1A14');
    ellipse(ctx, 6, -8, 3.5, 4.5, '#1F1A14');
    ctx.restore();
    return;
  }
  const dashing = dashTime > 0;
  // Dash streaks.
  if (dashing) {
    ctx.strokeStyle = 'rgba(242,193,78,0.8)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const bx = -Math.cos(facing) * (16 + i * 10);
      const by = -Math.sin(facing) * (16 + i * 10);
      ctx.beginPath();
      ctx.moveTo(bx, by - 8 + i * 8);
      ctx.lineTo(bx - Math.cos(facing) * 18, by - Math.sin(facing) * 18 - 8 + i * 8);
      ctx.stroke();
    }
  }
  ctx.rotate(facing + Math.PI / 2); // draw facing "up" (north) by default
  // Fan tail: three colours, five feathers.
  const tailCols = [PALETTE.cranberry, PALETTE.orange, PALETTE.gold, PALETTE.orange, PALETTE.cranberry];
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.rotate(i * 0.34);
    ctx.fillStyle = tailCols[i + 2];
    ctx.beginPath();
    ctx.ellipse(0, -30, 9, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F4E7CF';
    ctx.beginPath();
    ctx.ellipse(0, -44, 3.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Feet (alternate while walking).
  const step = moving ? Math.sin(walkPhase) * 5 : 0;
  ctx.strokeStyle = PALETTE.orange;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(-6 + step, 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, 12); ctx.lineTo(6 - step, 20); ctx.stroke();
  // Body.
  ellipse(ctx, 0, 0, 17, 20, PALETTE.brown);
  ellipse(ctx, 0, -4, 12, 14, '#7D5230');
  // Wings.
  ellipse(ctx, -15, 2, 6, 11, '#5E3A22');
  ellipse(ctx, 15, 2, 6, 11, '#5E3A22');
  // Head, beak, wattle, eye.
  ellipse(ctx, 0, -22, 10, 10, PALETTE.brown);
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.moveTo(-5, -26); ctx.lineTo(5, -26); ctx.lineTo(0, -16);
  ctx.closePath(); ctx.fill();
  ellipse(ctx, 3, -14, 3, 5, PALETTE.cranberry);
  ellipse(ctx, -3.5, -24, 2.5, 3, '#1F1A14');
  ellipse(ctx, 3.5, -24, 2.5, 3, '#1F1A14');
  ctx.restore();
}

export function drawFarmer(ctx, farmer, time, bubbleText, opts = {}) {
  const { x, y, facing, walkPhase, state, spottedFlash } = farmer;
  const big = opts.big || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(big, big);
  // Vision cone (under the body). Skipped for the title-screen peek.
  if (!opts.noCone) {
    const coneCol = state === 'chase' ? 'rgba(159,58,56,0.28)'
      : state === 'alert' ? 'rgba(217,119,54,0.28)' : 'rgba(242,193,78,0.20)';
    ctx.fillStyle = coneCol;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 250, facing - (70 * Math.PI) / 360, facing + (70 * Math.PI) / 360);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow.
  ellipse(ctx, 0, 14, 24, 8, 'rgba(62,42,26,0.35)');
  const step = (state === 'patrol' || state === 'chase' || state === 'search') ? Math.sin(walkPhase) * 5 : 0;
  // Boots.
  ctx.fillStyle = '#3E2A1A';
  ellipse(ctx, -9 + step, 18, 7, 5, '#3E2A1A');
  ellipse(ctx, 9 - step, 18, 7, 5, '#3E2A1A');
  // Body: blue overalls, red shirt.
  ctx.save();
  ctx.rotate(facing + Math.PI / 2);
  rr(ctx, -16, -12, 32, 34, 10);
  ctx.fillStyle = '#2E5A8A';
  ctx.fill();
  ctx.fillStyle = PALETTE.cranberry;
  rr(ctx, -16, -12, 32, 12, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(-3, 4, 6, 6);
  // Head + big straw hat.
  ellipse(ctx, 0, -18, 11, 11, '#E8B98A');
  ellipse(ctx, 0, -22, 26, 9, PALETTE.gold); // hat brim
  ctx.fillStyle = '#D9A83F';
  ctx.beginPath();
  ctx.ellipse(0, -24, 13, 8, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cranberry;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -22, 13, 4, 0, 0, Math.PI);
  ctx.stroke();
  // Eyes + moustache (facing up).
  ellipse(ctx, -4, -20, 1.8, 2.2, '#1F1A14');
  ellipse(ctx, 4, -20, 1.8, 2.2, '#1F1A14');
  ctx.strokeStyle = '#5E3A22';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-7, -13); ctx.quadraticCurveTo(0, -10, 7, -13);
  ctx.stroke();
  ctx.restore();
  // State marks.
  if (state === 'alert' || state === 'chase' || spottedFlash > 0) {
    text(ctx, '!', 0, -52, 34, PALETTE.cranberry, 'bold', 'center');
  } else if (state === 'search') {
    text(ctx, '?', 0, -50, 30, PALETTE.gold, 'bold', 'center');
  }
  if (bubbleText) {
    drawSpeechBubble(ctx, x + 46, y - 62, bubbleText);
  }
  ctx.restore();
}

// A comic speech bubble centred exactly at (x, y) — used for the cover
// shot's fixed "HUH?!" at (960, 485).
function drawSpeechBubble(ctx, x, y, bubbleText) {
  const w = bubbleText.length * 13 + 22;
  ctx.save();
  ctx.fillStyle = '#F4E7CF';
  ctx.strokeStyle = PALETTE.darkBrown;
  ctx.lineWidth = 2.5;
  rr(ctx, x - w / 2, y - 17, w, 34, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 15); ctx.lineTo(x - 26, y + 30); ctx.lineTo(x - 4, y + 15);
  ctx.closePath();
  ctx.fillStyle = '#F4E7CF';
  ctx.fill();
  text(ctx, bubbleText, x, y + 7, 19, PALETTE.cranberry, 'bold', 'center');
  ctx.restore();
}

// ---------------------------------------------------------------- hazards

function drawOven(ctx, zone, hazard, time) {
  const o = zone.oven;
  if (!o) return;
  // Heat zone on the floor in front of the oven.
  const heat = o.heat;
  if (hazard) {
    if (hazard.phase === 'warn') {
      const pulse = 0.35 + 0.3 * Math.sin(time * 12);
      ctx.fillStyle = `rgba(217,119,54,${pulse})`;
      rr(ctx, heat.x, heat.y, heat.w, heat.h, 10);
      ctx.fill();
      text(ctx, '!', heat.x + heat.w / 2, heat.y + heat.h / 2 + 12, 34, '#F4E7CF', 'bold', 'center');
    } else if (hazard.phase === 'active') {
      ctx.fillStyle = 'rgba(159,58,56,0.55)';
      rr(ctx, heat.x, heat.y, heat.w, heat.h, 10);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const fx = heat.x + 20 + i * 34;
        const fh = 26 + 10 * Math.sin(time * 14 + i * 1.7);
        ctx.fillStyle = i % 2 ? PALETTE.gold : PALETTE.orange;
        ctx.beginPath();
        ctx.moveTo(fx - 12, heat.y + heat.h - 8);
        ctx.lineTo(fx, heat.y + heat.h - 8 - fh);
        ctx.lineTo(fx + 12, heat.y + heat.h - 8);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // The oven itself: a bread-house with a glowing door.
  paper(ctx, o.x, o.y, o.w, o.h, 18, '#4A4A52');
  ctx.fillStyle = '#2E2E36';
  rr(ctx, o.x + 20, o.y + 20, o.w - 40, o.h - 40, 12);
  ctx.fill();
  const glow = hazard && hazard.phase === 'active' ? '#FF7A2E' : hazard && hazard.phase === 'warn' ? '#E8A33D' : '#7A5A3A';
  ctx.fillStyle = glow;
  rr(ctx, o.x + 46, o.y + 52, o.w - 92, 66, 8);
  ctx.fill();
  ctx.strokeStyle = '#1F1A14';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(o.x + 46, o.y + 85); ctx.lineTo(o.x + o.w - 46, o.y + 85);
  ctx.stroke();
  // Chimney + roof.
  ctx.fillStyle = '#3A3A42';
  ctx.fillRect(o.x + o.w - 62, o.y - 34, 34, 40);
  ctx.fillStyle = PALETTE.cranberry;
  ctx.beginPath();
  ctx.moveTo(o.x - 8, o.y + 6); ctx.lineTo(o.x + o.w / 2, o.y - 34); ctx.lineTo(o.x + o.w + 8, o.y + 6);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'OVEN', o.x + o.w / 2, o.y + o.h - 16, 15, '#F4E7CF', 'bold', 'center');
}

function drawKnife(ctx, zone, hazard, time) {
  const k = zone.knife;
  if (!k) return;
  if (hazard) {
    if (hazard.phase === 'warn') {
      ctx.fillStyle = 'rgba(36,75,59,0.30)';
      rr(ctx, k.x, k.y, k.w, k.h, 10);
      ctx.fill();
      ctx.strokeStyle = '#F4E7CF';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 3;
      ctx.strokeRect(k.x + 4, k.y + 4, k.w - 8, k.h - 8);
      ctx.setLineDash([]);
      text(ctx, 'KNIFE!', k.x + k.w / 2, k.y + k.h / 2 + 8, 20, '#F4E7CF', 'bold', 'center');
    } else if (hazard.phase === 'active') {
      // The blade sweeps across the lane.
      const sweep = hazard.progress; // 0..1 across the lane
      const bx = k.x + 20 + sweep * (k.w - 40);
      ctx.strokeStyle = 'rgba(244,231,207,0.5)';
      ctx.lineWidth = 6;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(bx - i * 26, k.y + 10);
        ctx.lineTo(bx - i * 26, k.y + k.h - 10);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(bx, k.y + k.h / 2);
      ctx.rotate(Math.PI / 2 + Math.sin(sweep * Math.PI) * 0.4);
      ctx.fillStyle = '#D8DEE2';
      ctx.beginPath();
      ctx.moveTo(0, -46); ctx.lineTo(14, 10); ctx.lineTo(0, 40); ctx.lineTo(-14, 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5E3A22';
      ctx.fillRect(-7, 34, 14, 26);
      ctx.restore();
      ctx.fillStyle = 'rgba(159,58,56,0.25)';
      rr(ctx, k.x, k.y, k.w, k.h, 10);
      ctx.fill();
    }
  }
  // The knife's wall rack, always visible.
  ctx.fillStyle = '#3E2A1A';
  rr(ctx, k.x + k.w / 2 - 60, k.y - 26, 120, 22, 6);
  ctx.fill();
  text(ctx, 'CARVING KNIFE', k.x + k.w / 2, k.y - 30, 12, '#3E2A1A', 'bold', 'center');
}

// ---------------------------------------------------------------- exit, kernel, echo

function drawExit(ctx, zone, isKitchen, flash) {
  const e = zone.exit;
  const glow = flash > 0 ? 0.6 + 0.4 * Math.sin(flash * 30) : 0.25;
  ctx.fillStyle = `rgba(46,139,74,${0.25 + glow * 0.4})`;
  rr(ctx, e.x - 8, e.y - 8, e.w + 16, e.h + 16, 12);
  ctx.fill();
  paper(ctx, e.x, e.y, e.w, e.h, 8, '#2E7D46');
  ctx.fillStyle = '#F4E7CF';
  ctx.fillRect(e.x + e.w - 12, e.y + e.h / 2 - 16, 6, 32);
  text(ctx, 'EXIT', e.x + e.w / 2, e.y + 30, 17, '#F4E7CF', 'bold', 'center');
  if (isKitchen) {
    ctx.fillStyle = '#7CFC00';
    rr(ctx, e.x + 6, e.y + e.h - 34, e.w - 12, 26, 6);
    ctx.fill();
    text(ctx, 'OPEN', e.x + e.w / 2, e.y + e.h - 15, 16, '#14401F', 'bold', 'center');
  }
  // A pulsing arrow pointing at the door.
  ctx.fillStyle = '#2E7D46';
  ctx.beginPath();
  ctx.moveTo(e.x - 26, e.y + e.h / 2 - 12);
  ctx.lineTo(e.x - 8, e.y + e.h / 2);
  ctx.lineTo(e.x - 26, e.y + e.h / 2 + 12);
  ctx.closePath();
  ctx.fill();
}

function drawKernel(ctx, x, y, time) {
  const bob = Math.sin(time * 3) * 3;
  ellipse(ctx, x, y + 10 + bob, 14, 5, 'rgba(62,42,26,0.3)');
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(-0.4);
  ellipse(ctx, 0, 0, 9, 16, PALETTE.gold);
  ctx.fillStyle = '#E8A83D';
  for (let i = -1; i <= 1; i++) {
    for (let j = -2; j <= 2; j++) {
      ellipse(ctx, i * 5, j * 6, 2, 2.6, '#E8A83D');
    }
  }
  ctx.fillStyle = '#5E8A46';
  ctx.beginPath();
  ctx.moveTo(-9, 8); ctx.lineTo(0, 20); ctx.lineTo(9, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawEcho(ctx, echo, time) {
  if (!echo) return;
  // Expanding feather rings + the gobble word.
  for (let i = 0; i < 3; i++) {
    const r = 14 + ((time * 60 + i * 22) % 66);
    ctx.strokeStyle = `rgba(242,193,78,${0.9 - r / 90})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(echo.x, echo.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (echo.label) {
    text(ctx, echo.label, echo.x, echo.y + 7, 22, PALETTE.cranberry, 'bold', 'center');
  } else {
    text(ctx, 'GOBBLE!', echo.x, echo.y + 7, 17, PALETTE.cranberry, 'bold', 'center');
  }
}

// ---------------------------------------------------------------- HUD

function drawFeatherIcon(ctx, x, y, alive) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = alive ? PALETTE.cranberry : 'rgba(244,231,207,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alive ? PALETTE.gold : 'rgba(244,231,207,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, game) {
  const world = game.world;
  const farmer = game.farmer;
  // Top bar.
  ctx.fillStyle = 'rgba(36,75,59,0.94)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, 64, VIEW_W, 4);
  text(ctx, `SCORE ${String(world.score).padStart(6, '0')}`, 18, 42, 28, PALETTE.gold, 'bold');
  // Lives as feathers.
  for (let i = 0; i < 3; i++) drawFeatherIcon(ctx, 268 + i * 26, 34, i < world.lives);
  text(ctx, 'LIVES', 250, 58, 11, '#F4E7CF', 'bold');
  // Zone name, centred.
  text(ctx, `ZONE ${world.zoneIndex + 1} — ${world.zone.name}`, VIEW_W / 2, 30, 22, '#F4E7CF', 'bold', 'center');
  const stateLabel = farmer.state === 'chase' ? 'FARMER: CHASE!' :
    farmer.state === 'alert' ? 'FARMER: ALERT!' :
    farmer.state === 'search' ? 'FARMER: SEARCHING…' :
    farmer.state === 'cutoff' ? 'FARMER: CUTTING YOU OFF!' : 'FARMER: PATROLLING';
  const stateCol = farmer.state === 'chase' ? '#FF6B5E' : farmer.state === 'alert' ? PALETTE.orange : '#F4E7CF';
  text(ctx, stateLabel, VIEW_W / 2, 54, 14, stateCol, 'bold', 'center');
  // Echo charges (right side).
  text(ctx, 'ECHO', VIEW_W - 250, 26, 14, PALETTE.gold, 'bold');
  for (let i = 0; i < 3; i++) {
    ellipse(ctx, VIEW_W - 218 + i * 26, 34, 9, 12, i < world.echoCharges ? PALETTE.gold : 'rgba(244,231,207,0.25)');
  }
  const echoLabel = world.echo ? 'ECHO ACTIVE'
    : world.echoCooldown <= 0 ? 'ECHO READY'
    : `ECHO ${Math.max(0, world.echoCooldown).toFixed(1)}s`;
  const echoLabelCol = world.echo ? PALETTE.gold
    : world.echoCooldown <= 0 ? '#7CFC00' : '#F4E7CF';
  text(ctx, echoLabel, VIEW_W - 250, 58, 11, echoLabelCol, 'bold');
  // Dash status.
  const dashReady = world.pip.dashCd <= 0;
  const dashLabel = dashReady ? 'DASH READY' : `DASH ${Math.max(0, world.pip.dashCd).toFixed(1)}s`;
  text(ctx, dashLabel, VIEW_W - 118, 26, 14, dashReady ? '#7CFC00' : '#F4E7CF', 'bold');
  // Exit progress bar.
  const p = world.exitProgress();
  ctx.fillStyle = 'rgba(244,231,207,0.25)';
  rr(ctx, VIEW_W - 118, 40, 100, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#2E7D46';
  rr(ctx, VIEW_W - 118, 40, 100 * p, 10, 5);
  ctx.fill();
  text(ctx, 'EXIT', VIEW_W - 118, 60, 10, '#F4E7CF', 'bold');
  // Hidden indicator.
  if (world.pip.hidden) {
    ctx.fillStyle = 'rgba(36,75,59,0.9)';
    rr(ctx, VIEW_W / 2 - 90, 76, 180, 28, 12);
    ctx.fill();
    text(ctx, 'HIDDEN — HOLD STILL', VIEW_W / 2, 95, 14, '#7CFC00', 'bold', 'center');
  }
}

// ---------------------------------------------------------------- screens

function drawTitle(ctx, game) {
  const pip = { x: 430, y: 470, facing: -Math.PI / 2, moving: false, hidden: false, walkPhase: 0, dashTime: 0 };
  const farmerPeek = { x: 1050, y: 470, facing: -Math.PI / 2, walkPhase: 0, state: 'patrol', spottedFlash: 0 };
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Paper-cut harvest border.
  ctx.fillStyle = PALETTE.pine;
  ctx.fillRect(0, 0, VIEW_W, 26);
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  for (let i = 0; i < 12; i++) {
    ellipse(ctx, 60 + i * 104, 13, 16, 8, i % 2 ? PALETTE.gold : PALETTE.orange);
    ellipse(ctx, 60 + i * 104, VIEW_H - 13, 16, 8, i % 2 ? PALETTE.orange : PALETTE.gold);
  }
  // Title with a paper shadow.
  text(ctx, 'GOBBLETON', 642, 148, 96, 'rgba(62,42,26,0.35)', 'bold', 'center');
  text(ctx, 'GOBBLETON', 638, 144, 96, PALETTE.cranberry, 'bold', 'center');
  text(ctx, 'THE LAST GOBBLE', 640, 196, 34, PALETTE.pine, 'bold', 'center');
  text(ctx, 'One gobble. One chance. No dinner tonight.', 640, 232, 20, PALETTE.brown, 'bold', 'center');
  // Pip, big, and Bramble peeking in from the right.
  drawPip(ctx, pip, 0, { big: 2.2 });
  drawFarmer(ctx, farmerPeek, 0, null, { noCone: true, big: 1.8 });
  text(ctx, 'Pip the turkey is on the run from Farmer Bramble —', 640, 560, 18, PALETTE.brown, 'bold', 'center');
  text(ctx, 'through the yard, the barn, and the Roasting Room.', 640, 586, 18, PALETTE.brown, 'bold', 'center');
  // Start button.
  paper(ctx, 490, 610, 300, 56, 14, PALETTE.orange);
  text(ctx, '▶  START RUN', 640, 647, 26, '#F4E7CF', 'bold', 'center');
  text(ctx, 'Enter or click to start', 640, 692, 14, PALETTE.brown, 'bold', 'center');
  // Controls strip.
  text(ctx, 'WASD / ARROWS move      SPACE Feather Dash      CLICK Gobble Echo      M mute', 640, 300, 16, PALETTE.pine, 'bold', 'center');
  text(ctx, 'Hide: stand still in the hay. Dodge the oven and the carving knife. Reach the back door!', 640, 326, 15, PALETTE.brown, 'bold', 'center');
}

function drawEndScreen(ctx, game, escaped) {
  const world = game.world;
  ctx.fillStyle = escaped ? 'rgba(36,75,59,0.88)' : 'rgba(120,30,28,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (escaped) {
    text(ctx, 'ESCAPED!', 642, 168, 92, 'rgba(0,0,0,0.35)', 'bold', 'center');
    text(ctx, 'ESCAPED!', 638, 164, 92, PALETTE.gold, 'bold', 'center');
    text(ctx, 'Pip is free — no roast tonight!', 640, 214, 24, '#F4E7CF', 'bold', 'center');
    // Score breakdown.
    let y = 268;
    for (const row of world.breakdown()) {
      text(ctx, row.label, 400, y, 20, '#F4E7CF', 'bold');
      text(ctx, String(row.value), 880, y, 20, PALETTE.gold, 'bold', 'right');
      y += 34;
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(400, y + 2, 480, 3);
    text(ctx, 'TOTAL SCORE', 400, y + 44, 26, '#F4E7CF', 'bold');
    text(ctx, String(world.score), 880, y + 44, 26, PALETTE.gold, 'bold', 'right');
    text(ctx, `MAX POSSIBLE ${3600}  •  TIME ${Math.round(world.runTime)}s`, 640, y + 84, 16, '#F4E7CF', 'bold', 'center');
  } else {
    text(ctx, 'CAUGHT!', 642, 238, 110, 'rgba(0,0,0,0.35)', 'bold', 'center');
    text(ctx, 'CAUGHT!', 638, 234, 110, '#FF6B5E', 'bold', 'center');
    text(ctx, 'Farmer Bramble got you for dinner…', 640, 300, 26, '#F4E7CF', 'bold', 'center');
    text(ctx, `SCORE ${world.score}   •   ZONE ${world.zoneIndex + 1} — ${world.zone.name}`, 640, 352, 20, '#F4E7CF', 'bold', 'center');
  }
  paper(ctx, 470, 560, 340, 56, 14, escaped ? PALETTE.orange : PALETTE.cranberry);
  text(ctx, '↻  RUN AGAIN  (R)', 640, 597, 24, '#F4E7CF', 'bold', 'center');
  text(ctx, 'Press R to restart', 640, 648, 15, '#F4E7CF', 'bold', 'center');
}

// ---------------------------------------------------------------- main render

export function render(ctx, game) {
  const world = game.world;
  const time = game.time;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }

  const zone = world.zone;
  drawFloor(ctx, zone);
  for (const c of zone.covers) drawCover(ctx, c);
  for (const o of zone.obstacles) drawObstacle(ctx, o, time);
  drawOven(ctx, zone, game.hazards.oven, time);
  drawKnife(ctx, zone, game.hazards.knife, time);
  if (!world.kernelTaken[world.zoneIndex]) drawKernel(ctx, zone.kernel.x, zone.kernel.y, time);
  drawExit(ctx, zone, world.zoneIndex === 2, world.exitFlash);
  drawEcho(ctx, world.echo, time);

  // Farmer under Pip (Pip is the hero: drawn last, on top).
  drawFarmer(ctx, game.farmer, time, null);
  if (game.farmerBubble) {
    drawSpeechBubble(ctx, game.farmerBubble.x, game.farmerBubble.y, game.farmerBubble.text);
  }
  const pip = world.pip;
  const blink = world.grace > 0 && Math.floor(time * 12) % 2 === 0;
  if (!blink) drawPip(ctx, pip, time);

  // Zone intro banner.
  if (game.screen === 'play' && world.zoneTime < 2.5 && !game.shotMode) {
    const a = world.zoneTime < 0.3 ? world.zoneTime / 0.3 : world.zoneTime > 2.0 ? (2.5 - world.zoneTime) / 0.5 : 1;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = 'rgba(36,75,59,0.85)';
    rr(ctx, VIEW_W / 2 - 300, 300, 600, 74, 16);
    ctx.fill();
    text(ctx, `ZONE ${world.zoneIndex + 1}`, VIEW_W / 2, 332, 20, PALETTE.gold, 'bold', 'center');
    text(ctx, zone.name, VIEW_W / 2, 362, 30, '#F4E7CF', 'bold', 'center');
    ctx.globalAlpha = 1;
  }

  if (game.screen === 'play') {
    drawHud(ctx, game);
    // Bottom control hint.
    ctx.fillStyle = 'rgba(36,75,59,0.75)';
    rr(ctx, VIEW_W / 2 - 300, VIEW_H - 30, 600, 22, 10);
    ctx.fill();
    text(ctx, 'WASD move   •   SPACE dash   •   CLICK Gobble Echo   •   M mute   •   ESC pause', VIEW_W / 2, VIEW_H - 14, 13, '#F4E7CF', 'bold', 'center');
  }

  if (game.screen === 'paused') {
    ctx.fillStyle = 'rgba(36,75,59,0.7)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'PAUSED', 640, 360, 72, '#F4E7CF', 'bold', 'center');
    text(ctx, 'Press ESC to keep running', 640, 404, 20, PALETTE.gold, 'bold', 'center');
  }

  if (game.screen === 'caught') drawEndScreen(ctx, game, false);
  if (game.screen === 'escaped') drawEndScreen(ctx, game, true);
}
