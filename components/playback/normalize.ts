import type { VehicleHistoryPoint } from "@/lib/reports-v2/api";

export interface PlaybackPoint {
  deviceTime: string;
  serverTime?: string;
  latitude: number;
  longitude: number;
  speed: number;
  acc: string;
  /** null until the vehicle has moved at least once */
  bearing: number | null;
}

/**
 * Direction from one coordinate to the next (0 = north, 90 = east).
 * Null when both points are effectively identical.
 */
export function calculateBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number | null {
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;

  // stationary trackers repeat the same coordinate
  if (Math.abs(dLat) < 1e-7 && Math.abs(dLng) < 1e-7) return null;

  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δλ = (dLng * Math.PI) / 180;

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * API history → playback points. History has no bearing, so it is
 * derived from the previous point; the last meaningful bearing is
 * kept while the vehicle stands still so the icon doesn't snap north.
 */
export function normalizePlaybackPoints(history: VehicleHistoryPoint[]): PlaybackPoint[] {
  const result: PlaybackPoint[] = [];
  let lastBearing: number | null = null;

  for (const point of history) {
    const latitude = Number(point.lat);
    const longitude = Number(point.lng);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

    const prev = result[result.length - 1];
    if (prev) {
      const b = calculateBearing(prev.latitude, prev.longitude, latitude, longitude);
      if (b !== null) lastBearing = b;
    }

    const rawSpeed = Number(point.speed ?? 0);

    result.push({
      deviceTime: point.devicetime,
      serverTime: point.servertime,
      latitude,
      longitude,
      speed: Number.isFinite(rawSpeed) && rawSpeed >= 0 ? rawSpeed : 0,
      acc: String(point.acc ?? "OFF"),
      bearing: lastBearing,
    });
  }

  // give the leading stationary points the first real heading
  const firstBearing = result.find((p) => p.bearing !== null)?.bearing ?? null;
  for (const p of result) {
    if (p.bearing !== null) break;
    p.bearing = firstBearing;
  }

  return result;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Cumulative distance (km) at each point, so stats are O(1) per tick. */
export function cumulativeDistances(points: PlaybackPoint[]): number[] {
  const out = new Array<number>(points.length);
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) {
      const a = points[i - 1];
      const b = points[i];
      total += haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
    }
    out[i] = total;
  }
  return out;
}

export function formatClock(value?: string) {
  if (!value) return "--:--:--";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "--:--:--";
  return new Intl.DateTimeFormat("en-GB", { timeStyle: "medium" }).format(d);
}

export function formatDateTime(value?: string) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "medium" }).format(d);
}
