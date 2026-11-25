import { useSyncExternalStore } from "react";

/*
 * Phones get the bottom sheet instead of the map info window.
 * Matches Tailwind's `md` breakpoint (768px).
 */
const MOBILE_QUERY = "(max-width: 767px)";

export function isMobileViewport() {
  return (
    typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches
  );
}

function subscribe(listener: () => void) {
  const query = window.matchMedia(MOBILE_QUERY);

  query.addEventListener("change", listener);

  return () => {
    query.removeEventListener("change", listener);
  };
}

/**
 * Re-renders when the viewport crosses the mobile breakpoint.
 */
export function useIsMobileViewport() {
  return useSyncExternalStore(subscribe, isMobileViewport, () => false);
}
