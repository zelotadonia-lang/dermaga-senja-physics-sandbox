// main.js — Dermaga Senja, a physics sandbox set on a harbour pier at dusk.
// Mandor Raka hands the player three contracts; the player builds with the
// rope-and-beam system, presses UJI, and watches the structure hold or fail.

import {
  GROUND_Y, WORLD_H, WORLD_W, addLink, addNode, createLink, createNode,
  createWorld, removeBarrel, removeLink, removeNode, spawnBarrel, stepWorld,
} from './physics.js';
import { CONTRACTS, FREEPLAY, OPERATOR } from './levels.js';
import { MATERIALS, TOOLBAR, knotsOf, windFor } from './materials.js';
import { burst, createEffects, flame, rainDrop, stepEffects } from './effects.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { createAudio, setWindLevel, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_W;
canvas.height = WORLD_H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const game = {
  mode: 'title',
  contract: CONTRACTS[0],
  contractList: CONTRACTS,
  world: createWorld(),
  fx: createEffects(),
  audio: createAudio(),
  budget: CONTRACTS[0].budget,
  score: 0,
  tool: 'kayu',
  mouse: { x: -100, y: -100 },
  pending: null,
  testTime: 0,
  time: 0,
  timeLeft: 0,
  windSpeed: 0,
  gust: 0,
  toast: '',
  toastUntil: 0,
  result: null,
  state: null,
  target: null,
  hint: '',
  lastThruster: null,
  contractIndex: 0,
};

function say(text, seconds = 3) {
  game.toast = text;
  game.toastUntil = game.time + seconds * 60;
}

function loadContract(index) {
  const c = CONTRACTS[index] ?? FREEPLAY;
  game.contract = c;
  game.contractIndex = index;
  game.world = createWorld();
  game.state = c.setup(game.world);
  game.target = c.target ?? null;
  game.budget = c.budget;
  game.testTime = 0;
  game.timeLeft = c.timeLimit;
  game.mode = 'build';
  game.result = null;
  game.hint = c.briefing;
  game.pending = null;
  game.lastThruster = null;
  for (const n of game.world.nodes) if (n.thruster) n.thruster.on = false;
  document.getElementById('status').textContent =
    `${c.name}. ${c.goal}. Anggaran ${c.budget} bahan.`;
}

function loadFreeplay() {
  game.contract = FREEPLAY;
  game.world = createWorld();
  game.state = FREEPLAY.setup(game.world);
  game.target = null;
  game.budget = FREEPLAY.budget;
  game.mode = 'build';
  game.result = null;
  game.hint = FREEPLAY.briefing;
}

// ---- building ------------------------------------------------------------

function nearestNode(x, y, radius = 26) {
  let best = null;
  let bestD = radius;
  for (const n of game.world.nodes) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

function nearestLink(x, y, radius = 10) {
  let best = null;
  let bestD = radius;
  for (const l of game.world.links) {
    const dx = l.b.x - l.a.x;
    const dy = l.b.y - l.a.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - l.a.x) * dx + (y - l.a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = l.a.x + t * dx;
    const py = l.a.y + t * dy;
    const d = Math.hypot(x - px, y - py);
    if (d < bestD) { best = l; bestD = d; }
  }
  return best;
}

function nodeAt(x, y) {
  return nearestNode(x, y) ?? addNode(game.world, createNode(x, y, { mass: 1 }));
}

function tryPlaceLink(x1, y1, x2, y2, materialId) {
  const mat = MATERIALS[materialId];
  if (!mat) return false;
  if (game.budget < mat.cost) {
    say(`Bahan tidak cukup — ${mat.name} butuh ${mat.cost} bahan.`);
    return false;
  }
  const a = nodeAt(x1, y1);
  const b = nodeAt(x2, y2);
  if (a === b) return false;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 18) { say('Terlalu pendek — tarik lebih jauh.'); return false; }
  if (len > 320) { say('Terlalu panjang — satu balok menjangkau paling jauh 320.'); return false; }
  if (game.world.links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) {
    say('Sudah ada balok di antara dua simpul itu.');
    return false;
  }
  addLink(game.world, createLink(a, b, {
    type: mat.kind === 'rope' ? 'rope' : 'beam',
    material: materialId,
    maxStrain: mat.maxStrain,
    width: mat.width,
  }));
  game.budget -= mat.cost;
  sfx.place(game.audio);
  return true;
}

function eraseAt(x, y) {
  // A keg goes as one piece, with a half refund, before beams are checked.
  for (const b of [...game.world.barrels]) {
    if (Math.hypot(b.cx() - x, b.cy() - y) < 26) {
      removeBarrel(game.world, b);
      game.budget += Math.floor((MATERIALS.mesiu.cost ?? 25) / 2);
      burst(game.fx, x, y, 'dust', 6, 1.2);
      sfx.click(game.audio);
      return;
    }
  }
  const link = nearestLink(x, y, 12);
  if (link) {
    const mat = MATERIALS[link.material];
    removeLink(game.world, link);
    if (mat) game.budget += Math.floor(mat.cost / 2);
    burst(game.fx, x, y, 'dust', 6, 1.2);
    sfx.click(game.audio);
    return;
  }
  const node = nearestNode(x, y, 14);
  if (node && !node.pinned && node.kind !== 'crate' && node.kind !== 'beacon') {
    const refund = game.world.links.filter((l) => l.a === node || l.b === node)
      .reduce((s, l) => s + Math.floor((MATERIALS[l.material]?.cost ?? 0) / 2), 0);
    removeNode(game.world, node);
    game.budget += refund;
    burst(game.fx, x, y, 'dust', 6, 1.2);
    sfx.click(game.audio);
  }
}

function placeBarrelAt(x, y) {
  const mat = MATERIALS.mesiu;
  if (game.budget < mat.cost) {
    say(`Bahan tidak cukup — ${mat.name} butuh ${mat.cost} bahan.`);
    return;
  }
  if (y > GROUND_Y - 20) { say('Terlalu rendah — letakkan tong di atas dermaga.'); return; }
  spawnBarrel(game.world, x, y);
  game.budget -= mat.cost;
  burst(game.fx, x, y, 'spark', 8, 1.5);
  sfx.place(game.audio);
}

function attachAt(x, y) {
  const node = nearestNode(x, y, 26);
  if (!node) { say('Klik tepat pada simpul untuk memasang ini.'); return; }
  if (node.pinned || node.kind === 'anchor') { say('Tidak bisa dipasang pada baut dermaga.'); return; }
  const mat = MATERIALS[game.tool];
  if (game.budget < mat.cost) { say(`Bahan tidak cukup — ${mat.name} butuh ${mat.cost} bahan.`); return; }
  if (game.tool === 'balon') {
    if (node.balloon) { say('Simpul ini sudah punya balon.'); return; }
    node.balloon = true;
  } else {
    if (node.thruster) { say('Simpul ini sudah punya pendorong.'); return; }
    node.thruster = { angle: -0.7, power: 0.55, on: false };
    game.lastThruster = node;
  }
  game.budget -= mat.cost;
  burst(game.fx, node.x, node.y, 'spark', 8, 1.5);
  sfx.place(game.audio);
}

// ---- UI clicks (toolbar, title, result) ----------------------------------

function inRect(x, y, rx, ry, rw, rh) {
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

function toolbarHit(x, y) {
  if (y < 656 || y > 712) return null;
  let bx = 24;
  for (const item of TOOLBAR) {
    if (inRect(x, y, bx, 664, 122, 40)) return { tool: item.tool };
    bx += 130;
  }
  if (inRect(x, y, bx, 664, 64, 40)) return { tool: 'hapus' };
  bx += 74;
  if (inRect(x, y, bx, 664, 150, 40)) return { action: 'test' };
  bx += 160;
  if (inRect(x, y, bx, 664, 62, 40)) return { action: 'reset' };
  return null;
}

function titleHit(x, y) {
  if (inRect(x, y, WORLD_W / 2 - 130, 530, 260, 52)) return { action: 'start' };
  const cw = 280, gap = 16;
  const x0 = (WORLD_W - (cw * 4 + gap * 3)) / 2;
  for (let i = 0; i < 4; i++) {
    if (inRect(x, y, x0 + i * (cw + gap), 340, cw, 150)) return { action: 'contract', index: i };
  }
  return null;
}

function resultHit(x, y) {
  if (inRect(x, y, WORLD_W / 2 - 150, 400, 300, 52)) return { action: 'next' };
  return null;
}

// ---- game actions ---------------------------------------------------------

game.setTool = (tool) => {
  if (!tool) return;
  game.tool = tool;
  game.pending = null;
  const name = MATERIALS[tool]?.name ?? 'Hapus';
  const blurb = MATERIALS[tool]?.blurb ?? 'Klik balok atau simpul untuk membongkarnya.';
  say(`${name} — ${blurb}`);
  sfx.click(game.audio);
};

game.toggleTest = () => {
  if (game.mode === 'build') {
    game.mode = 'test';
    game.testTime = 0;
    game.timeLeft = game.contract.timeLimit;
    game.world.armed = true; // keg fuses light the moment the test starts
    for (const n of game.world.nodes) if (n.thruster) n.thruster.on = false;
    say('UJI dimulai — perhatikan tegangan balok yang memerah.');
    sfx.click(game.audio);
  } else if (game.mode === 'test') {
    game.mode = 'build';
    game.testTime = 0;
    for (const n of game.world.nodes) if (n.thruster) n.thruster.on = false;
    say('Kembali ke mode bangun.');
  }
};

game.resetLevel = () => {
  loadContract(game.contract.id === 'bebas' ? 0 : game.contractIndex);
  say('Dermaga diulang dari awal kontrak ini.');
};

game.toggleMute = () => {
  const muted = toggleMute(game.audio);
  say(muted ? 'Suara dimatikan.' : 'Suara dinyalakan.');
};

game.toTitle = () => {
  game.mode = 'title';
  game.result = null;
};

game.nudgeThruster = (key) => {
  const n = game.lastThruster;
  if (!n || !n.thruster) { say('Pasang Pendorong Raka dulu, lalu arahkan dengan tombol panah.'); return; }
  const step = Math.PI / 12;
  if (key === 'arrowleft') n.thruster.angle -= step;
  if (key === 'arrowright') n.thruster.angle += step;
  if (key === 'arrowup') n.thruster.angle = -Math.PI / 2;
  if (key === 'arrowdown') n.thruster.angle = Math.PI / 2;
};

game.onPointerDown = (x, y, button) => {
  if (game.mode === 'title') {
    const hit = titleHit(x, y);
    if (hit?.action === 'start') loadContract(0);
    else if (hit?.action === 'contract') loadContract(hit.index);
    return;
  }
  if (game.mode === 'result') {
    const hit = resultHit(x, y);
    if (hit) advanceAfterResult();
    return;
  }
  if (game.mode !== 'build' && game.mode !== 'test') return;
  const hit = toolbarHit(x, y);
  if (hit) {
    if (hit.tool) game.setTool(hit.tool);
    else if (hit.action === 'test') game.toggleTest();
    else if (hit.action === 'reset') game.resetLevel();
    return;
  }
  if (y < 50) return; // the top bar is not buildable ground
  if (game.mode === 'test') return; // no building mid-test; watch it work
  if (game.tool === 'hapus') { eraseAt(x, y); return; }
  if (game.tool === 'mesiu') { placeBarrelAt(x, y); return; }
  if (game.tool === 'balon' || game.tool === 'thruster') { attachAt(x, y); return; }
  const start = nearestNode(x, y);
  game.pending = start ? { node: start } : { x, y };
  game.pendingStart = { x, y };
};

game.onPointerMove = (x, y, drawing) => {
  game.mouse.x = x;
  game.mouse.y = y;
};

game.onPointerUp = (x, y) => {
  if (game.mode !== 'build' || !game.pending) return;
  const start = game.pending.node ?? null;
  const sx = start ? start.x : game.pending.x;
  const sy = start ? start.y : game.pending.y;
  if (Math.hypot(x - sx, y - sy) > 12) {
    tryPlaceLink(sx, sy, x, y, game.tool);
  }
  game.pending = null;
};

function advanceAfterResult() {
  if (game.result.status === 'pass') {
    const next = game.contractIndex + 1;
    if (next < CONTRACTS.length) loadContract(next);
    else {
      loadFreeplay();
      say('Semua kontrak selesai. Dermaga ini milikmu sekarang.');
    }
  } else {
    loadContract(game.contractIndex);
  }
}

// ---- scoring and the test loop --------------------------------------------

function finishContract(status, reason) {
  // In a screenshot scene the verdict must not cover the frame.
  if (shotName) return;
  game.mode = 'result';
  game.result = { status, reason };
  if (status === 'pass') {
    const earned = 100 + game.budget;
    game.score += earned;
    say(`Kontrak selesai! +${earned} skor.`);
    sfx.win(game.audio);
  } else {
    sfx.lose(game.audio);
  }
  document.getElementById('status').textContent =
    `${game.contract.name}: ${status === 'pass' ? 'lulus' : 'gagal'} — ${reason}`;
}

function frame() {
  game.time++;
  const w = windFor(game.contract.id, game.time, game.contract.id === 'badai');
  game.windSpeed = w.speed;
  game.gust = w.gust;
  game.world.windTarget = w.speed;
  setWindLevel(game.audio, game.gust);
  if (game.mode === 'test' && !shotName) {
    game.testTime += 1 / 60;
    if (game.contract.timeLimit) game.timeLeft = Math.max(0, game.contract.timeLimit - game.testTime);
    stepWorld(game.world);
    // Thruster flames and storm rain.
    for (const n of game.world.nodes) {
      if (n.thruster?.on) flame(game.fx, n.x + Math.cos(n.thruster.angle) * 20, n.y + Math.sin(n.thruster.angle) * 20, n.thruster.angle);
    }
    if (game.contract.id === 'badai' && Math.random() < 0.5) {
      rainDrop(game.fx, Math.random() * WORLD_W, -4);
    }
    for (const b of game.world.breaks) {
      burst(game.fx, b.x, b.y, 'dust', 10, 2);
      burst(game.fx, b.x, b.y, 'spark', 4, 1.6);
      sfx.snap(game.audio);
    }
    for (const s of game.world.splashes) {
      burst(game.fx, s.x, s.y, 'splash', 16, 2.6);
      sfx.splash(game.audio);
    }
    for (const l of game.world.landings) {
      if (l.hard) { burst(game.fx, l.x, l.y, 'dust', 8, 1.8); sfx.thud(game.audio); }
    }
    for (const e of game.world.explosions) {
      burst(game.fx, e.x, e.y, 'flame', 26, 4.2);
      burst(game.fx, e.x, e.y, 'spark', 14, 5.2);
      burst(game.fx, e.x, e.y, 'dust', 12, 3.0);
      sfx.boom(game.audio);
    }
    const verdict = game.contract.check(game.world, game.state, game.testTime);
    if (verdict) finishContract(verdict.status, verdict.reason);
  }
  if (shotName && game.mode === 'test') {
    // A screenshot scene is frozen at its scripted moment; only the flames
    // and the rain keep moving, so the frame still reads as alive.
    for (const n of game.world.nodes) {
      if (n.thruster?.on) flame(game.fx, n.x + Math.cos(n.thruster.angle) * 20, n.y + Math.sin(n.thruster.angle) * 20, n.thruster.angle);
    }
    if (game.contract.id === 'badai' && Math.random() < 0.5) rainDrop(game.fx, Math.random() * WORLD_W, -4);
  }
  stepEffects(game.fx);
  if (game.toast && game.time > game.toastUntil) game.toast = '';
  render(ctx, game);
  requestAnimationFrame(frame);
}

// ---- screenshot scenes ----------------------------------------------------
// ?shot=cover|bridge|launch|storm builds a scene with the game's own tools,
// runs the physics forward, and leaves the frame ready for a capture.

function shotBridge() {
  // A triangulated truss across the gap, built beam by beam like a player
  // would: a wooden deck, a steel top chord, verticals and diagonals.
  const deck = [[470, 580], [545, 600], [620, 606], [695, 606], [770, 600], [810, 580]];
  const top = [[470, 540], [545, 545], [620, 540], [695, 545], [770, 540], [810, 540]];
  for (let i = 0; i < deck.length - 1; i++) tryPlaceLink(deck[i][0], deck[i][1], deck[i + 1][0], deck[i + 1][1], 'kayu');
  for (let i = 0; i < top.length - 1; i++) tryPlaceLink(top[i][0], top[i][1], top[i + 1][0], top[i + 1][1], 'baja');
  for (let i = 1; i <= 4; i++) tryPlaceLink(top[i][0], top[i][1], deck[i][0], deck[i][1], 'kayu');
  const diagonals = [
    [deck[1], top[2]], [deck[2], top[3]], [deck[3], top[4]],
    [top[1], deck[2]], [top[2], deck[3]], [top[3], deck[4]],
  ];
  for (const [p, q] of diagonals) tryPlaceLink(p[0], p[1], q[0], q[1], 'kayu');
}

function setupShot(name) {
  game.budget = 999;
  if (name === 'runtuh') {
    loadContract(0);
    game.budget = 999;
    // One more keg high on the tower's right leg, so the blast bites the
    // middle storey as well as the feet — the whole tower goes at once.
    spawnBarrel(game.world, 1010, 470);
    game.mode = 'test';
    game.testTime = 0;
    game.world.armed = true;
    // The fuses light at step 0 and blow at step 90; run 115 steps so the
    // frame catches the tower mid-topple, flames still in the air, the
    // beacon already falling toward the water.
    for (let i = 0; i < 115; i++) {
      stepWorld(game.world);
      for (const e of game.world.explosions) {
        burst(game.fx, e.x, e.y, 'flame', 26, 4.2);
        burst(game.fx, e.x, e.y, 'spark', 14, 5.2);
        burst(game.fx, e.x, e.y, 'dust', 12, 3.0);
      }
      game.contract.check(game.world, game.state, i / 60);
    }
    game.mode = 'test';
  } else if (name === 'cover' || name === 'bridge') {
    loadContract(1); // Jembatan untuk Sari is contract index 1 since rev2
    game.budget = 999;
    shotBridge();
    game.mode = 'test';
    game.testTime = 0;
    // Run the drop: the hook rope snaps at 1s, the crate lands on the truss.
    const steps = name === 'cover' ? 96 : 190;
    for (let i = 0; i < steps; i++) {
      stepWorld(game.world);
      game.contract.check(game.world, game.state, i / 60);
    }
    if (name === 'cover') {
      // Snap two deck beams so the cover catches the truss mid-collapse,
      // the crate already on it, dust in the air.
      const deckLinks = game.world.links.filter((l) => l.material === 'kayu' && l.a.y > 580 && l.b.y > 580);
      for (const l of deckLinks.slice(1, 3)) l.broken = true;
      game.world.links = game.world.links.filter((l) => !l.broken);
      for (const b of deckLinks.slice(1, 3)) burst(game.fx, (b.a.x + b.b.x) / 2, (b.a.y + b.b.y) / 2, 'dust', 12, 2);
      for (let i = 0; i < 14; i++) stepWorld(game.world);
    }
    game.mode = 'test';
  } else if (name === 'launch') {
    loadContract(2); // Luncurkan Kapsul Nusa is contract index 2 since rev2
    game.budget = 999;
    // A wooden A-frame launch tower over the cradle, built like a player
    // would: two legs, a cross beam, and a rope tying the apex to Nusa.
    tryPlaceLink(250, 612, 340, 470, 'kayu');
    tryPlaceLink(400, 612, 340, 470, 'kayu');
    tryPlaceLink(288, 545, 392, 545, 'baja');
    tryPlaceLink(340, 470, 300, 556, 'tali');
    const cap = game.state.capsule;
    cap.corners[0].thruster = { angle: -0.9, power: 0.8, on: true };
    cap.corners[2].thruster = { angle: -0.9, power: 0.8, on: true };
    cap.corners[1].balloon = true;
    game.mode = 'test';
    game.testTime = 0;
    for (let i = 0; i < 100; i++) {
      stepWorld(game.world);
      if (i === 60) {
        // The hold snaps at 1s (the contract's own check does it); the
        // launch kicks Nusa up and right, thrusters lit, and the next
        // 40 steps carry it over the water gap.
        for (const n of cap.corners) { n.px = n.x - 2.4; n.py = n.y + 3.4; }
      }
      if (i > 60) {
        for (const n of cap.corners) {
          if (n.thruster?.on) flame(game.fx, n.x + Math.cos(n.thruster.angle) * 20, n.y + Math.sin(n.thruster.angle) * 20, n.thruster.angle);
        }
      }
      game.contract.check(game.world, game.state, i / 60);
    }
    game.mode = 'test';
  } else if (name === 'storm') {
    loadContract(3); // Badai Senja is contract index 3 since rev2
    game.budget = 999;
    // Brace the tower the way a careful player would: steel from the pier
    // bolts to the top storey, ropes holding the lee side, and a steel leg
    // from the beacon's own base anchor. No balloon on the beacon: lift
    // up there would only tear the top joints apart.
    tryPlaceLink(810, 540, 925, 500, 'baja');
    tryPlaceLink(810, 580, 980, 500, 'tali');
    tryPlaceLink(900, 618, 975, 500, 'baja');
    tryPlaceLink(810, 540, 930, 440, 'baja');
    tryPlaceLink(1000, 618, 970, 440, 'baja');
    tryPlaceLink(810, 580, 930, 440, 'tali');
    game.mode = 'test';
    game.testTime = 0;
    for (let i = 0; i < 150; i++) {
      // A steady gale rather than the full storm swell: the tower leans
      // and strains, beams reddening, but stays standing for the frame.
      game.world.windTarget = 0.13;
      game.world.wind = 0.13;
      stepWorld(game.world);
      if (i % 2 === 0) rainDrop(game.fx, Math.random() * WORLD_W, Math.random() * 300);
      game.contract.check(game.world, game.state, i / 60);
    }
    game.mode = 'test';
  }
  game.toast = '';
}

// ---- boot -----------------------------------------------------------------

bindInput(canvas, game);
if (shotName) {
  setupShot(shotName);
} else {
  loadFreeplay();
  game.mode = 'title';
}

// Debug hook for the local play-test: state the test script reads.
window.__dermaga = game;
requestAnimationFrame(frame);
