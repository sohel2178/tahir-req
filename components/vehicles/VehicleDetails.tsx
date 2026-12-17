"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MapPin, Navigation, Phone, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SignalStrength } from "@/components/users/SignalStrength";
import { reverseGeocode } from "@/lib/reverseGeocode";
import { routesForDevice } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { ApiDevice } from "@/components/live/types";
import { OnOffDot, odometerKm } from "./VehicleBits";

function useAddress(lat?: number, lng?: number) {
  const [address, setAddress] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (typeof lat !== "number" || typeof lng !== "number") return;
    let cancelled = false;
    setLoading(true);
    reverseGeocode(lat, lng)
      .then((a) => !cancelled && setAddress(a))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [lat, lng]);
  return { address, loading };
}

/** Detail body shared by the desktop expanded row and the mobile bottom sheet. */
export function VehicleDetails({
  device,
  layout = "row",
  showActions = false,
}: {
  device: ApiDevice;
  layout?: "row" | "sheet";
  showActions?: boolean;
}) {
  const geo = device.geo;
  const { address, loading } = useAddress(geo?.lat, geo?.lng);
  const voltage = Number(geo?.external_voltage ?? 0);

  const readings = [
    { label: "Speed", value: `${geo?.speed ?? 0} km/h` },
    { label: "Odometer", value: `${odometerKm(device)} km` },
    {
      label: "Voltage",
      value: `${voltage.toFixed(2)} V`,
      warn: voltage > 0 && voltage < 11.5,
    },
    { label: "Satellites", value: String(geo?.number_of_satellite ?? 0) },
  ];

  return (
    <div className={cn("grid gap-4", layout === "row" && "lg:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr]")}>
      {/* Readings */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 lg:row-span-2 xl:row-span-1">
        {readings.map((r) => (
          <div key={r.label} className="rounded-xl bg-muted/60 px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {r.label}
            </p>
            <p className={cn("mt-0.5 text-sm font-semibold tabular-nums", r.warn && "text-warning")}>
              {r.value}
            </p>
          </div>
        ))}
      </div>

      {/* Signals + driver */}
      <div className="space-y-3">
        <div className="grid grid-cols-4 gap-2 rounded-xl border p-3 text-[10px] font-medium text-muted-foreground">
          {[
            { label: "ACC", on: geo?.acc === "ON" },
            { label: "Relay", on: geo?.fuel_line === "ON" },
            { label: "Charging", on: geo?.charging === "ON" },
          ].map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-1.5">
              {s.label}
              <OnOffDot on={s.on} label={s.label} />
            </div>
          ))}
          <div className="flex flex-col items-center gap-1.5">
            GSM
            <SignalStrength value={(geo?.gsm_signal_strength ?? 0) as never} size="sm" />
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <User className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{device.driver_name || "No driver set"}</p>
            <p className="truncate text-xs text-muted-foreground">
              {device.driver_phone || "Driver"}
            </p>
          </div>
          {device.driver_phone && (
            <a
              href={`tel:${device.driver_phone}`}
              aria-label="Call driver"
              className="flex size-9 items-center justify-center rounded-full bg-success/12 text-success"
            >
              <Phone className="size-4" />
            </a>
          )}
        </div>
      </div>

      {/* Address */}
      <div className="flex gap-2.5 rounded-xl bg-muted/60 p-3 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Current location
          </p>
          <p className={cn("mt-0.5 leading-snug", !address && "text-muted-foreground")}>
            {loading ? "Finding address…" : address || "Address not available"}
          </p>
        </div>
      </div>

      {showActions && (
        <div className="space-y-2">
          <Button asChild className="h-11 w-full rounded-xl font-semibold">
            <Link prefetch={false} href={`/user/live?vehicleId=${encodeURIComponent(device.id)}`}>
              <Navigation className="size-4" /> Live track
            </Link>
          </Button>
          <div className="grid grid-cols-2 gap-2">
            {routesForDevice(device)
              .filter((r) => r.name !== "Live Tracking")
              .map((r) => (
                <Button key={r.name} asChild variant="outline" className="h-10 rounded-xl text-xs">
                  <Link prefetch={false} href={r.href(device.id)}>{r.name}</Link>
                </Button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
