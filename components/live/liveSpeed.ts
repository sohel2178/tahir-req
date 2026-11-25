import { useSyncExternalStore } from "react";

/*
 * Live readings of the selected vehicle.
 *
 * AnimatedVehicleMarker animates speed once per GPS leg and works out
 * heading from consecutive GPS points, then writes both here. The
 * desktop overlay, the mobile sheet and the info window all read the
 * same values, so they always agree.
 *
 * Only one vehicle is selected at a time, so one slot is enough.
 */

interface LiveReadings {
  deviceId: string | null;
  speed: number;
  heading: number | null;
}

let state: LiveReadings = { deviceId: null, speed: 0, heading: null };

const listeners = new Set<() => void>();

function update(next: LiveReadings) {
  if (
    state.deviceId === next.deviceId &&
    state.speed === next.speed &&
    state.heading === next.heading
  ) {
    return;
  }

  state = next;

  listeners.forEach((listener) => listener());
}

export function setLiveSpeed(deviceId: string, speed: number) {
  const rounded = Math.max(0, Math.round(speed));

  update({
    deviceId,
    speed: rounded,
    heading: state.deviceId === deviceId ? state.heading : null,
  });
}

export function setLiveHeading(deviceId: string, heading: number | null) {
  const rounded =
    heading === null || !Number.isFinite(heading)
      ? null
      : Math.round(heading) % 360;

  update({
    deviceId,
    speed: state.deviceId === deviceId ? state.speed : 0,
    heading: rounded,
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

function useReadings() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Animated speed for this device, or null until the marker
 * has published one.
 */
export function useLiveSpeed(deviceId: string): number | null {
  const snapshot = useReadings();

  return snapshot.deviceId === deviceId ? snapshot.speed : null;
}

/**
 * Heading worked out from GPS points, or null until measured.
 */
export function useLiveHeading(deviceId: string): number | null {
  const snapshot = useReadings();

  return snapshot.deviceId === deviceId ? snapshot.heading : null;
}
