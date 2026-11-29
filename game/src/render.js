// render.js — everything the player sees, drawn on one canvas with
// procedural textures. No image files: the golden-hour sky, the block town,
// the street, the crane, the plank grain and the stencil labels are all
// painted here, every frame.

import { GROUND_Y, WORLD_H, WORLD_W } from './physics.js';
import { MATERIALS, TOOLBAR } from './materials.js';

const SKY_TOP = '#2b1a3a';
const SKY_MID = '#7a3a4a';
const SKY_LOW = '#e08a4e';
const PANEL = 'rgba(14,18,32,0.86)';
const PANEL_EDGE = 'rgba(255,180,84,0.45)';
const INK = '#fff3dd';
const MUTED = '#c9b797';
const ACCENT = '#ffb454';

function hash(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(0.55, SKY_MID);
  g.addColorStop(0.85, SKY_LOW);
  g.addColorStop(1, '#a85a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, GROUND_Y + 2);
  // Low sun over the town, right of centre.
  const sx = 1020, sy = 430;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 210);
  glow.addColorStop(0, 'rgba(255,217,160,0.95)');
  glow.addColorStop(0.35, 'rgba(255,170,110,0.45)');
  glow.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 220, sy - 220, 440, 440);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(sx, sy, 36, 0, Math.PI * 2);
  ctx.fill();
  // Slow clouds, seeded so they never flicker.
  ctx.fillStyle = 'rgba(60,38,66,0.8)';
  for (let i = 0; i < 7; i++) {
    const cx = ((hash(i, 3) * 1300 + t * (2 + i)) % 1400) - 60;
    const cy = 40 + hash(i, 7) * 120;
    const w = 90 + hash(i, 11) * 130;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, 12 + hash(i, 13) * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The block town behind the yard: flat, muted toy buildings, low contrast
// so the demolition in front of them reads first.
function drawTown(ctx) {
  const blocks = [
    { x: 0, w: 120, h: 210, c: '#4a3a58' },
    { x: 120, w: 150, h: 300, c: '#5a4250' },
    { x: 270, w: 110, h: 180, c: '#453a5c' },
    { x: 950, w: 130, h: 260, c: '#5a4250' },
    { x: 1080, w: 200, h: 330, c: '#4a3a58' },
  ];
  for (const b of blocks) {
    ctx.fillStyle = b.c;
    ctx.fillRect(b.x, GROUND_Y - b.h, b.w, b.h);
    // Lit windows, a few per building.
    ctx.fillStyle = 'rgba(255,200,120,0.55)';
    const cols = Math.floor(b.w / 34);
    const rows = Math.floor(b.h / 52);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (hash(r * 7 + c, b.x) < 0.45) {
          ctx.fillRect(b.x + 12 + c * 34, GROUND_Y - b.h + 18 + r * 52, 16, 20);
        }
      }
    }
  }
}

function drawStreet(ctx, t) {
  // Sidewalk the structures stand on, then asphalt to the bottom.
  ctx.fillStyle = '#8a7a66';
  ctx.fillRect(0, 606, WORLD_W, 16);
  ctx.fillStyle = '#6e6252';
  for (let x = 0; x < WORLD_W; x += 64) {
    ctx.fillRect(x, 606, 2, 16);
  }
  ctx.fillStyle = '#33302e';
  ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
  // Dashed centre line and a few cracks, so the street reads as a street.
  ctx.fillStyle = 'rgba(232,224,204,0.5)';
  for (let x = 20; x < WORLD_W; x += 72) {
    ctx.fillRect(x, 676, 40, 4);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const x = 120 + hash(i, 31) * 1000;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 8);
    ctx.lineTo(x + 14, GROUND_Y + 30);
    ctx.lineTo(x + 4, GROUND_Y + 52);
    ctx.stroke();
  }
  // A chalk outline where the ball rests, and the yard's painted sign.
  ctx.strokeStyle = 'rgba(255,210,62,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(470, 590, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,210,62,0.85)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BOLA DI SINI', 470, 646);
}

// The yellow tower crane on the left: mast, jib out to the pivot, cab,
// counter-jib and counterweight. The ball hangs from the jib tip.
function drawCrane(ctx, t) {
  ctx.strokeStyle = '#c78d1e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(200, GROUND_Y);
  ctx.lineTo(200, 130);
  ctx.stroke();
  ctx.strokeStyle = '#e8a13a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(200, 130);
  ctx.lineTo(470, 130);
  ctx.moveTo(200, 130);
  ctx.lineTo(120, 130);
  ctx.stroke();
  // Lattice ticks along the mast and jib.
  ctx.strokeStyle = '#c78d1e';
  ctx.lineWidth = 2;
  for (let y = 160; y < GROUND_Y; y += 46) {
    ctx.beginPath();
    ctx.moveTo(192, y);
    ctx.lineTo(208, y + 22);
    ctx.stroke();
  }
  // Cab and counterweight.
  ctx.fillStyle = '#e8a13a';
  ctx.fillRect(178, 138, 44, 34);
  ctx.fillStyle = '#2c3247';
  ctx.fillRect(96, 122, 26, 34);
  ctx.fillStyle = '#2c3247';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BIMO', 200, 160);
  // Hook block at the jib tip, where the chain hangs.
  ctx.fillStyle = '#2c3247';
  ctx.fillRect(462, 124, 16, 14);
}

function drawLink(ctx, link, t) {
  const { a, b } = link;
  const mat = MATERIALS[link.material] || MATERIALS.kayu;
  const strain = Math.min(1, Math.max(0, link.strain / link.maxStrain));
  const wobble = strain > 0.7 ? Math.sin(t * 0.9 + link.id) * 1.5 : 0;
  ctx.save();
  ctx.translate(0, wobble);
  if (link.material === 'rantai') {
    // The wrecking-ball chain: straight, dark, with link ticks.
    ctx.strokeStyle = '#2c3247';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = '#8fa3b8';
    ctx.lineWidth = 1.5;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.floor(len / 14);
    for (let i = 1; i < steps; i++) {
      const px = a.x + ((b.x - a.x) * i) / steps;
      const py = a.y + ((b.y - a.y) * i) / steps;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (link.type === 'rope') {
    // A rope hangs: draw it with a slight sag between its ends.
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + Math.hypot(b.x - a.x, b.y - a.y) * 0.06;
    ctx.strokeStyle = mat.color;
    ctx.lineWidth = link.width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  } else {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    ctx.translate(a.x, a.y);
    ctx.rotate(ang);
    const hot = strain > 0.55;
    ctx.fillStyle = hot ? '#c0392b' : mat.color;
    roundRect(ctx, 0, -link.width / 2, len, link.width, link.width / 2);
    ctx.fill();
    // Grain or rivets along the beam, so it reads as a material, not a line.
    if (link.material === 'kayu' || link.material === 'peti' || link.material === 'bata') {
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, -1);
      ctx.lineTo(len - 4, -1);
      ctx.moveTo(4, 1.5);
      ctx.lineTo(len - 4, 1.5);
      ctx.stroke();
    } else {
      ctx.fillStyle = mat.light;
      for (let d = 8; d < len - 4; d += 18) {
        ctx.beginPath();
        ctx.arc(d, 0, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Bolt heads at both ends.
    ctx.fillStyle = '#2e2012';
    ctx.beginPath();
    ctx.arc(3, 0, 2.2, 0, Math.PI * 2);
    ctx.arc(len - 3, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawNode(ctx, n, t) {
  ctx.save();
  if (n.kind === 'anchor') {
    ctx.fillStyle = '#3a4157';
    ctx.beginPath();
    ctx.arc(n.x, n.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c3d2e0';
    ctx.beginPath();
    ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (n.label) {
      ctx.fillStyle = 'rgba(242,234,216,0.85)';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(n.label, n.x + 11, n.y + 4);
    }
    ctx.restore();
    return;
  }
  if (n.kind === 'crown') {
    // A roof peak: a terracotta diamond crowning the tower.
    ctx.fillStyle = '#c65a3a';
    ctx.beginPath();
    ctx.moveTo(n.x, n.y - 12);
    ctx.lineTo(n.x + 12, n.y);
    ctx.lineTo(n.x, n.y + 12);
    ctx.lineTo(n.x - 12, n.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8f3a20';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (n.kind === 'ball') {
    // Bola Besi Bimo: a big steel ball with a highlight and its name.
    const g = ctx.createRadialGradient(n.x - 9, n.y - 10, 4, n.x, n.y, 28);
    g.addColorStop(0, '#e8eef4');
    g.addColorStop(0.5, '#8fa3b8');
    g.addColorStop(1, '#4a5a6c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2c3247';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#2c3247';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BIMO', n.x, n.y + 4);
    ctx.restore();
    return;
  }
  ctx.fillStyle = n.kind === 'crate' ? '#c89a5a' : '#e8e0cc';
  ctx.beginPath();
  ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e2012';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawCrate(ctx, crate) {
  const c = crate.corners;
  // A shattered frame: the corners have flown apart, so there is no box
  // left to draw — only the corner dots (drawn by drawNode) and dust.
  // Without this a blasted domino draws as a giant sail across the yard.
  if (crate.links.some((l) => l.broken)) return;
  const cx = crate.cx();
  const cy = crate.cy();
  if (crate.barrel) {
    // A powder keg: red, banded, its fuse sparking once the test has lit it.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c[0].x, c[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(c[i].x, c[i].y);
    ctx.closePath();
    ctx.fillStyle = '#c23a22';
    ctx.fill();
    ctx.strokeStyle = '#7a1f10';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,10,0,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(c[0].x, c[0].y);
    ctx.lineTo(c[2].x, c[2].y);
    ctx.moveTo(c[1].x, c[1].y);
    ctx.lineTo(c[3].x, c[3].y);
    ctx.stroke();
    ctx.fillStyle = '#ffe9d6';
    ctx.font = '700 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MESIU', cx, cy + 3);
    if (crate.fuse >= 0 && !crate.detonated) {
      // The lit fuse: a short sparking line above the keg.
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - crate.size / 2);
      ctx.lineTo(cx + 6, cy - crate.size / 2 - 8);
      ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(cx + 7, cy - crate.size / 2 - 9, 2.5 + Math.random() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  if (crate.domino) {
    // A domino: a plain teal slab with one dot — it reads at a glance.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c[0].x, c[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(c[i].x, c[i].y);
    ctx.closePath();
    ctx.fillStyle = '#2f8f6b';
    ctx.fill();
    ctx.strokeStyle = '#1d5c44';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e8f4ee';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c[0].x, c[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(c[i].x, c[i].y);
  ctx.closePath();
  ctx.fillStyle = '#c89a5a';
  ctx.fill();
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,20,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(c[0].x, c[0].y);
  ctx.lineTo(c[2].x, c[2].y);
  ctx.moveTo(c[1].x, c[1].y);
  ctx.lineTo(c[3].x, c[3].y);
  ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(crate.label, cx, cy + 5);
  ctx.restore();
}

function drawParticles(ctx, fx) {
  for (const p of fx.list) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    if (p.kind === 'dust') ctx.fillStyle = '#cbb98f';
    else if (p.kind === 'splash') ctx.fillStyle = '#7fc4d8';
    else if (p.kind === 'spark') ctx.fillStyle = '#ffd23e';
    else if (p.kind === 'rain') ctx.fillStyle = 'rgba(160,200,220,0.8)';
    else if (p.kind === 'flame') ctx.fillStyle = '#ff8a3c';
    else ctx.fillStyle = '#e8e0cc';
    if (p.kind === 'rain') {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 2, p.y + 9);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawHud(ctx, g) {
  const c = g.contract;
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, WORLD_W, 46);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(WORLD_W, 46.5);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText(`${c.num ? `Pekerjaan ${c.num} — ` : ''}${c.name}`, 14, 20);
  ctx.font = '400 12px system-ui, sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText(c.goal, 14, 38);
  // The destruction meter, dead centre: the number the whole game is about.
  const pct = Math.round(g.destruction);
  const cx = WORLD_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = pct >= (c.targetPct || 0) && c.targetPct ? '#8fd07a' : INK;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`HANCUR ${pct}%`, cx, 21);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, cx - 120, 28, 240, 10, 5);
  ctx.fill();
  ctx.fillStyle = pct >= (c.targetPct || 0) && c.targetPct ? '#8fd07a' : ACCENT;
  if (pct > 0) {
    roundRect(ctx, cx - 120, 28, 240 * Math.min(1, pct / 100), 10, 5);
    ctx.fill();
  }
  if (c.targetPct) {
    ctx.fillStyle = INK;
    ctx.font = '400 11px system-ui, sans-serif';
    ctx.fillText(`target ${c.targetPct}%`, cx + 140, 37);
  }
  // Budget, score, timer.
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`Bahan: ${g.budget}`, WORLD_W - 210, 20);
  ctx.fillText(`Skor: ${g.score}`, WORLD_W - 110, 20);
  ctx.fillStyle = MUTED;
  ctx.font = '400 12px system-ui, sans-serif';
  ctx.fillText(g.mode === 'test' ? `Uji: ${Math.max(0, g.timeLeft).toFixed(0)} dtk` : 'Mode bangun — tekan UJI', WORLD_W - 210, 38);
  ctx.fillText('Mandor Bimo', WORLD_W - 110, 38);
  // Combo shout, when a chain is running.
  if (g.combo >= 2) {
    const pulse = 1 + Math.sin(g.time * 0.3) * 0.08;
    ctx.save();
    ctx.translate(WORLD_W / 2, 92);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText(`KOMBO x${g.combo}!`, 0, 0);
    ctx.restore();
  }
}

function drawToolbar(ctx, g) {
  const y = 656;
  ctx.fillStyle = PANEL;
  roundRect(ctx, 10, y, WORLD_W - 20, 56, 10);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
  let x = 24;
  ctx.textAlign = 'left';
  for (const item of TOOLBAR) {
    const mat = MATERIALS[item.tool];
    const active = g.tool === item.tool;
    const w = 122;
    ctx.fillStyle = active ? 'rgba(255,180,84,0.28)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x, y + 8, w, 40, 8);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Small drawn icon of the material.
    ctx.fillStyle = mat.color;
    if (mat.kind === 'beam') ctx.fillRect(x + 10, y + 24, 22, 7);
    else if (mat.kind === 'rope') {
      ctx.strokeStyle = mat.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 18);
      ctx.quadraticCurveTo(x + 21, y + 34, x + 32, y + 18);
      ctx.stroke();
    } else if (item.tool === 'domino') {
      ctx.fillRect(x + 16, y + 14, 10, 22);
      ctx.fillStyle = '#e8f4ee';
      ctx.beginPath();
      ctx.arc(x + 21, y + 25, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (mat.kind === 'spawn') {
      // A powder keg: a red barrel with a fuse.
      ctx.beginPath();
      ctx.arc(x + 21, y + 26, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 21, y + 17);
      ctx.lineTo(x + 26, y + 11);
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(mat.short ?? mat.name, x + 40, y + 24);
    ctx.fillStyle = MUTED;
    ctx.font = '400 10px system-ui, sans-serif';
    ctx.fillText(`${mat.cost} bahan · [${item.key}]`, x + 40, y + 39);
    x += w + 8;
  }
  // Eraser button.
  const ex = x;
  const active = g.tool === 'hapus';
  ctx.fillStyle = active ? 'rgba(255,180,84,0.28)' : 'rgba(255,255,255,0.05)';
  roundRect(ctx, ex, y + 8, 64, 40, 8);
  ctx.fill();
  if (active) { ctx.strokeStyle = ACCENT; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('Hapus', ex + 12, y + 24);
  ctx.fillStyle = MUTED;
  ctx.font = '400 11px system-ui, sans-serif';
  ctx.fillText('[7]', ex + 12, y + 39);
  x = ex + 74;
  // The RUNTUHKAN button: the biggest, warmest control on the bar.
  const testing = g.mode === 'test';
  ctx.fillStyle = testing ? '#8a4a3a' : '#c65a3a';
  roundRect(ctx, x, y + 8, 150, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#fff4e0';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(testing ? '■ BERHENTI' : '▶ RUNTUHKAN', x + 16, y + 33);
  x += 160;
  // Reset + sound, small and quiet.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  roundRect(ctx, x, y + 8, 62, 40, 8);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('Ulang [R]', x + 8, y + 33);
  // Pending-link preview: the line the player is dragging.
  if (g.pending && g.pendingStart) {
    ctx.strokeStyle = 'rgba(255,180,84,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(g.pendingStart.x, g.pendingStart.y);
    ctx.lineTo(g.mouse.x, g.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Ball-drag hint: a line from the crane pivot to the cursor while pulling.
  if (g.draggingBall) {
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(470, 130);
    ctx.lineTo(g.mouse.x, g.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Toast line above the toolbar.
  if (g.toast) {
    ctx.fillStyle = 'rgba(14,18,32,0.85)';
    ctx.font = '600 13px system-ui, sans-serif';
    const w = ctx.measureText(g.toast).width + 24;
    roundRect(ctx, (WORLD_W - w) / 2, y - 34, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText(g.toast, WORLD_W / 2, y - 16);
  }
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(12,14,28,0.60)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('RUNTUH RAYA', WORLD_W / 2, 180);
  ctx.font = 'italic 400 24px Georgia, serif';
  ctx.fillStyle = MUTED;
  ctx.fillText('Tarik Bola Besi Bimo, lepaskan, dan lihat kotanya runtuh.', WORLD_W / 2, 222);
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText('Mandor Bimo menyerahkan dereknya. Bangun dari kayu, baja, tali, dan bata — pasang domino dan tong mesiu —', WORLD_W / 2, 268);
  ctx.fillText('lalu tekan RUNTUHKAN dan hitung berapa persen yang jatuh.', WORLD_W / 2, 290);
  // Job cards.
  const cards = g.contractList;
  const cw = 280, gap = 16;
  const x0 = (WORLD_W - (cw * 4 + gap * 3)) / 2;
  cards.forEach((c, i) => {
    const x = x0 + i * (cw + gap);
    const y = 330;
    ctx.fillStyle = 'rgba(20,26,46,0.92)';
    roundRect(ctx, x, y, cw, 150, 12);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = ACCENT;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(c.num ? `PEKERJAAN ${c.num}` : 'LAPANGAN BEBAS', x + 18, y + 30);
    ctx.fillStyle = INK;
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText(c.name, x + 18, y + 60);
    ctx.fillStyle = MUTED;
    ctx.font = '400 13px system-ui, sans-serif';
    ctx.fillText(c.mechanic, x + 18, y + 84);
    ctx.fillText(`Anggaran ${c.budget} bahan`, x + 18, y + 106);
    ctx.fillText(c.timeLimit ? `Batas uji ${c.timeLimit} detik` : 'Tanpa batas waktu', x + 18, y + 128);
  });
  // Start button.
  ctx.fillStyle = '#c65a3a';
  roundRect(ctx, WORLD_W / 2 - 130, 520, 260, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#fff4e0';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Mulai: Runtuhkan Menara', WORLD_W / 2, 553);
  ctx.fillStyle = MUTED;
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillText('Klik kartu pekerjaan untuk memilih · 1–7 ganti alat · Spasi uji · R ulang · M suara', WORLD_W / 2, 602);
  ctx.fillText('Seret Bola Besi Bimo untuk menariknya ke belakang sebelum tekan RUNTUHKAN.', WORLD_W / 2, 626);
  ctx.fillText('Semua gambar, suara, dan fisika dibuat di dalam game ini — tanpa unduhan dari luar.', WORLD_W / 2, 650);
}

function drawResult(ctx, g) {
  ctx.fillStyle = 'rgba(12,14,28,0.78)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  const win = g.result.status === 'pass';
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#8fd07a' : '#e0785a';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText(win ? 'RUNTUH!' : 'BELUM RUNTUH', WORLD_W / 2, 250);
  ctx.fillStyle = INK;
  ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillText(g.result.reason, WORLD_W / 2, 300);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = ACCENT;
  ctx.fillText(`Skor: ${g.score}  ·  Bahan tersisa: ${g.budget}  ·  Hancur: ${Math.round(g.destruction)}%`, WORLD_W / 2, 348);
  ctx.fillStyle = '#c65a3a';
  roundRect(ctx, WORLD_W / 2 - 150, 400, 300, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#fff4e0';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(win ? 'Lanjut ke Pekerjaan Berikutnya' : 'Coba Lagi', WORLD_W / 2, 433);
  ctx.fillStyle = MUTED;
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.fillText('Atau tekan Esc untuk kembali ke lapangan', WORLD_W / 2, 490);
}

export function render(ctx, g) {
  const t = g.time;
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);
  drawSky(ctx, t);
  drawTown(ctx);
  drawStreet(ctx, t);
  drawCrane(ctx, t);
  const world = g.world;
  for (const link of world.links) drawLink(ctx, link, t);
  for (const crate of world.crates) drawCrate(ctx, crate);
  for (const n of world.nodes) drawNode(ctx, n, t);
  drawParticles(ctx, g.fx);
  if (g.mode !== 'title') {
    drawHud(ctx, g);
    drawToolbar(ctx, g);
  }
  if (g.mode === 'title') drawTitle(ctx, g);
  if (g.mode === 'result') drawResult(ctx, g);
  if (g.mode === 'build' && g.contract.id !== 'bebas' && g.hint) {
    ctx.fillStyle = 'rgba(14,18,32,0.85)';
    ctx.font = '400 13px system-ui, sans-serif';
    const w = ctx.measureText(g.hint).width + 24;
    roundRect(ctx, (WORLD_W - w) / 2, 56, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText(g.hint, WORLD_W / 2, 74);
  }
}
