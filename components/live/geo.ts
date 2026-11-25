export interface LatLng {
  lat: number;
  lng: number;
}

/*
 * Look the address up again only after the vehicle has moved this far
 * from where the current address was fetched. Also keeps us well under
 * Nominatim's one-request-per-second limit.
 */
export const ADDRESS_REFRESH_DISTANCE_M = 1000;

/**
 * Distance between two coordinates in meters (haversine).
 */
export function distanceMeters(from: LatLng, to: LatLng): number {
  const R = 6_371_000;

  const lat1 = (from.lat * Math.PI) / 180;

  const lat2 = (to.lat * Math.PI) / 180;

  const deltaLat = lat2 - lat1;

  const deltaLng = ((to.lng - from.lng) * Math.PI) / 180;

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;

  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
