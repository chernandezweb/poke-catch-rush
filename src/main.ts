import './styles.css';
import { audio } from './audio';
import { CAPTURE_BALLS, MONSTERS } from './catalog';
import { HudSnapshot, PokeCatchGame, RoundSummary } from './game';
import { getLang, setLang, t, TranslationKey } from './i18n';
import {
  getBallUpgradeCost,
  getCoinMultiplier,
  getCoinUpgradeCost,
  getRoundDurationSeconds,
  getShinyChance,
  getTimeUpgradeCost,
  resetState,
  saveState,
  state,
} from './state';
import { SafariWorld } from './world';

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
const btnShop = document.getElementById('btn-shop') as HTMLButtonElement;
const btnDex = document.getElementById('btn-dex') as HTMLButtonElement;
const btnSettings = document.getElementById('btn-settings') as HTMLButtonElement;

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

function renderDex(): void {
  dexGrid.innerHTML = '';
  let discoveredCount = 0;

  for (const m of MONSTERS) {
    const entry = state.pokedex[m.id];
    const found = Boolean(entry && entry.caught > 0);
    if (found) discoveredCount++;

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
      <div class="dex-name">${found ? m.name : '???'}</div>
      <div class="dex-meta">${t(rarityKey)}${found ? ` • ×${entry!.caught}` : ''}</div>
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

// Initialize 3D World & Game
const world = new SafariWorld(canvas);
const game = new PokeCatchGame(world, {
  onHudUpdate: updateHud,
  onFloatText: showFloatText,
  onBanner: showBanner,
  onRoundEnd: showResults,
});

window.addEventListener('resize', () => world.resize());

// Ultra-responsive pointer tap on canvas (supports multi-finger & instant mobile tap!)
canvas.addEventListener('pointerdown', (e) => {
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
  });
});

toggleSoundBtn.addEventListener('click', () => {
  state.soundOn = !state.soundOn;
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
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

applyTranslations();
