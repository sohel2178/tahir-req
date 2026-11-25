/** Client-side platform helpers (safe to import anywhere; guard SSR). */

const isBrowser = () => typeof window !== "undefined";

export function isIOS(): boolean {
  if (!isBrowser()) return false;
  const ua = navigator.userAgent;
  // iPadOS 13+ reports itself as Macintosh but has touch points
  const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/i.test(ua) || iPadOS;
}

export function isAndroid(): boolean {
  if (!isBrowser()) return false;
  return /Android/i.test(navigator.userAgent);
}

export function isMobileDevice(): boolean {
  return isIOS() || isAndroid();
}

export function isStandalone(): boolean {
  if (!isBrowser()) return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // iOS Safari
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export type PushSupport =
  | "supported"
  | "desktop" // never allowed on web/desktop
  | "ios-needs-install" // iOS in Safari tab — must add to home screen
  | "unsupported"; // mobile browser without Push API

export function getPushSupport(): PushSupport {
  if (!isBrowser()) return "unsupported";
  if (!isMobileDevice()) return "desktop";

  const hasApis =
    "serviceWorker" in navigator &&
    "Notification" in window &&
    "PushManager" in window;

  if (isIOS()) {
    if (!isStandalone()) return "ios-needs-install";
    return hasApis ? "supported" : "unsupported";
  }

  return hasApis ? "supported" : "unsupported";
}

export function canUsePush(): boolean {
  return getPushSupport() === "supported";
}
