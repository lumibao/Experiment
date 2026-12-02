/** Shared types and helpers for the Pixel Arcade games. */

/** Logical canvas size shared by every game (portrait phone screen). */
export const W = 180;
export const H = 260;

export type GameId = "star" | "fishing" | "runner" | "gem" | "snake" | "breaker" | "mole";

export interface GameLogic {
  /** Advance the simulation by dt seconds. */
  update(dt: number): void;
  /** Paint the current frame onto the logical W x H canvas. */
  draw(g: CanvasRenderingContext2D): void;
  /** Pointer input in logical canvas coordinates. */
  pointer(type: "down" | "move" | "up", x: number, y: number): void;
  /** Keyboard input. `code` is the KeyboardEvent code (e.g. "ArrowLeft"). */
  key(code: string, down: boolean): void;
  readonly over: boolean;
  /** Optional stage name for tests and debugging (e.g. "wait" | "bite"). */
  readonly phase?: string;
  readonly score: number;
  /** Event tags for achievements, e.g. "golden", "jumps10", "chain". */
  readonly flags: Set<string>;
}

export function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export function rand(lo: number, hi: number) {
  return lo + Math.random() * (hi - lo);
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** Draw a text label in the pixel font used across the arcade. */
export function label(g: CanvasRenderingContext2D, text: string, x: number, y: number, color = "#FBF7FE", align: CanvasTextAlign = "left") {
  g.font = "8px monospace";
  g.textBaseline = "top";
  g.textAlign = align;
  g.fillStyle = "rgba(8,6,15,0.7)";
  g.fillText(text, x + 1, y + 1);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** Night-garden backdrop shared by the games. */
export function backdrop(g: CanvasRenderingContext2D, top = "#0B0914", bottom = "#171126") {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
}
