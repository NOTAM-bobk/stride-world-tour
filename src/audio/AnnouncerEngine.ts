import { ANNOUNCER_LINES, announcerLineId, type AnnouncerKey } from '../data/announcerLines';
import { clamp } from '../utils/hash';

export interface CaptionState {
  text: string;
  id: number;
}

interface QueueItem {
  key: AnnouncerKey;
  lineId: string;
  text: string;
  priority: number;
}

interface AnnounceOptions {
  priority?: number;
  cooldownKey?: string;
  cooldownMs?: number;
  variant?: number;
  interrupt?: boolean;
  /** Custom spoken line (e.g. naming the runners in the field). Skips the fixed line pool. */
  text?: string;
}

interface AnnouncerOptions {
  enabled: boolean;
  voiceVolume: number;
  subtitlesOnly: boolean;
}

/**
 * Hybrid announcer: plays optional pre-recorded MP3 clips from
 * /public/audio/announcer (mapped in manifest.json) and falls back to the
 * Web Speech API out of the box. Captions are always emitted so the lower-third
 * banner stays in sync and works with sound off.
 */
class AnnouncerEngine {
  onCaption: ((caption: CaptionState | null) => void) | null = null;
  private options: AnnouncerOptions = { enabled: true, voiceVolume: 0.75, subtitlesOnly: false };
  private queue: QueueItem[] = [];
  private active = false;
  private cooldowns = new Map<string, number>();
  private lastVariant = new Map<AnnouncerKey, number>();
  private manifest: Record<string, string> = {};
  private manifestRequested = false;
  private activeAudio: HTMLAudioElement | null = null;
  private finishTimer: number | null = null;
  private captionSeq = 0;
  private customSeq = 0;

  configure(options: Partial<AnnouncerOptions>): void {
    this.options = { ...this.options, ...options };
    if (this.activeAudio) this.activeAudio.volume = clamp(this.options.voiceVolume, 0, 1);
    if (!this.options.enabled) this.stop();
  }

  preload(): void {
    if (this.manifestRequested || typeof window === 'undefined') return;
    this.manifestRequested = true;
    fetch('/audio/announcer/manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: unknown) => {
        if (json && typeof json === 'object') {
          const clips = (json as { clips?: Record<string, string> }).clips;
          if (clips && typeof clips === 'object') this.manifest = clips;
        }
      })
      .catch(() => {
        /* manifest is optional */
      });
  }

  announce(key: AnnouncerKey, opts: AnnounceOptions = {}): void {
    // Captions are always emitted; `enabled` only gates voice playback (see pump/speak).
    const lines = ANNOUNCER_LINES[key];
    const customText = opts.text?.trim();
    if ((!lines || !lines.length) && !customText) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cdKey = opts.cooldownKey ?? key;
    const until = this.cooldowns.get(cdKey) ?? 0;
    if (now < until) return;
    this.cooldowns.set(cdKey, now + (opts.cooldownMs ?? 5000));

    let idx = 0;
    let text = customText ?? '';
    if (!customText) {
      if (opts.variant !== undefined) {
        idx = Math.abs(opts.variant) % lines.length;
      } else {
        const last = this.lastVariant.get(key) ?? -1;
        idx = (last + 1 + Math.floor(Math.random() * Math.max(1, lines.length - 1))) % lines.length;
        if (lines.length > 1 && idx === last) idx = (idx + 1) % lines.length;
      }
      this.lastVariant.set(key, idx);
      text = lines[idx];
    }
    const item: QueueItem = {
      key,
      lineId: customText ? `custom-${++this.customSeq}` : announcerLineId(key, idx),
      text,
      priority: opts.priority ?? 1,
    };
    if (opts.interrupt) {
      this.cancelCurrent(false);
    }
    // Keep the queue short: drop the lowest priority item if it grows.
    this.queue.push(item);
    this.queue.sort((a, b) => b.priority - a.priority);
    if (this.queue.length > 4) this.queue.length = 4;
    this.pump();
  }

  stop(): void {
    this.queue = [];
    this.cancelCurrent(true);
  }

  private cancelCurrent(clearCaption: boolean): void {
    if (this.finishTimer !== null) {
      window.clearTimeout(this.finishTimer);
      this.finishTimer = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
      } catch {
        /* ignore */
      }
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
    this.active = false;
    if (clearCaption && this.onCaption) this.onCaption(null);
  }

  private estimateMs(text: string): number {
    return Math.max(2000, text.length * 58 + 1000);
  }

  private pump(): void {
    if (this.active) return;
    const item = this.queue.shift();
    if (!item) return;
    this.active = true;
    const id = ++this.captionSeq;
    if (this.onCaption) this.onCaption({ text: item.text, id });
    const estMs = this.estimateMs(item.text);
    let finished = false;
    const finish = (extraMs: number) => {
      if (finished) return;
      finished = true;
      if (this.finishTimer !== null) window.clearTimeout(this.finishTimer);
      this.finishTimer = window.setTimeout(() => {
        this.active = false;
        this.activeAudio = null;
        if (!this.queue.length && this.onCaption) this.onCaption(null);
        this.pump();
      }, extraMs);
    };

    const clip = this.manifest[item.lineId];
    if (clip && this.options.enabled && !this.options.subtitlesOnly && this.options.voiceVolume > 0.01) {
      try {
        const audio = new Audio(`/audio/announcer/${clip}`);
        audio.volume = clamp(this.options.voiceVolume, 0, 1);
        this.activeAudio = audio;
        let fellBack = false;
        const fallback = () => {
          if (fellBack || finished) return;
          fellBack = true;
          this.activeAudio = null;
          this.speak(item.text, finish, estMs);
        };
        audio.onended = () => {
          if (this.activeAudio === audio) this.activeAudio = null;
          finish(750);
        };
        audio.onerror = fallback;
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(fallback);
        // Safety net in case neither event fires.
        this.finishTimer = window.setTimeout(() => {
          if (!finished && this.activeAudio === audio) finish(0);
        }, 14000);
        return;
      } catch {
        /* fall through to speech */
      }
    }
    this.speak(item.text, finish, estMs);
  }

  private speak(text: string, finish: (extraMs: number) => void, estMs: number): void {
    const canSpeak =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined' &&
      this.options.enabled &&
      !this.options.subtitlesOnly &&
      this.options.voiceVolume > 0.01;
    if (!canSpeak) {
      this.finishTimer = window.setTimeout(() => finish(0), Math.min(estMs, 5200));
      return;
    }
    try {
      const synth = window.speechSynthesis;
      const utt = new SpeechSynthesisUtterance(text);
      utt.rate = 1.08;
      utt.pitch = 0.95;
      utt.volume = clamp(this.options.voiceVolume, 0, 1);
      const voices = synth.getVoices();
      const preferred =
        voices.find((v) => /^en[-_]/i.test(v.lang) && /(male|daniel|alex|fred|google uk english male|guy)/i.test(v.name)) ??
        voices.find((v) => /^en[-_](US|GB)/i.test(v.lang)) ??
        voices.find((v) => /^en/i.test(v.lang));
      if (preferred) utt.voice = preferred;
      let ended = false;
      const done = () => {
        if (ended) return;
        ended = true;
        finish(650);
      };
      utt.onend = done;
      utt.onerror = done;
      synth.speak(utt);
      // Hard safety cap — some browsers never fire onend.
      this.finishTimer = window.setTimeout(() => {
        if (!ended) done();
      }, estMs + 1800);
    } catch {
      this.finishTimer = window.setTimeout(() => finish(0), Math.min(estMs, 5200));
    }
  }
}

export const announcer = new AnnouncerEngine();
