import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { AppId } from "../types";
import { prefersReducedMotion, transitionSwap } from "../motion";
import { EASE_OUT, LAUNCH_SPECS, centerBox, rectOf, tileRect, windowFrame, type OpenableApp, type Rect } from "./specs";

export interface Launch {
  kind: "open" | "close";
  app: OpenableApp;
  /** Where an opening app grows from (the tapped icon). Null means the screen centre. */
  origin: Rect | null;
}

const RECENT_LIMIT = 4;

/**
 * Owns which app is on screen and how it gets there.
 *
 * Opening: the Home Screen stays mounted underneath and blurs; the app window grows out of the
 * tapped icon. Closing reverses that and shrinks the window back into the app's icon. The app
 * stays mounted for the whole close, so its state is intact until the animation has finished.
 * A busy flag stops a second tap from starting another transition.
 */
export function useAppLaunch() {
  const [activeApp, setActiveApp] = useState<AppId>("home");
  const [launch, setLaunch] = useState<Launch | null>(null);
  const [recents, setRecents] = useState<OpenableApp[]>([]);
  const [recentsOpen, setRecentsOpen] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const homeRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  // A tap that arrives mid-transition (Back during an opening, or a tile during a closing) is
  // remembered and run once the current transition finishes, instead of being dropped.
  const queuedRef = useRef<(() => void) | null>(null);
  // Read by the stable callbacks below so they never act on a stale screen.
  const activeRef = useRef<AppId>("home");
  activeRef.current = activeApp;

  const touchRecent = useCallback((app: OpenableApp) => {
    setRecents((prev) => [app, ...prev.filter((a) => a !== app)].slice(0, RECENT_LIMIT));
  }, []);

  const openApp = useCallback(
    (app: OpenableApp, origin?: Rect | null) => {
      if (busyRef.current) {
        queuedRef.current = () => openApp(app, origin);
        return;
      }
      if (activeRef.current !== "home") return;
      busyRef.current = true;
      touchRecent(app);
      if (prefersReducedMotion()) {
        busyRef.current = false;
        setActiveApp(app);
        return;
      }
      setLaunch({ kind: "open", app, origin: origin ?? null });
    },
    [touchRecent]
  );

  const closeApp = useCallback(() => {
    if (busyRef.current) {
      queuedRef.current = () => closeApp();
      return;
    }
    const current = activeRef.current;
    if (current === "home") return;
    busyRef.current = true;
    if (prefersReducedMotion()) {
      busyRef.current = false;
      setActiveApp("home");
      return;
    }
    setLaunch({ kind: "close", app: current, origin: null });
  }, []);

  // Once a transition has settled, run the tap that arrived during it. Runs after React has
  // committed the new screen, so the callbacks see the settled app.
  useEffect(() => {
    if (launch || busyRef.current) return;
    const next = queuedRef.current;
    if (next) {
      queuedRef.current = null;
      next();
    }
  }, [launch, activeApp]);

  /** Any screen change: opens from home, shrinks back from an app, or crossfades between apps. */
  const navigate = useCallback(
    (id: AppId, origin?: Rect | null) => {
      // A tap during a transition is remembered and replayed once it settles, so a tile tapped
      // while an app is still closing is not lost.
      if (busyRef.current) {
        queuedRef.current = () => navigate(id, origin);
        return;
      }
      if (id === "home") {
        closeApp();
        return;
      }
      if (activeRef.current === "home") {
        openApp(id, origin);
        return;
      }
      if (activeRef.current === id) return;
      touchRecent(id);
      transitionSwap(() => setActiveApp(id));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [closeApp, openApp, touchRecent]
  );

  // The animation itself. Runs after React has put the window in the DOM, so measurements are real.
  useLayoutEffect(() => {
    if (!launch) return;
    const layer = layerRef.current;
    const home = homeRef.current;
    const stage = stageRef.current;
    const anims: Animation[] = [];
    let homeAnim: Animation | null = null;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      setActiveApp(launch.kind === "open" ? launch.app : "home");
      setLaunch(null);
      busyRef.current = false;
      // An opened window must return to its normal styles, or a later swipe-to-close would be
      // overridden by the finished animation. A closing window unmounts, so it keeps its final frame.
      if (launch.kind === "open") anims.forEach((a) => a.cancel());
      else homeAnim?.cancel();
    };

    if (!layer || !stage || typeof layer.animate !== "function") {
      finish();
      return;
    }

    const L = rectOf(stage);
    const dur = LAUNCH_SPECS[launch.app].duration;
    const timing: KeyframeAnimationOptions = { duration: dur, easing: EASE_OUT, fill: "both" };

    if (launch.kind === "open") {
      const frame = windowFrame(launch.origin ?? centerBox(L), L);
      const anim = layer.animate(
        [
          { transform: frame.transform, clipPath: frame.clipPath, opacity: 0.55, filter: "blur(8px)" },
          {
            transform: "translate(0px, 0px) scale(1)",
            clipPath: "inset(0px 0px 0px 0px round 0px)",
            opacity: 1,
            filter: "blur(0px)",
          },
        ],
        timing
      );
      anims.push(anim);
      if (home) {
        homeAnim = home.animate(
          [
            { transform: "scale(1)", filter: "blur(0px) brightness(1)" },
            { transform: "scale(0.94)", filter: "blur(8px) brightness(0.6)" },
          ],
          timing
        );
        anims.push(homeAnim);
      }
    } else {
      // Measure the target icon while the Home Screen is still at rest, before its own scale-in starts.
      const box = tileRect(launch.app) ?? centerBox(L);
      const cs = getComputedStyle(layer);
      const fromTransform = cs.transform === "none" ? "translate(0px, 0px) scale(1)" : cs.transform;
      const fromClip = cs.clipPath === "none" ? "inset(0px 0px 0px 0px round 0px)" : cs.clipPath;
      layer.style.transform = "";
      const frame = windowFrame(box, L);
      const anim = layer.animate(
        [
          { transform: fromTransform, clipPath: fromClip, opacity: 1, filter: "blur(0px)" },
          { transform: frame.transform, clipPath: frame.clipPath, opacity: 0.2, filter: "blur(6px)" },
        ],
        timing
      );
      anims.push(anim);
      if (home) {
        homeAnim = home.animate(
          [
            { transform: "scale(0.94)", filter: "blur(8px) brightness(0.6)" },
            { transform: "scale(1)", filter: "blur(0px) brightness(1)" },
          ],
          timing
        );
        anims.push(homeAnim);
      }
    }

    // Safety net: if the browser never reports the end (for example the tab was hidden), finish anyway.
    const safety = window.setTimeout(finish, dur + 500);
    anims[0].onfinish = () => {
      window.clearTimeout(safety);
      finish();
    };
  }, [launch]);

  /** Follow the finger while the home bar is dragged up (progress is in px). */
  const dragLayer = useCallback((progress: number) => {
    const el = layerRef.current;
    if (!el || busyRef.current) return;
    const p = Math.max(0, Math.min(progress, 480));
    el.style.transform = `translate3d(0, ${-p}px, 0) scale(${1 - p * 0.00035})`;
  }, []);

  /** A drag that did not reach the threshold springs the window back. */
  const snapBack = useCallback(() => {
    const el = layerRef.current;
    if (!el) return;
    const current = getComputedStyle(el).transform;
    el.style.transform = "";
    if (current !== "none" && typeof el.animate === "function") {
      el.animate([{ transform: current }, { transform: "none" }], { duration: 260, easing: EASE_OUT });
    }
  }, []);

  /** Instant reset to the Home Screen (used when the phone restarts under the boot overlay). */
  const resetScreen = useCallback(() => {
    busyRef.current = false;
    queuedRef.current = null;
    setLaunch(null);
    setRecentsOpen(false);
    setActiveApp("home");
  }, []);

  const openRecents = useCallback(() => {
    if (busyRef.current) return;
    setRecentsOpen(true);
  }, []);

  const goHome = useCallback(() => {
    setRecentsOpen(false);
    closeApp();
  }, [closeApp]);

  /** Closing a card drops the app from recents, and closes it too when it is on screen. */
  const removeRecent = useCallback(
    (app: OpenableApp) => {
      setRecents((prev) => prev.filter((a) => a !== app));
      if (activeRef.current === app) closeApp();
    },
    [closeApp]
  );

  const switchFromRecents = useCallback(
    (app: OpenableApp, origin: Rect | null) => {
      setRecentsOpen(false);
      if (activeRef.current === app) return;
      if (activeRef.current === "home") openApp(app, origin);
      else navigate(app);
    },
    [navigate, openApp]
  );

  return {
    activeApp,
    launch,
    recents,
    recentsOpen,
    setRecentsOpen,
    openRecents,
    goHome,
    resetScreen,
    removeRecent,
    switchFromRecents,
    navigate,
    closeApp,
    dragLayer,
    snapBack,
    stageRef,
    homeRef,
    layerRef,
  };
}
