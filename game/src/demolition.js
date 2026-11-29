// demolition.js — the three demolition jobs of Runtuh Raya, plus free play.
// Every job hands the player one wrecking ball, a budget in bahan, and a
// destruction target the game can measure live: the share of the target
// structure that has come down. The yard itself — one street, one crane,
// one ball — is the same in every job; what changes is what must fall.

import {
  addLink, addNode, createLink, createNode, spawnBarrel,
  spawnDomino, spawnWreckingBall,
} from './physics.js';
import { destructionPct, markTargets } from './wreckingball.js';

export const OPERATOR = 'Mandor Bimo';
export const BALL_PIVOT = { x: 470, y: 130 };
export const BALL_ROPE = 460;

// A lattice of joints: rows of nodes joined by horizontals, verticals and
// rope diagonals. Steel feet at the base, brick above — strong enough to
// stand on its own, weak enough that one good hit brings it down.
function lattice(world, x0, yBase, cols, rows, colStep, rowStep) {
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push(addNode(world, createNode(x0 + c * colStep, yBase - r * rowStep, { mass: 1 })));
    }
    grid.push(row);
  }
  const matProps = {
    baja: { type: 'beam', maxStrain: 0.4, width: 5 },
    bata: { type: 'beam', maxStrain: 0.1, width: 12 },
    tali: { type: 'rope', maxStrain: 0.24, width: 3 },
  };
  const link = (a, b, mat) => {
    const p = matProps[mat];
    addLink(world, createLink(a, b, { type: p.type, material: mat, maxStrain: p.maxStrain, width: p.width }));
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) link(grid[r][c], grid[r][c + 1], r === 0 ? 'baja' : 'bata');
      if (r + 1 < rows) link(grid[r][c], grid[r + 1][c], r === 0 ? 'baja' : 'bata');
      if (c + 1 < cols && r + 1 < rows) link(grid[r][c], grid[r + 1][c + 1], 'tali');
      if (c + 1 < cols && r + 1 < rows) link(grid[r][c + 1], grid[r + 1][c], 'tali');
    }
  }
  // Legs: every bottom-row joint stands on its own pinned ground anchor.
  // Legs only under the end columns let the middle sag and the whole row
  // swing like a pendulum — the tower then loses a storey on its own.
  const feet = [];
  for (let c = 0; c < cols; c++) {
    const foot = addNode(world, createNode(x0 + c * colStep, 618, { pinned: true, radius: 7, kind: 'anchor', label: '' }));
    link(foot, grid[0][c], 'baja');
    feet.push(foot);
  }
  // Triangulate the base: one steel diagonal per ground cell, alternating
  // direction, so the legs cannot buckle sideways like stilts.
  for (let c = 0; c < cols - 1; c++) {
    if (c % 2 === 0) link(feet[c], grid[0][c + 1], 'baja');
    else link(feet[c + 1], grid[0][c], 'baja');
  }
  return { grid, nodes: grid.flat(), feet };
}

// A roof peak: one joint above the top row, tied to its two centre joints.
// A free crate cannot crown a lattice — its corners pass straight through
// the beams — so the crown is a joint, drawn as a terracotta diamond.
function peak(world, x, yTop, leftNode, rightNode) {
  const p = addNode(world, createNode(x, yTop, { mass: 1.4, radius: 8, kind: 'crown', label: '' }));
  addLink(world, createLink(leftNode, p, { type: 'beam', material: 'bata', maxStrain: 0.1, width: 12 }));
  addLink(world, createLink(rightNode, p, { type: 'beam', material: 'bata', maxStrain: 0.1, width: 12 }));
  return p;
}

function rigBall(world) {
  return spawnWreckingBall(world, BALL_PIVOT.x, BALL_PIVOT.y, BALL_ROPE);
}

export const CONTRACTS = [
  {
    id: 'menara',
    num: 1,
    name: 'Runtuhkan Menara Bata',
    mechanic: 'Bola Besi Bimo + Tong Mesiu',
    budget: 200,
    timeLimit: 45,
    targetPct: 80,
    briefing: 'Tarik Bola Besi Bimo ke kiri, tambah tong mesiu di kaki menara, tekan UJI. Hancurkan 80% Menara Bata dalam 45 detik.',
    goal: 'Hancurkan 80% Menara Bata',
    setup(world) {
      const ball = rigBall(world);
      const tower = lattice(world, 560, 560, 4, 5, 90, 70);
      const crown = peak(world, 695, 220, tower.grid[4][1], tower.grid[4][2]);
      const keg1 = spawnBarrel(world, 588, 604);
      const keg2 = spawnBarrel(world, 812, 604);
      markTargets(world, [...tower.nodes, crown]);
      return { ball, tower, crown, keg1, keg2, topY: 220 };
    },
    check(world, s, testTime) {
      const pct = destructionPct(world);
      if (pct >= 80) return { status: 'pass', reason: `Menara Bata runtuh — hancur ${Math.round(pct)}%.` };
      if (testTime >= 45) return { status: 'fail', reason: `Waktu habis — baru hancur ${Math.round(pct)}%. Tarik bola lebih jauh, tambah mesiu di kakinya.` };
      return null;
    },
  },
  {
    id: 'domino',
    num: 2,
    name: 'Domino Raya',
    mechanic: 'Domino + Tong Mesiu Berantai',
    budget: 180,
    timeLimit: 40,
    targetPct: 70,
    briefing: 'Sepuluh domino sudah berbaris menuju tong mesiu. Tekan UJI — Mandor Bimo mendorong domino pertama, rantai jatuh berantai, mesiu meledak, menara kecil di ujung ikut runtuh. Hancurkan 70%.',
    goal: 'Hancurkan 70% lewat rantai domino',
    setup(world) {
      const ball = rigBall(world);
      const dominoes = [];
      for (let i = 0; i < 10; i++) {
        dominoes.push(spawnDomino(world, 560 + i * 36, 600));
      }
      const keg = spawnBarrel(world, 1000, 604);
      const keg2 = spawnBarrel(world, 1090, 604);
      const tower = lattice(world, 950, 560, 3, 3, 80, 70);
      const crown = peak(world, 1030, 360, tower.grid[2][0], tower.grid[2][2]);
      markTargets(world, [...tower.nodes, crown]);
      return { ball, dominoes, keg, keg2, tower, crown, pushed: false };
    },
    check(world, s, testTime) {
      if (testTime > 0.2 && !s.pushed) {
        // Mandor Bimo shoves the first domino: its top goes right, and the
        // row carries the push to the keg at the end. The shove is hard —
        // a weak one bounces off the ground clamp and the domino falls back
        // the way it came.
        s.pushed = true;
        for (const n of s.dominoes[0].corners.slice(0, 2)) n.px -= 8;
      }
      // The chain: this engine has no node-to-link collision, so a falling
      // domino cannot touch the next one by itself — the game carries the
      // push. Once a domino has toppled past 45 degrees, the next one gets
      // Bimo's shove, and the wave runs down the row.
      for (let i = 0; i < s.dominoes.length - 1; i++) {
        const next = s.dominoes[i + 1];
        if (next.pushed) continue;
        const d = s.dominoes[i];
        const dx = d.corners[2].x - d.corners[0].x;
        const dy = d.corners[2].y - d.corners[0].y;
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (ang < 45) {
          next.pushed = true;
          for (const n of next.corners.slice(0, 2)) n.px -= 8;
        }
      }
      const pct = destructionPct(world);
      if (pct >= 70) return { status: 'pass', reason: `Rantai domino sampai ke ujung — hancur ${Math.round(pct)}%.` };
      if (testTime >= 40) return { status: 'fail', reason: `Waktu habis — baru hancur ${Math.round(pct)}%. Tambah domino atau mesiu di tengah barisan.` };
      return null;
    },
  },
  {
    id: 'benteng',
    num: 3,
    name: 'Benteng Terakhir',
    mechanic: 'Bola Besi Bimo + Baja',
    budget: 220,
    timeLimit: 60,
    targetPct: 80,
    briefing: 'Benteng Terakhir berdiri berkaki baja: dua menara dan tembok di antaranya. Bola saja tidak cukup — pasang mesiu di celah tembok, ayunkan bola ke menara kiri, hancurkan 80% dalam 60 detik.',
    goal: 'Hancurkan 80% Benteng Terakhir',
    setup(world) {
      const ball = rigBall(world);
      const left = lattice(world, 660, 560, 2, 5, 80, 70);
      const wall = lattice(world, 820, 560, 3, 3, 70, 70);
      const right = lattice(world, 1030, 560, 2, 5, 80, 70);
      const crownL = peak(world, 700, 220, left.grid[4][0], left.grid[4][1]);
      const crownR = peak(world, 1070, 220, right.grid[4][0], right.grid[4][1]);
      const keg1 = spawnBarrel(world, 850, 604);
      const keg2 = spawnBarrel(world, 1000, 604);
      markTargets(world, [...left.nodes, ...wall.nodes, ...right.nodes, crownL, crownR]);
      return { ball, left, wall, right, crownL, crownR, keg1, keg2 };
    },
    check(world, s, testTime) {
      const pct = destructionPct(world);
      if (pct >= 80) return { status: 'pass', reason: `Benteng Terakhir runtuh — hancur ${Math.round(pct)}%.` };
      if (testTime >= 60) return { status: 'fail', reason: `Waktu habis — baru hancur ${Math.round(pct)}%. Mesiu di celah tembok, bola ke menara kiri.` };
      return null;
    },
  },
];

export const FREEPLAY = {
  id: 'bebas',
  num: 0,
  name: 'Lapangan Runtuh',
  mechanic: 'Bola Besi Bimo + Bebas',
  budget: 999,
  timeLimit: 0,
  targetPct: 0,
  briefing: 'Tidak ada pekerjaan, tidak ada tenggat. Bangun menaramu sendiri, pasang domino dan mesiu, tarik bolanya — lalu tekan UJI dan lihat apa yang runtuh.',
  goal: 'Bangun sesukamu, runtuhkan sesukamu',
  setup(world) {
    const ball = rigBall(world);
    const tower = lattice(world, 620, 560, 3, 4, 90, 70);
    const crown = peak(world, 710, 290, tower.grid[3][0], tower.grid[3][2]);
    spawnBarrel(world, 1020, 604);
    spawnBarrel(world, 1052, 604);
    const row = [];
    for (let i = 0; i < 6; i++) row.push(spawnDomino(world, 1060 + i * 40, 600));
    markTargets(world, [...tower.nodes, crown]);
    return { ball, tower, crown, dominoes: row };
  },
  check() { return null; },
};
