// materials.js — every buildable piece in the yard, with its cost, strength
// and look. Costs are in "bahan" (material credits); each contract hands the
// player a fixed budget, so a bridge of steel costs real choices.

export const MATERIALS = {
  kayu: {
    id: 'kayu', name: 'Kayu Jati', short: 'Kayu Jati', kind: 'beam',
    cost: 10, maxStrain: 0.22, width: 7,
    color: '#b07a3e', dark: '#7d5426', light: '#d9a55f',
    blurb: 'Balok kayu — murah, lentur, patah bila terlalu tegang.',
  },
  baja: {
    id: 'baja', name: 'Baja Galvanis', short: 'Baja', kind: 'beam',
    cost: 25, maxStrain: 0.4, width: 5,
    color: '#8fa3b8', dark: '#5d7186', light: '#c3d2e0',
    blurb: 'Balok baja — dua kali lebih kuat, dua setengah kali lebih mahal.',
  },
  tali: {
    id: 'tali', name: 'Tali Tambang', short: 'Tali Tambang', kind: 'rope',
    cost: 5, maxStrain: 0.24, width: 3,
    color: '#d8c49a', dark: '#a68f5e', light: '#efe0b8',
    blurb: 'Tali — hanya menarik, tidak mendorong. Bagus untuk gantungan.',
  },
  balon: {
    id: 'balon', name: 'Balon Angkat', short: 'Balon', kind: 'attach',
    cost: 30, maxStrain: 0.2, width: 4,
    color: '#d94f3d', dark: '#a02c20', light: '#f2a49a',
    blurb: 'Balon — klik simpul untuk mengangkatnya ke langit.',
  },
  thruster: {
    id: 'thruster', name: 'Pendorong Raka', short: 'Pendorong', kind: 'attach',
    cost: 40, maxStrain: 0.3, width: 5,
    color: '#e8a13a', dark: '#9c6414', light: '#ffd28a',
    blurb: 'Pendorong — klik simpul, arahkan dengan tombol panah, nyalakan saat uji.',
  },
  mesiu: {
    id: 'mesiu', name: 'Tong Mesiu', short: 'Mesiu', kind: 'spawn',
    cost: 25, maxStrain: 0.2, width: 5,
    color: '#e04a2f', dark: '#8f2413', light: '#ff9a7a',
    blurb: 'Tong mesiu — klik di mana saja untuk meletakkannya; sumbu menyala 1,5 detik setelah UJI ditekan, lalu meledak dan memicu tong lain.',
  },
  peti: {
    id: 'peti', name: 'Peti Kargo', kind: 'crate',
    cost: 0, maxStrain: 0.45, width: 5,
    color: '#c89a5a', dark: '#8a6a35', light: '#e8c88f',
    blurb: 'Peti kargo — muatan kontrak, bukan bahan bangunan.',
  },
};

// The toolbar shows these in order; 'hapus' is a separate button beside them.
export const TOOLBAR = [
  { tool: 'kayu', key: '1' },
  { tool: 'baja', key: '2' },
  { tool: 'tali', key: '3' },
  { tool: 'balon', key: '4' },
  { tool: 'thruster', key: '5' },
  { tool: 'mesiu', key: '6' },
];

export const TOOL_NAMES = {
  hapus: { name: 'Hapus', blurb: 'Klik balok atau simpul untuk membongkarnya.' },
};

// Named wind of the yard. The gauge shows its speed in knots and its
// direction; gusts arrive on a slow swell so the player can read them coming.
export function windFor(contractId, t, storm) {
  if (storm) {
    const swell = Math.sin(t * 0.011) * 0.5 + Math.sin(t * 0.0037) * 0.5;
    const gust = Math.max(0, Math.sin(t * 0.05)) ** 2;
    return { speed: 0.10 + swell * 0.05 + gust * 0.12, gust };
  }
  const base = contractId === 'badai' ? 0.06 : 0.02;
  const swell = Math.sin(t * 0.008) * 0.5 + 0.5;
  return { speed: base + swell * 0.03, gust: swell * 0.4 };
}

export function knotsOf(speed) {
  return Math.round(Math.abs(speed) * 220);
}
