import { useRef, type PointerEvent as ReactPointerEvent } from "react";

export type SwipeDir = "up" | "down" | "left" | "right";

export interface SwipeOptions {
  /** Directions this gesture may commit to. Other movement is ignored, so scrolling is never hijacked. */
  directions: SwipeDir[];
  /** Called while the finger moves. progress is the distance travelled in the committed direction (never negative). */
  onMove?: (progress: number, dir: SwipeDir) => void;
  onCommit: (dir: SwipeDir) => void;
  onCancel?: () => void;
  /** A press that never became a swipe. */
  onTap?: () => void;
  /** Return true where a drag must not start. Defaults to buttons, links and inputs. */
  ignore?: (target: Element) => boolean;
  /** Finger travel (px) before the direction is decided. */
  lockDistance?: number;
  /** Travel (px) that commits a slow drag. */
  commitDistance?: number;
  /** Speed (px per ms) that commits a short flick. */
  flickVelocity?: number;
}

export interface SwipeHandlers {
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => void;
}

const DEFAULT_IGNORE = "button, a, input, textarea, select, [data-no-swipe]";
/** A finger that stopped moving this long ago releases with zero velocity. */
const STALE_MS = 90;

interface Tracker {
  active: boolean;
  locked: boolean;
  dir: SwipeDir | null;
  x0: number;
  y0: number;
  lastP: number;
  lastT: number;
  vel: number;
}

/**
 * One gesture system for the whole phone: direction lock, live progress for
 * finger-following motion, flick detection, edge-aware commits, and clean cancellation.
 */
export function useSwipe(options: SwipeOptions): SwipeHandlers {
  const optRef = useRef(options);
  optRef.current = options;
  const t = useRef<Tracker>({ active: false, locked: false, dir: null, x0: 0, y0: 0, lastP: 0, lastT: 0, vel: 0 });

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.target as Element;
    const o = optRef.current;
    const blocked = o.ignore ? o.ignore(el) : !!el.closest?.(DEFAULT_IGNORE);
    if (blocked) return;
    const s = t.current;
    s.active = true;
    s.locked = false;
    s.dir = null;
    s.x0 = e.clientX;
    s.y0 = e.clientY;
    s.lastP = 0;
    s.lastT = performance.now();
    s.vel = 0;
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const s = t.current;
    if (!s.active) return;
    const o = optRef.current;
    const dx = e.clientX - s.x0;
    const dy = e.clientY - s.y0;
    if (!s.locked) {
      if (Math.hypot(dx, dy) < (o.lockDistance ?? 8)) return;
      const dir: SwipeDir = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? "up" : "down") : dx < 0 ? "left" : "right";
      if (!o.directions.includes(dir)) {
        // Wrong way for this surface: give the gesture back to the browser (scrolling, text selection).
        s.active = false;
        return;
      }
      s.locked = true;
      s.dir = dir;
      s.lastT = performance.now();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Capture is best-effort; the gesture still works without it.
      }
    }
    const dir = s.dir as SwipeDir;
    const raw = dir === "up" ? -dy : dir === "down" ? dy : dir === "left" ? -dx : dx;
    const p = Math.max(0, raw);
    const now = performance.now();
    const dt = now - s.lastT;
    if (dt > 0) {
      const inst = (p - s.lastP) / dt;
      s.vel = s.vel * 0.6 + inst * 0.4;
    }
    s.lastP = p;
    s.lastT = now;
    o.onMove?.(p, dir);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    void e;
    const s = t.current;
    if (!s.active) return;
    s.active = false;
    const o = optRef.current;
    if (!s.locked || !s.dir) {
      o.onTap?.();
      return;
    }
    const dir = s.dir;
    const vel = performance.now() - s.lastT > STALE_MS ? 0 : s.vel;
    const commit = o.commitDistance ?? 96;
    const flick = o.flickVelocity ?? 0.6;
    s.locked = false;
    s.dir = null;
    if (s.lastP >= commit || (vel >= flick && s.lastP > 14)) o.onCommit(dir);
    else o.onCancel?.();
  };

  const onPointerCancel = () => {
    const s = t.current;
    const wasLocked = s.active && s.locked;
    s.active = false;
    s.locked = false;
    s.dir = null;
    if (wasLocked) optRef.current.onCancel?.();
  };

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
}
