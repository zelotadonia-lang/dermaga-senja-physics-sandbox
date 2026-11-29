// physics.js — Verlet point-mass physics written for Dermaga Senja.
// No engine vendored: every node, beam, rope and gust below is ours.
// A node is a point with a previous position; a beam or rope is a distance
// constraint between two nodes. Each step integrates the nodes, relaxes the
// constraints several times, then resolves ground and wall collisions.

export const GRAVITY = 0.22;
export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 622;

let nextNodeId = 1;
let nextLinkId = 1;

export function createNode(x, y, opts = {}) {
  return {
    id: nextNodeId++,
    x, y, px: x, py: y,
    invMass: opts.pinned ? 0 : 1 / (opts.mass ?? 1),
    pinned: !!opts.pinned,
    radius: opts.radius ?? 5,
    kind: opts.kind ?? 'joint',
    label: opts.label ?? '',
    balloon: false,
    thruster: null,
    strainFlash: 0,
  };
}

export function createLink(a, b, opts = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    id: nextLinkId++,
    a, b,
    rest: Math.hypot(dx, dy),
    type: opts.type ?? 'beam', // 'beam' | 'rope'
    material: opts.material ?? 'kayu',
    maxStrain: opts.maxStrain ?? 0.2,
    width: opts.width ?? 6,
    broken: false,
    strain: 0,
    slack: opts.type === 'rope',
  };
}

export function createWorld() {
  return {
    nodes: [],
    links: [],
    crates: [],
    barrels: [],     // explosive crates: {crate, fuse, detonated}
    explosions: [],  // {x, y, r} of blasts that fired this step
    armed: false,    // set when a test starts; barrels light their fuse
    wind: 0,          // current horizontal wind accel, px per step^2
    windTarget: 0,
    gust: 0,          // 0..1, how hard the current gust blows
    time: 0,
    breaks: [],       // {x, y} of links that snapped this step
    splashes: [],     // {x, y} of nodes that hit the water this step
    landings: [],     // {x, y, hard} of nodes that hit the ground this step
  };
}

export function addNode(world, node) {
  world.nodes.push(node);
  return node;
}

export function addLink(world, link) {
  world.links.push(link);
  return link;
}

export function removeNode(world, node) {
  world.links = world.links.filter((l) => l.a !== node && l.b !== node);
  world.nodes = world.nodes.filter((n) => n !== node);
}

export function removeLink(world, link) {
  world.links = world.links.filter((l) => l !== link);
}

// A crate is four corner nodes held square by six links. It behaves like a
// rigid-ish box but can rack and break apart under real load.
export function spawnCrate(world, cx, cy, size, label) {
  const h = size / 2;
  const tl = createNode(cx - h, cy - h, { mass: 1.6, radius: 6, kind: 'crate' });
  const tr = createNode(cx + h, cy - h, { mass: 1.6, radius: 6, kind: 'crate' });
  const br = createNode(cx + h, cy + h, { mass: 1.6, radius: 6, kind: 'crate' });
  const bl = createNode(cx - h, cy + h, { mass: 1.6, radius: 6, kind: 'crate' });
  const corners = [tl, tr, br, bl];
  for (const n of corners) addNode(world, n);
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  const links = [];
  for (const [i, j] of edges) {
    links.push(addLink(world, createLink(corners[i], corners[j], {
      type: 'beam', material: 'peti', maxStrain: 0.45, width: 5,
    })));
  }
  const crate = { corners, links, label, size, cx: () => (tl.x + br.x) / 2, cy: () => (tl.y + br.y) / 2 };
  world.crates.push(crate);
  return crate;
}

// A powder keg: a small red crate that blows up on a lit fuse. The fuse
// lights when a test starts (world.armed); 90 steps later the keg
// detonates — a radial shove, snapped beams nearby, and any keg inside the
// blast lights its own short fuse, so one blast chains into the next.
export function spawnBarrel(world, cx, cy) {
  const barrel = spawnCrate(world, cx, cy, 26, 'MESIU');
  barrel.barrel = true;
  barrel.fuse = -1;
  barrel.detonated = false;
  barrel.bx = cx;
  barrel.by = cy;
  world.barrels.push(barrel);
  return barrel;
}

export function removeBarrel(world, barrel) {
  for (const n of barrel.corners) {
    world.nodes = world.nodes.filter((m) => m !== n);
  }
  for (const l of barrel.links) {
    world.links = world.links.filter((m) => m !== l);
  }
  world.crates = world.crates.filter((c) => c !== barrel);
  world.barrels = world.barrels.filter((b) => b !== barrel);
}

export function detonateBarrel(world, barrel) {
  if (barrel.detonated) return;
  barrel.detonated = true;
  const bx = barrel.cx();
  const by = barrel.cy();
  barrel.bx = bx;
  barrel.by = by;
  world.explosions.push({ x: bx, y: by, r: 200 });
  // Radial shove: every free node inside the blast gets pushed away from
  // it, harder the closer it stands. In Verlet terms a shove is a change
  // to the previous position, so the node leaves with that velocity.
  for (const n of world.nodes) {
    if (n.pinned) continue;
    const dx = n.x - bx;
    const dy = n.y - by;
    const d = Math.hypot(dx, dy);
    if (d > 200 || d < 1) continue;
    const push = (1 - d / 200) * 11;
    const ux = dx / d;
    const uy = dy / d;
    n.px -= ux * push;
    n.py -= uy * push - 2.5; // blasts throw things up, not just out
  }
  // Beams whose middle stands in the blast snap outright.
  for (const l of world.links) {
    const mx = (l.a.x + l.b.x) / 2;
    const my = (l.a.y + l.b.y) / 2;
    if (Math.hypot(mx - bx, my - by) < 130) l.broken = true;
  }
  // Chain reaction: a keg caught in the blast lights a short fuse.
  for (const other of world.barrels) {
    if (other === barrel || other.detonated) continue;
    if (Math.hypot(other.cx() - bx, other.cy() - by) < 220 && (other.fuse < 0 || other.fuse > 6)) {
      other.fuse = 6;
    }
  }
  // The keg itself is gone — its corners and links leave with it.
  removeBarrel(world, barrel);
}

function integrateNode(world, n, dt) {
  if (n.pinned) { n.px = n.x; n.py = n.y; return; }
  const vx = (n.x - n.px) * 0.995;
  const vy = (n.y - n.py) * 0.995;
  n.px = n.x;
  n.py = n.y;
  // Accelerations are per step (one step is one 60 fps frame).
  let ax = world.wind * (n.balloon ? 1.9 : 0.55);
  let ay = GRAVITY;
  if (n.balloon) ay -= 0.34; // a balloon pulls its node skyward
  if (n.thruster && n.thruster.on) {
    ax += Math.cos(n.thruster.angle) * n.thruster.power;
    ay += Math.sin(n.thruster.angle) * n.thruster.power;
  }
  n.x += vx + ax * dt;
  n.y += vy + ay * dt;
}

function relaxLink(link) {
  if (link.broken) return;
  const { a, b } = link;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const strain = (dist - link.rest) / link.rest;
  link.strain = strain;
  if (link.type === 'rope' && dist < link.rest) return; // rope goes slack, never pushes
  if (strain > link.maxStrain) {
    link.broken = true;
    return;
  }
  const diff = (dist - link.rest) / dist;
  const w = a.invMass + b.invMass;
  if (w === 0) return;
  const push = link.type === 'rope' ? diff : diff * 0.5;
  const ax = dx * push * (a.invMass / w);
  const ay = dy * push * (a.invMass / w);
  const bx = dx * push * (b.invMass / w);
  const by = dy * push * (b.invMass / w);
  if (!a.pinned) { a.x += ax; a.y += ay; }
  if (!b.pinned) { b.x -= bx; b.y -= by; }
}

function collideNode(world, n) {
  if (n.pinned) return;
  if (waterAt(n.x)) {
    // Open water between the piers: no dock to land on. A node that sinks
    // past the surface is lost; it settles on the seabed, out of play.
    if (n.y > WORLD_H - 4) { n.y = WORLD_H - 4; n.py = n.y; }
    return;
  }
  if (n.y > GROUND_Y - n.radius) {
    const impact = n.y - n.py;
    if (impact > 3.5) world.landings.push({ x: n.x, y: GROUND_Y, hard: impact > 7 });
    n.y = GROUND_Y - n.radius;
    n.py = n.y + (n.y - n.py) * -0.25; // small bounce, mostly dead
  }
  if (n.x < n.radius) { n.x = n.radius; }
  if (n.x > WORLD_W - n.radius) { n.x = WORLD_W - n.radius; }
  if (n.y < n.radius) { n.y = n.radius; n.py = n.y; }
}

// Water fills the gap between the piers (x 470..810, below y 622). A node that
// sinks past the waterline is lost: it is flagged, not deleted, so the game
// can show the splash and call the contract failed.
export function waterAt(x) {
  return x > 470 && x < 810;
}

export function stepWorld(world, dt = 1) {
  world.time += dt;
  world.breaks.length = 0;
  world.splashes.length = 0;
  world.landings.length = 0;
  world.explosions.length = 0;
  // Lit fuses count down; a fuse at zero blows its keg.
  if (world.armed) {
    for (const b of [...world.barrels]) {
      if (b.fuse < 0) b.fuse = 90; // 1.5 seconds after the test starts
      else if (b.fuse === 0) detonateBarrel(world, b);
      else b.fuse -= dt;
    }
  }
  // Wind eases toward its target so gusts arrive as a swell, not a snap.
  world.wind += (world.windTarget - world.wind) * 0.02;
  for (const n of world.nodes) integrateNode(world, n, dt);
  for (let i = 0; i < 10; i++) {
    for (const l of world.links) relaxLink(l);
  }
  const freshBreaks = [];
  for (const l of world.links) {
    if (l.broken) {
      freshBreaks.push({ x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2 });
    }
  }
  world.links = world.links.filter((l) => !l.broken);
  world.breaks.push(...freshBreaks);
  for (const n of world.nodes) {
    collideNode(world, n);
    if (!n.pinned && waterAt(n.x) && n.py <= GROUND_Y + 8 && n.y > GROUND_Y + 8) {
      world.splashes.push({ x: n.x, y: GROUND_Y + 8 });
    }
  }
  for (const n of world.nodes) {
    if (n.strainFlash > 0) n.strainFlash -= 0.05;
  }
}
