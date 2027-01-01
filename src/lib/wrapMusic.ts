/**
 * Background music for GitHub Wrap: an original, upbeat loop synthesised live
 * with the Web Audio API (no audio files, nothing licensed).
 *
 * C – G – Am – F, 116 bpm: a soft pad, a bass line, a plucky arpeggio, and a
 * light kick / clap / hi-hat groove. Browsers only allow sound after a tap or
 * click, so `start()` must be called from one.
 */

const BPM = 116;
const STEP = 60 / BPM / 4; // one sixteenth note, in seconds
const VOLUME = 0.16;

// MIDI notes: root position triads, one per bar.
const CHORDS = [
  [60, 64, 67], // C
  [55, 59, 62], // G
  [57, 60, 64], // Am
  [53, 57, 60], // F
];
// Arpeggio pattern (indexes into the chord, +12 = an octave up), one per eighth note.
const ARP = [0, 1, 2, 4, 3, 2, 1, 2];

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

type Ctx = AudioContext;

export class WrapMusic {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | undefined;
  private step = 0;
  private next = 0;
  private muted = false;

  get running(): boolean {
    return this.ctx?.state === "running";
  }

  /** Starts (or resumes) the loop. Call from a user gesture. */
  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    if (!this.muted) this.master.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 1.5);

    const len = Math.floor(ctx.sampleRate * 0.5);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.next = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  /** Pauses the audio clock (the loop carries on where it was on resume). */
  pause(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(muted ? 0 : VOLUME, t + 0.4);
  }

  stop(): void {
    window.clearInterval(this.timer);
    const ctx = this.ctx;
    this.ctx = null;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 0.4);
    window.setTimeout(() => void ctx.close(), 500);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    while (this.next < ctx.currentTime + 0.12) {
      this.play(this.step, this.next);
      this.next += STEP;
      this.step = (this.step + 1) % 64;
    }
  }

  private play(s: number, t: number) {
    const chord = CHORDS[Math.floor(s / 16) % 4];
    const inBar = s % 16;
    if (inBar === 0) this.pad(chord, t, STEP * 16);
    if (s % 4 === 0) this.kick(t);
    if (s % 8 === 4) this.clap(t);
    if (s % 2 === 1) this.hat(t, s % 4 === 3 ? 0.05 : 0.03);
    if (inBar % 4 === 0 || inBar === 14) this.tone("triangle", freq(chord[0] - 24), t, STEP * 3, 0.5);
    if (s % 2 === 0) {
      const k = ARP[(s / 2) % ARP.length];
      const note = k >= 3 ? chord[k - 3] + 12 : chord[k];
      this.tone("square", freq(note + 12), t, STEP * 1.6, 0.07, 2400);
    }
  }

  private tone(type: OscillatorType, hz: number, t: number, dur: number, vol: number, cutoff?: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out: AudioNode = g;
    if (cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cutoff;
      g.connect(f);
      out = f;
    }
    osc.connect(g);
    out.connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private pad(chord: number[], t: number, dur: number) {
    for (const n of chord) {
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq(n);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(this.master!);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  private burst(t: number, dur: number, vol: number, type: BiquadFilterType, hz: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private hat(t: number, vol: number) {
    this.burst(t, 0.04, vol, "highpass", 7000);
  }

  private clap(t: number) {
    this.burst(t, 0.14, 0.18, "bandpass", 1500);
  }
}
