// Génesis de Bitcoin
export const GENESIS_DATE = new Date('2009-01-03T00:00:00Z');
export const GENESIS_MS = GENESIS_DATE.getTime();

// Halvings históricos
export const HALVINGS: { date: string; label: string }[] = [
  { date: '2012-11-28', label: 'Halving 1' },
  { date: '2016-07-09', label: 'Halving 2' },
  { date: '2020-05-11', label: 'Halving 3' },
  { date: '2024-04-20', label: 'Halving 4' },
];

// Picos de burbujas históricas
export const BUBBLE_PEAKS: { date: string; price: number; label: string }[] = [
  { date: '2011-06-08', price: 31.9, label: 'Pico 2011' },
  { date: '2013-11-29', price: 1147, label: 'Pico 2013' },
  { date: '2017-12-17', price: 19783, label: 'Pico 2017' },
  { date: '2021-11-10', price: 69000, label: 'Pico 2021' },
];

// Fondos de bear market
export const BEAR_BOTTOMS: { date: string; price: number; label: string }[] = [
  { date: '2011-11-18', price: 2.01, label: 'Fondo 2011' },
  { date: '2015-01-14', price: 178, label: 'Fondo 2015' },
  { date: '2018-12-15', price: 3236, label: 'Fondo 2018' },
  { date: '2022-11-21', price: 15787, label: 'Fondo 2022' },
];

// Colores del tema
export const COLORS = {
  bg: '#020617',
  surface: '#0f172a',
  border: '#1e293b',
  text: '#f8fafc',
  muted: '#94a3b8',
  orange: '#f97316',
  green: '#22c55e',
  red: '#ef4444',
  blue: '#3b82f6',
  purple: '#a855f7',
  pink: '#ec4899',
  teal: '#14b8a6',
  amber: '#f59e0b',
  indigo: '#6366f1',
  yellow: '#eab308',
};

// Colores de los 8 armónicos FFT
export const HARMONIC_COLORS = [
  COLORS.orange,   // Fundamental (~4 años)
  COLORS.blue,     // Armónico 1
  COLORS.green,    // Armónico 2
  COLORS.purple,   // Armónico 3
  COLORS.pink,     // Armónico 4
  COLORS.teal,     // Armónico 5
  COLORS.amber,    // Armónico 6
  COLORS.indigo,   // Armónico 7
];
