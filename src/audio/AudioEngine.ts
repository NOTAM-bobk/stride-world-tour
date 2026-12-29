/**
 * Procedural Web Audio sound engine. Zero asset dependencies: every SFX is
 * synthesised from oscillators and filtered noise, so the game loads instantly
 * and works offline.
 */

export type FootSurface = 'track' | 'indoor' | 'grass' | 'mud' | 'water';

type WinAudio = typeof window & { webkitAudioContext?: typeof AudioContext };

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterVol = 0.8;
  private sfxVol = 0.8;

  // Continuous beds (race ambience)
  private crowdBus: GainNode | null = null;
  private crowdA: GainNode | null = null;
  private crowdB: GainNode | null = null;
  private breathGain: GainNode | null = null;
  private breathFilter: BiquadFilterNode | null = null;
  private ambienceBuilt = false;
  private crowdLevel = 0;
  private crowHype = 0;
  private breathLevel = 0;

  get ready(): boolean {
    return this.ctx !== null;
  }

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as WinAudio).webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.masterVol;
    this.master.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxVol;
    this.sfxBus.connect(this.master);

    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    if (ctx.state === 'suspended') void ctx.resume();
  }

  setVolumes(master: number, sfx: number): void {
    this.masterVol = Math.max(0, Math.min(1, master));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.masterVol, this.ctx.currentTime, 0.03);
    if (this.sfxBus && this.ctx) this.sfxBus.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.03);
  }

  /* ----------------------------- helpers ----------------------------- */

  private tone(
    freq: number,
    when: number,
    dur: number,
    type: OscillatorType = 'sine',
    gain = 0.2,
    freqEnd?: number,
    bus?: AudioNode | null,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    const t0 = ctx.currentTime + when;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bus ?? this.sfxBus ?? ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private noise(opts: {
    when?: number;
    dur: number;
    gain: number;
    filter?: BiquadFilterType;
    freq: number;
    freqEnd?: number;
    q?: number;
    rate?: number;
    attack?: number;
    bus?: AudioNode | null;
  }): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const when = opts.when ?? 0;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    if (opts.rate) src.playbackRate.value = opts.rate;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filter ?? 'lowpass';
    filter.frequency.setValueAtTime(opts.freq, t0);
    if (opts.freqEnd !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), t0 + opts.dur);
    filter.Q.value = opts.q ?? 0.8;
    const g = ctx.createGain();
    const attack = opts.attack ?? 0.006;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(opts.bus ?? this.sfxBus ?? ctx.destination);
    src.start(t0);
    src.stop(t0 + opts.dur + 0.05);
  }

  /* ----------------------------- race SFX ----------------------------- */

  playPistol(): void {
    if (!this.ctx) return;
    this.noise({ dur: 0.16, gain: 0.85, filter: 'highpass', freq: 1200, attack: 0.002 });
    this.noise({ dur: 0.34, gain: 0.5, filter: 'lowpass', freq: 500, attack: 0.002, when: 0.005 });
    this.tone(120, 0, 0.22, 'sine', 0.55, 42);
    // open-air echo
    this.noise({ dur: 0.22, gain: 0.16, filter: 'lowpass', freq: 900, when: 0.24 });
    this.noise({ dur: 0.26, gain: 0.08, filter: 'lowpass', freq: 650, when: 0.46 });
  }

  playBeep(): void {
    this.tone(880, 0, 0.16, 'triangle', 0.3, 880);
    this.tone(1760, 0, 0.08, 'sine', 0.1, 1760);
  }

  playBell(): void {
    const partials = [1318, 1980, 2640, 3520];
    partials.forEach((f, i) => {
      this.tone(f, 0, 1.3 - i * 0.2, i === 0 ? 'triangle' : 'sine', i === 0 ? 0.22 : 0.11, f * 0.995);
      this.tone(f, 0.14, 0.8 - i * 0.12, 'sine', 0.06, f);
    });
  }

  playFootstep(surface: FootSurface, intensity = 1): void {
    if (!this.ctx) return;
    const v = Math.max(0.15, Math.min(1.2, intensity));
    if (surface === 'track') {
      this.noise({ dur: 0.075, gain: 0.22 * v, filter: 'lowpass', freq: 190, attack: 0.004 });
      this.tone(85, 0, 0.06, 'sine', 0.14 * v, 48);
    } else if (surface === 'indoor') {
      this.noise({ dur: 0.065, gain: 0.2 * v, filter: 'bandpass', freq: 240, q: 2.2, attack: 0.003 });
      this.tone(110, 0, 0.045, 'triangle', 0.08 * v, 70);
    } else if (surface === 'grass') {
      this.noise({ dur: 0.11, gain: 0.15 * v, filter: 'bandpass', freq: 1050, q: 0.9, rate: 1.2 });
    } else if (surface === 'mud') {
      this.noise({ dur: 0.16, gain: 0.18 * v, filter: 'lowpass', freq: 420, freqEnd: 160, rate: 0.8 });
      this.tone(180, 0.01, 0.08, 'sine', 0.06 * v, 70);
    } else {
      this.noise({ dur: 0.22, gain: 0.17 * v, filter: 'bandpass', freq: 1900, q: 0.7, rate: 1.4 });
    }
  }

  playJump(): void {
    this.noise({ dur: 0.2, gain: 0.12, filter: 'bandpass', freq: 500, freqEnd: 1600, q: 1.4 });
  }

  playSplash(): void {
    this.noise({ dur: 0.42, gain: 0.34, filter: 'bandpass', freq: 1500, freqEnd: 700, q: 0.6, rate: 1.2 });
    this.noise({ dur: 0.16, gain: 0.2, filter: 'highpass', freq: 2400, when: 0.03 });
  }

  /* ----------------------------- UI SFX ----------------------------- */

  playUI(kind: 'click' | 'confirm' | 'xp' | 'upgrade' | 'pr' | 'fanfare' | 'podium' | 'warning'): void {
    if (!this.ctx) return;
    switch (kind) {
      case 'click':
        this.tone(540, 0, 0.055, 'triangle', 0.1, 460);
        break;
      case 'confirm':
        this.tone(620, 0, 0.08, 'triangle', 0.14);
        this.tone(930, 0.07, 0.12, 'triangle', 0.14);
        break;
      case 'xp':
        [784, 988, 1175].forEach((f, i) => this.tone(f, i * 0.055, 0.12, 'triangle', 0.11));
        break;
      case 'upgrade':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * 0.06, 0.18, 'triangle', 0.13));
        break;
      case 'pr':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, i * 0.07, 0.22, 'triangle', 0.15));
        this.tone(1046, 0.4, 0.5, 'sine', 0.1);
        break;
      case 'fanfare':
        [392, 523, 659, 784].forEach((f, i) => this.tone(f, i * 0.11, 0.24, 'triangle', 0.15));
        [523, 659, 784, 1046].forEach((f) => this.tone(f, 0.5, 0.75, 'triangle', 0.09));
        break;
      case 'podium':
        [523, 659, 784].forEach((f) => this.tone(f, 0, 0.7, 'triangle', 0.1));
        [1046, 1318].forEach((f, i) => this.tone(f, 0.2 + i * 0.12, 0.5, 'sine', 0.09));
        break;
      case 'warning':
        this.tone(300, 0, 0.14, 'square', 0.07, 220);
        this.tone(300, 0.16, 0.16, 'square', 0.07, 200);
        break;
      default:
        break;
    }
  }

  /* ----------------------------- ambience ----------------------------- */

  startRaceAmbience(): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer || !this.master) return;
    if (!this.ambienceBuilt) {
      this.ambienceBuilt = true;
      // Crowd: two layers of filtered noise (low rumble + bright murmur).
      this.crowdBus = ctx.createGain();
      this.crowdBus.gain.value = 0;
      this.crowdBus.connect(this.master);

      const mkLayer = (filterType: BiquadFilterType, freq: number, q: number, gain: number, rate: number) => {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer!;
        src.loop = true;
        src.playbackRate.value = rate;
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = freq;
        filter.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = gain;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.crowdBus!);
        src.start();
        return g;
      };
      this.crowdA = mkLayer('lowpass', 420, 0.5, 0.6, 0.7);
      this.crowdB = mkLayer('bandpass', 1150, 0.7, 0.35, 1.25);

      // Breathing: band-passed noise that rises with redline / kick.
      const bsrc = ctx.createBufferSource();
      bsrc.buffer = this.noiseBuffer;
      bsrc.loop = true;
      bsrc.playbackRate.value = 0.9;
      this.breathFilter = ctx.createBiquadFilter();
      this.breathFilter.type = 'bandpass';
      this.breathFilter.frequency.value = 650;
      this.breathFilter.Q.value = 1.1;
      this.breathGain = ctx.createGain();
      this.breathGain.gain.value = 0;
      bsrc.connect(this.breathFilter);
      this.breathFilter.connect(this.breathGain);
      this.breathGain.connect(this.master);
      bsrc.start();
    }
    this.setCrowd(0.25, 0.3);
    this.setBreath(0);
  }

  /** level 0..1 = base crowd bed; hype 0..1 = swells on surges, bell lap, kicks. */
  setCrowd(level: number, hype: number): void {
    this.crowdLevel = level;
    this.crowHype = hype;
    if (!this.ctx || !this.crowdBus) return;
    const target = Math.max(0, Math.min(1, level * 0.16 + hype * 0.3));
    this.crowdBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
    if (this.crowdB && this.crowdA) {
      const t = this.ctx.currentTime;
      this.crowdB.gain.setTargetAtTime(0.3 + hype * 0.55, t, 0.4);
      this.crowdA.gain.setTargetAtTime(0.55 + hype * 0.2, t, 0.4);
    }
  }

  setBreath(level: number): void {
    this.breathLevel = level;
    if (!this.ctx || !this.breathGain || !this.breathFilter) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, level));
    this.breathGain.gain.setTargetAtTime(clamped * 0.16, t, 0.25);
    this.breathFilter.frequency.setTargetAtTime(520 + clamped * 520, t, 0.3);
  }

  stopRaceAmbience(): void {
    if (!this.ctx) return;
    if (this.crowdBus) this.crowdBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    if (this.breathGain) this.breathGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    this.crowdLevel = 0;
    this.crowHype = 0;
    this.breathLevel = 0;
  }

  /** Short applause swell for the podium / results screen. */
  playCrowdSwell(): void {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    this.noise({ when: 0, dur: 2.4, gain: 0.12, filter: 'bandpass', freq: 1000, q: 0.6, rate: 1.2, attack: 0.35, bus: this.master });
    for (let i = 0; i < 9; i++) {
      this.noise({ when: 0.1 + i * 0.21 + Math.random() * 0.08, dur: 0.06, gain: 0.14, filter: 'bandpass', freq: 1600 + Math.random() * 900, q: 1.5, bus: this.master });
    }
  }
}

export const audioEngine = new AudioEngine();
