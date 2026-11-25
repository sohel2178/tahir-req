"use client";

import type { ApiDevice } from "./types";
import { VEHICLE_TYPE_LABELS } from "./types";

import LiveStatusBadge, { getVehicleStatus } from "./LiveStatusBadge";

interface LiveVehicleRowProps {
  device: ApiDevice;
  selected: boolean;
  onClick: () => void;
}

export default function LiveVehicleRow({
  device,
  selected,
  onClick,
}: LiveVehicleRowProps) {
  const geo = device.geo;

  const speed = Math.max(0, Math.round(Number(geo?.speed ?? 0)) || 0);

  const status = getVehicleStatus(device);

  const owner = device.uid?.name || device.uid?.email;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      title={`IMEI ${device.id}`}
      className={[
        "relative w-full px-4 py-3 text-left transition-colors",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-beacon",
        selected ? "bg-beacon/10" : "hover:bg-fog",
      ].join(" ")}
    >
      {/* Selected vehicle: orange lane marking on the left edge */}
      {selected && (
        <span
          aria-hidden
          className="lane-dash-y absolute inset-y-2 left-0 text-beacon"
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <span
          className={[
            "min-w-0 truncate rounded-[5px] border bg-card px-1.5 py-px",
            "font-signage text-[15px] font-semibold leading-snug tracking-wide text-asphalt",
            selected ? "border-beacon" : "border-asphalt/25",
          ].join(" ")}
        >
          {device.registration_number || "Unregistered"}
        </span>

        <LiveStatusBadge status={status} />
      </div>

      <div className="mt-2 flex items-baseline gap-4 text-xs text-asphalt-soft">
        <span className="shrink-0">
          <span className="font-signage text-base font-semibold tabular-nums text-asphalt">
            {speed}
          </span>{" "}
          km/h
        </span>

        <span className="truncate">
          {VEHICLE_TYPE_LABELS[device.vehicle_type] || "Vehicle"}
        </span>

        <span
          className="ml-auto shrink-0 tabular-nums"
          title={
            geo?.update_time
              ? new Date(geo.update_time).toLocaleString()
              : undefined
          }
        >
          {formatLastSeen(geo?.update_time)}
        </span>
      </div>

      {owner && (
        <p className="mt-1 truncate text-[11px] text-asphalt-soft/80">
          {owner}
        </p>
      )}
    </button>
  );
}

/*
 * Short "last seen" text: "Just now", "4 min ago", "3 h ago", "2 d ago".
 */
function formatLastSeen(value?: string) {
  if (!value) {
    return "No signal";
  }

  const time = new Date(value).getTime();

  if (!Number.isFinite(time)) {
    return "No signal";
  }

  const minutes = Math.floor((Date.now() - time) / 60_000);

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} h ago`;
  }

  return `${Math.floor(hours / 24)} d ago`;
}
