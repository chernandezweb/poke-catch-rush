import { audio } from './audio';
import { MONSTERS, MonsterSpecies } from './catalog';
import { t } from './i18n';
import {
  getBossTapDamage,
  getCoinMultiplier,
  getCurrentWorld,
  getEquippedBall,
  getRoundDurationSeconds,
  getShinyChance,
  getStayTimeMultiplier,
  recordCatch,
  saveState,
  state,
} from './state';
import { ActiveCreature, PowerupType, SafariWorld, SPAWN_SLOTS, SpecialCatchMode } from './world';

export type GamePhase = 'IDLE' | 'PLAYING' | 'RESULTS';

export interface RoundSummary {
  score: number;
  coinsEarned: number;
  caughtCount: number;
  maxCombo: number;
  escapedCount: number;
  isNewRecord: boolean;
  newSpeciesIds: string[];
}

export interface HudSnapshot {
  phase: GamePhase;
  timeLeft: number;
  maxTime: number;
  score: number;
  roundCoins: number;
  combo: number;
  feverActive: boolean;
  feverProgress: number; // 0..1
  feverTimeLeft: number;
  freezeTimeLeft: number;
  magnetTimeLeft: number;
}

export interface GameCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onFloatText: (x: number, y: number, text: string, variant: 'coin' | 'shiny' | 'boss' | 'escape' | 'new') => void;
  onBanner: (text: string, variant: 'fever' | 'boss') => void;
  onSpecialChallenge: (mode: SpecialCatchMode, species: MonsterSpecies, onDone: (success: boolean) => void) => void;
  onRoundEnd: (summary: RoundSummary) => void;
}

export class PokeCatchGame {
  private readonly world: SafariWorld;
  private readonly callbacks: GameCallbacks;

  private phase: GamePhase = 'IDLE';
  private timeLeft = 45;
  private maxTime = 45;
  private score = 0;
  private roundCoins = 0;
  private caughtCount = 0;
  private escapedCount = 0;
  private combo = 0;
  private maxCombo = 0;
  private feverMeter = 0;
  private feverActive = false;
  private feverTimeLeft = 0;
  private spawnCooldown = 0;
  private coinSpawnCooldown = 3.5;
  private powerupSpawnCooldown = 8.5;
  private freezeTimeLeft = 0;
  private magnetTimeLeft = 0;
  private bossSpawnedFirst = false;
  private bossSpawnedSecond = false;
  private specialColorSpawned = false;
  private specialMemorySpawned = false;
  private specialFindSpawned = false;
  private pausedForMiniGame = false;
  private newSpeciesThisRound = new Set<string>();
  private idleShowcaseTimer = 0;

  // Prevent double-counting a single-HP creature while the ball is mid-flight
  private pendingCaptureUids = new Set<number>();

  private rafId = 0;
  private lastTs = 0;

  constructor(world: SafariWorld, callbacks: GameCallbacks) {
    this.world = world;
    this.callbacks = callbacks;
    this.spawnIdleShowcase();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public refreshBiomeShowcase(): void {
    this.world.applyBiome(getCurrentWorld());
    if (this.phase === 'IDLE') {
      this.spawnIdleShowcase();
    }
  }

  private spawnIdleShowcase(): void {
    this.world.clearAllCreatures();
    this.world.setFever(false);
    const biome = getCurrentWorld();
    this.world.applyBiome(biome);
    const pika = MONSTERS.find((m) => m.id === 'voltchu') ?? MONSTERS[0];
    const bulba = MONSTERS.find((m) => m.id === 'leafaur') ?? MONSTERS[1];
    const char = MONSTERS.find((m) => m.id === 'pyrofin') ?? MONSTERS[4];
    const squirtle = MONSTERS.find((m) => m.id === 'aquashell') ?? MONSTERS[5];
    const demoSlots = [0, 2, 3, 5];
    const demoSpecies = [pika, bulba, char, squirtle];
    demoSlots.forEach((slot, i) => {
      this.world.spawnMonster(demoSpecies[i], slot, false, 999);
    });
  }

  public startRound(): void {
    audio.unlock();
    this.world.clearAllCreatures();
    this.world.setFever(false);
    this.pendingCaptureUids.clear();
    this.newSpeciesThisRound.clear();

    this.phase = 'PLAYING';
    this.maxTime = getRoundDurationSeconds();
    this.timeLeft = this.maxTime;
    this.score = 0;
    this.roundCoins = 0;
    this.caughtCount = 0;
    this.escapedCount = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.feverMeter = 0;
    this.feverActive = false;
    this.feverTimeLeft = 0;
    this.spawnCooldown = 0.15;
    this.coinSpawnCooldown = 4.2;
    this.powerupSpawnCooldown = 8.5;
    this.freezeTimeLeft = 0;
    this.magnetTimeLeft = 0;
    this.bossSpawnedFirst = false;
    this.bossSpawnedSecond = false;
    this.specialColorSpawned = false;
    this.specialMemorySpawned = false;
    this.specialFindSpawned = false;
    this.pausedForMiniGame = false;

    audio.setMusicFever(false);
    audio.setMusicDuck(false);
    audio.startMusic();

    // Immediate lively opening: 2 creatures right away
    this.spawnRandomMonster(false);
    this.spawnRandomMonster(false);
    this.emitHud();
  }

  public returnToIdle(): void {
    this.phase = 'IDLE';
    this.feverActive = false;
    this.freezeTimeLeft = 0;
    this.magnetTimeLeft = 0;
    this.world.setFever(false);
    this.spawnIdleShowcase();
    this.emitHud();
  }

  public handleTap(clientX: number, clientY: number): void {
    if (this.phase !== 'PLAYING' || this.pausedForMiniGame) return;
    audio.unlock();
    audio.startMusic();

    const target = this.world.pickCreatureAtClientPoint(clientX, clientY);
    if (!target) return;
    if (this.pendingCaptureUids.has(target.uid)) return;

    const screenPos = this.world.projectToScreen(target.worldPos);
    const startXOffset = ((clientX / Math.max(1, window.innerWidth)) - 0.5) * 6.5;

    if (target.kind === 'coin') {
      this.collectBonusCoin(target);
      this.emitHud();
      return;
    }

    if (target.kind === 'powerup') {
      this.pendingCaptureUids.add(target.uid);
      target.state = 'caught';
      target.stateTimer = 0;
      const pType = target.powerupType ?? 'star';

      if (pType === 'freeze') {
        this.freezeTimeLeft = 5.0;
        audio.playFreeze();
        this.world.spawnCaptureBurst(target.worldPos, 0x38bdf8, 10);
        this.callbacks.onFloatText(screenPos.x, screenPos.y - 24, '❄️ 5s!', 'new');
        this.callbacks.onBanner(t('powerupFreeze'), 'fever');
      } else if (pType === 'magnet') {
        this.magnetTimeLeft = 6.0;
        audio.playPowerup();
        this.world.spawnCaptureBurst(target.worldPos, 0xf59e0b, 10);
        this.callbacks.onFloatText(screenPos.x, screenPos.y - 24, '🧲 x2!', 'coin');
        this.callbacks.onBanner(t('powerupMagnet'), 'fever');
        this.pullActiveCoinsWithMagnet();
      } else {
        this.timeLeft = Math.min(this.maxTime, this.timeLeft + 3.0);
        this.feverActive = true;
        this.feverTimeLeft = 8.0;
        this.feverMeter = 10;
        this.world.setFever(true);
        audio.setMusicFever(true);
        audio.playPowerup();
        audio.playFeverStart();
        this.world.spawnCaptureBurst(target.worldPos, 0xfde047, 12);
        this.callbacks.onFloatText(screenPos.x, screenPos.y - 24, '⭐ +3s!', 'shiny');
        this.callbacks.onBanner(t('powerupStar'), 'fever');
      }

      this.emitHud();
      return;
    }

    const species = target.species!;
    const ballItem = getEquippedBall();
    audio.playThrow();

    // Special Coloring or Cherche-et-Trouve Pokémon!
    if (target.specialMode) {
      const mode = target.specialMode;
      this.pendingCaptureUids.add(target.uid);
      this.pausedForMiniGame = true;
      audio.setMusicDuck(true);
      this.callbacks.onSpecialChallenge(mode, species, (success) => {
        this.pausedForMiniGame = false;
        audio.setMusicDuck(false);
        if (success && target.state !== 'escaping') {
          target.state = 'caught';
          target.stateTimer = 0;
          this.timeLeft = Math.min(this.maxTime, this.timeLeft + 4.0);
          this.resolveMonsterCatch(target, true);
        } else {
          target.state = 'escaping';
          target.stateTimer = 0;
        }
      });
      return;
    }

    // Multi-HP boss tap (tougher! Boss teleports to another spot every 3 hits!)
    if (species.isBoss && target.hp > getBossTapDamage()) {
      const dmg = getBossTapDamage();
      target.hp = Math.max(1, target.hp - dmg);
      target.hitsTaken += 1;
      target.bodyGroup.scale.setScalar(target.baseScale * 1.18);
      const shouldJump = target.hitsTaken % 3 === 0;
      const hitPos = target.worldPos.clone();

      this.world.throwCaptureBall(hitPos, ballItem, () => {
        audio.playBossHit();
        this.world.triggerShake(0.26, 0.14);
        this.world.spawnCaptureBurst(hitPos, 0xfacc15, 2);
        this.callbacks.onFloatText(screenPos.x, screenPos.y - 24, `HP ${target.hp}/${target.maxHp} 💥`, 'boss');
        if (shouldJump && target.state === 'active') {
          const nextSlot = this.pickFreeSlot(false);
          if (nextSlot !== null && nextSlot !== target.slotIndex) {
            this.world.relocateCreature(target, nextSlot);
            this.world.spawnCaptureBurst(target.worldPos, 0x38bdf8, 0);
          }
        }
      }, startXOffset);
      return;
    }

    // Final capture hit!
    this.pendingCaptureUids.add(target.uid);
    target.hp = 0;

    this.world.throwCaptureBall(target.worldPos, ballItem, () => {
      if (target.state === 'escaping') return;
      target.state = 'caught';
      target.stateTimer = 0;
      this.resolveMonsterCatch(target, false);
    }, startXOffset);
  }

  private resolveMonsterCatch(target: ActiveCreature, isSpecialBonus = false): void {
    const species = target.species!;
    const screenPos = this.world.projectToScreen(target.worldPos);

    this.caughtCount += 1;
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    // Fever meter buildup
    if (!this.feverActive) {
      this.feverMeter = Math.min(10, this.feverMeter + 1);
      if (this.feverMeter >= 10) {
        this.feverActive = true;
        this.feverTimeLeft = 8.0;
        this.world.setFever(true);
        audio.setMusicFever(true);
        audio.playFeverStart();
        this.callbacks.onBanner(t('fever'), 'fever');
      }
    }

    const comboMult = this.combo >= 18 ? 2.5 : this.combo >= 10 ? 2.0 : this.combo >= 5 ? 1.5 : 1;
    const feverMult = this.feverActive ? 2 : 1;
    const shinyMult = target.isShiny ? 4 : 1;
    const coinMult = getCoinMultiplier(species.family);

    const specialMult = isSpecialBonus ? 4 : 1;
    const magnetMult = this.magnetTimeLeft > 0 ? 2 : 1;
    const earnedCoins = Math.max(
      1,
      Math.round(species.baseCoins * comboMult * feverMult * shinyMult * specialMult * magnetMult * coinMult)
    );

    this.roundCoins += earnedCoins;
    // Main score = total Pokémon caught in this round!
    this.score = this.caughtCount;

    const isNewDiscovery = recordCatch(species.id, target.isShiny);
    if (isNewDiscovery) {
      this.newSpeciesThisRound.add(species.id);
    }

    if (species.isBoss) {
      this.timeLeft = Math.min(this.maxTime, this.timeLeft + 3.0);
      audio.playBossCatch();
      this.world.triggerShake(0.42, 0.28);
      this.world.spawnCaptureBurst(target.worldPos, 0xfacc15, 12);
      this.callbacks.onFloatText(screenPos.x, screenPos.y - 34, `${t('bossDefeated')} +${earnedCoins} 🪙`, 'boss');
    } else if (target.isShiny) {
      audio.playCatch(this.combo, true);
      this.world.triggerShake(0.28, 0.18);
      this.world.spawnCaptureBurst(target.worldPos, 0xfef08a, 10);
      this.callbacks.onFloatText(screenPos.x, screenPos.y - 30, `${t('shinyTag')} +${earnedCoins} 🪙`, 'shiny');
    } else {
      audio.playCatch(this.combo, false);
      this.world.triggerShake(0.12, 0.08);
      this.world.spawnCaptureBurst(target.worldPos, species.primaryColor, Math.min(8, 3 + Math.floor(comboMult)));
      const label = isNewDiscovery ? `★ ${species.name}! +${earnedCoins} 🪙` : `+${earnedCoins} 🪙`;
      this.callbacks.onFloatText(screenPos.x, screenPos.y - 22, label, isNewDiscovery ? 'new' : 'coin');
    }

    this.emitHud();
  }

  private pickWeightedSpecies(): MonsterSpecies {
    const world = getCurrentWorld();
    const worldPool = MONSTERS.filter((m) => !m.isBoss && m.worldId === world.id);
    // Keep Nathaniel's favorites (Pikachu & Bulbasaur families) showing up regularly in every world!
    const favPool = MONSTERS.filter((m) => !m.isBoss && (m.family === 'pika' || m.family === 'bulba'));

    const pool = Math.random() < 0.78 && worldPool.length > 0 ? worldPool : favPool;
    return pool[Math.floor(Math.random() * pool.length)] ?? MONSTERS[0];
  }

  private pickBossForCurrentWorld(): MonsterSpecies {
    const world = getCurrentWorld();
    const worldBosses = MONSTERS.filter((m) => m.isBoss && m.worldId === world.id);
    if (worldBosses.length > 0) {
      return worldBosses[Math.floor(Math.random() * worldBosses.length)];
    }
    const allBosses = MONSTERS.filter((m) => m.isBoss);
    return allBosses[Math.floor(Math.random() * allBosses.length)];
  }

  private pickFreeSlot(preferCenter = false): number | null {
    const occupied = this.world.getOccupiedSlots();
    if (preferCenter && !occupied.has(4)) return 4;
    const free: number[] = [];
    for (let i = 0; i < SPAWN_SLOTS.length; i++) {
      if (!occupied.has(i)) free.push(i);
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  private spawnRandomMonster(isBoss: boolean, specialMode?: SpecialCatchMode): void {
    const slot = this.pickFreeSlot(isBoss);
    if (slot === null) return;

    const colorPool = MONSTERS.filter((m) =>
      ['voltchu', 'leafaur', 'pyrofin', 'aquashell', 'greninja', 'eevee', 'jigglypuff'].includes(m.id)
    );
    const species = isBoss
      ? this.pickBossForCurrentWorld()
      : specialMode === 'color'
      ? colorPool[Math.floor(Math.random() * colorPool.length)] ?? MONSTERS[0]
      : this.pickWeightedSpecies();

    const world = getCurrentWorld();
    const isShiny = !isBoss && !specialMode && Math.random() < getShinyChance();
    const progress = 1 - this.timeLeft / Math.max(1, this.maxTime);
    const speedFactor = (1 - progress * 0.16) / world.speedMult;
    const baseLife = specialMode ? 4.8 : species.baseLifetime;
    const lifetime = Math.max(1.45, baseLife * speedFactor * getStayTimeMultiplier());

    this.world.spawnMonster(species, slot, isShiny, lifetime, specialMode);
    if (isBoss) {
      this.callbacks.onBanner(`${species.emoji} ${t('bossTag')}`, 'boss');
    } else if (specialMode === 'color') {
      this.callbacks.onBanner(`🎨 ¡POKÉMON PINTOR! ¡TÓCALO!`, 'boss');
    } else if (specialMode === 'memory') {
      this.callbacks.onBanner(`🃏 ¡POKÉMON MEMORIA! ¡TÓCALO!`, 'boss');
    } else if (specialMode === 'find') {
      this.callbacks.onBanner(`🔍 ¡POKÉMON ESCONDIDO! ¡TÓCALO!`, 'fever');
    }
  }

  private collectBonusCoin(target: ActiveCreature): void {
    this.pendingCaptureUids.add(target.uid);
    target.state = 'caught';
    target.stateTimer = 0;
    const magnetMult = this.magnetTimeLeft > 0 ? 2 : 1;
    const bonus = Math.round(25 * getCoinMultiplier() * (this.feverActive ? 2 : 1) * magnetMult);
    this.roundCoins += bonus;
    audio.playCoin();
    this.world.spawnCaptureBurst(target.worldPos, 0xfacc15, 6);
    const screenPos = this.world.projectToScreen(target.worldPos);
    this.callbacks.onFloatText(screenPos.x, screenPos.y - 20, `+${bonus} 🪙`, 'coin');
  }

  private pullActiveCoinsWithMagnet(): void {
    const active = this.world.getActiveCreatures();
    for (const c of active) {
      if (c.kind === 'coin' && c.state === 'active' && !this.pendingCaptureUids.has(c.uid)) {
        this.collectBonusCoin(c);
      }
    }
  }

  private spawnBonusCoin(): void {
    const slot = this.pickFreeSlot(false);
    if (slot === null) return;
    this.world.spawnBonusCoin(slot, 2.6 * getStayTimeMultiplier());
  }

  private spawnRandomPowerup(): void {
    const slot = this.pickFreeSlot(false);
    if (slot === null) return;
    const choices: PowerupType[] = ['freeze', 'magnet', 'star'];
    const type = choices[Math.floor(Math.random() * choices.length)];
    this.world.spawnPowerup(slot, type, 3.6 * getStayTimeMultiplier());
  }

  private finishRound(): void {
    this.phase = 'RESULTS';
    this.feverActive = false;
    this.freezeTimeLeft = 0;
    this.magnetTimeLeft = 0;
    this.world.setFever(false);
    this.world.clearAllCreatures();

    state.coins += this.roundCoins;
    state.roundsPlayed += 1;
    const isNewRecord = this.score > state.bestScore;
    if (isNewRecord) state.bestScore = this.score;
    if (this.maxCombo > state.bestCombo) state.bestCombo = this.maxCombo;
    saveState();

    audio.playRoundEnd();
    this.emitHud();
    this.callbacks.onRoundEnd({
      score: this.score,
      coinsEarned: this.roundCoins,
      caughtCount: this.caughtCount,
      maxCombo: this.maxCombo,
      escapedCount: this.escapedCount,
      isNewRecord,
      newSpeciesIds: Array.from(this.newSpeciesThisRound),
    });
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      phase: this.phase,
      timeLeft: this.timeLeft,
      maxTime: this.maxTime,
      score: this.score,
      roundCoins: this.roundCoins,
      combo: this.combo,
      feverActive: this.feverActive,
      feverProgress: this.feverActive ? this.feverTimeLeft / 8.0 : this.feverMeter / 10,
      feverTimeLeft: this.feverTimeLeft,
      freezeTimeLeft: this.freezeTimeLeft,
      magnetTimeLeft: this.magnetTimeLeft,
    });
  }

  private loop = (ts: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    if (this.phase === 'PLAYING' && !this.pausedForMiniGame) {
      if (this.freezeTimeLeft > 0) {
        this.freezeTimeLeft = Math.max(0, this.freezeTimeLeft - dt);
      } else {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
      }

      if (this.magnetTimeLeft > 0) {
        this.magnetTimeLeft = Math.max(0, this.magnetTimeLeft - dt);
        this.pullActiveCoinsWithMagnet();
      }

      if (this.feverActive) {
        this.feverTimeLeft -= dt;
        if (this.feverTimeLeft <= 0) {
          this.feverActive = false;
          this.feverMeter = 0;
          this.world.setFever(false);
          audio.setMusicFever(false);
        }
      }

      // Special Coloring, Memory & Cherche-et-Trouve Pokémon (1 of each per round!)
      if (!this.specialColorSpawned && this.timeLeft <= this.maxTime * 0.76) {
        this.specialColorSpawned = true;
        this.spawnRandomMonster(false, 'color');
      }
      if (!this.specialMemorySpawned && this.timeLeft <= this.maxTime * 0.52) {
        this.specialMemorySpawned = true;
        this.spawnRandomMonster(false, 'memory');
      }
      if (!this.specialFindSpawned && this.timeLeft <= this.maxTime * 0.28) {
        this.specialFindSpawned = true;
        this.spawnRandomMonster(false, 'find');
      }

      // Boss milestones
      if (!this.bossSpawnedFirst && this.timeLeft <= this.maxTime * 0.55) {
        this.bossSpawnedFirst = true;
        this.spawnRandomMonster(true);
      }
      if (!this.bossSpawnedSecond && this.timeLeft <= 10.5) {
        this.bossSpawnedSecond = true;
        this.spawnRandomMonster(true);
      }

      // Monster spawn director
      const activeCount = this.world.getOccupiedSlots().size;
      const progress = 1 - this.timeLeft / Math.max(1, this.maxTime);
      const maxSimultaneous = this.feverActive ? 7 : Math.min(6, 3 + Math.floor(progress * 3.5));

      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0 && activeCount < maxSimultaneous) {
        this.spawnRandomMonster(false);
        const baseInterval = this.feverActive ? 0.32 : Math.max(0.42, 0.92 - progress * 0.42);
        this.spawnCooldown = baseInterval * (0.85 + Math.random() * 0.3);
      }

      // Bonus coin pops up periodically
      this.coinSpawnCooldown -= dt;
      if (this.coinSpawnCooldown <= 0) {
        this.spawnBonusCoin();
        this.coinSpawnCooldown = this.feverActive ? 2.4 : 4.6 + Math.random() * 2.2;
      }

      // 3D Power-Ups (Freeze, Magnet, Star) pop up periodically
      this.powerupSpawnCooldown -= dt;
      if (this.powerupSpawnCooldown <= 0) {
        this.spawnRandomPowerup();
        this.powerupSpawnCooldown = 10.5 + Math.random() * 4.5;
      }

      this.emitHud();

      if (this.timeLeft <= 0) {
        this.finishRound();
      }
    } else if (this.phase === 'IDLE') {
      this.idleShowcaseTimer += dt;
      if (this.idleShowcaseTimer > 6) {
        this.idleShowcaseTimer = 0;
        // Swap one idle showcase monster so the home screen stays lively
        const active = this.world.getActiveCreatures();
        if (active.length < 3) this.spawnIdleShowcase();
      }
    }

    if (!this.pausedForMiniGame) {
      const lifetimeScale = this.phase === 'PLAYING' && this.freezeTimeLeft > 0 ? 0.3 : 1;
      this.world.update(
        dt,
        (escaped) => {
          if (this.phase !== 'PLAYING') return;
          if (escaped.kind === 'monster' && !this.pendingCaptureUids.has(escaped.uid)) {
            this.escapedCount += 1;
            this.combo = 0;
            if (!this.feverActive) {
              this.feverMeter = Math.max(0, this.feverMeter - 2);
            }
            audio.playEscape();
            const pos = this.world.projectToScreen(escaped.worldPos);
            this.callbacks.onFloatText(pos.x, pos.y - 18, t('escaped'), 'escape');
            this.emitHud();
          }
        },
        lifetimeScale
      );
    }
  };

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
