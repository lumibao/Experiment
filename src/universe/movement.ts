/**
 * Character movement inside a scene. Positions are percent of the scene, so the same numbers work
 * on any phone size. Movement slides along walls, so a diagonal push into a rock still moves you
 * along it instead of stopping dead.
 */

export interface Vec {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Percent of the scene per second. */
export const MOVE_SPEED = 30;
/** Half the character's collision box, percent of the scene. */
export const HALF = { x: 2.4, y: 2.4 } as const;
/** Joystick or key input weaker than this is ignored, so a resting thumb does not drift. */
export const DEADZONE = 0.12;
export const LIMITS = { min: 4, max: 96 } as const;
/** How close (percent of the scene) the character must be to look at or touch something. */
export const REACH = 13;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function clampPos(p: Vec): Vec {
  return { x: clamp(p.x, LIMITS.min, LIMITS.max), y: clamp(p.y, LIMITS.min, LIMITS.max) };
}

/** Caps the length at 1 and drops tiny input. Diagonals are not faster than straight lines. */
export function normalizeInput(v: Vec): Vec {
  const m = Math.hypot(v.x, v.y);
  if (m < DEADZONE) return { x: 0, y: 0 };
  const k = Math.min(1, m) / m;
  return { x: v.x * k, y: v.y * k };
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function bodyBox(p: Vec): Box {
  return { x: p.x - HALF.x, y: p.y - HALF.y, w: HALF.x * 2, h: HALF.y * 2 };
}

export function isBlocked(p: Vec, blockers: Box[]): boolean {
  const b = bodyBox(p);
  return blockers.some((k) => overlaps(b, k));
}

/** Moves one frame. Axes are tried separately, which gives the wall-sliding behaviour. */
export function stepPosition(pos: Vec, input: Vec, dt: number, blockers: Box[]): Vec {
  const step = Math.min(Math.max(dt, 0), 0.05);
  const v = normalizeInput(input);
  let p = clampPos(pos);
  if (v.x === 0 && v.y === 0) return p;
  const tryX = clampPos({ x: p.x + v.x * MOVE_SPEED * step, y: p.y });
  if (!isBlocked(tryX, blockers)) p = tryX;
  const tryY = clampPos({ x: p.x, y: p.y + v.y * MOVE_SPEED * step });
  if (!isBlocked(tryY, blockers)) p = tryY;
  return p;
}

/** The closest item within reach, or null. Items that are already done can still be re-read. */
export function nearestWithin<T extends { x: number; y: number }>(pos: Vec, items: T[], reach = REACH): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const it of items) {
    const d = Math.hypot(it.x - pos.x, it.y - pos.y);
    if (d <= reach && d < bestD) {
      best = it;
      bestD = d;
    }
  }
  return best;
}
