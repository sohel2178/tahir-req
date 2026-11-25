"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Gauge, MapPin, Navigation, Phone, Route, Zap } from "lucide-react";

import { Device } from "@/types/device";
import { cn } from "@/lib/utils";
import { getVehicleIcon, getVehicleTypeLabel } from "@/lib/vehicle";
import { reverseGeocode } from "@/lib/reverseGeocode";
import { SignalStrength } from "@/components/users/SignalStrength";
import UserReportMenu from "../menu/UserReportMenu";

export function UserDeviceCard({ device }: { device: Device }) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [addressLoading, setAddressLoading] = useState(false);

  const geo = device.geo;
  const voltage = geo?.external_voltage || "0.00";
  const running = geo?.acc === "ON";

  useEffect(() => {
    if (!open || address || !geo?.lat || !geo?.lng) return;
    setAddressLoading(true);
    reverseGeocode(geo.lat, geo.lng).then((res) => {
      setAddress(res);
      setAddressLoading(false);
    });
  }, [open, geo?.lat, geo?.lng, address]);

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md">
      {/* Header */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => e.key === "Enter" && setOpen((v) => !v)}
        className="flex cursor-pointer items-start gap-3 p-3.5"
      >
        <div className="relative shrink-0">
          <div className="flex size-12 items-center justify-center rounded-xl bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={getVehicleIcon(device.vehicle_type)} alt="" className="size-8" />
          </div>
          <span
            className={cn(
              "absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-card",
              running ? "bg-success" : "bg-destructive",
            )}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-semibold">{device.registration_number}</h3>
              <p
                className={cn(
                  "text-xs font-medium",
                  running ? "text-success" : "text-muted-foreground",
                )}
              >
                {running ? "Running" : "Stopped"} · {getVehicleTypeLabel(device.vehicle_type)}
              </p>
            </div>
            <div className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
              <UserReportMenu deviceId={device.id} />
            </div>
          </div>

          {/* Metric pills */}
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
            <Pill icon={Route}>{device.mileage ?? 0} km</Pill>
            <Pill icon={Gauge}>{geo?.speed ?? 0} km/h</Pill>
            <Pill icon={Zap}>{voltage} V</Pill>
          </div>
        </div>
      </div>

      {/* Indicators */}
      <div className="grid grid-cols-4 border-t bg-muted/40 text-[10px] font-medium text-muted-foreground">
        <Indicator label="ACC" on={geo?.acc === "ON"} />
        <Indicator label="Relay" on={geo?.fuel_line === "ON"} />
        <Indicator label="Charging" on={geo?.charging === "ON"} />
        <div className="flex flex-col items-center gap-1 py-2">
          <span>GSM</span>
          <SignalStrength value={(geo?.gsm_signal_strength ?? 0) as any} size="sm" />
        </div>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-2 border-t p-2.5">
        <Link
          href={`/user/live?vehicleId=${device.id}`}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          <Navigation className="size-3.5" /> Live track
        </Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition hover:bg-accent"
        >
          Details
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {/* Expanded */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t p-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={device.driver_photo || "/avatar.png"}
                  alt=""
                  className="size-12 rounded-full object-cover ring-2 ring-border"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {device.driver_name || "Driver"}
                  </p>
                  <p className="text-xs text-muted-foreground">Assigned driver</p>
                </div>
                {device.driver_phone && (
                  <a
                    href={`tel:${device.driver_phone}`}
                    className="flex size-9 items-center justify-center rounded-full bg-success/12 text-success"
                    aria-label="Call driver"
                  >
                    <Phone className="size-4" />
                  </a>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <LabelValue label="Vehicle type" value={getVehicleTypeLabel(device.vehicle_type)} />
                <LabelValue label="Mileage" value={`${device.congestion_consumption ?? 0} km/l`} />
                <LabelValue label="Satellites" value={`${geo?.number_of_satellite ?? 0}`} />
                <LabelValue label="Voltage" value={`${voltage} V`} />
              </dl>

              <div className="flex gap-2 rounded-xl bg-muted/60 p-3 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className={cn(!address && "text-muted-foreground")}>
                  {addressLoading
                    ? "Fetching address…"
                    : address || "Address not available"}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Pill({ icon: Icon, children }: { icon: typeof Route; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground">
      <Icon className="size-3" />
      {children}
    </span>
  );
}

function Indicator({ label, on }: { label: string; on?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1 border-r py-2">
      <span>{label}</span>
      <span
        className={cn(
          "size-2.5 rounded-full",
          on ? "bg-success shadow-[0_0_0_3px] shadow-success/20" : "bg-destructive/80",
        )}
      />
    </div>
  );
}

function LabelValue({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </>
  );
}
