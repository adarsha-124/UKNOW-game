const MUTE_KEY = 'uknow_audio_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem(MUTE_KEY, String(mute));
    } catch {
      // ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak: number = 0.12,
    delay: number = 0,
    freqEnd?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public playCardSnap(): void {
    this.playTone(320, 0.08, 'triangle', 0.14, 0, 140);
    this.playTone(620, 0.05, 'sine', 0.08, 0.015, 420);
  }

  public playCardDraw(): void {
    this.playTone(240, 0.06, 'sine', 0.1, 0, 390);
  }

  public playStackTension(stackTotal: number): void {
    const base = Math.min(880, 260 + stackTotal * 22);
    this.playTone(base, 0.12, 'sawtooth', 0.08, 0, base * 1.18);
    this.playTone(base * 1.5, 0.14, 'triangle', 0.09, 0.06, base * 1.65);
  }

  public playUknowShout(): void {
    this.playTone(523.25, 0.1, 'triangle', 0.15, 0);
    this.playTone(659.25, 0.1, 'triangle', 0.15, 0.08);
    this.playTone(783.99, 0.2, 'triangle', 0.16, 0.16);
  }

  public playCatchPenalty(): void {
    this.playTone(440, 0.12, 'square', 0.1, 0, 220);
    this.playTone(310, 0.18, 'square', 0.1, 0.1, 160);
  }

  public playRouletteTick(index: number): void {
    const freq = 340 + (index % 8) * 45;
    this.playTone(freq, 0.06, 'triangle', 0.09);
  }

  public playMercyElimination(): void {
    this.playTone(180, 0.25, 'sawtooth', 0.14, 0, 70);
    this.playTone(135, 0.35, 'sawtooth', 0.15, 0.12, 55);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', 0.14, idx * 0.09);
    });
  }
}

export const soundEngine = new SoundEngine();
