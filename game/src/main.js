// main.js — Runtuh Raya, a physics demolition playground in a block town.
// Mandor Bimo hands the player one wrecking ball; the player pulls it back,
// lets it fly, and watches the town come down — measured live as HANCUR %.

import {
  GROUND_Y, WORLD_H, WORLD_W, addLink, addNode, createLink, createNode,
  createWorld, removeBarrel, removeLink, removeNode, spawnBarrel, spawnDomino,
  stepWorld,
} from './physics.js';
import { CONTRACTS, FREEPLAY, OPERATOR } from './demolition.js';
import { destructionPct } from './wreckingball.js';
import { MATERIALS, TOOLBAR, windFor } from './materials.js';
import { burst, createEffects, stepEffects } from './effects.js';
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
  contractList: [...CONTRACTS, FREEPLAY],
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
  ball: null,
  draggingBall: null,
  destruction: 0,
  maxDestruction: 0,
  combo: 0,
  comboUntil: 0,
  demo: null,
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
  game.ball = game.state.ball ?? null;
  game.budget = c.budget;
  game.testTime = 0;
  game.timeLeft = c.timeLimit;
  game.mode = 'build';
  game.result = null;
  game.hint = c.briefing;
  game.pending = null;
  game.draggingBall = null;
  game.destruction = 0;
  game.maxDestruction = 0;
  game.combo = 0;
  game.comboUntil = 0;
  document.getElementById('status').textContent =
    `${c.name}. ${c.goal}. Anggaran ${c.budget} bahan.`;
}

function loadFreeplay() {
  game.contract = FREEPLAY;
  game.world = createWorld();
  game.state = FREEPLAY.setup(game.world);
  game.ball = game.state.ball ?? null;
  game.budget = FREEPLAY.budget;
  game.mode = 'build';
  game.result = null;
  game.hint = FREEPLAY.briefing;
  game.destruction = 0;
  game.maxDestruction = 0;
  game.combo = 0;
  game.comboUntil = 0;
  game.draggingBall = null;
}

// The title screen runs a live demolition behind it: the tower job, the
// ball pulled back, the kegs lit — rebuilt whenever the tower is down.
function loadDemo() {
  const world = createWorld();
  const state = CONTRACTS[0].setup(world);
  game.world = world;
  game.state = state;
  game.ball = state.ball ?? null;
  game.contract = CONTRACTS[0];
  game.mode = 'title';
  game.result = null;
  game.destruction = 0;
  game.demo = { t: 0 };
  pullBall(200, 360);
  world.armed = true;
}

// Pull the wrecking ball to a point on the chain's arc — the chain is
// always taut when held, so a drag puts the ball on the arc, never slack
// inside it. A slack release wastes the drop and the ball arrives too slow
// to break anything.
function pullBall(x, y) {
  const b = game.ball;
  if (!b) return;
  const dx = x - b.pivot.x;
  const dy = y - b.pivot.y;
  const d = Math.hypot(dx, dy) || 1;
  if (d < 30) return;
  const nx = b.pivot.x + (dx / d) * b.ropeLen;
  const ny = b.pivot.y + (dy / d) * b.ropeLen;
  b.ball.x = nx;
  b.ball.y = ny;
  b.ball.px = nx;
  b.ball.py = ny;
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

function removeCrate(world, crate) {
  for (const n of crate.corners) removeNode(world, n);
  world.crates = world.crates.filter((c) => c !== crate);
  world.barrels = world.barrels.filter((b) => b !== crate);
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
  // A domino goes as one piece too.
  for (const d of [...game.world.crates]) {
    if (d.domino && Math.hypot(d.cx() - x, d.cy() - y) < 30) {
      removeCrate(game.world, d);
      game.budget += Math.floor((MATERIALS.domino.cost ?? 8) / 2);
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
  if (node && !node.pinned && node.kind !== 'crate' && node.kind !== 'beacon' && node.kind !== 'ball') {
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
  if (y > GROUND_Y - 20) { say('Terlalu rendah — letakkan tong di atas jalan.'); return; }
  spawnBarrel(game.world, x, y);
  game.budget -= mat.cost;
  burst(game.fx, x, y, 'spark', 8, 1.5);
  sfx.place(game.audio);
}

function placeDominoAt(x, y) {
  const mat = MATERIALS.domino;
  if (game.budget < mat.cost) {
    say(`Bahan tidak cukup — ${mat.name} butuh ${mat.cost} bahan.`);
    return;
  }
  const cy = Math.min(y, 600);
  if (cy < 60) { say('Terlalu tinggi — domino berdiri di jalan.'); return; }
  spawnDomino(game.world, x, cy);
  game.budget -= mat.cost;
  burst(game.fx, x, cy, 'spark', 8, 1.5);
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
  if (inRect(x, y, WORLD_W / 2 - 130, 520, 260, 52)) return { action: 'start' };
  const cw = 280, gap = 16;
  const x0 = (WORLD_W - (cw * 4 + gap * 3)) / 2;
  for (let i = 0; i < 4; i++) {
    if (inRect(x, y, x0 + i * (cw + gap), 330, cw, 150)) return { action: 'contract', index: i };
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
    game.destruction = 0;
    game.maxDestruction = 0;
    game.combo = 0;
    game.comboUntil = 0;
    say('RUNTUHKAN! Perhatikan balok yang memerah sebelum patah.');
    sfx.click(game.audio);
  } else if (game.mode === 'test') {
    game.mode = 'build';
    game.testTime = 0;
    say('Kembali ke mode bangun — tarik lagi bolanya.');
  }
};

game.resetLevel = () => {
  loadContract(game.contract.id === 'bebas' ? 0 : game.contractIndex);
  say('Lapangan diulang dari awal pekerjaan ini.');
};

game.toggleMute = () => {
  const muted = toggleMute(game.audio);
  say(muted ? 'Suara dimatikan.' : 'Suara dinyalakan.');
};

game.toTitle = () => {
  loadDemo();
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
  if (game.mode === 'test') return; // no building mid-test; watch it fall
  // The wrecking ball is dragged, not built on: grab it when close.
  if (game.ball && Math.hypot(game.ball.ball.x - x, game.ball.ball.y - y) < 44) {
    game.draggingBall = game.ball.ball;
    return;
  }
  if (game.tool === 'hapus') { eraseAt(x, y); return; }
  if (game.tool === 'mesiu') { placeBarrelAt(x, y); return; }
  if (game.tool === 'domino') { placeDominoAt(x, y); return; }
  const start = nearestNode(x, y);
  game.pending = start ? { node: start } : { x, y };
  game.pendingStart = { x, y };
};

game.onPointerMove = (x, y, drawing) => {
  game.mouse.x = x;
  game.mouse.y = y;
  if (game.draggingBall && game.ball) {
    const b = game.ball;
    const dx = x - b.pivot.x;
    const dy = y - b.pivot.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 30) return;
    // The chain stays taut: the ball rides the arc, never slack inside it.
    const nx = b.pivot.x + (dx / d) * b.ropeLen;
    const ny = b.pivot.y + (dy / d) * b.ropeLen;
    const n = game.draggingBall;
    n.px = n.x;
    n.py = n.y;
    n.x = nx;
    n.y = ny;
  }
};

game.onPointerUp = (x, y) => {
  if (game.draggingBall) {
    // Let go: the velocity from the last drag step stays in the ball.
    game.draggingBall = null;
    return;
  }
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
      say('Semua pekerjaan selesai. Lapangan ini milikmu sekarang.');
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
    const earned = 100 + game.budget + Math.round(game.maxDestruction);
    game.score += earned;
    say(`Pekerjaan selesai! +${earned} skor.`);
    sfx.win(game.audio);
  } else {
    sfx.lose(game.audio);
  }
  document.getElementById('status').textContent =
    `${game.contract.name}: ${status === 'pass' ? 'runtuh' : 'belum runtuh'} — ${reason}`;
}

function frame() {
  game.time++;
  const w = windFor(game.contract.id, game.time);
  game.windSpeed = w.speed;
  game.gust = w.gust;
  game.world.windTarget = w.speed;
  setWindLevel(game.audio, game.gust);
  if (game.mode === 'test' && !shotName) {
    game.testTime += 1 / 60;
    if (game.contract.timeLimit) game.timeLeft = Math.max(0, game.contract.timeLimit - game.testTime);
    stepWorld(game.world);
    game.destruction = destructionPct(game.world);
    game.maxDestruction = Math.max(game.maxDestruction, game.destruction);
    if (game.time > game.comboUntil) game.combo = 0;
    for (const b of game.world.breaks) {
      burst(game.fx, b.x, b.y, 'dust', 10, 2);
      burst(game.fx, b.x, b.y, 'spark', 4, 1.6);
      sfx.snap(game.audio);
    }
    if (game.world.breaks.length >= 4) {
      game.combo += 1;
      game.comboUntil = game.time + 150;
    }
    for (const l of game.world.landings) {
      if (l.hard) { burst(game.fx, l.x, l.y, 'dust', 8, 1.8); sfx.thud(game.audio); }
    }
    for (const e of game.world.explosions) {
      burst(game.fx, e.x, e.y, 'flame', 26, 4.2);
      burst(game.fx, e.x, e.y, 'spark', 14, 5.2);
      burst(game.fx, e.x, e.y, 'dust', 12, 3.0);
      game.combo += 1;
      game.comboUntil = game.time + 150;
      sfx.boom(game.audio);
    }
    const verdict = game.contract.check(game.world, game.state, game.testTime);
    if (verdict) finishContract(verdict.status, verdict.reason);
  }
  if (game.mode === 'title' && !shotName && game.demo) {
    // The title demo: a demolition running behind the title, rebuilt when
    // the tower is down or the loop has run its course.
    game.demo.t++;
    stepWorld(game.world);
    for (const e of game.world.explosions) {
      burst(game.fx, e.x, e.y, 'flame', 26, 4.2);
      burst(game.fx, e.x, e.y, 'spark', 14, 5.2);
      burst(game.fx, e.x, e.y, 'dust', 12, 3.0);
    }
    for (const b of game.world.breaks) burst(game.fx, b.x, b.y, 'dust', 8, 2);
    if (game.demo.t > 14 * 60 || destructionPct(game.world) >= 95) loadDemo();
  }
  stepEffects(game.fx);
  if (game.toast && game.time > game.toastUntil) game.toast = '';
  render(ctx, game);
  requestAnimationFrame(frame);
}

// ---- screenshot scenes ----------------------------------------------------
// ?shot=cover|domino|benteng|bebas builds a scene with the game's own tools,
// runs the physics forward, and leaves the frame ready for a capture.

function blastFx() {
  for (const e of game.world.explosions) {
    burst(game.fx, e.x, e.y, 'flame', 26, 4.2);
    burst(game.fx, e.x, e.y, 'spark', 14, 5.2);
    burst(game.fx, e.x, e.y, 'dust', 12, 3.0);
  }
  for (const b of game.world.breaks) burst(game.fx, b.x, b.y, 'dust', 10, 2);
}

function setupShot(name) {
  game.budget = 999;
  if (name === 'cover') {
    loadContract(0);
    game.budget = 999;
    pullBall(200, 360);
    game.mode = 'test';
    game.testTime = 0;
    game.world.armed = true;
    // Run until the tower is well into its collapse, then stop: the frame
    // catches the ball mid-swing, flames still in the air, the crown
    // already falling.
    for (let i = 0; i < 200; i++) {
      stepWorld(game.world);
      blastFx();
      game.destruction = destructionPct(game.world);
      game.contract.check(game.world, game.state, i / 60);
      if (game.destruction >= 55) break;
    }
    game.mode = 'test';
  } else if (name === 'domino') {
    loadContract(1);
    game.budget = 999;
    game.mode = 'test';
    game.testTime = 0;
    game.world.armed = true;
    // 150 steps: the domino wave is down the row, the kegs have just blown
    // under the tower, and the little tower is starting to go.
    for (let i = 0; i < 150; i++) {
      stepWorld(game.world);
      blastFx();
      game.destruction = destructionPct(game.world);
      game.contract.check(game.world, game.state, i / 60);
    }
    game.mode = 'test';
  } else if (name === 'benteng') {
    loadContract(2);
    game.budget = 999;
    pullBall(200, 360);
    game.mode = 'test';
    game.testTime = 0;
    game.world.armed = true;
    for (let i = 0; i < 200; i++) {
      stepWorld(game.world);
      blastFx();
      game.destruction = destructionPct(game.world);
      game.contract.check(game.world, game.state, i / 60);
      if (game.destruction >= 50) break;
    }
    game.mode = 'test';
  } else if (name === 'bebas') {
    loadFreeplay();
    game.budget = 999;
    // One extra keg at the starter tower's foot, then a hard high pull —
    // the ball comes down on the tower from above the crane's jib line.
    placeBarrelAt(560, 604);
    pullBall(150, 200);
    game.mode = 'test';
    game.testTime = 0;
    game.world.armed = true;
    for (let i = 0; i < 180; i++) {
      stepWorld(game.world);
      blastFx();
      game.destruction = destructionPct(game.world);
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
  loadDemo();
}

// Debug hook for the local play-test: state the test script reads.
window.__runtuh = game;
requestAnimationFrame(frame);
