/**
 * Synthesized sound for the whole app. Everything is generated with Web Audio,
 * so there are no audio files to download or redistribute.
 *
 * Effects use layered oscillators, pitch sweeps, and filtered noise to sound
 * cartoony and bright. A quiet chiptune loop can play under the arcade.
 * Sound follows the Settings toggle (setEnabled); music has its own toggle.
 */

const STEP = 0.125; // one 16th note at 120 BPM
const ARP = [220, 261.63, 329.63, 392, 329.63, 261.63, 220, 293.66];
const BASS = [110, 87.31, 130.81, 98];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = true;
  private musicOn = true;
  private musicPlaying = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextNote = 0;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isMusicOn() {
    return this.musicOn;
  }

  /** Turns the background loop on or off. Remembered for this visit. */
  public setMusic(on: boolean) {
    this.musicOn = on;
    if (!on) this.stopMusic();
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private out(ctx: AudioContext): AudioNode {
    return this.master ?? ctx.destination;
  }

  private tone(freq: number, delay: number, duration: number, type: OscillatorType, vol: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Pitch glide from f0 to f1: the "boing", "pew", and "pop" shapes. */
  private sweep(f0: number, f1: number, delay: number, duration: number, type: OscillatorType, vol: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBuffer(ctx: AudioContext) {
    if (!this.noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 0.6);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.noiseBuf;
  }

  /** Filtered noise: splashes, crunches, whooshes, and hits. */
  private noise(delay: number, duration: number, vol: number, filter: BiquadFilterType, f0: number, f1 = f0, q = 0.8) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.Q.value = q;
    biquad.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) biquad.frequency.exponentialRampToValueAtTime(f1, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(biquad);
    biquad.connect(gain);
    gain.connect(this.out(ctx));
    src.start(now, Math.random() * 0.3);
    src.stop(now + duration + 0.02);
  }

  // ---- Existing app sounds (names unchanged) ----

  public tap() {
    this.tone(540, 0, 0.06, "sine", 0.045);
  }

  /** Soft two-note chime for a new message. */
  public notify() {
    this.tone(880, 0, 0.12, "sine", 0.035);
    this.tone(1174.66, 0.1, 0.18, "sine", 0.03);
  }

  public unlock() {
    this.tone(523.25, 0, 0.14, "triangle", 0.06);
    this.tone(659.25, 0.07, 0.16, "triangle", 0.065);
    this.tone(783.99, 0.14, 0.24, "sine", 0.07);
  }

  /** Soft rising chime for the power-on sequence. */
  public powerOn() {
    this.tone(196, 0, 0.5, "sine", 0.035);
    this.tone(392, 0.12, 0.6, "triangle", 0.04);
    this.tone(587.33, 0.3, 0.8, "sine", 0.045);
  }

  /** Falling tones for shutting down. */
  public powerOff() {
    this.tone(587.33, 0, 0.25, "sine", 0.04);
    this.tone(392, 0.16, 0.3, "triangle", 0.035);
    this.tone(196, 0.36, 0.5, "sine", 0.03);
  }

  public lock() {
    this.tone(440, 0, 0.08, "sine", 0.045);
    this.tone(329.63, 0.05, 0.12, "sine", 0.04);
  }

  public appOpen() {
    this.sweep(380, 720, 0, 0.12, "triangle", 0.04);
    this.tone(640, 0.05, 0.12, "sine", 0.05);
  }

  public envelopeOpen() {
    this.noise(0, 0.12, 0.03, "highpass", 2400, 6000);
    this.tone(392.0, 0, 0.15, "sine", 0.045);
    this.tone(493.88, 0.08, 0.18, "triangle", 0.05);
    this.tone(587.33, 0.16, 0.28, "sine", 0.05);
  }

  public starChime(step: number) {
    const notes = [523.25, 587.33, 659.25, 783.99, 987.77];
    this.tone(notes[step % notes.length], 0, 0.24, "triangle", 0.065);
    this.tone(notes[step % notes.length] * 2, 0.01, 0.12, "sine", 0.02);
  }

  public secretUnlock() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, i * 0.075, 0.35, "triangle", 0.06);
    });
  }

  public flowerBloom() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.tone(n, i * 0.09, 0.48, "sine", 0.055);
    });
    this.noise(0.02, 0.2, 0.02, "bandpass", 3000, 5000, 1.2);
  }

  // ---- Arcade effects ----

  /** Bouncy upward chirp. */
  public jump() {
    this.sweep(320, 760, 0, 0.16, "triangle", 0.07);
    this.noise(0, 0.05, 0.02, "highpass", 1800);
  }

  /** Soft thud on landing. */
  public land() {
    this.sweep(180, 90, 0, 0.1, "sine", 0.07);
    this.noise(0, 0.05, 0.03, "lowpass", 700);
  }

  /** Two bright notes for a coin or a star. */
  public coin() {
    this.tone(988, 0, 0.08, "square", 0.03);
    this.tone(1319, 0.07, 0.16, "square", 0.03);
    this.tone(1976, 0.12, 0.12, "sine", 0.015);
  }

  /** Pitch rises with each catch in a chain. */
  public catchNote(step: number) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    this.tone(scale[step % scale.length], 0, 0.14, "triangle", 0.06);
    this.noise(0, 0.04, 0.02, "highpass", 4000);
  }

  /** Bubbly pop: a bubble, a brick break, or a whack. */
  public pop(pitch = 1) {
    this.sweep(700 * pitch, 260 * pitch, 0, 0.09, "sine", 0.07);
  }

  /** Water splash for a fish landing or a fall. */
  public splash() {
    this.noise(0, 0.32, 0.12, "lowpass", 1400, 300, 0.7);
    this.sweep(420, 140, 0, 0.3, "sine", 0.05);
  }

  /** Short grunt-like hit for taking damage. */
  public hit() {
    this.sweep(260, 70, 0, 0.26, "sawtooth", 0.06);
    this.noise(0, 0.16, 0.1, "bandpass", 500, 200, 1.5);
  }

  /** Crisp crunch for a block or a bee. */
  public crunch() {
    this.noise(0, 0.08, 0.12, "bandpass", 1600, 900, 2);
    this.tone(180, 0, 0.06, "square", 0.03);
  }

  /** Air whoosh for a swipe or a fast move. */
  public swoosh() {
    this.noise(0, 0.18, 0.05, "bandpass", 700, 2600, 1.1);
  }

  /** Paddle or wall bounce. */
  public bounce() {
    this.sweep(260, 520, 0, 0.07, "triangle", 0.06);
  }

  /** Brick break: pitch climbs with the row so a combo sounds like a melody. */
  public brick(step: number) {
    const scale = [392, 440, 523.25, 587.33, 659.25, 783.99];
    this.tone(scale[step % scale.length], 0, 0.1, "square", 0.025);
    this.noise(0, 0.05, 0.04, "highpass", 3000);
  }

  /** Mole whack: a quick thump and a wobble. */
  public whack() {
    this.noise(0, 0.06, 0.09, "lowpass", 900, 300);
    this.sweep(520, 160, 0, 0.1, "square", 0.04);
  }

  /** Small tick for the timer in the last seconds. */
  public tick() {
    this.tone(1200, 0, 0.03, "sine", 0.025);
  }

  /** Upbeat fanfare. */
  public win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, i * 0.09, 0.22, "square", 0.025);
      this.tone(n / 2, i * 0.09, 0.22, "triangle", 0.035);
    });
  }

  /** Sad slide down for game over. */
  public lose() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.tone(n, i * 0.16, 0.3, "triangle", 0.05);
    });
  }

  // ---- Background loop ----

  public startMusic() {
    if (!this.musicOn || this.musicPlaying) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    this.musicPlaying = true;
    this.nextNote = ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 25);
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || !this.musicPlaying) return;
    // After a pause (sound off, tab hidden), skip ahead instead of replaying missed notes.
    if (this.nextNote < ctx.currentTime) this.nextNote = ctx.currentTime + 0.05;
    while (this.nextNote < ctx.currentTime + 0.15) {
      this.playStep(this.musicStep, this.nextNote);
      this.nextNote += STEP;
      this.musicStep = (this.musicStep + 1) % 32;
    }
  }

  private playStep(step: number, when: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const at = when - ctx.currentTime;
    if (step % 2 === 0) {
      this.tone(ARP[(step / 2) % ARP.length], at, 0.2, "triangle", 0.018);
    }
    if (step % 8 === 0) {
      this.tone(BASS[(step / 8) % BASS.length], at, 0.46, "sine", 0.03);
    }
    if (step === 12 || step === 28) {
      this.tone(659.25, at, 0.36, "sine", 0.01);
    }
    if (step % 4 === 2) {
      this.noise(at, 0.03, 0.006, "highpass", 7000);
    }
  }
}

export const sound = new SoundEngine();
