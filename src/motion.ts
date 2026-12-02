import { flushSync } from "react-dom";

/** True when the device asks for less motion (Settings > Accessibility > Reduce motion). */
export function prefersReducedMotion(): boolean {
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
