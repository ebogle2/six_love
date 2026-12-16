import type { SlamIntensity } from '../shared/dominoTypes';

/**
 * Studio-grade procedural Web Audio API foley engine for Jamaican Dominoes.
 * Synthesizes authentic bakelite/ivory bone impacts on seasoned hollow mahogany ply-board,
 * double-knuckle table knocks, cascading bone shuffle washes, marimba/steelpan cues,
 * and the iconic Six-Love yard horn celebration.
 */
class DominoSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.85;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.0;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public getVolume(): number {
    return this.volume;
  }

  /**
   * Authentic domino-on-plywood placement sound.
   * Layered with: (1) sharp bakelite transient click, (2) resonant hollow mahogany thud,
   * (3) wood cavity slap, and (4) subtle secondary micro-clatter as the bone settles.
   */
  public playTileSlam(intensity: SlamIntensity = 'firm'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    const level =
      intensity === 'slam' ? 1.0 : intensity === 'firm' ? 0.68 : 0.38;
    masterGain.gain.setValueAtTime(level * this.volume, now);
    masterGain.connect(ctx.destination);

    // 1. Bakelite/Ivory sharp click transient
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = this.noiseBuffer;
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(
      intensity === 'slam' ? 3200 : intensity === 'firm' ? 2800 : 2400,
      now
    );
    clickFilter.Q.setValueAtTime(2.6, now);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.001, now);
    clickGain.gain.linearRampToValueAtTime(intensity === 'slam' ? 1.15 : 0.85, now + 0.002);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + (intensity === 'slam' ? 0.042 : 0.026));

    clickSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(masterGain);
    clickSrc.start(now);
    clickSrc.stop(now + 0.05);

    // 2. Hardwood / Ply-board resonant body thump
    const thudOsc = ctx.createOscillator();
    thudOsc.type = 'triangle';
    const startFreq = intensity === 'slam' ? 210 : intensity === 'firm' ? 175 : 150;
    const endFreq = intensity === 'slam' ? 54 : intensity === 'firm' ? 72 : 85;
    thudOsc.frequency.setValueAtTime(startFreq, now);
    thudOsc.frequency.exponentialRampToValueAtTime(endFreq, now + (intensity === 'slam' ? 0.14 : 0.08));

    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(intensity === 'slam' ? 0.95 : 0.52, now + 0.004);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + (intensity === 'slam' ? 0.22 : 0.11));

    thudOsc.connect(thudGain);
    thudGain.connect(masterGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.24);

    // 3. Hollow table cavity slap (strongest on hard Jamaican slam!)
    if (intensity !== 'soft') {
      const slapSrc = ctx.createBufferSource();
      slapSrc.buffer = this.noiseBuffer;
      const slapFilter = ctx.createBiquadFilter();
      slapFilter.type = 'bandpass';
      slapFilter.frequency.setValueAtTime(intensity === 'slam' ? 620 : 780, now);
      slapFilter.Q.setValueAtTime(1.8, now);

      const slapGain = ctx.createGain();
      slapGain.gain.setValueAtTime(0.001, now);
      slapGain.gain.linearRampToValueAtTime(intensity === 'slam' ? 0.9 : 0.35, now + 0.003);
      slapGain.gain.exponentialRampToValueAtTime(0.001, now + (intensity === 'slam' ? 0.14 : 0.07));

      slapSrc.connect(slapFilter);
      slapFilter.connect(slapGain);
      slapGain.connect(masterGain);
      slapSrc.start(now);
      slapSrc.stop(now + 0.16);
    }

    // 4. Secondary bone-against-bone micro-bounce clack
    const bounceDelay = intensity === 'slam' ? 0.036 : 0.025;
    const bounceSrc = ctx.createBufferSource();
    bounceSrc.buffer = this.noiseBuffer;
    const bounceFilter = ctx.createBiquadFilter();
    bounceFilter.type = 'bandpass';
    bounceFilter.frequency.setValueAtTime(4100, now + bounceDelay);
    bounceFilter.Q.setValueAtTime(4.2, now + bounceDelay);

    const bounceGain = ctx.createGain();
    bounceGain.gain.setValueAtTime(0.0001, now + bounceDelay);
    bounceGain.gain.linearRampToValueAtTime(intensity === 'slam' ? 0.48 : 0.24, now + bounceDelay + 0.002);
    bounceGain.gain.exponentialRampToValueAtTime(0.001, now + bounceDelay + 0.024);

    bounceSrc.connect(bounceFilter);
    bounceFilter.connect(bounceGain);
    bounceGain.connect(masterGain);
    bounceSrc.start(now + bounceDelay);
    bounceSrc.stop(now + bounceDelay + 0.03);

    // Extra rattle of nearby tiles on a true Table-Shaker Slam
    if (intensity === 'slam') {
      const rattleTimes = [0.068, 0.095, 0.125];
      rattleTimes.forEach((dt, idx) => {
        const rSrc = ctx.createBufferSource();
        rSrc.buffer = this.noiseBuffer!;
        const rFilter = ctx.createBiquadFilter();
        rFilter.type = 'bandpass';
        rFilter.frequency.setValueAtTime(3400 + idx * 450, now + dt);
        rFilter.Q.setValueAtTime(5.0, now + dt);
        const rGain = ctx.createGain();
        rGain.gain.setValueAtTime(0.0001, now + dt);
        rGain.gain.linearRampToValueAtTime(0.18 - idx * 0.04, now + dt + 0.002);
        rGain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.018);
        rSrc.connect(rFilter);
        rFilter.connect(rGain);
        rGain.connect(masterGain);
        rSrc.start(now + dt);
        rSrc.stop(now + dt + 0.025);
      });
    }
  }

  /**
   * Classic double-knuckle knock on the wooden domino table ("Pass!" / "Knock!").
   */
  public playTableKnock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const knocks = [0, 0.145];

    knocks.forEach((offset, idx) => {
      const t = now + offset;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime((idx === 0 ? 0.65 : 0.78) * this.volume, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      gain.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 235 : 265, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.06);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.09);

      const tap = ctx.createBufferSource();
      tap.buffer = this.noiseBuffer!;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(980, t);
      filter.Q.setValueAtTime(3.2, t);
      const tapGain = ctx.createGain();
      tapGain.gain.setValueAtTime(0.001, t);
      tapGain.gain.linearRampToValueAtTime(0.32 * this.volume, t + 0.002);
      tapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      tap.connect(filter);
      filter.connect(tapGain);
      tapGain.connect(ctx.destination);
      tap.start(t);
      tap.stop(t + 0.03);
    });
  }

  /**
   * "Wash di Bones" — cascading swirl of heavy dominoes shuffling face-down on wood.
   */
  public playBoneShuffle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const clacks = 16;

    for (let i = 0; i < clacks; i++) {
      const t = now + i * 0.036 + Math.random() * 0.018;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 + Math.random() * 2400, t);
      filter.Q.setValueAtTime(3.5 + Math.random() * 2.5, t);

      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime(Math.sin(i * 0.8) * 0.65, t);
      }

      const gain = ctx.createGain();
      const envPeak = (0.14 + Math.sin((i / clacks) * Math.PI) * 0.16) * this.volume;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(envPeak, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024);

      src.connect(filter);
      if (panner) {
        filter.connect(panner);
        panner.connect(gain);
      } else {
        filter.connect(gain);
      }
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.03);
    }
  }

  /**
   * Subtle crisp tactile click when hovering/selecting a bone in hand.
   */
  public playTileTick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3800, now);
    filter.Q.setValueAtTime(5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16 * this.volume, now + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.02);
  }

  /**
   * Warm Caribbean steelpan / marimba chord when someone calls DOMINO!
   */
  public playDominoVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Bright C-major-9 tropical arpeggio
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22 * this.volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.001, t);
      overGain.gain.linearRampToValueAtTime(0.08 * this.volume, t + 0.008);
      overGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      osc.connect(gain);
      overtone.connect(overGain);
      gain.connect(ctx.destination);
      overGain.connect(ctx.destination);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + 0.45);
      overtone.stop(t + 0.22);
    });
  }

  /**
   * Dramatic tension cadence when all 4 players pass (Blocked Game / Count).
   */
  public playBlockedGame(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const freqs = [311.13, 277.18, 233.08];
    freqs.forEach((freq, idx) => {
      const t = now + idx * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24 * this.volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /**
   * Legendary Jamaican Sound-System Horn burst for SIX-LOVE (6–0)!
   */
  public playSixLoveHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const blasts = [
      { start: 0, dur: 0.15 },
      { start: 0.19, dur: 0.15 },
      { start: 0.38, dur: 0.52 },
    ];

    blasts.forEach(({ start, dur }) => {
      const t = now + start;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, t);
      filter.Q.setValueAtTime(1.4, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24 * this.volume, t + 0.018);
      gain.gain.setValueAtTime(0.22 * this.volume, t + dur - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      filter.connect(gain);
      gain.connect(ctx.destination);

      // Detuned brassy horn oscillators
      [440, 444.5, 554.37, 880].forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f * 0.96, t);
        osc.frequency.exponentialRampToValueAtTime(f, t + 0.035);
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
    });
  }

  /**
   * Short wooden chime for table banter calls / emotes.
   */
  public playCallChime(type: 'call' | 'taunt' | 'respect'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const pattern =
      type === 'taunt'
        ? [587.33, 440]
        : type === 'respect'
        ? [523.25, 659.25]
        : [493.88, 587.33];

    pattern.forEach((f, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14 * this.volume, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }
}

export const soundEngine = new DominoSoundEngine();
