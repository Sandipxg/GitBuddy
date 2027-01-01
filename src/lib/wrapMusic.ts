/**
 * Background music for GitHub Wrap (T-060): an original, upbeat loop
 * synthesised live with the Web Audio API (no audio files, nothing licensed).
 *
 * I–vi–IV–V in C at 120 bpm. Layers come in with the story's energy:
 *   0  intro:   warm pad and a soft arpeggio
 *   1  groove:  + kick, clap, hats and a bouncy bass
 *   2  hook:    + the melody and a shaker
 *   3  peak:    + sparkle arpeggio and open hats (fire, badges, the reveal)
 * `cue("whoosh")` marks a slide change; `cue("reveal")` a rising sweep and a
 * crash for the big moment. A compressor glues the mix; the melody gets a
 * little echo. Browsers only allow sound after a tap, so `start()` must be
 * called from one.
 */

export type Energy = 0 | 1 | 2 | 3;

const BPM = 120;
const STEP = 60 / BPM / 4; // a sixteenth note, in seconds
const VOLUME = 0.2;

// One chord per bar (MIDI notes): C, Am, F, G.
const CHORDS = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
];
const ROOTS = [36, 33, 29, 31];
// The hook: two bars of eighth notes (MIDI, or null for a rest), over C–Am then F–G.
const HOOK: (number | null)[] = [
  72, null, 76, 79, 76, null, 74, 72,
  69, null, 72, 76, 74, null, 72, null,
  72, null, 77, 81, 79, 77, 76, null,
  74, null, 79, 83, 81, null, 79, null,
];

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class WrapMusic {
  private ctx: BaseAudioContext | null = null;
  private master: GainNode | null = null;
  private bus: AudioNode | null = null;
  private echo: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | undefined;
  private step = 0;
  private next = 0;
  private muted = false;
  private energy: Energy = 0;

  get running(): boolean {
    return this.ctx instanceof AudioContext && this.ctx.state === "running";
  }

  /** Starts (or resumes) the loop. Call from a user gesture. */
  start(): void {
    if (this.ctx instanceof AudioContext) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.wire(ctx, ctx.destination, !this.muted);
    this.next = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  /** How full the music is: follows the story (see the file comment). */
  setEnergy(level: Energy): void {
    this.energy = level;
  }

  /** A one-off sound for a moment in the story. */
  cue(kind: "whoosh" | "reveal"): void {
    const ctx = this.ctx;
    if (!ctx || (ctx instanceof AudioContext && ctx.state !== "running")) return;
    const t = ctx.currentTime + 0.01;
    if (kind === "whoosh") this.whoosh(t);
    else this.reveal(t);
  }

  pause(): void {
    if (this.ctx instanceof AudioContext) void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx instanceof AudioContext) void this.ctx.resume();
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
    if (!(ctx instanceof AudioContext) || !this.master) return;
    const t = ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 0.4);
    window.setTimeout(() => void ctx.close(), 500);
  }

  /**
   * Renders the music offline (for previews and tests): `plan` lists
   * [seconds, energy] changes; a reveal cue can be placed with `revealAt`.
   */
  async render(seconds: number, plan: [number, Energy][], revealAt?: number): Promise<AudioBuffer> {
    const sampleRate = 44100;
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
    this.wire(ctx, ctx.destination, true);
    this.next = 0.05;
    this.step = 0;
    const changes = [...plan].sort((a, b) => a[0] - b[0]);
    while (this.next < seconds) {
      const now = changes.filter(([at]) => at <= this.next).pop();
      if (now) this.energy = now[1];
      this.play(this.step, this.next);
      if (changes.some(([at]) => at > this.next - STEP && at <= this.next)) this.whoosh(this.next);
      if (revealAt !== undefined && revealAt > this.next - STEP && revealAt <= this.next) this.reveal(this.next);
      this.next += STEP;
      this.step = (this.step + 1) % 128;
    }
    return ctx.startRendering();
  }

  /* -------------------------------------------------------------- mixing */

  private wire(ctx: BaseAudioContext, out: AudioNode, audible: boolean) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    comp.connect(this.master).connect(out);
    this.bus = comp;
    if (audible) this.master.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 1.2);

    // A dotted-eighth echo for the melody and sparkles.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = STEP * 3;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3200;
    delay.connect(lp).connect(fb).connect(delay);
    lp.connect(wet).connect(comp);
    this.echo = delay;

    const len = Math.floor(ctx.sampleRate * 0.5);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!(ctx instanceof AudioContext) || ctx.state !== "running") return;
    while (this.next < ctx.currentTime + 0.12) {
      this.play(this.step, this.next);
      this.next += STEP;
      this.step = (this.step + 1) % 128;
    }
  }

  /* -------------------------------------------------------------- arrangement */

  private play(s: number, t: number) {
    const e = this.energy;
    const bar = Math.floor(s / 16) % 4;
    const chord = CHORDS[bar];
    const inBar = s % 16;

    if (inBar === 0) this.pad(chord, t, STEP * 16, e === 0 ? 0.05 : 0.04);
    // Soft arpeggio, always.
    if (s % 2 === 0) {
      const note = chord[(s / 2) % 3] + 12;
      this.pluck(note, t, STEP * 1.5, e === 0 ? 0.045 : 0.03, 2600, false);
    }
    if (e >= 1) {
      if (s % 4 === 0) this.kick(t);
      if (s % 8 === 4) this.clap(t);
      if (s % 2 === 1) this.hat(t, s % 4 === 3 ? 0.05 : 0.028, e >= 3 && s % 8 === 7 ? 0.16 : 0.04);
      // Bouncy octave bass on eighths.
      if (s % 2 === 0) {
        const root = ROOTS[bar] + (s % 4 === 2 ? 12 : 0);
        this.bass(root, t, STEP * 1.6);
      }
    }
    if (e >= 2) {
      if (s % 2 === 1) this.shaker(t);
      const hook = HOOK[(s / 2) % HOOK.length];
      if (s % 2 === 0 && hook !== null && hook !== undefined) this.pluck(hook, t, STEP * 1.8, 0.09, 3800, true, 0.006);
    }
    if (e >= 3) {
      const sparkle = chord[(s + (s >> 2)) % 3] + 24;
      this.pluck(sparkle, t, STEP * 0.9, 0.022, 6000, true);
      if (s % 128 === 0) this.crash(t, 0.06, 0.9);
    }
  }

  /* -------------------------------------------------------------- voices */

  private env(t: number, peak: number, attack: number, dur: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }

  private pluck(midi: number, t: number, dur: number, vol: number, cutoff: number, toEcho: boolean, vibrato = 0) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = freq(midi);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 6;
      depth.gain.value = freq(midi) * vibrato;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(cutoff * 0.35, t + dur);
    const g = this.env(t, vol, 0.005, dur);
    osc.connect(f).connect(g).connect(this.bus!);
    if (toEcho) g.connect(this.echo!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private pad(chord: number[], t: number, dur: number, vol: number) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 1500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.35);
    g.gain.setValueAtTime(vol, t + dur - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(this.bus!);
    for (const n of chord) {
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = freq(n);
        osc.detune.value = detune;
        osc.connect(f);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      }
    }
  }

  private bass(midi: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq(midi);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(220, t + dur);
    f.Q.value = 4;
    const g = this.env(t, 0.22, 0.004, dur);
    osc.connect(f).connect(g).connect(this.bus!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g = this.env(t, 0.7, 0.002, 0.26);
    osc.connect(g).connect(this.bus!);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  private burst(t: number, dur: number, vol: number, type: BiquadFilterType, hz: number, q = 1) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    const g = this.env(t, vol, 0.002, dur);
    src.connect(f).connect(g).connect(this.bus!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private hat(t: number, vol: number, dur: number) {
    this.burst(t, dur, vol, "highpass", 7500);
  }

  private shaker(t: number) {
    this.burst(t, 0.05, 0.03, "bandpass", 6000, 2);
  }

  private clap(t: number) {
    // Three quick bursts make a clap.
    for (const d of [0, 0.012, 0.024]) this.burst(t + d, 0.12, 0.16, "bandpass", 1500, 1.2);
  }

  private crash(t: number, vol: number, dur = 1.6) {
    this.burst(t, dur, vol, "highpass", 4000);
  }

  private whoosh(t: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 3;
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(5000, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    src.connect(f).connect(g).connect(this.bus!);
    src.start(t);
    src.stop(t + 0.45);
  }

  private reveal(t: number) {
    // A rising sweep into a crash and a bright major chord.
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq(48), t);
    osc.frequency.exponentialRampToValueAtTime(freq(84), t + 0.6);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(6000, t + 0.6);
    const g = this.env(t, 0.06, 0.4, 0.65);
    osc.connect(f).connect(g).connect(this.bus!);
    osc.start(t);
    osc.stop(t + 0.7);
    this.crash(t + 0.6, 0.2);
    for (const n of [72, 76, 79, 84]) this.pluck(n, t + 0.6, 1.2, 0.05, 5000, true);
  }
}
