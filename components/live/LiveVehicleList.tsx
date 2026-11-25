"use client";

import { useMemo, useState } from "react";

import { ListFilter, RefreshCw, Search, X } from "lucide-react";

import { AnimatePresence, motion } from "framer-motion";

import type { ApiDevice } from "./types";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import LiveVehicleRow from "./LiveVehicleRow";
import {
  STATUS,
  STATUS_ORDER,
  getVehicleStatus,
  type VehicleStatus,
} from "./LiveStatusBadge";

interface LiveVehicleListProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  devices: ApiDevice[];

  selectedDevice: ApiDevice | null;

  onSelect: (device: ApiDevice) => void;

  search: string;

  onSearchChange: (value: string) => void;

  onRefresh: () => void | Promise<void>;

  loading: boolean;
}

type StatusFilter = VehicleStatus | "all";

export default function LiveVehicleList({
  open,
  onOpenChange,
  devices,
  selectedDevice,
  onSelect,
  search,
  onSearchChange,
  onRefresh,
  loading,
}: LiveVehicleListProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  /* ---------------------------------------------------------------------- */
  /* Status counts                                                          */
  /* ---------------------------------------------------------------------- */

  const devicesWithStatus = useMemo(
    () =>
      devices.map((device) => ({
        device,
        status: getVehicleStatus(device),
      })),
    [devices],
  );

  const counts = useMemo(() => {
    const result: Record<VehicleStatus, number> = {
      moving: 0,
      idle: 0,
      stopped: 0,
      offline: 0,
    };

    for (const { status } of devicesWithStatus) {
      result[status]++;
    }

    return result;
  }, [devicesWithStatus]);

  const filteredDevices = useMemo(
    () =>
      statusFilter === "all"
        ? devices
        : devicesWithStatus
            .filter(({ status }) => status === statusFilter)
            .map(({ device }) => device),
    [devices, devicesWithStatus, statusFilter],
  );

  return (
    <>
      {/* ================================================================== */}
      {/* Vehicle panel                                                      */}
      {/* ================================================================== */}

      <AnimatePresence initial={false}>
        {open && (
          <motion.aside
            aria-label="Vehicles"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="
              absolute bottom-4 left-4 top-4 z-1000
              flex w-84 max-w-[calc(100%-2rem)] flex-col
              overflow-hidden rounded-[14px]
              border border-asphalt/10 bg-card shadow-float

              max-md:inset-x-2 max-md:bottom-2 max-md:top-auto
              max-md:h-[72dvh] max-md:w-auto max-md:max-w-none
            "
          >
            {/* Mobile drag handle */}
            <div className="flex shrink-0 justify-center pt-2 md:hidden">
              <span className="h-1 w-10 rounded-full bg-asphalt/20" />
            </div>

            {/* ============================================================ */}
            {/* Header                                                       */}
            {/* ============================================================ */}

            <div className="shrink-0 px-4 pb-3 pt-3.5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-baseline gap-2 text-[15px] font-semibold text-asphalt">
                  Vehicles
                  <span className="font-signage text-[15px] font-medium tabular-nums text-asphalt-soft">
                    {devices.length}
                  </span>
                </h2>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onOpenChange(false)}
                  aria-label="Hide vehicle list"
                  title="Hide vehicle list"
                  className="size-8 rounded-[8px] text-asphalt-soft hover:bg-fog hover:text-asphalt"
                >
                  <X className="size-4" />
                </Button>
              </div>

              {/* Search */}

              <div className="mt-3 flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-asphalt-soft" />

                  <Input
                    type="search"
                    value={search}
                    onChange={(event) => onSearchChange(event.target.value)}
                    placeholder="Plate, IMEI or owner"
                    aria-label="Search vehicles"
                    className="
                      h-9 rounded-[8px] border-transparent bg-fog pl-9
                      text-[13px] text-asphalt shadow-none
                      placeholder:text-asphalt-soft/80
                      focus-visible:border-beacon focus-visible:bg-card
                      focus-visible:ring-2 focus-visible:ring-beacon/25
                    "
                  />
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onRefresh}
                  disabled={loading}
                  aria-label="Refresh vehicles"
                  title="Refresh vehicles"
                  className="size-9 shrink-0 rounded-[8px] bg-fog text-asphalt-soft hover:bg-asphalt/10 hover:text-asphalt"
                >
                  <RefreshCw
                    className={["size-4", loading ? "animate-spin" : ""].join(
                      " ",
                    )}
                  />
                </Button>
              </div>

              {/* Status filter */}

              <div
                role="group"
                aria-label="Filter by status"
                className="mt-3 flex flex-wrap gap-1.5"
              >
                <FilterChip
                  active={statusFilter === "all"}
                  onClick={() => setStatusFilter("all")}
                  label="All"
                  count={devices.length}
                />

                {STATUS_ORDER.map((status) => (
                  <FilterChip
                    key={status}
                    active={statusFilter === status}
                    onClick={() => setStatusFilter(status)}
                    label={STATUS[status].label}
                    count={counts[status]}
                    dot={STATUS[status].dot}
                  />
                ))}
              </div>
            </div>

            <div className="lane-dash mx-4 shrink-0 text-asphalt/12" />

            {/* ============================================================ */}
            {/* Vehicle rows                                                 */}
            {/* ============================================================ */}

            <div className="scrollbar-thin min-h-0 flex-1 touch-pan-y overflow-y-auto overflow-x-hidden overscroll-contain pt-1">
              {filteredDevices.length === 0 ? (
                <EmptyList
                  search={search}
                  statusFilter={statusFilter}
                  onShowAll={() => setStatusFilter("all")}
                  onClearSearch={() => onSearchChange("")}
                />
              ) : (
                <div className="divide-y divide-asphalt/6">
                  {filteredDevices.map((device) => (
                    <LiveVehicleRow
                      key={device._id}
                      device={device}
                      selected={selectedDevice?._id === device._id}
                      onClick={() => onSelect(device)}
                    />
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ================================================================== */}
      {/* Reopen button                                                      */}
      {/* ================================================================== */}

      <AnimatePresence initial={false}>
        {!open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onOpenChange(true)}
            aria-label="Show vehicle list"
            className="
              absolute left-4 top-4 z-1000
              inline-flex h-11 items-center gap-2.5 rounded-[10px]
              border border-asphalt/10 bg-card px-3
              text-[13px] font-medium text-asphalt shadow-float
              transition-colors hover:bg-fog
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beacon
              max-md:left-3 max-md:top-3
            "
          >
            <ListFilter className="size-4 text-asphalt-soft" />

            {selectedDevice?.registration_number ? (
              <span className="font-signage text-[15px] font-semibold tracking-wide">
                {selectedDevice.registration_number}
              </span>
            ) : (
              <span>Vehicles</span>
            )}

            <span className="font-signage tabular-nums text-asphalt-soft">
              {devices.length}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

/* ========================================================================== */
/* Filter chip                                                                */
/* ========================================================================== */

function FilterChip({
  active,
  onClick,
  label,
  count,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dot?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        "inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 text-xs transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-beacon",
        active
          ? "bg-foreground text-background"
          : "bg-fog text-asphalt-soft hover:bg-asphalt/10 hover:text-asphalt",
      ].join(" ")}
    >
      {dot && <span className={["size-1.5 rounded-full", dot].join(" ")} />}

      {label}

      <span
        className={[
          "font-signage text-[13px] font-semibold tabular-nums",
          active ? "text-background/75" : "text-asphalt/60",
        ].join(" ")}
      >
        {count}
      </span>
    </button>
  );
}

/* ========================================================================== */
/* Empty list                                                                 */
/* ========================================================================== */

function EmptyList({
  search,
  statusFilter,
  onShowAll,
  onClearSearch,
}: {
  search: string;
  statusFilter: StatusFilter;
  onShowAll: () => void;
  onClearSearch: () => void;
}) {
  const filtered = statusFilter !== "all";

  return (
    <div className="px-6 py-10 text-center">
      <p className="text-sm font-medium text-asphalt">
        {filtered
          ? `No ${STATUS[statusFilter].label.toLowerCase()} vehicles right now`
          : search.trim()
            ? `No vehicles match “${search.trim()}”`
            : "No vehicles with a GPS position yet"}
      </p>

      {filtered ? (
        <button
          type="button"
          onClick={onShowAll}
          className="mt-3 text-[13px] font-medium text-beacon-ink underline-offset-4 hover:underline"
        >
          Show all vehicles
        </button>
      ) : search.trim() ? (
        <button
          type="button"
          onClick={onClearSearch}
          className="mt-3 text-[13px] font-medium text-beacon-ink underline-offset-4 hover:underline"
        >
          Clear search
        </button>
      ) : (
        <p className="mt-1 text-xs text-asphalt-soft">
          Vehicles appear here once their tracker reports a location.
        </p>
      )}
    </div>
  );
}
