import { flushSync } from "react-dom";

/** "system" follows the device's reduce-motion setting. "reduced" is the in-app Quick Settings choice. */
export type MotionMode = "system" | "reduced";

let motionMode: MotionMode = "system";

export function setMotionMode(mode: MotionMode): void {
  motionMode = mode;
}

/** True when animations should be cut down to fades or skipped. */
export function prefersReducedMotion(): boolean {
  if (motionMode === "reduced") return true;
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Apply a React state change inside a View Transition when the browser supports it.
 * flushSync makes React commit the new screen before the browser takes its snapshot.
 * Unsupported browsers, and users who ask for reduced motion, get an instant update.
 */
export function transitionSwap(update: () => void): void {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!doc.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}
