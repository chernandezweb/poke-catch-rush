import { CAPTURE_BALLS, CaptureBallItem, getUpgradeCost, WorldBiome, WORLDS } from './catalog';
import { Lang, setLang } from './i18n';

export interface DexEntry {
  caught: number;
  shinyCaught: number;
}

export interface SaveState {
  coins: number;
  bestScore: number;
  bestCombo: number;
  totalCatches: number;
  roundsPlayed: number;
  ballLevel: number;
  timeLevel: number;
  coinLevel: number;
  ownedBalls: string[];
  equippedBall: string;
  unlockedWorlds: string[];
  selectedWorld: string;
  eggProgress: number; // 0..20 catches to hatch a Mystery Egg!
  eggsHatched: number;
  pokedex: Record<string, DexEntry>;
  soundOn: boolean;
  hapticsOn: boolean;
  lang: Lang;
}

const STORAGE_KEY = 'pokecatch_rush_v2';

export const EGG_GOAL = 20;

const DEFAULT_STATE: SaveState = {
  coins: 0,
  bestScore: 0,
  bestCombo: 0,
  totalCatches: 0,
  roundsPlayed: 0,
  ballLevel: 1,
  timeLevel: 1,
  coinLevel: 1,
  ownedBalls: ['classic'],
  equippedBall: 'classic',
  unlockedWorlds: ['meadow'],
  selectedWorld: 'meadow',
  eggProgress: 0,
  eggsHatched: 0,
  pokedex: {},
  soundOn: true,
  hapticsOn: true,
  lang: 'es',
};

export let state: SaveState = loadState();

export function loadState(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setLang(DEFAULT_STATE.lang);
      return structuredClone(DEFAULT_STATE);
    }
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const merged: SaveState = {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      ownedBalls: Array.isArray(parsed.ownedBalls) && parsed.ownedBalls.length > 0
        ? parsed.ownedBalls.filter((id) => id !== 'rainbow')
        : ['classic'],
      equippedBall: parsed.equippedBall === 'rainbow' ? 'classic' : parsed.equippedBall ?? 'classic',
      unlockedWorlds:
        Array.isArray(parsed.unlockedWorlds) && parsed.unlockedWorlds.length > 0
          ? parsed.unlockedWorlds.filter((id) => id !== 'rainbow_castle')
          : ['meadow'],
      selectedWorld: parsed.selectedWorld === 'rainbow_castle' ? 'meadow' : parsed.selectedWorld ?? 'meadow',
      bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore <= 400 ? parsed.bestScore : 0,
      pokedex: parsed.pokedex && typeof parsed.pokedex === 'object' ? parsed.pokedex : {},
    };
    setLang(merged.lang === 'en' ? 'en' : 'es');
    return merged;
  } catch {
    setLang(DEFAULT_STATE.lang);
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveState(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetState(): void {
  const keepLang = state.lang;
  state = structuredClone(DEFAULT_STATE);
  state.lang = keepLang;
  saveState();
}

export function getEquippedBall(): CaptureBallItem {
  return CAPTURE_BALLS.find((b) => b.id === state.equippedBall) ?? CAPTURE_BALLS[0];
}

export function getCurrentWorld(): WorldBiome {
  return WORLDS.find((w) => w.id === state.selectedWorld) ?? WORLDS[0];
}

export function getBallUpgradeCost(): number {
  return getUpgradeCost(80, state.ballLevel);
}

export function getTimeUpgradeCost(): number {
  return getUpgradeCost(95, state.timeLevel);
}

export function getCoinUpgradeCost(): number {
  return getUpgradeCost(110, state.coinLevel);
}

export function getShinyChance(): number {
  const ball = getEquippedBall();
  return Math.min(0.45, 0.04 + (state.ballLevel - 1) * 0.012 + ball.shinyBonus);
}

export function getBossTapDamage(): number {
  const ball = getEquippedBall();
  return 1 + Math.floor((state.ballLevel - 1) / 4) + ball.bossDamageBonus;
}

export function getStayTimeMultiplier(): number {
  return 1 + (state.timeLevel - 1) * 0.06;
}

export function getRoundDurationSeconds(): number {
  return Math.min(70, 40 + (state.timeLevel - 1) * 2);
}

export function getCoinMultiplier(family?: 'pika' | 'bulba' | 'classic' | 'legend'): number {
  const ball = getEquippedBall();
  const world = getCurrentWorld();
  const familyMult = family && ball.familyBonus === family ? 2.0 : 1.0;
  return (1 + (state.coinLevel - 1) * 0.16) * ball.coinBonus * world.coinMult * familyMult;
}

export function recordCatch(speciesId: string, isShiny: boolean): boolean {
  const existing = state.pokedex[speciesId];
  const isNew = !existing || existing.caught === 0;
  if (!existing) {
    state.pokedex[speciesId] = { caught: 1, shinyCaught: isShiny ? 1 : 0 };
  } else {
    existing.caught += 1;
    if (isShiny) existing.shinyCaught += 1;
  }
  state.totalCatches += 1;
  state.eggProgress = Math.min(EGG_GOAL, state.eggProgress + 1);
  return isNew;
}
