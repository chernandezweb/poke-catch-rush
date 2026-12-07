import { state } from './state';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private musicFever = false;
  private musicDuck = false;

  private unlocked = false;

  private ensureCtx(): AudioContext | null {
    if (!state.soundOn) return null;
    if (!this.ctx) {
      // Allow playback audio on iOS 17+ even when ringer mute switch is toggled
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession) {
        try {
          nav.audioSession.type = 'playback';
        } catch {
          // ignore
        }
      }
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 6;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      ctx.resume().catch(() => {});
    }
    if (!this.unlocked) {
      // Classic iOS Safari Web Audio unlock: play a 1-sample silent buffer inside a user gesture
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
        this.unlocked = true;
      } catch {
        // ignore
      }
    }
  }

  public vibrate(pattern: number | number[]): void {
    if (!state.hapticsOn) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported
      }
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.22,
    delay = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playThrow(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(280 * jitter, 640 * jitter, 0.11, 'triangle', 0.18);
  }

  public playCatch(combo: number, isShiny: boolean): void {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const base = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, combo - 1))];
    this.playTone(base, base * 1.04, 0.12, 'triangle', 0.25, 0.03);
    this.playTone(base * 1.5, base * 1.52, 0.18, 'sine', 0.22, 0.09);
    if (isShiny) {
      this.playTone(1046.5, 1046.5, 0.15, 'sine', 0.22, 0.14);
      this.playTone(1318.5, 1318.5, 0.18, 'sine', 0.22, 0.21);
      this.playTone(1567.98, 2093.0, 0.28, 'triangle', 0.25, 0.28);
      this.vibrate([25, 35, 45]);
    } else {
      this.vibrate(18);
    }
  }

  public playCoin(): void {
    const jitter = 0.97 + Math.random() * 0.06;
    this.playTone(987.77 * jitter, 987.77 * jitter, 0.08, 'sine', 0.22, 0);
    this.playTone(1318.5 * jitter, 1318.5 * jitter, 0.2, 'sine', 0.22, 0.065);
    this.vibrate(14);
  }

  public playBossHit(): void {
    this.playTone(190, 95, 0.12, 'sawtooth', 0.22, 0);
    this.playTone(420, 620, 0.08, 'triangle', 0.18, 0.02);
    this.vibrate(25);
  }

  public playBossCatch(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.02, 0.22, 'triangle', 0.24, i * 0.08);
    });
    this.vibrate([30, 30, 60]);
  }

  public playEscape(): void {
    this.playTone(340, 155, 0.2, 'sine', 0.15, 0);
  }

  public playFeverStart(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => this.playTone(n, n * 1.05, 0.16, 'sawtooth', 0.15, i * 0.06));
    this.vibrate([25, 25, 40]);
  }

  public playUpgrade(): void {
    this.playTone(523.25, 783.99, 0.12, 'triangle', 0.22, 0);
    this.playTone(783.99, 1046.5, 0.16, 'sine', 0.22, 0.09);
    this.vibrate(15);
  }

  public playRoundEnd(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.25, 'triangle', 0.22, i * 0.1);
    });
  }

  public playPowerup(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.03, 0.14, i % 2 === 0 ? 'triangle' : 'sine', 0.22, i * 0.055);
    });
    this.vibrate([20, 20, 35]);
  }

  public playFreeze(): void {
    const chimes = [1567.98, 1318.5, 2093.0, 1760.0];
    chimes.forEach((n, i) => {
      this.playTone(n, n * 0.96, 0.22, 'sine', 0.18, i * 0.06);
    });
    this.vibrate([15, 25, 25]);
  }

  public playFlip(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(330 * jitter, 590 * jitter, 0.08, 'triangle', 0.16, 0);
  }

  public playMatch(): void {
    this.playTone(587.33, 587.33, 0.1, 'triangle', 0.22, 0);
    this.playTone(783.99, 783.99, 0.12, 'triangle', 0.22, 0.07);
    this.playTone(1174.66, 1200.0, 0.2, 'sine', 0.24, 0.14);
    this.vibrate([18, 22, 28]);
  }

  public startMusic(): void {
    if (!state.soundOn) return;
    this.ensureCtx();
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.scheduleNextBeat();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public setMusicFever(active: boolean): void {
    this.musicFever = active;
  }

  public setMusicDuck(duck: boolean): void {
    this.musicDuck = duck;
  }

  private scheduleNextBeat(): void {
    if (!this.musicPlaying) return;
    if (!state.soundOn) {
      this.stopMusic();
      return;
    }

    const melody = [
      // Bar 1: Bright C major adventure opening
      523.25, 659.25, 783.99, 659.25,
      880.0, 783.99, 659.25, 587.33,
      // Bar 2: Ascending climb to high C
      523.25, 587.33, 659.25, 783.99,
      1046.5, 880.0, 783.99, 0,
      // Bar 3: Playful F major -> C major bounce
      698.46, 880.0, 1046.5, 880.0,
      783.99, 659.25, 523.25, 659.25,
      // Bar 4: Bouncy turnaround back to C
      587.33, 698.46, 880.0, 783.99,
      987.77, 880.0, 783.99, 0,
    ];
    const bass = [
      // Bar 1 (C -> F/Am)
      130.81, 0, 196.0, 0,
      174.61, 0, 220.0, 0,
      // Bar 2 (C -> G)
      130.81, 0, 196.0, 0,
      196.0, 0, 246.94, 0,
      // Bar 3 (F -> C)
      174.61, 0, 261.63, 0,
      130.81, 0, 196.0, 0,
      // Bar 4 (Dm -> G)
      146.83, 0, 220.0, 0,
      196.0, 0, 246.94, 0,
    ];

    const idx = this.musicStep % melody.length;
    const note = melody[idx];
    const bassNote = bass[idx];
    const volScale = this.musicDuck ? 0.32 : 1.0;

    if (note > 0) {
      this.playTone(note, note, 0.16, 'triangle', 0.14 * volScale, 0);
    }
    if (bassNote > 0) {
      this.playTone(bassNote, bassNote, 0.18, 'sine', 0.14 * volScale, 0);
    }

    this.musicStep += 1;
    const stepMs = this.musicFever ? 155 : 210;
    this.musicTimer = window.setTimeout(() => this.scheduleNextBeat(), stepMs);
  }
}

export const audio = new SoundEngine();
