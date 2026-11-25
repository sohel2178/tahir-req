"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Car, Loader2, type LucideIcon } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DeviceAPI, LiveAPI } from "@/lib/api";
import { useMapStore } from "@/store/map";
import type { Device } from "@/types/device";
import type { ApiDevice } from "@/components/live/types";

/**
 * Hosts tiktiki's original per-device reports (daily trip, playback, speed)
 * under /{role}/reports/* with a vehicle picker kept in ?vehicle=<IMEI>.
 */
export function LegacyReportHost({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  children: (device: Device) => ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const vehicle = params.get("vehicle") ?? "";

  const [vehicles, setVehicles] = useState<ApiDevice[]>([]);
  const [device, setDevice] = useState<Device | null>(null);
  const [loading, setLoading] = useState(false);
  const setSelectedDevice = useMapStore((s) => s.setSelectedDevice);

  useEffect(() => {
    LiveAPI.list("", 500).then(setVehicles).catch(() => setVehicles([]));
  }, []);

  // default to the first vehicle
  useEffect(() => {
    if (!vehicle && vehicles.length) {
      router.replace(`${pathname}?vehicle=${encodeURIComponent(vehicles[0].id)}`);
    }
  }, [vehicle, vehicles, pathname, router]);

  useEffect(() => {
    if (!vehicle) return;
    let cancelled = false;
    setLoading(true);
    DeviceAPI.getCurrentDevice(vehicle)
      .then((d) => {
        if (cancelled) return;
        setDevice(d);
        setSelectedDevice(d);
      })
      .catch(() => !cancelled && setDevice(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [vehicle, setSelectedDevice]);

  const options = useMemo(
    () =>
      vehicles.map((v) => ({
        value: v.id,
        label: v.registration_number || v.code || v.id,
        sub: v.id,
      })),
    [vehicles],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        section="Reports"
        icon={icon}
        title={title}
        description={description}
        actions={
          <Select
            value={vehicle || undefined}
            onValueChange={(v) => router.replace(`${pathname}?vehicle=${encodeURIComponent(v)}`)}
          >
            <SelectTrigger className="h-10 w-full rounded-xl bg-card sm:w-72">
              <Car className="size-4 text-muted-foreground" />
              <SelectValue placeholder="Select vehicle" />
            </SelectTrigger>
            <SelectContent className="max-h-80">
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  <span className="font-medium">{o.label}</span>
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{o.sub}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {loading ? (
        <div className="flex min-h-64 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : device ? (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          {children(device)}
        </div>
      ) : (
        <EmptyState
          icon={Car}
          title={vehicles.length ? "Select a vehicle" : "No vehicles"}
          description="Choose a vehicle to generate this report."
        />
      )}
    </div>
  );
}
