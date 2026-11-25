import type { ApiDevice } from "./types";

/*
 * How often the vehicle list re-fetches from the backend
 * while the list panel is open.
 */
export const LIST_REFRESH_INTERVAL = 60_000;

function getGeoTime(geo: ApiDevice["geo"]): number {
  const time = Date.parse(geo?.devicetime ?? geo?.update_time ?? "");

  return Number.isFinite(time) ? time : 0;
}

/**
 * Merge a fresh backend list into the current one.
 *
 * The selected vehicle receives live positions from Firebase, which
 * can be newer than what the backend returns. Keep whichever geo is
 * newer so a background refresh never moves a marker backwards.
 */
export function mergeDevices(
  next: ApiDevice[],
  current: ApiDevice[],
): ApiDevice[] {
  const currentById = new Map(current.map((device) => [device.id, device]));

  return next.map((device) => {
    const existing = currentById.get(device.id);

    if (existing?.geo && getGeoTime(existing.geo) > getGeoTime(device.geo)) {
      return { ...device, geo: existing.geo };
    }

    return device;
  });
}
