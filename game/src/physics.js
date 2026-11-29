// physics.js — Verlet point-mass physics written for Runtuh Raya.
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

// A domino: a tall thin crate that topples instead of breaking. One falls
// onto the next, so a row of them carries a push across the whole yard.
// Each domino starts leaning 5 degrees toward the fall, so gravity helps
// the push along instead of fighting it — without the lean, a frictionless
// Verlet domino bounces back the way it came.
export function spawnDomino(world, cx, cy) {
  const w = 16;
  const h = 44;
  const lean = 5 * Math.PI / 180;
  const px = cx;
  const py = cy + h / 2; // rotate around the bottom centre
  const rot = (x, y) => {
    const dx = x - px;
    const dy = y - py;
    return [
      px + dx * Math.cos(lean) - dy * Math.sin(lean),
      py + dx * Math.sin(lean) + dy * Math.cos(lean),
    ];
  };
  const [tlx, tly] = rot(cx - w / 2, cy - h / 2);
  const [trx, try_] = rot(cx + w / 2, cy - h / 2);
  const [brx, bry] = rot(cx + w / 2, cy + h / 2);
  const [blx, bly] = rot(cx - w / 2, cy + h / 2);
  const tl = createNode(tlx, tly, { mass: 1.1, radius: 5, kind: 'crate' });
  const tr = createNode(trx, try_, { mass: 1.1, radius: 5, kind: 'crate' });
  const br = createNode(brx, bry, { mass: 1.1, radius: 5, kind: 'crate' });
  const bl = createNode(blx, bly, { mass: 1.1, radius: 5, kind: 'crate' });
  const corners = [tl, tr, br, bl];
  for (const n of corners) addNode(world, n);
  const links = [];
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) {
    links.push(addLink(world, createLink(corners[i], corners[j], {
      // A domino's frame never tears: the shove that topples it would rip
      // its corners apart first, and a blasted domino should fly as one
      // piece, not as four dots. Only a blast's direct snap (by distance)
      // can break it, and that reads as destroyed, not glitched.
      type: 'beam', material: 'domino', maxStrain: 99, width: 4,
    })));
  }
  const domino = { corners, links, label: '', size: w, domino: true, cx: () => (tl.x + br.x) / 2, cy: () => (tl.y + br.y) / 2 };
  world.crates.push(domino);
  return domino;
}

// The wrecking ball: a heavy steel ball on a chain from the crane's jib.
// The player drags it back in build mode; in test mode gravity swings it
// into whatever stands in its arc. The chain never snaps.
export function spawnWreckingBall(world, pivotX, pivotY, ropeLen) {
  const pivot = addNode(world, createNode(pivotX, pivotY, { pinned: true, radius: 7, kind: 'anchor', label: 'Derek Bimo' }));
  const ball = addNode(world, createNode(pivotX, pivotY + ropeLen, {
    mass: 25, radius: 26, kind: 'ball', label: 'BIMO',
  }));
  const chain = addLink(world, createLink(pivot, ball, {
    type: 'rope', material: 'rantai', maxStrain: 99, width: 5,
  }));
  return { pivot, ball, chain, ropeLen };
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
  // The wrecking ball keeps its swing: a heavy ball damped like a joint
  // arrives at the tower too slow to break anything.
  const damp = n.kind === 'ball' ? 0.999 : 0.995;
  const vx = (n.x - n.px) * damp;
  const vy = (n.y - n.py) * damp;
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

// Nodes are solid: two nodes closer than the sum of their radii push each
// other apart. Without this the wrecking ball would pass straight through
// a tower and a falling domino could never touch the next one — the two
// things this game is about. Linked neighbours are far enough apart that
// the pass never fights the constraints.
function collideNodes(world) {
  const nodes = world.nodes;
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      // Two crates never push each other: a falling domino's corner would
      // bounce off the next domino's corner head-on and fall back the way
      // it came. The domino chain is carried by the game instead (see
      // demolition.js); crates still collide with joints and the ball.
      if (a.kind === 'crate' && b.kind === 'crate') continue;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const minD = a.radius + b.radius;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = (minD - d) / d;
      const ax = dx * overlap * (a.invMass / w);
      const ay = dy * overlap * (a.invMass / w);
      const bx = dx * overlap * (b.invMass / w);
      const by = dy * overlap * (b.invMass / w);
      if (!a.pinned) { a.x -= ax; a.y -= ay; }
      if (!b.pinned) { b.x += bx; b.y += by; }
      // A wrecking ball smashes what it hits: when the ball overlaps a
      // joint while swinging fast, the weakest beam on that joint snaps
      // outright. Without this the ball's push spreads through the
      // triangulated lattice and nothing ever breaks — the ball would
      // bounce off a brick tower it should smash through.
      const ballNode = a.kind === 'ball' ? a : b.kind === 'ball' ? b : null;
      if (ballNode) {
        const bvx = ballNode.x - ballNode.px;
        const bvy = ballNode.y - ballNode.py;
        const speed = Math.hypot(bvx, bvy);
        if (speed > 3) {
          // Three weakest beams on the joint go: one hit must open a real
          // hole in the frame, or the triangulated tower just shrugs.
          const other = ballNode === a ? b : a;
          const attached = world.links
            .filter((l) => !l.broken && (l.a === other || l.b === other))
            .sort((p, q) => p.maxStrain - q.maxStrain);
          for (const l of attached.slice(0, 3)) l.broken = true;
          // And the hit takes the ball's momentum: the joint flies on in
          // the ball's direction, dragging its remaining beams past their
          // breaking strain instead of sitting still while they hold.
          if (!other.pinned) {
            other.px -= bvx * 0.4;
            other.py -= bvy * 0.4;
          }
        }
      }
    }
  }
}

function collideNode(world, n) {
  if (n.pinned) return;
  if (n.y > GROUND_Y - n.radius) {
    const impact = n.y - n.py;
    if (impact > 3.5) world.landings.push({ x: n.x, y: GROUND_Y, hard: impact > 7 });
    n.y = GROUND_Y - n.radius;
    n.py = n.y + (n.y - n.py) * -0.25; // small bounce, mostly dead
    // Ground friction: a node resting on the street stops sliding instead
    // of skating on forever — fallen dominoes stay where they fell.
    n.px = n.x - (n.x - n.px) * 0.8;
  }
  if (n.x < n.radius) { n.x = n.radius; }
  if (n.x > WORLD_W - n.radius) { n.x = WORLD_W - n.radius; }
  if (n.y < n.radius) { n.y = n.radius; n.py = n.y; }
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
  // Solid bodies first, so an impact's displacement is already in the
  // joints when the constraints relax — otherwise a wrecking ball bounces
  // off a tower it should smash, its strain never recorded.
  collideNodes(world);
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
  }
  for (const n of world.nodes) {
    if (n.strainFlash > 0) n.strainFlash -= 0.05;
  }
}
