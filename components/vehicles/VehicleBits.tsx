"use client";

import { cn } from "@/lib/utils";
import { getVehicleIcon, getVehicleTypeLabel } from "@/lib/vehicle";
import { STATUS, getVehicleStatus, type VehicleStatus } from "@/components/live/vehicleStatus";
import type { ApiDevice } from "@/components/live/types";

export const vehicleName = (d: ApiDevice) => d.registration_number || d.code || d.id;
export const vehicleType = (d: ApiDevice) => getVehicleTypeLabel(d.vehicle_type);
export const odometerKm = (d: ApiDevice) =>
  d.geo?.milage ? (d.geo.milage / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 }) : "—";

/** Vehicle icon on a navy tile (the PNGs are white) with a status dot. */
export function VehicleIcon({
  device,
  status = getVehicleStatus(device),
  size = "md",
}: {
  device: ApiDevice;
  status?: VehicleStatus;
  size?: "md" | "lg";
}) {
  return (
    <div className="relative shrink-0">
      <div
        className={cn(
          "flex items-center justify-center rounded-xl bg-brand shadow-sm",
          size === "lg" ? "size-12" : "size-10",
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getVehicleIcon(device.vehicle_type)}
          alt=""
          className={size === "lg" ? "size-8" : "size-7"}
        />
      </div>
      <span
        className={cn(
          "absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-card",
          STATUS[status].dot,
        )}
      />
    </div>
  );
}

export function OnOffDot({ on, label }: { on?: boolean; label: string }) {
  return (
    <span
      title={`${label}: ${on ? "On" : "Off"}`}
      className={cn(
        "inline-block size-2.5 rounded-full",
        on ? "bg-success shadow-[0_0_0_3px] shadow-success/20" : "bg-destructive/80",
      )}
    />
  );
}
