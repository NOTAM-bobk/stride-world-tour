type AudioContextCtor = typeof AudioContext

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as typeof window & { webkitAudioContext?: AudioContextCtor }
  return window.AudioContext ?? w.webkitAudioContext ?? null
}

function makeNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1
    // A little smoothing keeps the crowd from sounding like a TV hiss.
    last = last * 0.28 + white * 0.72
    data[i] = last
  }
  return buffer
}

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private crowdGain: GainNode | null = null
  private roarGain: GainNode | null = null
  private cheerTarget = 0.35
  private appliedLevel = -1
  private muted = false
  private clapTimer: number | null = null
  private noiseBuffer: AudioBuffer | null = null

  get supported(): boolean {
    return getAudioContextCtor() !== null
  }

  async start(): Promise<void> {
    const Ctor = getAudioContextCtor()
    if (!Ctor) return
    if (!this.ctx) {
      this.ctx = new Ctor()
      const ctx = this.ctx
      this.noiseBuffer = makeNoiseBuffer(ctx, 4)
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.85
      this.master.connect(ctx.destination)

      const bed = ctx.createBufferSource()
      bed.buffer = makeNoiseBuffer(ctx, 5)
      bed.loop = true
      const bedFilter = ctx.createBiquadFilter()
      bedFilter.type = 'bandpass'
      bedFilter.frequency.value = 620
      bedFilter.Q.value = 0.42
      const bedLow = ctx.createBiquadFilter()
      bedLow.type = 'lowpass'
      bedLow.frequency.value = 2400
      this.crowdGain = ctx.createGain()
      this.crowdGain.gain.value = 0.05
      bed.connect(bedFilter)
      bedFilter.connect(bedLow)
      bedLow.connect(this.crowdGain)
      this.crowdGain.connect(this.master)
      bed.start()

      const roar = ctx.createBufferSource()
      roar.buffer = makeNoiseBuffer(ctx, 3)
      roar.loop = true
      const roarFilter = ctx.createBiquadFilter()
      roarFilter.type = 'bandpass'
      roarFilter.frequency.value = 1900
      roarFilter.Q.value = 0.7
      this.roarGain = ctx.createGain()
      this.roarGain.gain.value = 0.0
      roar.connect(roarFilter)
      roarFilter.connect(this.roarGain)
      this.roarGain.connect(this.master)
      roar.start()

      this.clapTimer = window.setInterval(() => this.scheduleClaps(), 170)
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume()
      } catch {
        // The browser can still block audio until the next tap. The race keeps working.
      }
    }
    this.applyLevel(true)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.04)
    }
  }

  isMuted(): boolean {
    return this.muted
  }

  setCrowd(level: number): void {
    this.cheerTarget = Math.max(0, Math.min(1.5, level))
    this.applyLevel(false)
  }

  private applyLevel(force: boolean): void {
    if (!this.ctx || !this.crowdGain || !this.roarGain) return
    if (!force && Math.abs(this.cheerTarget - this.appliedLevel) < 0.025) return
    this.appliedLevel = this.cheerTarget
    const now = this.ctx.currentTime
    const level = this.cheerTarget
    this.crowdGain.gain.setTargetAtTime(0.035 + level * 0.13, now, 0.22)
    this.roarGain.gain.setTargetAtTime(Math.max(0, level - 0.35) * 0.11, now, 0.18)
  }

  private scheduleClaps(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return
    const chance = Math.min(0.95, Math.max(0, (this.cheerTarget - 0.35) * 1.25))
    if (chance <= 0) return
    const claps = Math.random() < chance ? (Math.random() < 0.45 ? 2 : 1) : 0
    for (let i = 0; i < claps; i += 1) {
      const offset = i * (0.025 + Math.random() * 0.04)
      this.playClap(this.ctx.currentTime + offset, 0.035 + this.cheerTarget * 0.045)
    }
  }

  private playClap(when: number, volume: number): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1100 + Math.random() * 1500
    filter.Q.value = 1.1
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.11)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)
    src.start(when, Math.random() * 2, 0.16)
  }

  playPistol(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1300
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.5, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32)
    src.connect(hp)
    hp.connect(gain)
    gain.connect(this.master)
    src.start(now, 0.2, 0.35)

    const thump = ctx.createOscillator()
    thump.type = 'sine'
    thump.frequency.setValueAtTime(170, now)
    thump.frequency.exponentialRampToValueAtTime(55, now + 0.15)
    const thumpGain = ctx.createGain()
    thumpGain.gain.setValueAtTime(0.32, now)
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
    thump.connect(thumpGain)
    thumpGain.connect(this.master)
    thump.start(now)
    thump.stop(now + 0.22)
  }

  ringBell(strikes = 2): void {
    if (!this.ctx || !this.master || this.muted) return
    const now = this.ctx.currentTime
    for (let i = 0; i < strikes; i += 1) {
      this.bellStrike(now + i * 0.48)
    }
  }

  private bellStrike(when: number): void {
    if (!this.ctx || !this.master) return
    const ctx = this.ctx
    const partials: [number, number, OscillatorType][] = [
      [880, 0.16, 'sine'],
      [1320, 0.1, 'sine'],
      [2140, 0.06, 'triangle'],
      [2860, 0.035, 'sine'],
    ]
    for (const [freq, vol, type] of partials) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = freq
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, when)
      gain.gain.exponentialRampToValueAtTime(vol, when + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.25)
      osc.connect(gain)
      gain.connect(this.master)
      osc.start(when)
      osc.stop(when + 1.3)
    }
  }

  playFootstep(surface: 'track' | 'grass', intensity = 1): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = surface === 'track' ? 'bandpass' : 'lowpass'
    filter.frequency.value = surface === 'track' ? 240 : 520
    filter.Q.value = surface === 'track' ? 0.9 : 0.5
    const gain = ctx.createGain()
    const vol = (surface === 'track' ? 0.055 : 0.045) * intensity
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)
    src.start(now, Math.random() * 2, 0.12)
  }

  playFinishSting(): void {
    if (!this.ctx || !this.master || this.muted) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const gain = ctx.createGain()
      const start = now + i * 0.11
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65)
      osc.connect(gain)
      gain.connect(this.master!)
      osc.start(start)
      osc.stop(start + 0.7)
    })
    this.setCrowd(1.35)
  }

  stop(): void {
    if (this.clapTimer !== null) {
      window.clearInterval(this.clapTimer)
      this.clapTimer = null
    }
    this.setCrowd(0.25)
  }
}

export const audioEngine = new AudioEngine()
