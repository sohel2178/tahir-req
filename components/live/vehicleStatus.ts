import type { ApiDevice } from "./types";

export type VehicleStatus = "moving" | "idle" | "stopped" | "offline";

/*
 * Traffic-signal colours. Orange is reserved for the
 * selected vehicle, so no status uses it.
 */
export const STATUS = {
  moving: {
    label: "Moving",
    text: "text-go-ink",
    dot: "bg-go",
  },

  idle: {
    label: "Idle",
    text: "text-wait-ink",
    dot: "bg-wait",
  },

  stopped: {
    label: "Stopped",
    text: "text-asphalt-soft",
    dot: "bg-asphalt-soft/60",
  },

  offline: {
    label: "Offline",
    text: "text-halt-ink",
    dot: "bg-halt",
  },
} as const;

export const STATUS_ORDER: VehicleStatus[] = [
  "moving",
  "idle",
  "stopped",
  "offline",
];

/*
 * No update for this long means the tracker is offline.
 */
const OFFLINE_AFTER_MS = 5 * 60 * 1000;

export function getVehicleStatus(device: ApiDevice): VehicleStatus {
  const geo = device.geo;

  if (!geo?.update_time) {
    return "offline";
  }

  const age = Date.now() - new Date(geo.update_time).getTime();

  if (age > OFFLINE_AFTER_MS) {
    return "offline";
  }

  if ((geo.speed ?? 0) > 0) {
    return "moving";
  }

  if (geo.acc === "ON") {
    return "idle";
  }

  return "stopped";
}
