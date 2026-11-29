import './styles.css';
import { audio } from './audio';
import { CAPTURE_BALLS, MONSTERS, WORLDS } from './catalog';
import { HudSnapshot, PokeCatchGame, RoundSummary } from './game';
import { getLang, setLang, t, TranslationKey } from './i18n';
import {
  EGG_GOAL,
  getBallUpgradeCost,
  getCoinMultiplier,
  getCoinUpgradeCost,
  getCurrentWorld,
  getRoundDurationSeconds,
  getShinyChance,
  getTimeUpgradeCost,
  recordCatch,
  resetState,
  saveState,
  state,
} from './state';
import { SafariWorld } from './world';
import {
  ChercheEtTrouve,
  COLORING_TEMPLATES,
  ColoringStudio,
  CRAYON_COLORS,
} from './minigames';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const floatLayer = document.getElementById('float-layer') as HTMLDivElement;
const eventBanner = document.getElementById('event-banner') as HTMLDivElement;

const idleHud = document.getElementById('idle-hud') as HTMLElement;
const playHud = document.getElementById('play-hud') as HTMLElement;
const homeOverlay = document.getElementById('home-overlay') as HTMLElement;

const totalCoinsEl = document.getElementById('total-coins') as HTMLElement;
const bestScoreEl = document.getElementById('best-score') as HTMLElement;
const hudTimeEl = document.getElementById('hud-time') as HTMLElement;
const timerPillEl = document.getElementById('timer-pill') as HTMLElement;
const hudScoreEl = document.getElementById('hud-score') as HTMLElement;
const hudRoundCoinsEl = document.getElementById('hud-round-coins') as HTMLElement;
const feverFillEl = document.getElementById('fever-fill') as HTMLElement;
const comboBadgeEl = document.getElementById('combo-badge') as HTMLElement;

const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
const btnWorlds = document.getElementById('btn-worlds') as HTMLButtonElement;
const btnShop = document.getElementById('btn-shop') as HTMLButtonElement;
const btnDex = document.getElementById('btn-dex') as HTMLButtonElement;
const btnSettings = document.getElementById('btn-settings') as HTMLButtonElement;
const currentWorldChip = document.getElementById('current-world-chip') as HTMLElement;
const btnEgg = document.getElementById('btn-egg') as HTMLButtonElement;
const eggBtnText = document.getElementById('egg-btn-text') as HTMLElement;

const worldsModal = document.getElementById('worlds-modal') as HTMLElement;
const worldsList = document.getElementById('worlds-list') as HTMLElement;
const eggModal = document.getElementById('egg-modal') as HTMLElement;
const eggStageEmoji = document.getElementById('egg-stage-emoji') as HTMLElement;
const eggHint = document.getElementById('egg-hint') as HTMLElement;
const eggRewardBox = document.getElementById('egg-reward-box') as HTMLElement;
const eggFlash = document.getElementById('egg-flash') as HTMLElement;
const eggConfetti = document.getElementById('egg-confetti') as HTMLElement;
const btnEggCollect = document.getElementById('btn-egg-collect') as HTMLButtonElement;

const btnColor = document.getElementById('btn-color') as HTMLButtonElement;
const btnFind = document.getElementById('btn-find') as HTMLButtonElement;
const colorModal = document.getElementById('color-modal') as HTMLElement;
const colorTemplatesEl = document.getElementById('color-templates') as HTMLElement;
const crayonPaletteEl = document.getElementById('crayon-palette') as HTMLElement;
const btnBrushSize = document.getElementById('btn-brush-size') as HTMLButtonElement;
const btnColorClear = document.getElementById('btn-color-clear') as HTMLButtonElement;
const btnColorDone = document.getElementById('btn-color-done') as HTMLButtonElement;
const findModal = document.getElementById('find-modal') as HTMLElement;
const findPromptEl = document.getElementById('find-prompt') as HTMLElement;
const findBoardEl = document.getElementById('find-board') as HTMLElement;

const upgBallBtn = document.getElementById('upg-ball') as HTMLButtonElement;
const upgTimeBtn = document.getElementById('upg-time') as HTMLButtonElement;
const upgCoinsBtn = document.getElementById('upg-coins') as HTMLButtonElement;

const resultsModal = document.getElementById('results-modal') as HTMLElement;
const resRecordBadge = document.getElementById('res-record-badge') as HTMLElement;
const resScoreEl = document.getElementById('res-score') as HTMLElement;
const resCaughtEl = document.getElementById('res-caught') as HTMLElement;
const resComboEl = document.getElementById('res-combo') as HTMLElement;
const resEscapedEl = document.getElementById('res-escaped') as HTMLElement;
const resCoinsEl = document.getElementById('res-coins') as HTMLElement;
const reelPointer = document.getElementById('reel-pointer') as HTMLElement;
const btnStopReel = document.getElementById('btn-stop-reel') as HTMLButtonElement;
const btnHome = document.getElementById('btn-home') as HTMLButtonElement;
const btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;

const shopModal = document.getElementById('shop-modal') as HTMLElement;
const shopList = document.getElementById('shop-list') as HTMLElement;
const dexModal = document.getElementById('dex-modal') as HTMLElement;
const dexGrid = document.getElementById('dex-grid') as HTMLElement;
const dexProgress = document.getElementById('dex-progress') as HTMLElement;
const settingsModal = document.getElementById('settings-modal') as HTMLElement;

const toggleSoundBtn = document.getElementById('toggle-sound') as HTMLButtonElement;
const toggleHapticsBtn = document.getElementById('toggle-haptics') as HTMLButtonElement;
const langEsBtn = document.getElementById('lang-es') as HTMLButtonElement;
const langEnBtn = document.getElementById('lang-en') as HTMLButtonElement;
const btnInstallPwa = document.getElementById('btn-install-pwa') as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;

let bannerTimer = 0;
let reelRaf = 0;
let reelPhase = 0;
let reelClaimed = false;
let currentRoundCoins = 0;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}
let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;

function formatNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.floor(n).toLocaleString();
}

function applyTranslations(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n as TranslationKey | undefined;
    if (key) el.textContent = t(key);
  });
  refreshHomeUI();
  refreshSettingsUI();
}

function showFloatText(
  x: number,
  y: number,
  text: string,
  variant: 'coin' | 'shiny' | 'boss' | 'escape' | 'new'
): void {
  const el = document.createElement('div');
  el.className = `float-text float-${variant}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  floatLayer.appendChild(el);
  window.setTimeout(() => el.remove(), 860);
}

function showBanner(text: string, variant: 'fever' | 'boss'): void {
  eventBanner.textContent = text;
  eventBanner.className = `banner-${variant}`;
  eventBanner.classList.remove('hidden');
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    eventBanner.classList.add('hidden');
  }, 2100);
}

function refreshHomeUI(): void {
  totalCoinsEl.textContent = formatNum(state.coins);
  bestScoreEl.textContent = formatNum(state.bestScore);

  const lvlPrefix = getLang() === 'es' ? 'Nv' : 'Lv';
  const ballCost = getBallUpgradeCost();
  const timeCost = getTimeUpgradeCost();
  const coinCost = getCoinUpgradeCost();

  (document.getElementById('upg-ball-lvl') as HTMLElement).textContent = `${lvlPrefix} ${state.ballLevel}`;
  (document.getElementById('upg-ball-stat') as HTMLElement).textContent = `${Math.round(getShinyChance() * 100)}% Shiny`;
  (document.getElementById('upg-ball-cost') as HTMLElement).textContent = formatNum(ballCost);
  upgBallBtn.classList.toggle('cant-afford', state.coins < ballCost);

  (document.getElementById('upg-time-lvl') as HTMLElement).textContent = `${lvlPrefix} ${state.timeLevel}`;
  (document.getElementById('upg-time-stat') as HTMLElement).textContent = `${getRoundDurationSeconds()}${t('secondsSuffix')}`;
  (document.getElementById('upg-time-cost') as HTMLElement).textContent = formatNum(timeCost);
  upgTimeBtn.classList.toggle('cant-afford', state.coins < timeCost);

  const world = getCurrentWorld();
  const wName = getLang() === 'es' ? world.nameEs : world.nameEn;
  currentWorldChip.textContent = `${world.emoji} ${wName} • x${world.coinMult}`;

  const eggReady = state.eggProgress >= EGG_GOAL;
  btnEgg.classList.toggle('ready', eggReady);
  eggBtnText.textContent = eggReady ? t('eggReadyBtn').replace('🥚 ', '') : `${state.eggProgress} / ${EGG_GOAL}`;

  (document.getElementById('upg-coins-lvl') as HTMLElement).textContent = `${lvlPrefix} ${state.coinLevel}`;
  (document.getElementById('upg-coins-stat') as HTMLElement).textContent = `x${getCoinMultiplier().toFixed(1)}`;
  (document.getElementById('upg-coins-cost') as HTMLElement).textContent = formatNum(coinCost);
  upgCoinsBtn.classList.toggle('cant-afford', state.coins < coinCost);
}

function updateHud(hud: HudSnapshot): void {
  const isPlaying = hud.phase === 'PLAYING';
  idleHud.classList.toggle('hidden', isPlaying);
  homeOverlay.classList.toggle('hidden', hud.phase !== 'IDLE');
  playHud.classList.toggle('hidden', !isPlaying);

  if (isPlaying) {
    const secs = Math.ceil(hud.timeLeft);
    hudTimeEl.textContent = `${secs}s`;
    timerPillEl.classList.toggle('low-time', secs <= 10);
    hudScoreEl.textContent = formatNum(hud.score);
    hudRoundCoinsEl.textContent = formatNum(hud.roundCoins);
    feverFillEl.style.width = `${Math.round(hud.feverProgress * 100)}%`;

    if (hud.combo >= 2) {
      comboBadgeEl.classList.remove('hidden');
      comboBadgeEl.textContent = hud.feverActive ? `⚡x2` : `x${hud.combo}`;
    } else {
      comboBadgeEl.classList.add('hidden');
    }
  } else {
    refreshHomeUI();
  }
}

function startReelAnimation(): void {
  cancelAnimationFrame(reelRaf);
  reelPhase = 0;
  reelClaimed = false;
  btnStopReel.disabled = false;
  btnStopReel.textContent = t('multiReelBtn');

  let prev = performance.now();
  const tick = (now: number) => {
    if (reelClaimed) return;
    const dt = (now - prev) / 1000;
    prev = now;
    reelPhase += dt * 3.1;
    const pct = (Math.sin(reelPhase) * 0.5 + 0.5) * 92 + 4;
    reelPointer.style.left = `${pct}%`;
    reelRaf = requestAnimationFrame(tick);
  };
  reelRaf = requestAnimationFrame(tick);
}

function stopReelAndClaim(): void {
  if (reelClaimed) return;
  reelClaimed = true;
  cancelAnimationFrame(reelRaf);

  const pct = (Math.sin(reelPhase) * 0.5 + 0.5) * 100;
  let mult = 1.2;
  if (pct >= 40 && pct <= 60) mult = 3.0;
  else if (pct >= 20 && pct <= 80) mult = 1.5;

  const extra = Math.max(1, Math.round(currentRoundCoins * (mult - 1)));
  state.coins += extra;
  saveState();

  resCoinsEl.textContent = formatNum(currentRoundCoins + extra);
  btnStopReel.disabled = true;
  btnStopReel.textContent = `x${mult} ${t('claimedMultiplier')} (+${formatNum(extra)} 🪙)`;
  audio.playCoin();
  refreshHomeUI();
}

function showResults(summary: RoundSummary): void {
  currentRoundCoins = summary.coinsEarned;
  resRecordBadge.classList.toggle('hidden', !summary.isNewRecord);
  resScoreEl.textContent = formatNum(summary.score);
  resCaughtEl.textContent = String(summary.caughtCount);
  resComboEl.textContent = String(summary.maxCombo);
  resEscapedEl.textContent = String(summary.escapedCount);
  resCoinsEl.textContent = formatNum(summary.coinsEarned);

  resultsModal.classList.remove('hidden');
  if (summary.coinsEarned > 0) {
    (document.getElementById('reel-section') as HTMLElement).classList.remove('hidden');
    startReelAnimation();
  } else {
    (document.getElementById('reel-section') as HTMLElement).classList.add('hidden');
  }
}

function renderShop(): void {
  shopList.innerHTML = '';
  const lang = getLang();
  for (const ball of CAPTURE_BALLS) {
    const owned = state.ownedBalls.includes(ball.id);
    const equipped = state.equippedBall === ball.id;
    const canAfford = state.coins >= ball.cost;

    const card = document.createElement('div');
    card.className = `shop-item ${equipped ? 'equipped' : ''}`;

    const topHex = `#${ball.topColor.toString(16).padStart(6, '0')}`;
    const bandHex = `#${ball.bandColor.toString(16).padStart(6, '0')}`;
    const botHex = `#${ball.bottomColor.toString(16).padStart(6, '0')}`;

    card.innerHTML = `
      <div class="ball-swatch" style="background: linear-gradient(180deg, ${topHex} 45%, ${bandHex} 45%, ${bandHex} 55%, ${botHex} 55%);"></div>
      <div class="shop-info">
        <div class="shop-name">${lang === 'es' ? ball.nameEs : ball.nameEn}</div>
        <div class="shop-desc">${lang === 'es' ? ball.descEs : ball.descEn}</div>
      </div>
    `;

    const btn = document.createElement('button');
    btn.className = 'shop-cta';
    if (equipped) {
      btn.textContent = t('equipped');
      btn.style.background = '#22c55e';
      btn.style.color = '#0f172a';
      btn.disabled = true;
    } else if (owned) {
      btn.textContent = t('equip');
      btn.style.background = '#3b82f6';
      btn.onclick = () => {
        state.equippedBall = ball.id;
        saveState();
        audio.playUpgrade();
        renderShop();
        refreshHomeUI();
      };
    } else {
      btn.textContent = `🪙 ${formatNum(ball.cost)}`;
      btn.style.background = canAfford ? '#f59e0b' : '#475569';
      btn.style.color = canAfford ? '#0f172a' : '#cbd5e1';
      btn.disabled = !canAfford;
      btn.onclick = () => {
        if (state.coins < ball.cost) return;
        state.coins -= ball.cost;
        state.ownedBalls.push(ball.id);
        state.equippedBall = ball.id;
        saveState();
        audio.playUpgrade();
        renderShop();
        refreshHomeUI();
      };
    }

    card.appendChild(btn);
    shopList.appendChild(card);
  }
}

function renderWorlds(): void {
  worldsList.innerHTML = '';
  const lang = getLang();
  for (const w of WORLDS) {
    const unlocked = state.unlockedWorlds.includes(w.id);
    const active = state.selectedWorld === w.id;
    const canAfford = state.coins >= w.unlockCost;

    const card = document.createElement('div');
    card.className = `shop-item ${active ? 'equipped' : ''}`;
    card.innerHTML = `
      <div class="ball-swatch" style="display:flex;align-items:center;justify-content:center;font-size:1.55rem;background:${w.grassMid};">${w.emoji}</div>
      <div class="shop-info">
        <div class="shop-name">${lang === 'es' ? w.nameEs : w.nameEn}</div>
        <div class="shop-desc">${t('worldBonus')} x${w.coinMult}</div>
      </div>
    `;

    const btn = document.createElement('button');
    btn.className = 'shop-cta';
    if (active) {
      btn.textContent = t('playingHere');
      btn.style.background = '#22c55e';
      btn.style.color = '#0f172a';
      btn.disabled = true;
    } else if (unlocked) {
      btn.textContent = t('travelBtn');
      btn.style.background = '#3b82f6';
      btn.onclick = () => {
        state.selectedWorld = w.id;
        saveState();
        audio.playUpgrade();
        game.refreshBiomeShowcase();
        renderWorlds();
        refreshHomeUI();
      };
    } else {
      btn.textContent = `🪙 ${formatNum(w.unlockCost)}`;
      btn.style.background = canAfford ? '#f59e0b' : '#475569';
      btn.style.color = canAfford ? '#0f172a' : '#cbd5e1';
      btn.disabled = !canAfford;
      btn.onclick = () => {
        if (state.coins < w.unlockCost) return;
        state.coins -= w.unlockCost;
        state.unlockedWorlds.push(w.id);
        state.selectedWorld = w.id;
        saveState();
        audio.playBossCatch();
        game.refreshBiomeShowcase();
        renderWorlds();
        refreshHomeUI();
      };
    }

    card.appendChild(btn);
    worldsList.appendChild(card);
  }
}

function spawnEggConfetti(count = 22): void {
  const icons = ['⭐', '✨', '🎉', '💛', '⚡', '🌿', '🔥', '💧'];
  eggConfetti.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const span = document.createElement('span');
    span.className = 'confetti-piece';
    span.textContent = icons[i % icons.length];
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 75 + Math.random() * 95;
    span.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
    span.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist)}px`);
    span.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 360)}deg`);
    eggConfetti.appendChild(span);
  }
}

let eggTaps = 0;
function openEggModal(): void {
  if (state.eggProgress < EGG_GOAL) return;
  eggTaps = 0;
  eggStageEmoji.textContent = '🥚';
  eggStageEmoji.className = 'big-egg';
  eggConfetti.innerHTML = '';
  eggFlash.classList.remove('boom');
  eggHint.textContent = t('eggTapHint');
  eggHint.classList.remove('hidden');
  eggRewardBox.classList.add('hidden');
  btnEggCollect.classList.add('hidden');
  eggModal.classList.remove('hidden');
}

function handleEggTap(): void {
  if (eggTaps >= 3) return;
  eggTaps += 1;
  eggStageEmoji.classList.remove('wobble', 'hatched-pop');
  void eggStageEmoji.offsetWidth;
  eggStageEmoji.classList.add('wobble');

  if (eggTaps < 3) {
    audio.playBossHit();
    spawnEggConfetti(8);
    eggHint.textContent = `${t('eggTapMore')} (${3 - eggTaps})`;
    if (eggTaps === 2) eggStageEmoji.textContent = '🐣';
    return;
  }

  // Hatched! White flash + huge confetti explosion + bouncing Pokémon reveal!
  const world = getCurrentWorld();
  const pool = MONSTERS.filter((m) => !m.isBoss && (m.worldId === world.id || m.family === 'pika' || m.family === 'bulba'));
  const prizeMonster = pool[Math.floor(Math.random() * pool.length)] ?? MONSTERS[0];
  const isShiny = Math.random() < Math.max(0.2, getShinyChance() * 2);
  const coinReward = Math.round(160 * getCoinMultiplier(prizeMonster.family));

  state.coins += coinReward;
  state.eggProgress = 0;
  state.eggsHatched += 1;
  recordCatch(prizeMonster.id, isShiny);
  state.eggProgress = 0;
  saveState();

  audio.playBossCatch();
  eggFlash.classList.remove('boom');
  void eggFlash.offsetWidth;
  eggFlash.classList.add('boom');
  spawnEggConfetti(26);

  eggStageEmoji.textContent = prizeMonster.emoji;
  eggStageEmoji.classList.remove('wobble');
  void eggStageEmoji.offsetWidth;
  eggStageEmoji.classList.add('hatched-pop');

  eggHint.textContent = t('eggAwesome');
  eggRewardBox.innerHTML = `
    <div>${isShiny ? '✨ SHINY ' : ''}${prizeMonster.name}</div>
    <div style="margin-top:4px">+${formatNum(coinReward)} 🪙</div>
  `;
  eggRewardBox.classList.remove('hidden');
  btnEggCollect.classList.remove('hidden');
  refreshHomeUI();
}

function renderDex(): void {
  dexGrid.innerHTML = '';
  let discoveredCount = 0;

  for (const m of MONSTERS) {
    const entry = state.pokedex[m.id];
    const found = Boolean(entry && entry.caught > 0);
    if (found) discoveredCount++;

    const count = entry?.caught ?? 0;
    const medal = count >= 75 ? '💎' : count >= 35 ? '🥇' : count >= 15 ? '🥈' : count >= 5 ? '🥉' : '';

    const rarityKey = (
      m.rarity === 'legendary'
        ? 'rarityLegendary'
        : m.rarity === 'epic'
        ? 'rarityEpic'
        : m.rarity === 'rare'
        ? 'rarityRare'
        : 'rarityCommon'
    ) as TranslationKey;

    const card = document.createElement('div');
    card.className = `dex-card ${found ? 'discovered' : ''} ${entry?.shinyCaught ? 'shiny-found' : ''}`;
    card.innerHTML = `
      <div class="dex-emoji">${found ? m.emoji : '❓'}</div>
      <div class="dex-name">${found ? `${m.name} ${medal}` : '???'}</div>
      <div class="dex-meta">${t(rarityKey)}${found ? ` • ×${count}` : ''}</div>
      ${entry?.shinyCaught ? `<div class="dex-meta" style="color:#fde047">✨ Shiny ×${entry.shinyCaught}</div>` : ''}
    `;
    dexGrid.appendChild(card);
  }

  dexProgress.textContent = `${t('discovered')}: ${discoveredCount} / ${MONSTERS.length}`;
}

function refreshSettingsUI(): void {
  toggleSoundBtn.textContent = state.soundOn ? 'ON' : 'OFF';
  toggleSoundBtn.classList.toggle('on', state.soundOn);
  toggleHapticsBtn.textContent = state.hapticsOn ? 'ON' : 'OFF';
  toggleHapticsBtn.classList.toggle('on', state.hapticsOn);
  langEsBtn.classList.toggle('active', state.lang === 'es');
  langEnBtn.classList.toggle('active', state.lang === 'en');
}

let activeSpecialDone: ((success: boolean) => void) | null = null;

function speciesToColorTemplate(speciesId: string): 'pikachu' | 'bulbasaur' | 'charmander' | 'squirtle' | 'greninja' | 'pokeball' {
  if (speciesId === 'leafaur' || speciesId === 'bloomaur' || speciesId === 'gigavaur') return 'bulbasaur';
  if (speciesId === 'pyrofin' || speciesId === 'blazewing') return 'charmander';
  if (speciesId === 'aquashell' || speciesId === 'cryoshell') return 'squirtle';
  if (speciesId === 'greninja' || speciesId === 'ashgreninja') return 'greninja';
  return 'pikachu';
}

// Initialize 3D World & Game
const world = new SafariWorld(canvas);
const game = new PokeCatchGame(world, {
  onHudUpdate: updateHud,
  onFloatText: showFloatText,
  onBanner: showBanner,
  onSpecialChallenge: (mode, species, onDone) => {
    activeSpecialDone = onDone;
    if (mode === 'color') {
      const tpl = speciesToColorTemplate(species.id);
      coloringStudio.setTemplate(tpl);
      btnColorDone.textContent = '🔴 ¡ATRAPAR!';
      colorModal.classList.remove('hidden');
    } else {
      findGame.startQuickCatchChallenge(() => {
        findModal.classList.add('hidden');
        const cb = activeSpecialDone;
        activeSpecialDone = null;
        if (cb) cb(true);
      });
      findModal.classList.remove('hidden');
    }
  },
  onRoundEnd: showResults,
});

window.addEventListener('resize', () => world.resize());

// True multi-touch support so two players (uncle + Nathaniel!) can throw balls simultaneously!
let hasTouchEvents = false;
canvas.addEventListener(
  'touchstart',
  (e) => {
    hasTouchEvents = true;
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      game.handleTap(touch.clientX, touch.clientY);
    }
  },
  { passive: false }
);

canvas.addEventListener('pointerdown', (e) => {
  if (hasTouchEvents && e.pointerType === 'touch') return;
  e.preventDefault();
  game.handleTap(e.clientX, e.clientY);
});

btnPlay.addEventListener('click', () => {
  resultsModal.classList.add('hidden');
  game.startRound();
});

btnPlayAgain.addEventListener('click', () => {
  cancelAnimationFrame(reelRaf);
  resultsModal.classList.add('hidden');
  game.startRound();
});

btnHome.addEventListener('click', () => {
  cancelAnimationFrame(reelRaf);
  resultsModal.classList.add('hidden');
  game.returnToIdle();
});

btnStopReel.addEventListener('click', stopReelAndClaim);

// Upgrades
upgBallBtn.addEventListener('click', () => {
  const cost = getBallUpgradeCost();
  if (state.coins < cost) return;
  state.coins -= cost;
  state.ballLevel += 1;
  saveState();
  audio.playUpgrade();
  refreshHomeUI();
});

upgTimeBtn.addEventListener('click', () => {
  const cost = getTimeUpgradeCost();
  if (state.coins < cost) return;
  state.coins -= cost;
  state.timeLevel += 1;
  saveState();
  audio.playUpgrade();
  refreshHomeUI();
});

upgCoinsBtn.addEventListener('click', () => {
  const cost = getCoinUpgradeCost();
  if (state.coins < cost) return;
  state.coins -= cost;
  state.coinLevel += 1;
  saveState();
  audio.playUpgrade();
  refreshHomeUI();
});

// Modals
btnWorlds.addEventListener('click', () => {
  renderWorlds();
  worldsModal.classList.remove('hidden');
});

btnEgg.addEventListener('click', openEggModal);
eggStageEmoji.addEventListener('click', handleEggTap);
btnEggCollect.addEventListener('click', () => {
  eggModal.classList.add('hidden');
});

// Coloring Studio
const paintCanvas = document.getElementById('paint-canvas') as HTMLCanvasElement;
const lineCanvas = document.getElementById('line-canvas') as HTMLCanvasElement;
const coloringStudio = new ColoringStudio(paintCanvas, lineCanvas);
let isBigBrush = true;

function initColoringUI(): void {
  colorTemplatesEl.innerHTML = '';
  COLORING_TEMPLATES.forEach((tpl, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tpl-tab ${idx === 0 ? 'active' : ''}`;
    b.textContent = `${tpl.emoji} ${tpl.label}`;
    b.onclick = () => {
      colorTemplatesEl.querySelectorAll('.tpl-tab').forEach((el) => el.classList.remove('active'));
      b.classList.add('active');
      coloringStudio.setTemplate(tpl.id);
      audio.playUpgrade();
    };
    colorTemplatesEl.appendChild(b);
  });

  crayonPaletteEl.innerHTML = '';
  CRAYON_COLORS.forEach((hex, idx) => {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = `crayon-btn ${idx === 0 ? 'active' : ''}`;
    c.style.background = hex;
    c.onclick = () => {
      crayonPaletteEl.querySelectorAll('.crayon-btn').forEach((el) => el.classList.remove('active'));
      c.classList.add('active');
      coloringStudio.setColor(hex);
      audio.playCoin();
    };
    crayonPaletteEl.appendChild(c);
  });
}
initColoringUI();

btnBrushSize.addEventListener('click', () => {
  isBigBrush = !isBigBrush;
  coloringStudio.setBrushSize(isBigBrush ? 26 : 12);
  btnBrushSize.textContent = isBigBrush ? '🖌️ Grande' : '🖌️ Fino';
});

btnColorClear.addEventListener('click', () => {
  coloringStudio.clearPaint();
  audio.playEscape();
});

btnColorDone.addEventListener('click', () => {
  if (activeSpecialDone) {
    const cb = activeSpecialDone;
    activeSpecialDone = null;
    btnColorDone.textContent = '🎉 ¡Listo!';
    colorModal.classList.add('hidden');
    audio.playBossCatch();
    cb(true);
    return;
  }
  const bonus = Math.round(45 * getCoinMultiplier());
  state.coins += bonus;
  saveState();
  audio.playBossCatch();
  showBanner(`🎨 ¡QUÉ BONITO! +${formatNum(bonus)} 🪙`, 'fever');
  refreshHomeUI();
  colorModal.classList.add('hidden');
});

btnColor.addEventListener('click', () => {
  audio.unlock();
  activeSpecialDone = null;
  btnColorDone.textContent = '🎉 ¡Listo!';
  colorModal.classList.remove('hidden');
});

// Cherche et Trouve
const findGame = new ChercheEtTrouve(findBoardEl, findPromptEl, (baseCoins) => {
  const bonus = Math.round(baseCoins * getCoinMultiplier());
  state.coins += bonus;
  saveState();
  showBanner(`⭐ ¡LOS ENCONTRASTE! +${formatNum(bonus)} 🪙`, 'fever');
  refreshHomeUI();
});

btnFind.addEventListener('click', () => {
  audio.unlock();
  findGame.startNewPuzzle();
  findModal.classList.remove('hidden');
});

btnShop.addEventListener('click', () => {
  renderShop();
  shopModal.classList.remove('hidden');
});

btnDex.addEventListener('click', () => {
  renderDex();
  dexModal.classList.remove('hidden');
});

btnSettings.addEventListener('click', () => {
  refreshSettingsUI();
  settingsModal.classList.remove('hidden');
});

document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.close;
    if (id) document.getElementById(id)?.classList.add('hidden');
    if ((id === 'color-modal' || id === 'find-modal') && activeSpecialDone) {
      const cb = activeSpecialDone;
      activeSpecialDone = null;
      btnColorDone.textContent = '🎉 ¡Listo!';
      cb(false);
    }
  });
});

toggleSoundBtn.addEventListener('click', () => {
  state.soundOn = !state.soundOn;
  if (!state.soundOn) {
    audio.stopMusic();
  } else {
    audio.startMusic();
  }
  saveState();
  refreshSettingsUI();
});

toggleHapticsBtn.addEventListener('click', () => {
  state.hapticsOn = !state.hapticsOn;
  saveState();
  refreshSettingsUI();
});

langEsBtn.addEventListener('click', () => {
  state.lang = 'es';
  setLang('es');
  saveState();
  applyTranslations();
});

langEnBtn.addEventListener('click', () => {
  state.lang = 'en';
  setLang('en');
  saveState();
  applyTranslations();
});

btnReset.addEventListener('click', () => {
  if (window.confirm(t('resetConfirm'))) {
    resetState();
    applyTranslations();
    settingsModal.classList.add('hidden');
  }
});

// PWA install prompt + Service Worker
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e as BeforeInstallPromptEvent;
  btnInstallPwa.classList.remove('hidden');
});

btnInstallPwa.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  await deferredInstallPrompt.prompt();
  deferredInstallPrompt = null;
  btnInstallPwa.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  });
}

applyTranslations();
