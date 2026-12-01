class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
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
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public tap() {
    this.tone(540, 0, 0.06, "sine", 0.045);
  }

  public unlock() {
    this.tone(523.25, 0, 0.14, "triangle", 0.06);
    this.tone(659.25, 0.07, 0.16, "triangle", 0.065);
    this.tone(783.99, 0.14, 0.24, "sine", 0.07);
  }

  public lock() {
    this.tone(440, 0, 0.08, "sine", 0.045);
    this.tone(329.63, 0.05, 0.12, "sine", 0.04);
  }

  public appOpen() {
    this.tone(480, 0, 0.09, "triangle", 0.045);
    this.tone(640, 0.05, 0.12, "sine", 0.05);
  }

  public envelopeOpen() {
    this.tone(392.0, 0, 0.15, "sine", 0.045);
    this.tone(493.88, 0.08, 0.18, "triangle", 0.05);
    this.tone(587.33, 0.16, 0.28, "sine", 0.05);
  }

  public starChime(step: number) {
    const notes = [523.25, 587.33, 659.25, 783.99, 987.77];
    this.tone(notes[step % notes.length], 0, 0.24, "triangle", 0.065);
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
  }
}

export const sound = new SoundEngine();
