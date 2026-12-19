import type { AppId } from "../types";

/** Every app that can be opened from the Home Screen. */
export type OpenableApp = Exclude<AppId, "home">;

/** Which decorative cover plays while an app is opening. */
export type VeilKind = "grid" | "paper" | "vinyl" | "calendar" | "bloom" | "pixel" | "iris" | "play" | "bubble" | "sheet";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LaunchSpec {
  /** Opening duration in ms. Closing uses the same duration, reversed. */
  duration: number;
  veil: VeilKind;
  /** Accent colour used on the recent-apps card. */
  accent: string;
  /** Name shown on the recent-apps card. */
  label: string;
}

/** One personality per app. */
export const LAUNCH_SPECS: Record<OpenableApp, LaunchSpec> = {
  memories: { duration: 560, veil: "grid", accent: "#A992D2", label: "Memories" },
  letters: { duration: 620, veil: "paper", accent: "#E8B4CB", label: "Letters" },
  documents: { duration: 520, veil: "paper", accent: "#F3E6C8", label: "Documents" },
  music: { duration: 560, veil: "vinyl", accent: "#9D7ECA", label: "Our Songs" },
  calendar: { duration: 520, veil: "calendar", accent: "#E8B4CB", label: "Calendar" },
  mystery: { duration: 760, veil: "bloom", accent: "#C6A6F2", label: "Mystery" },
  adventure: { duration: 560, veil: "pixel", accent: "#F3E6C8", label: "Adventure" },
  arcade: { duration: 620, veil: "pixel", accent: "#8C64AE", label: "Arcade" },
  camera: { duration: 520, veil: "iris", accent: "#D3C2EE", label: "Camera" },
  youtube: { duration: 420, veil: "play", accent: "#E8B4CB", label: "YouTube" },
  messages: { duration: 600, veil: "bubble", accent: "#9FD3C7", label: "Messages" },
  // Settings is the quickest: thin rows slide in, nothing else moves.
  settings: { duration: 300, veil: "sheet", accent: "#D3C2EE", label: "Settings" },
  calculator: { duration: 480, veil: "grid", accent: "#C6A6F2", label: "Calculator" },
  clock: { duration: 520, veil: "iris", accent: "#F3E6C8", label: "Clock" },
  circle: { duration: 500, veil: "paper", accent: "#F7EFE6", label: "Our Circle" },
  pixelgram: { duration: 480, veil: "grid", accent: "#D9B8E8", label: "Pixelgram" },
  littlebird: { duration: 460, veil: "paper", accent: "#CFE8D6", label: "Little Bird" },
  universe: { duration: 560, veil: "iris", accent: "#C9A8F0", label: "Our Little Universe" },
};

export const EASE_OUT = "cubic-bezier(.2,.8,.2,1)";

/** Corner radius of a Home Screen icon (matches .glass-icon-tile). */
export const ICON_RADIUS = 22;

const tileElements = new Map<OpenableApp, HTMLElement>();

/** Home Screen icons register themselves so a closing app can shrink back into the right one. */
export function registerTile(id: OpenableApp, el: HTMLElement | null): void {
  if (el) tileElements.set(id, el);
  else tileElements.delete(id);
}

export function rectOf(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/** Current on-screen box of an app's Home Screen icon, or null when it is not mounted. */
export function tileRect(id: OpenableApp): Rect | null {
  const el = tileElements.get(id);
  if (!el || !el.isConnected) return null;
  const r = rectOf(el);
  return r.w > 0 && r.h > 0 ? r : null;
}

/** Fallback origin (a small box in the middle of the screen) when no icon is known. */
export function centerBox(stage: Rect): Rect {
  const s = stage.w * 0.28;
  return { x: stage.x + stage.w * 0.36, y: stage.y + stage.h * 0.42, w: s, h: s };
}

/**
 * Transform and clip that make a stage-sized window look like it grows out of `box`.
 * The window scales uniformly (no squashing of text) and is clipped to the box's shape,
 * so the content is revealed from inside the icon. Both values are in the window's own
 * coordinates, so the same function drives opening and closing.
 */
export function windowFrame(box: Rect, stage: Rect): { transform: string; clipPath: string } {
  const s = box.w / stage.w;
  const dx = box.x + box.w / 2 - (stage.x + stage.w / 2);
  const dy = box.y + box.h / 2 - (stage.y + stage.h / 2);
  const localH = box.h / s;
  const inset = Math.max(0, (stage.h - localH) / 2);
  const radius = ICON_RADIUS / s;
  return {
    transform: `translate(${dx}px, ${dy}px) scale(${s})`,
    clipPath: `inset(${inset}px 0px ${inset}px 0px round ${radius}px)`,
  };
}
