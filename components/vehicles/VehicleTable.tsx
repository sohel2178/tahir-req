"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Navigation } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import LiveStatusBadge from "@/components/live/LiveStatusBadge";
import { formatLastSeen, getVehicleStatus } from "@/components/live/vehicleStatus";
import type { ApiDevice } from "@/components/live/types";
import { SignalStrength } from "@/components/users/SignalStrength";
import UserReportMenu from "@/components/menu/UserReportMenu";
import { cn } from "@/lib/utils";
import { OnOffDot, VehicleIcon, odometerKm, vehicleName, vehicleType } from "./VehicleBits";
import { VehicleDetails } from "./VehicleDetails";

const TH =
  "h-11 px-3 text-left text-[11px] font-semibold tracking-wider whitespace-nowrap text-muted-foreground uppercase first:pl-5 last:pr-5";
const TD = "px-3 py-3 align-middle first:pl-5 last:pr-5";

/** Desktop / laptop table (md+). Click a row to expand details. */
export function VehicleTable({ devices }: { devices: ApiDevice[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm md:block">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-muted/50 backdrop-blur">
            <tr className="border-b">
              <th className={TH}>Vehicle</th>
              <th className={TH}>Status</th>
              <th className={TH}>Speed</th>
              <th className={cn(TH, "hidden xl:table-cell")}>Odometer</th>
              <th className={cn(TH, "hidden xl:table-cell")}>Voltage</th>
              <th className={cn(TH, "hidden min-[1400px]:table-cell")}>ACC · Relay · Charge</th>
              <th className={cn(TH, "hidden xl:table-cell")}>GSM</th>
              <th className={TH}>Last update</th>
              <th className={cn(TH, "text-right")}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((d) => {
              const status = getVehicleStatus(d);
              const open = openId === d.id;
              const voltage = Number(d.geo?.external_voltage ?? 0);
              return (
                <Fragment key={d._id ?? d.id}>
                  <tr
                    onClick={() => setOpenId(open ? null : d.id)}
                    className={cn(
                      "cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40",
                      open && "bg-primary/[0.04]",
                    )}
                  >
                    <td className={TD}>
                      <div className="flex min-w-0 items-center gap-3">
                        <VehicleIcon device={d} status={status} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-semibold">{vehicleName(d)}</p>
                            {d.access === "shared" && <Badge variant="soft">Shared</Badge>}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {vehicleType(d)} · <span className="font-mono">{d.id}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={TD}>
                      <LiveStatusBadge status={status} />
                    </td>
                    <td className={cn(TD, "whitespace-nowrap tabular-nums")}>
                      <span className={cn("font-semibold", status === "moving" && "text-success")}>
                        {d.geo?.speed ?? 0}
                      </span>{" "}
                      <span className="text-xs text-muted-foreground">km/h</span>
                    </td>
                    <td className={cn(TD, "hidden whitespace-nowrap tabular-nums xl:table-cell")}>
                      {odometerKm(d)} <span className="text-xs text-muted-foreground">km</span>
                    </td>
                    <td
                      className={cn(
                        TD,
                        "hidden whitespace-nowrap tabular-nums xl:table-cell",
                        voltage > 0 && voltage < 11.5 && "text-warning",
                      )}
                    >
                      {voltage.toFixed(2)} <span className="text-xs text-muted-foreground">V</span>
                    </td>
                    <td className={cn(TD, "hidden min-[1400px]:table-cell")}>
                      <div className="flex items-center gap-4 pl-1">
                        <OnOffDot on={d.geo?.acc === "ON"} label="ACC" />
                        <OnOffDot on={d.geo?.fuel_line === "ON"} label="Relay" />
                        <OnOffDot on={d.geo?.charging === "ON"} label="Charging" />
                      </div>
                    </td>
                    <td className={cn(TD, "hidden xl:table-cell")}>
                      <SignalStrength value={(d.geo?.gsm_signal_strength ?? 0) as never} size="sm" />
                    </td>
                    <td
                      className={cn(
                        TD,
                        "whitespace-nowrap text-xs",
                        status === "offline" ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {formatLastSeen(d.geo?.update_time)}
                    </td>
                    <td className={cn(TD, "text-right")} onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button asChild size="sm" className="h-8 rounded-lg px-3 text-xs">
                          <Link prefetch={false} href={`/user/live?vehicleId=${encodeURIComponent(d.id)}`}>
                            <Navigation className="size-3.5" /> Live
                          </Link>
                        </Button>
                        <UserReportMenu deviceId={d.id} serviceCharge={d.service_charge} />
                        <button
                          type="button"
                          onClick={() => setOpenId(open ? null : d.id)}
                          aria-label={open ? "Hide details" : "Show details"}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
                        >
                          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  <AnimatePresence initial={false}>
                    {open && (
                      <tr className="border-b bg-muted/20">
                        <td colSpan={9} className="p-0">
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="p-4 pl-5">
                              <VehicleDetails device={d} />
                            </div>
                          </motion.div>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
