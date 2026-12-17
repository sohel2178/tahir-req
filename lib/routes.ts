import { isLowTier } from "@/lib/tier";

/** Per-device shortcuts shown in the user's vehicle menu. */
export const userDeviceRoutes = [
  { name: "Live Tracking", href: (id: string) => `/user/live?vehicleId=${encodeURIComponent(id)}` },
  { name: "Report Overview", href: (id: string) => `/user/reports/overview?vehicle=${encodeURIComponent(id)}` },
  { name: "Trip Report", href: (id: string) => `/user/reports/trips?vehicle=${encodeURIComponent(id)}` },
  { name: "Playback", href: (id: string) => `/user/playback?vehicle=${encodeURIComponent(id)}` },
  { name: "Daily Trip", href: (id: string) => `/user/reports/daily?vehicle=${encodeURIComponent(id)}` },
  { name: "Monthly Report", href: (id: string) => `/user/reports/monthly?vehicle=${encodeURIComponent(id)}` },
];

/** userDeviceRoutes without the ones this vehicle's package doesn't include. */
export function routesForDevice(device: { service_charge?: number | null }) {
  return isLowTier(device)
    ? userDeviceRoutes.filter((r) => r.name !== "Monthly Report")
    : userDeviceRoutes;
}
