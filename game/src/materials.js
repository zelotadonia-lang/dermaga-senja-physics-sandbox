// materials.js — every buildable piece in the yard, with its cost, strength
// and look. Costs are in "bahan" (material credits); each demolition job
// hands the player a fixed budget, so a wall of steel costs real choices.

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
  bata: {
    id: 'bata', name: 'Balok Bata', short: 'Balok Bata', kind: 'beam',
    cost: 12, maxStrain: 0.1, width: 12,
    color: '#c65a3a', dark: '#8f3a20', light: '#e08a5f',
    blurb: 'Balok bata — tebal dan berat, tapi rapuh: sekali retak, runtuh berantai.',
  },
  mesiu: {
    id: 'mesiu', name: 'Tong Mesiu', short: 'Mesiu', kind: 'spawn',
    cost: 25, maxStrain: 0.2, width: 5,
    color: '#e04a2f', dark: '#8f2413', light: '#ff9a7a',
    blurb: 'Tong mesiu — klik di mana saja untuk meletakkannya; sumbu menyala 1,5 detik setelah UJI ditekan, lalu meledak dan memicu tong lain.',
  },
  domino: {
    id: 'domino', name: 'Domino', short: 'Domino', kind: 'spawn',
    cost: 8, maxStrain: 99, width: 4,
    color: '#2f8f6b', dark: '#1d5c44', light: '#7fc4a8',
    blurb: 'Domino — klik untuk meletakkan keping; satu dorongan merambat ke seluruh barisan.',
  },
  peti: {
    id: 'peti', name: 'Peti Bata', kind: 'crate',
    cost: 0, maxStrain: 0.45, width: 5,
    color: '#c89a5a', dark: '#8a6a35', light: '#e8c88f',
    blurb: 'Peti bata — mahkota menara, bukan bahan bangunan.',
  },
};

// The toolbar shows these in order; 'hapus' is a separate button beside them.
export const TOOLBAR = [
  { tool: 'kayu', key: '1' },
  { tool: 'baja', key: '2' },
  { tool: 'tali', key: '3' },
  { tool: 'bata', key: '4' },
  { tool: 'mesiu', key: '5' },
  { tool: 'domino', key: '6' },
];

export const TOOL_NAMES = {
  hapus: { name: 'Hapus', blurb: 'Klik balok atau simpul untuk membongkarnya.' },
};

// A light evening breeze over the yard — enough to sway a rope, never
// enough to decide a demolition.
export function windFor(contractId, t) {
  const swell = Math.sin(t * 0.008) * 0.5 + 0.5;
  return { speed: 0.015 + swell * 0.02, gust: swell * 0.3 };
}

export function knotsOf(speed) {
  return Math.round(Math.abs(speed) * 220);
}
