// input.js — mouse, touch and keyboard. It only translates raw events into
// game actions; every rule about what a click builds lives in main.js.

export function toWorld(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((clientX - r.left) / r.width) * 1280,
    y: ((clientY - r.top) / r.height) * 720,
  };
}

export function bindInput(canvas, game) {
  let drawing = false;

  function pos(e) {
    const t = e.touches ? e.touches[0] : e;
    return toWorld(canvas, t.clientX, t.clientY);
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.focus();
    const p = pos(e);
    game.onPointerDown(p.x, p.y, e.button);
    drawing = true;
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pos(e);
    game.onPointerMove(p.x, p.y, drawing);
  });

  canvas.addEventListener('pointerup', (e) => {
    const p = pos(e);
    game.onPointerUp(p.x, p.y);
    drawing = false;
  });

  canvas.addEventListener('pointerleave', () => {
    game.onPointerMove(-100, -100, false);
    drawing = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '7') game.setTool(['kayu', 'baja', 'tali', 'balon', 'thruster', 'mesiu', 'hapus'][Number(k) - 1]);
    else if (k === ' ') { e.preventDefault(); game.toggleTest(); }
    else if (k === 'r') game.resetLevel();
    else if (k === 'm') game.toggleMute();
    else if (k === 'escape') game.toTitle();
    else if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
      game.nudgeThruster(k);
    }
  });
}
