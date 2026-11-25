"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import LiveStatusBadge from "@/components/live/LiveStatusBadge";
import { formatLastSeen, getVehicleStatus } from "@/components/live/vehicleStatus";
import type { ApiDevice } from "@/components/live/types";
import { cn } from "@/lib/utils";
import { VehicleIcon, vehicleName, vehicleType } from "./VehicleBits";
import { VehicleDetails } from "./VehicleDetails";

/** Mobile compact list. Tap a row for a bottom sheet with details + actions. */
export function VehicleList({ devices }: { devices: ApiDevice[] }) {
  const [selected, setSelected] = useState<ApiDevice | null>(null);
  const selectedStatus = selected ? getVehicleStatus(selected) : null;

  return (
    <>
      <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm md:hidden">
        {devices.map((d) => {
          const status = getVehicleStatus(d);
          return (
            <button
              key={d._id ?? d.id}
              type="button"
              onClick={() => setSelected(d)}
              className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors active:bg-muted/60"
            >
              <VehicleIcon device={d} status={status} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{vehicleName(d)}</p>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <LiveStatusBadge status={status} />
                  <span className="text-muted-foreground/40">·</span>
                  <span className={cn("tabular-nums", status === "moving" && "font-semibold text-success")}>
                    {d.geo?.speed ?? 0} km/h
                  </span>
                  <span className="text-muted-foreground/40">·</span>
                  <span className={cn("truncate", status === "offline" && "text-destructive")}>
                    {formatLastSeen(d.geo?.update_time)}
                  </span>
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          );
        })}
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent
          side="bottom"
          className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-3xl border-t p-0 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden"
        >
          {selected && selectedStatus && (
            <>
              <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-muted-foreground/30" />
              <SheetHeader className="flex-row items-center gap-3 px-5 pt-3 pb-4 text-left">
                <VehicleIcon device={selected} status={selectedStatus} size="lg" />
                <div className="min-w-0">
                  <SheetTitle className="truncate text-base">{vehicleName(selected)}</SheetTitle>
                  <SheetDescription asChild>
                    <div className="flex items-center gap-2 text-xs">
                      <LiveStatusBadge status={selectedStatus} />
                      <span>· {vehicleType(selected)}</span>
                      {selected.access === "shared" && <Badge variant="soft">Shared</Badge>}
                    </div>
                  </SheetDescription>
                </div>
              </SheetHeader>
              <div className="px-5">
                <VehicleDetails device={selected} layout="sheet" showActions />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
