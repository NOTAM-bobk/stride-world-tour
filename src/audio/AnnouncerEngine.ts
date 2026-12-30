export interface AnnouncerCaption {
  text: string
  speaking: boolean
}

interface QueuedLine {
  text: string
  priority: number
}

type CaptionListener = (caption: AnnouncerCaption) => void

/**
 * A tiny broadcast booth. It keeps captions and speech in step, drops stale lines,
 * and lets high-priority calls (bell lap, kick, finish) interrupt a lower-priority line.
 */
export class AnnouncerEngine {
  private synth: SpeechSynthesis | null
  private voice: SpeechSynthesisVoice | null = null
  private current: QueuedLine | null = null
  private queue: QueuedLine[] = []
  private onCaption: CaptionListener
  private speechEnabled = true
  private rate = 1.04
  private endTimer: number | null = null
  private nextTimer: number | null = null

  constructor(onCaption: CaptionListener) {
    this.onCaption = onCaption
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
    if (this.synth) {
      this.loadVoice()
      this.synth.addEventListener?.('voiceschanged', this.loadVoice)
    }
  }

  private loadVoice = (): void => {
    if (!this.synth) return
    const voices = this.synth.getVoices()
    if (!voices.length) return
    const preferred =
      voices.find((v) => /^en-(US|GB)/i.test(v.lang) && /natural|google|samantha|daniel|alex/i.test(v.name)) ??
      voices.find((v) => /^en-(US|GB)/i.test(v.lang)) ??
      voices.find((v) => /^en/i.test(v.lang)) ??
      null
    this.voice = preferred
  }

  setSpeechEnabled(enabled: boolean): void {
    this.speechEnabled = enabled
    if (!enabled && this.synth) this.synth.cancel()
  }

  setRate(rate: number): void {
    this.rate = Math.max(0.7, Math.min(1.4, rate))
  }

  speak(text: string, priority = 2): void {
    const clean = text.replace(/\s+/g, ' ').trim()
    if (!clean) return
    if (this.current?.text === clean) return
    if (this.queue.some((line) => line.text === clean)) return
    const line: QueuedLine = { text: clean, priority }
    if (priority >= 3) {
      this.clearTimers()
      if (this.synth) this.synth.cancel()
      this.queue = []
      this.current = null
      this.startLine(line)
      return
    }
    if (!this.current) {
      this.startLine(line)
      return
    }
    // Keep the booth clean: at most one waiting line, and only if it adds priority.
    if (this.queue.length === 0 || priority > (this.queue[0]?.priority ?? 0)) {
      this.queue = [line]
    }
  }

  private startLine(line: QueuedLine): void {
    this.current = line
    this.onCaption({ text: line.text, speaking: true })
    const fallbackMs = Math.min(12000, Math.max(3200, 1500 + line.text.split(' ').length * 330))
    const synth = this.synth
    if (!this.speechEnabled || !synth) {
      this.endTimer = window.setTimeout(() => this.finishLine(line), fallbackMs)
      return
    }
    try {
      const utterance = new SpeechSynthesisUtterance(line.text)
      utterance.lang = this.voice?.lang ?? 'en-US'
      if (this.voice) utterance.voice = this.voice
      utterance.rate = this.rate
      utterance.pitch = 1.02
      utterance.volume = 1
      utterance.onend = () => this.finishLine(line)
      utterance.onerror = () => this.finishLine(line)
      synth.speak(utterance)
      this.endTimer = window.setTimeout(() => this.finishLine(line), fallbackMs + 4500)
    } catch {
      this.endTimer = window.setTimeout(() => this.finishLine(line), fallbackMs)
    }
  }

  private finishLine(line: QueuedLine): void {
    if (this.current !== line) return
    this.clearTimers()
    this.current = null
    this.onCaption({ text: line.text, speaking: false })
    const next = this.queue.shift()
    if (next) {
      this.nextTimer = window.setTimeout(() => {
        this.nextTimer = null
        this.startLine(next)
      }, 650)
    }
  }

  private clearTimers(): void {
    if (this.endTimer !== null) {
      window.clearTimeout(this.endTimer)
      this.endTimer = null
    }
    if (this.nextTimer !== null) {
      window.clearTimeout(this.nextTimer)
      this.nextTimer = null
    }
  }

  stop(): void {
    this.clearTimers()
    this.queue = []
    this.current = null
    if (this.synth) this.synth.cancel()
    if (this.synth) this.synth.removeEventListener?.('voiceschanged', this.loadVoice)
  }
}
