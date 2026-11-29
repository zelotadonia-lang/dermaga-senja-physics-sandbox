// levels.js — the three contracts of Dermaga Senja, plus free play.
// Each contract hands the player a named job, a budget in bahan, and a
// pass/fail rule the game can check while the test runs. The yard itself —
// two piers, the water gap between them, the crane on the left — is the same
// in every contract; what changes is the job.

import { addLink, addNode, createLink, createNode, spawnBarrel, spawnCrate, waterAt } from './physics.js';

export const OPERATOR = 'Mandor Raka';

function anchor(world, x, y, label) {
  return addNode(world, createNode(x, y, { pinned: true, radius: 7, kind: 'anchor', label }));
}

function pierBolts(world, x, ys, prefix) {
  return ys.map((y, i) => anchor(world, x, y, `${prefix}${i + 1}`));
}

// A small starter scaffold so the player never faces a blank yard: two
// short beams hanging from the left pier, there to be extended or torn down.
function starterScaffold(world, bolts) {
  const n1 = addNode(world, createNode(bolts[0].x + 46, bolts[0].y + 30, { mass: 1 }));
  addLink(world, createLink(bolts[0], n1, { type: 'beam', material: 'kayu', maxStrain: 0.22, width: 7 }));
}

export const CONTRACTS = [
  {
    id: 'runtuh',
    num: 1,
    name: 'Runtuhkan Menara Suar',
    mechanic: 'Tong Mesiu + Reaksi Berantai',
    budget: 200,
    timeLimit: 30,
    briefing: 'Menara Lampu Suar di dermaga kanan sudah goyah dan condong ke laut. Dua tong mesiu sudah terpasang di kakinya, dan sebaris domino menunggu di samping. Tambah tong mesiumu sendiri, tekan UJI — sumbu menyala 1,5 detik, lalu ledakan berantai merobohkan menara. Jatuhkan Lampu Suar ke laut atau ke tanah dalam 30 detik.',
    goal: 'Jatuhkan Lampu Suar dalam 30 detik',
    setup(world) {
      const rightBolts = pierBolts(world, 810, [540, 580], 'Baut Kanan ');
      const baseL = anchor(world, 900, 618, 'Baut Suar 1');
      const baseR = anchor(world, 1000, 618, 'Baut Suar 2');
      // A tall rickety tower, five storeys, each leaning a little further
      // toward the water — one good shove at the base brings it down.
      // It stands on its own: steel feet, X-braced cells, rope diagonals.
      // Without a blast it holds; with one, the base goes and it topples.
      const pts = [];
      const levels = [[918, 560], [978, 560], [914, 500], [974, 500], [910, 440], [970, 440], [906, 380], [966, 380]];
      for (const [x, y] of levels) pts.push(addNode(world, createNode(x, y, { mass: 1 })));
      const beacon = addNode(world, createNode(930, 330, { mass: 1.4, radius: 8, kind: 'beacon', label: 'Lampu Suar' }));
      // Nodes: 0 baseL, 1 baseR, 2..9 the eight storey joints, 10 the beacon.
      // Triples are [i, j, material]: steel feet, wood frame, rope X-braces.
      const joints = [
        [0, 2, 'baja'], [1, 3, 'baja'], [2, 3, 'baja'],
        [2, 4, 'kayu'], [3, 5, 'kayu'], [4, 5, 'kayu'], [2, 5, 'tali'], [3, 4, 'tali'],
        [4, 6, 'kayu'], [5, 7, 'kayu'], [6, 7, 'kayu'], [4, 7, 'tali'], [5, 6, 'tali'],
        [6, 8, 'kayu'], [7, 9, 'kayu'], [8, 9, 'kayu'], [6, 9, 'tali'], [7, 8, 'tali'],
        [8, 10, 'kayu'], [9, 10, 'kayu'],
      ];
      const nodes = [baseL, baseR, ...pts, beacon];
      const matProps = {
        kayu: { type: 'beam', maxStrain: 0.22, width: 7 },
        baja: { type: 'beam', maxStrain: 0.4, width: 5 },
        tali: { type: 'rope', maxStrain: 0.24, width: 3 },
      };
      for (const [i, j, mat] of joints) {
        const p = matProps[mat];
        addLink(world, createLink(nodes[i], nodes[j], { type: p.type, material: mat, maxStrain: p.maxStrain, width: p.width }));
      }
      // Two powder kegs already leaning on the tower's feet, and a row of
      // domino crates waiting beside them for the blast to reach.
      const keg1 = spawnBarrel(world, 1012, 604);
      const keg2 = spawnBarrel(world, 1044, 604);
      const dominoes = [];
      for (let i = 0; i < 4; i++) {
        dominoes.push(spawnCrate(world, 1080 + i * 34, 606, 18, ''));
      }
      // Guy ropes triangulate the tower to both piers: without them the
      // tall frame topples on its own in two seconds, and the kegs would
      // be pointless. The ropes' middles stand next to the kegs, so the
      // blast snaps them along with the tower's feet — then nothing holds
      // the tower up, and it goes over.
      const farBolt = anchor(world, 1180, 618, 'Baut Dermaga');
      addLink(world, createLink(pts[0], rightBolts[1], { type: 'rope', material: 'tali', maxStrain: 0.24, width: 3 }));
      addLink(world, createLink(pts[1], farBolt, { type: 'rope', material: 'tali', maxStrain: 0.24, width: 3 }));
      return { beacon, baseL, baseR, rightBolts, keg1, keg2, dominoes, topY: 330 };
    },
    check(world, s, testTime) {
      const top = s.beacon.y;
      const inWater = waterAt(s.beacon.x) && top > 648;
      if (top > 560 || inWater) return { status: 'pass', reason: 'Lampu Suar jatuh! Menara Suar runtuh ke laut.' };
      if (testTime >= 30) return { status: 'fail', reason: 'Waktu habis — menara masih berdiri. Tambah tong mesiu di kakinya.' };
      return null;
    },
  },
  {
    id: 'jembatan',
    num: 2,
    name: 'Jembatan untuk Sari',
    mechanic: 'Sistem Tali-Balok',
    budget: 220,
    timeLimit: 60,
    briefing: 'Peti Sari tergantung di kait derek di atas celah air. Bangun jembatan atau jaring penahan di bawahnya — begitu tombol UJI ditekan, kait lepas dan peti itu jatuh ke tanganmu. Tahan Sari di atas air selama 5 detik.',
    goal: 'Tahan peti Sari di atas air selama 5 detik',
    setup(world) {
      const leftBolts = pierBolts(world, 470, [540, 580], 'Baut Kiri ');
      const rightBolts = pierBolts(world, 810, [540, 580], 'Baut Kanan ');
      starterScaffold(world, leftBolts);
      // Sari hangs from the dock crane's hook over the water gap; the rope
      // snaps one second into the test and the crate drops onto the bridge.
      const crate = spawnCrate(world, 560, 520, 44, 'SARI');
      const hook = addNode(world, createNode(560, 252, { pinned: true, radius: 4, kind: 'anchor', label: 'Kait Derek' }));
      const support = addLink(world, createLink(hook, crate.corners[1], { type: 'rope', material: 'tali', maxStrain: 0.24, width: 3 }));
      return { crate, platform: hook, support, leftBolts, rightBolts, held: 0 };
    },
    check(world, s, testTime) {
      const c = s.crate;
      const lowest = Math.max(...c.corners.map((n) => n.y));
      const inWater = c.corners.some((n) => waterAt(n.x) && n.y > 648);
      if (inWater || lowest > 700) return { status: 'fail', reason: 'Sari jatuh ke laut. Jembatanmu tidak menahannya.' };
      if (testTime > 1 && s.support && !s.support.broken) {
        s.support.broken = true;
        world.links = world.links.filter((l) => l !== s.support);
        world.breaks.push({ x: s.platform.x, y: s.platform.y });
      }
      const aboveWater = c.corners.every((n) => n.y < 640);
      // The crate sways gently on the truss, so "still" is judged by the
      // centre's step-to-step drift, not by every corner's jitter.
      const cx = c.cx();
      const cy = c.cy();
      const drift = s.pcx === undefined ? 99 : Math.abs(cx - s.pcx) + Math.abs(cy - s.pcy);
      s.pcx = cx;
      s.pcy = cy;
      const slow = drift < 2.0;
      if (testTime > 1.2 && aboveWater && slow) {
        s.held += 1 / 60;
        if (s.held >= 5) return { status: 'pass', reason: 'Sari aman di atas jembatanmu selama 5 detik.' };
      } else {
        s.held = Math.max(0, s.held - 1 / 60);
      }
      if (testTime > 60) return { status: 'fail', reason: 'Waktu habis — Sari belum juga aman.' };
      return null;
    },
  },
  {
    id: 'luncur',
    num: 3,
    name: 'Luncurkan Kapsul Nusa',
    mechanic: 'Sistem Tali-Balok + Pendorong Raka',
    budget: 300,
    timeLimit: 25,
    briefing: 'Kapsul Nusa harus mendarat di lingkaran kuning di atas tongkang seberang. Bangun landasan, pasang Pendorong Raka di simpulnya, lalu tekan UJI — pendorong menyala sendiri setelah satu detik. Angin Senja akan mendorong Nusa ke kanan.',
    goal: 'Daratkan kapsul Nusa di dalam lingkaran kuning',
    target: { x: 1150, y: 596, r: 44 },
    setup(world) {
      const leftBolts = pierBolts(world, 470, [540, 580], 'Baut Kiri ');
      const cradle = addNode(world, createNode(300, 600, { pinned: true, radius: 6, kind: 'anchor', label: 'Landasan' }));
      const capsule = spawnCrate(world, 300, 556, 36, 'NUSA');
      // The cradle holds Nusa still until the test starts.
      const hold = addLink(world, createLink(cradle, capsule.corners[3], { type: 'beam', material: 'baja', maxStrain: 0.4, width: 4 }));
      return { capsule, cradle, hold, leftBolts, fired: false };
    },
    check(world, s, testTime) {
      const cap = s.capsule;
      if (testTime > 1 && !s.fired) {
        s.fired = true;
        for (const n of world.nodes) {
          if (n.thruster) n.thruster.on = true;
        }
        if (s.hold) {
          s.hold.broken = true;
          world.links = world.links.filter((l) => l !== s.hold);
        }
      }
      const cx = cap.cx();
      const cy = cap.cy();
      const inWater = cap.corners.some((n) => waterAt(n.x) && n.y > 648);
      if (inWater || Math.max(...cap.corners.map((n) => n.y)) > 700) {
        return { status: 'fail', reason: 'Nusa jatuh ke laut sebelum sampai ke tongkang.' };
      }
      const tgt = this.target;
      const dx = cx - tgt.x;
      const dy = cy - tgt.y;
      const drift = s.pcx === undefined ? 99 : Math.abs(cx - s.pcx) + Math.abs(cy - s.pcy);
      s.pcx = cx;
      s.pcy = cy;
      const slow = drift < 2.0;
      if (Math.hypot(dx, dy) < tgt.r && slow) {
        return { status: 'pass', reason: 'Nusa mendarat di tengah lingkaran. Tongkang menerima kapsulnya.' };
      }
      if (testTime > 25) return { status: 'fail', reason: 'Waktu habis — Nusa tidak sampai ke lingkaran.' };
      return null;
    },
  },
  {
    id: 'badai',
    num: 4,
    name: 'Badai Senja',
    mechanic: 'Sistem Tali-Balok + Balon Angkat',
    budget: 260,
    timeLimit: 30,
    briefing: 'Lampu Suar di ujung dermaga kanan berdiri di atas menara kayu yang sudah goyah. Angin Senja berubah menjadi badai selama 30 detik. Perkuat menara dengan baja, tali, dan balon sebelum menekan UJI — bila puncak menara jatuh, suar padam.',
    goal: 'Jaga puncak menara tetap berdiri selama 30 detik badai',
    setup(world) {
      const rightBolts = pierBolts(world, 810, [540, 580], 'Baut Kanan ');
      const baseL = anchor(world, 900, 618, 'Baut Suar 1');
      const baseR = anchor(world, 1000, 618, 'Baut Suar 2');
      // A wobbly wooden tower: three storeys, the beacon on top.
      const pts = [];
      const levels = [[920, 560], [980, 560], [925, 500], [975, 500], [930, 440], [970, 440]];
      for (const [x, y] of levels) pts.push(addNode(world, createNode(x, y, { mass: 1 })));
      const beacon = addNode(world, createNode(950, 396, { mass: 1.4, radius: 8, kind: 'beacon', label: 'Lampu Suar' }));
      // Nodes: 0 baseL, 1 baseR, 2..7 the six storey joints, 8 the beacon.
      const pairs = [[0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5], [4, 6], [5, 7], [6, 7], [6, 8], [7, 8]];
      const nodes = [baseL, baseR, ...pts, beacon];
      for (const [i, j] of pairs) {
        addLink(world, createLink(nodes[i], nodes[j], { type: 'beam', material: 'kayu', maxStrain: 0.22, width: 7 }));
      }
      // One diagonal rope the player may keep or replace.
      addLink(world, createLink(baseL, pts[3], { type: 'rope', material: 'tali', maxStrain: 0.24, width: 3 }));
      return { beacon, baseL, baseR, rightBolts, topY: 396 };
    },
    check(world, s, testTime) {
      const top = s.beacon.y;
      if (top > 560) return { status: 'fail', reason: 'Menara roboh — Lampu Suar padam di tengah badai.' };
      if (testTime >= 30) return { status: 'pass', reason: 'Menara bertahan 30 detik. Lampu Suar tetap menyala.' };
      return null;
    },
  },
];

export const FREEPLAY = {
  id: 'bebas',
  num: 0,
  name: 'Dermaga Bebas',
  mechanic: 'Sistem Tali-Balok',
  budget: 999,
  timeLimit: 0,
  briefing: 'Tidak ada kontrak, tidak ada tenggat. Bangun apa saja di Dermaga Senja — jembatan, menara, katapel — letakkan tong mesiu dan lihat apa yang bertahan, lalu tekan UJI dan lihat apa yang runtuh.',
  goal: 'Bangun sesukamu, jatuhkan sesukamu, lalu uji',
  setup(world) {
    const leftBolts = pierBolts(world, 470, [540, 580], 'Baut Kiri ');
    const rightBolts = pierBolts(world, 810, [540, 580], 'Baut Kanan ');
    starterScaffold(world, leftBolts);
    // Two kegs and a domino row, already waiting — the yard invites
    // breaking something the moment the player arrives.
    spawnBarrel(world, 1012, 604);
    spawnBarrel(world, 1044, 604);
    for (let i = 0; i < 3; i++) spawnCrate(world, 1080 + i * 34, 606, 18, '');
    return { leftBolts, rightBolts };
  },
  check() { return null; },
};
