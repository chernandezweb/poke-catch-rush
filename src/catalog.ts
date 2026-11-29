export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type BodyShape =
  | 'mouse'
  | 'lizard'
  | 'turtle'
  | 'dino'
  | 'cat'
  | 'ghost'
  | 'fox'
  | 'golem'
  | 'phoenix'
  | 'dragon';

export interface MonsterSpecies {
  id: string;
  name: string;
  emoji: string;
  element: string;
  rarity: Rarity;
  shape: BodyShape;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  baseCoins: number;
  basePoints: number;
  baseLifetime: number; // seconds before escaping
  scale: number;
  isBoss?: boolean;
  bossHp?: number;
}

export const MONSTERS: MonsterSpecies[] = [
  {
    id: 'voltchu',
    name: 'Voltchu',
    emoji: '⚡',
    element: 'Electric',
    rarity: 'common',
    shape: 'mouse',
    primaryColor: 0xfacc15,
    secondaryColor: 0xef4444,
    accentColor: 0x1e293b,
    baseCoins: 12,
    basePoints: 100,
    baseLifetime: 2.8,
    scale: 1.0,
  },
  {
    id: 'pyrofin',
    name: 'Pyrofin',
    emoji: '🔥',
    element: 'Fire',
    rarity: 'common',
    shape: 'lizard',
    primaryColor: 0xf97316,
    secondaryColor: 0xfef08a,
    accentColor: 0xef4444,
    baseCoins: 14,
    basePoints: 110,
    baseLifetime: 2.7,
    scale: 1.02,
  },
  {
    id: 'aquashell',
    name: 'Aquashell',
    emoji: '💧',
    element: 'Water',
    rarity: 'common',
    shape: 'turtle',
    primaryColor: 0x38bdf8,
    secondaryColor: 0x92400e,
    accentColor: 0xfef3c7,
    baseCoins: 13,
    basePoints: 105,
    baseLifetime: 3.0,
    scale: 1.02,
  },
  {
    id: 'leafaur',
    name: 'Leafaur',
    emoji: '🌿',
    element: 'Grass',
    rarity: 'common',
    shape: 'dino',
    primaryColor: 0x22c55e,
    secondaryColor: 0x15803d,
    accentColor: 0xf43f5e,
    baseCoins: 13,
    basePoints: 105,
    baseLifetime: 3.0,
    scale: 1.04,
  },
  {
    id: 'mystimew',
    name: 'Mystimew',
    emoji: '🔮',
    element: 'Psychic',
    rarity: 'rare',
    shape: 'cat',
    primaryColor: 0xf472b6,
    secondaryColor: 0xfbcfe8,
    accentColor: 0x38bdf8,
    baseCoins: 24,
    basePoints: 180,
    baseLifetime: 2.25,
    scale: 0.96,
  },
  {
    id: 'shadowisp',
    name: 'Shadowisp',
    emoji: '👻',
    element: 'Ghost',
    rarity: 'rare',
    shape: 'ghost',
    primaryColor: 0x7c3aed,
    secondaryColor: 0xc084fc,
    accentColor: 0xfef08a,
    baseCoins: 26,
    basePoints: 190,
    baseLifetime: 2.15,
    scale: 1.02,
  },
  {
    id: 'glacix',
    name: 'Glacix',
    emoji: '❄️',
    element: 'Ice',
    rarity: 'epic',
    shape: 'fox',
    primaryColor: 0x67e8f9,
    secondaryColor: 0xe0f2fe,
    accentColor: 0x2563eb,
    baseCoins: 38,
    basePoints: 260,
    baseLifetime: 1.95,
    scale: 1.06,
  },
  {
    id: 'terrak',
    name: 'Terrak',
    emoji: '🪨',
    element: 'Rock',
    rarity: 'epic',
    shape: 'golem',
    primaryColor: 0xa8a29e,
    secondaryColor: 0x57534e,
    accentColor: 0xf59e0b,
    baseCoins: 42,
    basePoints: 280,
    baseLifetime: 2.3,
    scale: 1.15,
  },
  {
    id: 'solarion',
    name: 'Solarion',
    emoji: '☀️',
    element: 'Solar',
    rarity: 'legendary',
    shape: 'phoenix',
    primaryColor: 0xf59e0b,
    secondaryColor: 0xef4444,
    accentColor: 0xfef08a,
    baseCoins: 140,
    basePoints: 800,
    baseLifetime: 4.4,
    scale: 1.55,
    isBoss: true,
    bossHp: 4,
  },
  {
    id: 'thundragon',
    name: 'Thundragon',
    emoji: '🐉',
    element: 'Storm',
    rarity: 'legendary',
    shape: 'dragon',
    primaryColor: 0x3b82f6,
    secondaryColor: 0xfacc15,
    accentColor: 0x38bdf8,
    baseCoins: 180,
    basePoints: 1000,
    baseLifetime: 4.6,
    scale: 1.62,
    isBoss: true,
    bossHp: 5,
  },
];

export interface CaptureBallItem {
  id: string;
  nameEs: string;
  nameEn: string;
  descEs: string;
  descEn: string;
  cost: number;
  topColor: number;
  bottomColor: number;
  bandColor: number;
  buttonColor: number;
  coinBonus: number; // multiplier e.g. 1.0, 1.25, 1.6, 2.2
  shinyBonus: number; // extra shiny chance
  bossDamageBonus: number; // extra boss tap damage
}

export const CAPTURE_BALLS: CaptureBallItem[] = [
  {
    id: 'classic',
    nameEs: 'Bola Roja',
    nameEn: 'Red Ball',
    descEs: 'Clásica y rápida',
    descEn: 'Classic & fast',
    cost: 0,
    topColor: 0xef4444,
    bottomColor: 0xf8fafc,
    bandColor: 0x0f172a,
    buttonColor: 0xf8fafc,
    coinBonus: 1.0,
    shinyBonus: 0,
    bossDamageBonus: 0,
  },
  {
    id: 'super',
    nameEs: 'Súper Bola',
    nameEn: 'Super Ball',
    descEs: '+25% monedas • +3% Shiny',
    descEn: '+25% coins • +3% Shiny',
    cost: 450,
    topColor: 0x2563eb,
    bottomColor: 0xf8fafc,
    bandColor: 0x0f172a,
    buttonColor: 0xef4444,
    coinBonus: 1.25,
    shinyBonus: 0.03,
    bossDamageBonus: 0,
  },
  {
    id: 'ultra',
    nameEs: 'Ultra Dorada',
    nameEn: 'Ultra Gold',
    descEs: '+60% monedas • +1 golpe Jefe',
    descEn: '+60% coins • +1 Boss hit',
    cost: 1800,
    topColor: 0x1e293b,
    bottomColor: 0xf8fafc,
    bandColor: 0xfacc15,
    buttonColor: 0xfacc15,
    coinBonus: 1.6,
    shinyBonus: 0.06,
    bossDamageBonus: 1,
  },
  {
    id: 'master',
    nameEs: 'Bola Maestra',
    nameEn: 'Master Ball',
    descEs: 'x2.2 monedas • +12% Shiny • +2 golpe Jefe',
    descEn: 'x2.2 coins • +12% Shiny • +2 Boss hit',
    cost: 5500,
    topColor: 0x9333ea,
    bottomColor: 0xf8fafc,
    bandColor: 0xf43f5e,
    buttonColor: 0xfacc15,
    coinBonus: 2.2,
    shinyBonus: 0.12,
    bossDamageBonus: 2,
  },
];

export function getUpgradeCost(base: number, level: number): number {
  return Math.floor(base * Math.pow(1.42, level - 1));
}
