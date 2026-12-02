import { prefersReducedMotion } from "../motion";
/**
 * Shared look for the arcade and the adventure: particles, floating popups,
 * screen shake, pixel sprites, and a parallax night sky. Everything is drawn
 * with rectangles, so the pixel texture stays crisp at any size.
 */
import { H, W, label } from "./engine";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
  star: boolean;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface BurstOpts {
  speed?: number;
  life?: number;
  size?: number;
  gravity?: number;
  star?: boolean;
}

const MAX_PARTICLES = 420;

class Fx {
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private shakeAmt = 0;
  private time = 0;

  reset() {
    this.particles = [];
    this.popups = [];
    this.shakeAmt = 0;
  }

  /** Scatter a burst of pixel squares (or sparkle stars) from a point. */
  burst(x: number, y: number, color: string, count = 10, opts: BurstOpts = {}) {
    const speed = opts.speed ?? 70;
    // Keep the particle pool bounded on low-end phones: drop the oldest first.
    const overflow = this.particles.length + count - MAX_PARTICLES;
    if (overflow > 0) this.particles.splice(0, overflow);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = (opts.life ?? 0.6) * (0.7 + Math.random() * 0.6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (opts.gravity ? 20 : 0),
        life,
        max: life,
        color,
        size: opts.size ?? 2,
        gravity: opts.gravity ?? 180,
        star: opts.star ?? false,
      });
    }
  }

  /** Floats a short word up and fades it out ("+1", "LEVEL 2"). */
  popup(x: number, y: number, text: string, color = "#F3E6C8") {
    this.popups.push({ x, y, text, color, life: 0.9 });
  }

  /** Jolts the screen. Amount is in logical pixels and fades quickly. */
  shake(amount: number) {
    if (prefersReducedMotion()) return;
    this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  /** Current shake offset to apply before drawing the scene. */
  offset(): [number, number] {
    if (this.shakeAmt < 0.2) return [0, 0];
    return [Math.round((Math.random() * 2 - 1) * this.shakeAmt), Math.round((Math.random() * 2 - 1) * this.shakeAmt)];
  }

  step(dt: number) {
    this.time += dt;
    this.shakeAmt *= Math.exp(-dt * 14);
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 2.2;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const q of this.popups) {
      q.life -= dt;
      q.y -= 22 * dt;
    }
    this.popups = this.popups.filter((q) => q.life > 0);
  }

  render(g: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      g.globalAlpha = a;
      g.fillStyle = p.color;
      if (p.star) {
        const s = p.size;
        g.fillRect(Math.round(p.x) - s, Math.round(p.y), s * 2 + 1, 1);
        g.fillRect(Math.round(p.x), Math.round(p.y) - s, 1, s * 2 + 1);
      } else {
        g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }
    g.globalAlpha = 1;
    for (const q of this.popups) {
      g.globalAlpha = Math.min(1, q.life * 2);
      label(g, q.text, Math.round(q.x), Math.round(q.y), q.color, "center");
    }
    g.globalAlpha = 1;
  }

  get clock() {
    return this.time;
  }
}

export const fx = new Fx();

/** Draw a pixel sprite from string rows and a palette. Each char is one pixel. */
export function sprite(
  g: CanvasRenderingContext2D,
  rows: readonly string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  scale = 1,
  opts: { sx?: number; sy?: number; flip?: boolean; alpha?: number } = {},
) {
  const sx = (opts.sx ?? 1) * scale;
  const sy = (opts.sy ?? 1) * scale;
  const width = Math.max(...rows.map((r) => r.length));
  if (opts.alpha !== undefined) g.globalAlpha = opts.alpha;
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const c = palette[row[rx]];
      if (!c) continue;
      const col = opts.flip ? width - 1 - rx : rx;
      g.fillStyle = c;
      g.fillRect(Math.round(x + col * sx), Math.round(y + ry * sy), Math.ceil(sx), Math.ceil(sy));
    }
  });
  if (opts.alpha !== undefined) g.globalAlpha = 1;
}

/** Filled pixel circle: rows of rectangles, so it reads as pixel art, not a smooth arc. */
export function pixelCircle(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  g.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    g.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

/** Night sky: gradient, twinkling stars, and a pixel moon. */
export function nightSky(g: CanvasRenderingContext2D, opts: { top?: string; bottom?: string; moon?: boolean } = {}) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, opts.top ?? "#0B0914");
  grad.addColorStop(0.7, opts.bottom ?? "#1B1335");
  grad.addColorStop(1, "#241845");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  const t = fx.clock;
  for (let i = 0; i < 26; i++) {
    const x = (i * 53) % W;
    const y = (i * 37) % (H - 90);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1 + (i % 3) * 0.4) + i));
    g.globalAlpha = tw;
    g.fillStyle = i % 5 === 0 ? "#F3E6C8" : "#D3C2EE";
    g.fillRect(x, y, 1, 1);
    if (i % 7 === 0) {
      g.fillRect(x - 1, y, 3, 1);
      g.fillRect(x, y - 1, 1, 3);
    }
  }
  g.globalAlpha = 1;

  if (opts.moon !== false) {
    const bob = Math.sin(t * 0.4) * 1.5;
    g.globalAlpha = 0.18;
    pixelCircle(g, 146, 38 + bob, 18, "#F3E6C8");
    g.globalAlpha = 1;
    pixelCircle(g, 146, 38 + bob, 11, "#F3E6C8");
    pixelCircle(g, 142, 35 + bob, 2, "#E9D9B0");
    pixelCircle(g, 150, 42 + bob, 3, "#E9D9B0");
  }
}

/** Layered rolling hills for parallax depth. */
export function hills(g: CanvasRenderingContext2D, offset: number, base: number, amp: number, freq: number, color: string) {
  g.fillStyle = color;
  for (let x = 0; x < W; x++) {
    const y = Math.round(base + Math.sin((x + offset) * freq) * amp + Math.sin((x + offset) * freq * 2.3) * amp * 0.35);
    g.fillRect(x, y, 1, H - y);
  }
}

/** Cartoon cloud with a grumpy face (used as the "bad" item in Star Catcher). */
export function grumpyCloud(g: CanvasRenderingContext2D, x: number, y: number) {
  g.fillStyle = "#4A3B66";
  g.fillRect(x - 8, y - 1, 16, 6);
  g.fillRect(x - 5, y - 5, 10, 5);
  g.fillRect(x - 11, y + 1, 4, 3);
  g.fillRect(x + 7, y + 1, 4, 3);
  g.fillStyle = "#6E55A0";
  g.fillRect(x - 6, y - 1, 12, 1);
  g.fillStyle = "#FBF7FE";
  g.fillRect(x - 4, y + 1, 2, 2);
  g.fillRect(x + 2, y + 1, 2, 2);
  g.fillStyle = "#24153B";
  g.fillRect(x - 3, y + 2, 1, 1);
  g.fillRect(x + 3, y + 2, 1, 1);
  g.fillRect(x - 2, y + 4, 4, 1);
  g.fillRect(x - 3, y + 3, 1, 1);
  g.fillRect(x + 2, y + 3, 1, 1);
}
