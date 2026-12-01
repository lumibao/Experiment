/**
 * Which device is opening Pocket Garden.
 *  - "native": the Android (or future iOS) app shell (Capacitor). Always allowed.
 *  - "ios":    iPhone, iPod, or iPad in a browser (including iPadOS, which reports itself as a Mac).
 *  - "android" / "other": not allowed in the browser; they see the device gate instead.
 *
 * This is a convenience gate, not a security boundary: anyone can change their browser's
 * user agent. It only decides what the page shows.
 */
export type Platform = "native" | "ios" | "android" | "other";

export function detectPlatform(): Platform {
  if (typeof window === "undefined") return "other";
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return "native";

  const ua = navigator.userAgent || "";
  const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPod|iPad/.test(ua) || iPadOS) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

/** True when the page is running from the Home Screen (Add to Home Screen on iOS, or an installed PWA). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** Android APK location on the website (copied in by the Pages workflow). */
export const APK_FILE = "downloads/pocket-garden.apk";
