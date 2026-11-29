// wreckingball.js — the wrecking ball and the destruction meter.
// A demolition job is won by how much of its target structure comes down,
// so every job registers its target nodes here at setup and the game reads
// the fallen share live, every frame of the test.

import { GROUND_Y } from './physics.js';

export function markTargets(world, nodes) {
  world.targets = nodes.map((n) => ({ n, x0: n.x, y0: n.y }));
  return world.targets;
}

// A target node counts as down when it has dropped a storey, been thrown
// sideways, or lies on the street. Returns 0..100.
export function destructionPct(world) {
  const targets = world.targets ?? [];
  if (targets.length === 0) return 0;
  let down = 0;
  for (const t of targets) {
    const n = t.n;
    if (n.y - t.y0 > 90 || Math.abs(n.x - t.x0) > 140 || n.y > GROUND_Y - 30) down++;
  }
  return (down / targets.length) * 100;
}

export function targetsDown(world) {
  const targets = world.targets ?? [];
  let down = 0;
  for (const t of targets) {
    const n = t.n;
    if (n.y - t.y0 > 90 || Math.abs(n.x - t.x0) > 140 || n.y > GROUND_Y - 30) down++;
  }
  return { down, total: targets.length };
}
