"use client";

import { useEffect, useState, type ComponentType } from "react";
import { Clock3, Gauge, MapPin, Navigation, Server, Zap } from "lucide-react";

import { reverseGeocode } from "@/lib/reports-v2/reverseGeocode";
import { cn } from "@/lib/utils";

import { formatDateTime, type PlaybackPoint } from "./normalize";

interface PlaybackVehicleCardProps {
  point: PlaybackPoint | null;
  registrationNumber?: string | null;
  vehicleModel?: string | null;
  /** only geocode while paused — not on every tick */
  playing: boolean;
  followVehicle: boolean;
  onFollowChange: (value: boolean) => void;
}

export default function PlaybackVehicleCard({
  point,
  registrationNumber,
  vehicleModel,
  playing,
  followVehicle,
  onFollowChange,
}: PlaybackVehicleCardProps) {
  const speed = Number(point?.speed ?? 0);
  const accOn = String(point?.acc ?? "").toUpperCase() === "ON";

  const [address, setAddress] = useState<{ key: string; text: string } | null>(null);
  const key = point ? `${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}` : "";

  useEffect(() => {
    if (!point || playing) return;
    let cancelled = false;
    // small delay so scrubbing the slider doesn't fire a request per step
    const t = window.setTimeout(() => {
      reverseGeocode(point.latitude, point.longitude)
        .then((text) => !cancelled && setAddress({ key, text }))
        .catch(() => {});
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, playing]);

  const addressText = address?.key === key ? address.text : null;

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b p-4 sm:p-5">
        <div className="min-w-0">
          <p className="truncate font-signage text-base font-semibold tracking-wide">
            {registrationNumber || "Selected vehicle"}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {vehicleModel || "GPS vehicle"}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
            !point
              ? "bg-muted text-muted-foreground"
              : speed > 0
                ? "bg-go/12 text-go"
                : accOn
                  ? "bg-wait/15 text-wait-ink"
                  : "bg-muted text-muted-foreground",
          )}
        >
          <span className="size-1.5 rounded-full bg-current" />
          {!point ? "—" : speed > 0 ? "Moving" : accOn ? "Idle" : "Stopped"}
        </span>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2">
          <InfoItem icon={Gauge} label="Speed" value={`${speed.toFixed(0)} km/h`} />
          <InfoItem
            icon={Zap}
            label="ACC"
            value={point ? (accOn ? "ON" : "OFF") : "-"}
            valueClassName={point ? (accOn ? "text-go" : "text-muted-foreground") : ""}
          />
          <InfoItem icon={Clock3} label="Device time" value={formatDateTime(point?.deviceTime)} />
          <InfoItem icon={Server} label="Server time" value={formatDateTime(point?.serverTime)} />
        </div>

        <div className="rounded-lg bg-muted/60 p-3">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-xs leading-5">
                {point
                  ? playing
                    ? "Pause to see the address"
                    : addressText || "Finding address…"
                  : "No position"}
              </p>
              {point && (
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                </p>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onFollowChange(!followVehicle)}
          aria-pressed={followVehicle}
          className={cn(
            "flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left transition",
            followVehicle ? "border-primary/25 bg-primary/8" : "bg-card hover:bg-muted/60",
          )}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-md",
                followVehicle ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              <Navigation className="size-3.5" />
            </span>
            <div>
              <p className="text-xs font-semibold">Follow vehicle</p>
              <p className="text-[11px] text-muted-foreground">Keep the map centred during playback</p>
            </div>
          </div>
          <span
            className={cn(
              "relative h-5 w-9 shrink-0 rounded-full transition",
              followVehicle ? "bg-primary" : "bg-muted-foreground/30",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-all",
                followVehicle ? "left-[18px]" : "left-0.5",
              )}
            />
          </span>
        </button>
      </div>
    </div>
  );
}

function InfoItem({
  icon: Icon,
  label,
  value,
  valueClassName = "",
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border p-2.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-3.5" />
        <span className="truncate text-[11px] font-medium">{label}</span>
      </div>
      <p className={cn("mt-1 truncate text-xs font-semibold tabular-nums", valueClassName)}>{value}</p>
    </div>
  );
}
