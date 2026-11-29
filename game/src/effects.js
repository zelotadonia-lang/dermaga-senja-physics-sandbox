// effects.js — dust, spray, sparks and rain. Every effect is a short-lived
// particle drawn by render.js; nothing here touches the physics world.

export function createEffects() {
  return { list: [], rain: 0 };
}

export function burst(fx, x, y, kind, count, spread = 2.2) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.5 + Math.random()) * spread;
    fx.list.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - (kind === 'splash' ? 2.4 : 0.4),
      life: 1,
      decay: 0.02 + Math.random() * 0.03,
      size: 1.5 + Math.random() * 2.5,
      kind,
    });
  }
}

export function flame(fx, x, y, angle) {
  fx.list.push({
    x, y,
    vx: Math.cos(angle) * 3 + (Math.random() - 0.5),
    vy: Math.sin(angle) * 3 + (Math.random() - 0.5),
    life: 1, decay: 0.09, size: 2 + Math.random() * 2.5, kind: 'flame',
  });
}

export function rainDrop(fx, x, y) {
  fx.list.push({ x, y, vx: -1.2, vy: 7, life: 1, decay: 0.05, size: 1.4, kind: 'rain' });
}

export function stepEffects(fx) {
  for (const p of fx.list) {
    p.x += p.vx;
    p.y += p.vy;
    if (p.kind === 'dust') { p.vy -= 0.01; p.vx *= 0.98; }
    if (p.kind === 'splash') { p.vy += 0.12; }
    if (p.kind === 'flame') { p.vx *= 0.94; p.vy *= 0.94; }
    p.life -= p.decay;
  }
  fx.list = fx.list.filter((p) => p.life > 0 && p.y < 730);
  if (fx.list.length > 420) fx.list.splice(0, fx.list.length - 420);
}
