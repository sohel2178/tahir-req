"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createPortal } from "react-dom";

import { reverseGeocode } from "@/lib/reports-v2/reverseGeocode";

import {
  CarFront,
  Clock3,
  Gauge,
  Loader2,
  MapPin,
  Route,
  Timer,
  TrendingUp,
} from "lucide-react";

import {
  getTripReport,
  type ReportTrip,
  type TripReportData,
} from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

import ReportFilter from "@/components/reports/ReportFilter";
import { exportReportToExcel } from "@/lib/reports-v2/exportExcel";

/* ==========================================================================
 * Helpers
 * ========================================================================== */

function getDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Convert a LOCAL date + time to UTC ISO string.
 *
 * Example in Bangladesh:
 * 2026-09-02 + 08:30
 * =>
 * 2026-09-02T02:30:00.000Z
 */
function localDateTimeToUTC(date: string, time: string): string {
  if (!date || !time) {
    return "";
  }

  const localDateTime = new Date(`${date}T${time}:00`);

  if (Number.isNaN(localDateTime.getTime())) {
    return "";
  }

  return localDateTime.toISOString();
}

function formatTime(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}

function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(date);
}

function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds < 1) {
    return "0m";
  }

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}

function formatDistance(distance: number | null | undefined): string {
  if (distance === null || distance === undefined || Number.isNaN(distance)) {
    return "0.00 km";
  }

  return `${distance.toFixed(2)} km`;
}

function formatSpeed(speed: number | null | undefined): string {
  if (speed === null || speed === undefined || Number.isNaN(speed)) {
    return "0 km/h";
  }

  return `${speed.toFixed(0)} km/h`;
}

/* ==========================================================================
 * Component
 * ========================================================================== */

export default function TripReport() {
  /* ------------------------------------------------------------------------
   * Auth
   * ---------------------------------------------------------------------- */

  const firebaseUser = useAuthStore((state) => state.firebaseUser);

  const authLoading = useAuthStore((state) => state.loading);

  /* ------------------------------------------------------------------------
   * Vehicles
   * ---------------------------------------------------------------------- */

  const [devices, setDevices] = useState<ApiDevice[]>([]);

  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  useInitialVehicle(setSelectedDeviceId);

  const [deviceSearch, setDeviceSearch] = useState("");

  const [devicesLoading, setDevicesLoading] = useState(true);

  const [searchLoading, setSearchLoading] = useState(false);

  /* ------------------------------------------------------------------------
   * Date / Time
   * ---------------------------------------------------------------------- */

  const today = useMemo(() => getDateInputValue(new Date()), []);

  const [fromDate, setFromDate] = useState(today);
  const [fromTime, setFromTime] = useState("00:00");

  const [toDate, setToDate] = useState(today);
  const [toTime, setToTime] = useState("23:59");

  /* ------------------------------------------------------------------------
   * Report
   * ---------------------------------------------------------------------- */

  const [report, setReport] = useState<TripReportData | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [downloadLoading, setDownloadLoading] = useState(false);

  /* ==========================================================================
   * Load Vehicles
   * ========================================================================== */

  const loadVehicles = useCallback(
    async (search = "") => {
      if (authLoading || !firebaseUser) {
        return;
      }

      const trimmedSearch = search.trim();

      try {
        if (trimmedSearch) {
          setSearchLoading(true);
        } else {
          setDevicesLoading(true);
        }

        const response = await getDevices({
          search: trimmedSearch,
          page: 1,
          limit: trimmedSearch ? 20 : 50,
        });

        const nextDevices = response.data ?? [];

        setDevices((current) => {
          const map = new Map<string, ApiDevice>();

          /* Add API results */
          for (const device of nextDevices) {
            map.set(device._id, device);
          }

          /*
           * Preserve currently selected vehicle.
           *
           * This is important when server search results
           * don't contain the currently selected vehicle.
           */
          if (selectedDeviceId) {
            const selected = current.find(
              (device) => device.id === selectedDeviceId,
            );

            if (selected && !map.has(selected._id)) {
              map.set(selected._id, selected);
            }
          }

          return Array.from(map.values());
        });

        setError("");
      } catch (error) {
        console.error("Failed to load vehicles:", error);

        setError(
          error instanceof Error ? error.message : "Failed to load vehicles.",
        );
      } finally {
        setDevicesLoading(false);
        setSearchLoading(false);
      }
    },
    [authLoading, firebaseUser, selectedDeviceId],
  );

  /* ==========================================================================
   * Initial Vehicle Load
   * ========================================================================== */

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

    loadVehicles();
  }, [authLoading, firebaseUser, loadVehicles]);

  /* ==========================================================================
   * Vehicle Search
   * ========================================================================== */

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

    /*
     * Don't search when empty.
     *
     * The initial vehicle list has already been loaded.
     */
    if (!deviceSearch.trim()) {
      return;
    }

    const timer = window.setTimeout(() => {
      loadVehicles(deviceSearch.trim());
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [deviceSearch, authLoading, firebaseUser, loadVehicles]);

  /* ==========================================================================
   * Selected Vehicle
   * ========================================================================== */

  const selectedDevice = useMemo(() => {
    return devices.find((device) => device.id === selectedDeviceId) ?? null;
  }, [devices, selectedDeviceId]);

  /* ==========================================================================
   * Generate Trip Report
   * ========================================================================== */

  const generateTripReport = useCallback(async () => {
    /* Vehicle validation */
    if (!selectedDeviceId) {
      setError("Please select a vehicle.");
      return;
    }

    /* Date validation */
    if (!fromDate || !fromTime || !toDate || !toTime) {
      setError("Please select a complete date and time range.");
      return;
    }

    /*
     * Validate LOCAL date/time first.
     *
     * We intentionally validate local values before
     * converting them to UTC.
     */
    const localFrom = new Date(`${fromDate}T${fromTime}:00`);

    const localTo = new Date(`${toDate}T${toTime}:00`);

    if (Number.isNaN(localFrom.getTime()) || Number.isNaN(localTo.getTime())) {
      setError("Invalid date or time.");
      return;
    }

    if (localFrom > localTo) {
      setError("Start date/time cannot be after End date/time.");
      return;
    }

    /* Convert LOCAL -> UTC */
    const utcFrom = localDateTimeToUTC(fromDate, fromTime);

    const utcTo = localDateTimeToUTC(toDate, toTime);

    if (!utcFrom || !utcTo) {
      setError("Failed to convert date/time to UTC.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await getTripReport({
        device_id: selectedDeviceId,
        from: utcFrom,
        to: utcTo,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate trip report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate trip report.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, fromDate, fromTime, toDate, toTime]);

  function handleDownload() {
    if (!report) {
      return;
    }

    exportReportToExcel({
      type: "trip",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `trip-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ==========================================================================
   * Vehicle Change
   * ========================================================================== */

  const handleDeviceChange = useCallback((value: string) => {
    setSelectedDeviceId(value);

    /*
     * Old report belongs to the previous vehicle.
     */
    setReport(null);

    setError("");
  }, []);

  /* ==========================================================================
   * Refresh Vehicles
   * ========================================================================== */

  const handleRefresh = useCallback(() => {
    loadVehicles(deviceSearch.trim());
  }, [loadVehicles, deviceSearch]);

  /* ==========================================================================
   * Auth Loading
   * ========================================================================== */

  if (authLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  /* ==========================================================================
   * Authentication
   * ========================================================================== */

  if (!firebaseUser) {
    return (
      <div className="rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive">
        Authentication required
      </div>
    );
  }

  /* ==========================================================================
   * Render
   * ========================================================================== */

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 sm:space-y-5 lg:space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Header                                                             */}
      {/* ------------------------------------------------------------------ */}

      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary sm:text-xs">
          <Route className="size-3.5" />
          Trip Report
        </div>

        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
          Vehicle Trip Report
        </h1>

        <p className="max-w-3xl text-xs leading-5 text-muted-foreground sm:text-sm">
          Analyze vehicle journeys, distance, duration and speed for a selected
          period.
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Reusable Report Filter                                             */}
      {/* ------------------------------------------------------------------ */}

      <div className="w-full min-w-0">
        <ReportFilter
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          onDeviceChange={handleDeviceChange}
          devicesLoading={devicesLoading}
          fromDate={fromDate}
          fromTime={fromTime}
          toDate={toDate}
          toTime={toTime}
          onFromDateChange={setFromDate}
          onFromTimeChange={setFromTime}
          onToDateChange={setToDate}
          onToTimeChange={setToTime}
          onGenerate={generateTripReport}
          loading={loading}
          deviceSearch={deviceSearch}
          onDeviceSearchChange={setDeviceSearch}
          searchLoading={searchLoading}
          onRefresh={handleRefresh}
          generateLabel="Generate Trip Report"
          onDownload={handleDownload}
          downloadLoading={downloadLoading}
          downloadDisabled={!report}
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Error                                                              */}
      {/* ------------------------------------------------------------------ */}

      {error && (
        <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-3 text-xs leading-5 text-destructive sm:px-4 sm:text-sm">
          {error}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Empty State                                                        */}
      {/* ------------------------------------------------------------------ */}

      {!report && !loading && (
        <div className="flex min-h-70 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center sm:min-h-80 sm:px-6">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary sm:size-14">
            <Route className="size-5 sm:size-6" />
          </div>

          <h2 className="text-sm font-semibold text-foreground sm:text-base">
            Generate a trip report
          </h2>

          <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground sm:text-sm">
            Select a vehicle and date range to analyze its journeys, distance
            and driving time.
          </p>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Loading                                                            */}
      {/* ------------------------------------------------------------------ */}

      {loading && (
        <div className="flex min-h-70 items-center justify-center rounded-2xl border border-border bg-card sm:min-h-80">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-6 animate-spin text-primary sm:size-7" />

            <p className="text-xs text-muted-foreground sm:text-sm">
              Generating trip report...
            </p>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Report                                                             */}
      {/* ------------------------------------------------------------------ */}

      {report && !loading && (
        <>
          {/* ---------------------------------------------------------------- */}
          {/* Vehicle Information                                             */}
          {/* ---------------------------------------------------------------- */}

          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card px-4 py-4 shadow-sm sm:px-5 sm:py-4 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:size-11">
                <CarFront className="size-5" />
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground sm:text-base">
                  {selectedDevice?.registration_number || report.device_id}
                </p>

                <p className="mt-0.5 truncate text-[11px] text-muted-foreground sm:text-xs">
                  {selectedDevice?.vehicle_model || "GPS Vehicle"}
                </p>
              </div>
            </div>

            <div className="border-t border-border pt-3 text-left md:border-0 md:pt-0 md:text-right">
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
                Report period
              </p>

              <p className="mt-1 text-xs font-semibold text-foreground sm:text-sm">
                {formatDate(report.from)}
                {" — "}
                {formatDate(report.to)}
              </p>
            </div>
          </div>

          {/* ---------------------------------------------------------------- */}
          {/* Summary Cards                                                    */}
          {/* ---------------------------------------------------------------- */}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
            <SummaryCard
              title="Total Trips"
              value={String(report.summary.total_trips)}
              description="Detected journeys"
              icon={Route}
              iconClassName="bg-primary/10 text-primary"
            />

            <SummaryCard
              title="Distance"
              value={formatDistance(report.summary.distance_km)}
              description="Total travelled"
              icon={MapPin}
              iconClassName="bg-success/10 text-success"
            />

            <SummaryCard
              title="Driving Time"
              value={formatDuration(report.summary.driving_seconds)}
              description="Total moving time"
              icon={Clock3}
              iconClassName="bg-blue-500/10 text-blue-500"
            />

            <SummaryCard
              title="Average Speed"
              value={formatSpeed(report.summary.average_speed)}
              description="Across all trips"
              icon={Gauge}
              iconClassName="bg-violet-500/10 text-violet-500"
            />

            <SummaryCard
              title="Max Speed"
              value={formatSpeed(report.summary.max_speed)}
              description="Highest recorded"
              icon={TrendingUp}
              iconClassName="bg-destructive/10 text-destructive"
            />
          </div>

          {/* ---------------------------------------------------------------- */}
          {/* Trips                                                             */}
          {/* ---------------------------------------------------------------- */}

          <TripTable trips={report.trips} />
        </>
      )}
    </div>
  );
}

/* ==========================================================================
 * Summary Card
 * ========================================================================== */

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  iconClassName,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ComponentType<{
    className?: string;
  }>;
  iconClassName: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border/80 bg-card p-3.5 shadow-sm sm:p-5">
      <div className="flex min-w-0 items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
            {title}
          </p>

          <p className="mt-1.5 truncate text-lg font-bold tracking-tight text-foreground sm:mt-2 sm:text-2xl">
            {value}
          </p>

          <p className="mt-1 truncate text-[9px] text-muted-foreground sm:text-[11px]">
            {description}
          </p>
        </div>

        <div
          className={[
            "flex size-8 shrink-0 items-center justify-center rounded-xl sm:size-10",
            iconClassName,
          ].join(" ")}
        >
          <Icon className="size-4 sm:size-5" />
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
 * Trip Table
 * ========================================================================== */

function TripTable({ trips }: { trips: ReportTrip[] }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h2 className="font-semibold text-foreground">Trip History</h2>

          <p className="mt-1 text-[11px] leading-4 text-muted-foreground sm:text-xs">
            All detected trips during the selected period.
          </p>
        </div>

        <div className="self-start rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary sm:text-xs">
          {trips.length} trip
          {trips.length === 1 ? "" : "s"}
        </div>
      </div>

      {/* Empty */}
      {trips.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
          <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted/50 text-muted-foreground">
            <Route className="size-5" />
          </div>

          <p className="text-sm font-medium text-foreground/80">No trips found</p>

          <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
            No vehicle movement was detected for this period.
          </p>
        </div>
      ) : (
        <>
          {/* ================================================================ */}
          {/* Desktop Table                                                    */}
          {/* ================================================================ */}

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-225 text-left">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <TableHeaderCell>#</TableHeaderCell>
                  <TableHeaderCell>Start</TableHeaderCell>
                  <TableHeaderCell>End</TableHeaderCell>
                  <TableHeaderCell>Duration</TableHeaderCell>
                  <TableHeaderCell>Distance</TableHeaderCell>
                  <TableHeaderCell>Max Speed</TableHeaderCell>
                  <TableHeaderCell>Start Location</TableHeaderCell>
                  <TableHeaderCell>End Location</TableHeaderCell>
                </tr>
              </thead>

              <tbody>
                {trips.map((trip, index) => (
                  <TripRow
                    key={`${trip.start_time}-${trip.end_time}-${index}`}
                    trip={trip}
                    index={index}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* ================================================================ */}
          {/* Mobile Cards                                                     */}
          {/* ================================================================ */}

          <div className="space-y-3 bg-muted/50 p-3 md:hidden">
            {trips.map((trip, index) => (
              <TripMobileCard
                key={`${trip.start_time}-${trip.end_time}-${index}`}
                trip={trip}
                index={index}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ==========================================================================
 * Desktop Trip Row
 * ========================================================================== */

function TripRow({ trip, index }: { trip: ReportTrip; index: number }) {
  return (
    <tr className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
      {/* Number */}
      <td className="px-5 py-4">
        <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-foreground/80">
          {index + 1}
        </div>
      </td>

      {/* Start */}
      <td className="px-5 py-4">
        <TripTimeCell type="start" value={trip.start_time} />
      </td>

      {/* End */}
      <td className="px-5 py-4">
        <TripTimeCell type="end" value={trip.end_time} />
      </td>

      {/* Duration */}
      <td className="px-5 py-4">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground/80">
          <Timer className="size-4 shrink-0 text-muted-foreground" />

          {formatDuration(trip.duration_seconds)}
        </div>
      </td>

      {/* Distance */}
      <td className="px-5 py-4">
        <p className="text-sm font-semibold text-foreground">
          {formatDistance(trip.distance_km)}
        </p>
      </td>

      {/* Max Speed */}
      <td className="px-5 py-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          <Gauge className="size-3.5" />

          {formatSpeed(trip.max_speed)}
        </span>
      </td>

      {/* Start Location */}
      <td className="px-5 py-4">
        <LocationCell location={trip.start_location} />
      </td>

      {/* End Location */}
      <td className="px-5 py-4">
        <LocationCell location={trip.end_location} />
      </td>
    </tr>
  );
}

/* ==========================================================================
 * Desktop Table Header Cell
 * ========================================================================== */

function TableHeaderCell({ children }: { children: React.ReactNode }) {
  return (
    <th className="whitespace-nowrap px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
      {children}
    </th>
  );
}

/* ==========================================================================
 * Trip Time Cell
 * ========================================================================== */

function TripTimeCell({
  type,
  value,
}: {
  type: "start" | "end";
  value: string | null | undefined;
}) {
  const isStart = type === "start";

  return (
    <div className="flex items-center gap-2">
      <span
        className={[
          "size-2 shrink-0 rounded-full",
          isStart ? "bg-success" : "bg-destructive/70",
        ].join(" ")}
      />

      <div>
        <p className="text-sm font-medium text-foreground">
          {formatTime(value)}
        </p>

        <p className="text-[11px] text-muted-foreground">{formatDate(value)}</p>
      </div>
    </div>
  );
}

/* ==========================================================================
 * Mobile Trip Card
 * ========================================================================== */

function TripMobileCard({ trip, index }: { trip: ReportTrip; index: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      {/* ------------------------------------------------------------------ */}
      {/* Card Header                                                        */}
      {/* ------------------------------------------------------------------ */}

      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
            {index + 1}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">
              Trip #{index + 1}
            </p>

            <p className="mt-0.5 text-[9px] text-muted-foreground">Vehicle journey</p>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
          <Gauge className="size-3" />

          {formatSpeed(trip.max_speed)}
        </span>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Start / End                                                        */}
      {/* ------------------------------------------------------------------ */}

      <div className="grid grid-cols-2 border-b border-border">
        {/* Start */}
        <div className="min-w-0 border-r border-border px-4 py-3.5">
          <div className="mb-2 flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success" />

            <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Start
            </span>
          </div>

          <p className="text-sm font-semibold text-foreground">
            {formatTime(trip.start_time)}
          </p>

          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {formatDate(trip.start_time)}
          </p>
        </div>

        {/* End */}
        <div className="min-w-0 px-4 py-3.5">
          <div className="mb-2 flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-destructive/70" />

            <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              End
            </span>
          </div>

          <p className="text-sm font-semibold text-foreground">
            {formatTime(trip.end_time)}
          </p>

          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {formatDate(trip.end_time)}
          </p>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Trip Stats                                                         */}
      {/* ------------------------------------------------------------------ */}

      <div className="grid grid-cols-3 border-b border-border">
        {/* Duration */}
        <div className="min-w-0 border-r border-border px-3 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-muted-foreground">
            <Timer className="size-3.5" />

            <span className="text-[8px] font-bold uppercase tracking-[0.08em]">
              Duration
            </span>
          </div>

          <p className="truncate text-xs font-semibold text-foreground">
            {formatDuration(trip.duration_seconds)}
          </p>
        </div>

        {/* Distance */}
        <div className="min-w-0 border-r border-border px-3 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-muted-foreground">
            <Route className="size-3.5" />

            <span className="text-[8px] font-bold uppercase tracking-[0.08em]">
              Distance
            </span>
          </div>

          <p className="truncate text-xs font-semibold text-foreground">
            {formatDistance(trip.distance_km)}
          </p>
        </div>

        {/* Max Speed */}
        <div className="min-w-0 px-3 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-muted-foreground">
            <Gauge className="size-3.5" />

            <span className="text-[8px] font-bold uppercase tracking-[0.08em]">
              Max Speed
            </span>
          </div>

          <p className="truncate text-xs font-semibold text-primary">
            {formatSpeed(trip.max_speed)}
          </p>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Locations                                                          */}
      {/* ------------------------------------------------------------------ */}

      <div className="divide-y divide-border">
        {/* Start Location */}
        <MobileLocation
          label="Start Location"
          location={trip.start_location}
          iconClassName="bg-success/10 text-success"
        />

        {/* End Location */}
        <MobileLocation
          label="End Location"
          location={trip.end_location}
          iconClassName="bg-destructive/10 text-destructive"
        />
      </div>
    </div>
  );
}

/* ==========================================================================
 * Mobile Location
 * ========================================================================== */

function MobileLocation({
  label,
  location,
  iconClassName,
}: {
  label: string;
  location: {
    lat: number | null;
    lng: number | null;
  };
  iconClassName: string;
}) {
  const [open, setOpen] = useState(false);

  const [address, setAddress] = useState("");

  const [loading, setLoading] = useState(false);

  const [position, setPosition] = useState({
    top: 0,
    left: 0,
  });

  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const requestIdRef = useRef(0);

  /* ---------------------------------------------------------------------- */
  /* Location Validation                                                    */
  /* ---------------------------------------------------------------------- */

  const hasLocation =
    location.lat !== null &&
    location.lng !== null &&
    Number.isFinite(location.lat) &&
    Number.isFinite(location.lng);

  /* ---------------------------------------------------------------------- */
  /* Close Popup                                                            */
  /* ---------------------------------------------------------------------- */

  const closePopup = useCallback(() => {
    setOpen(false);
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Load Address                                                           */
  /* ---------------------------------------------------------------------- */

  const loadAddress = useCallback(async () => {
    if (!hasLocation || location.lat === null || location.lng === null) {
      return;
    }

    /*
     * Don't request again if address is already loaded.
     */
    if (address) {
      return;
    }

    const requestId = ++requestIdRef.current;

    try {
      setLoading(true);
      setAddress("");

      const result = await reverseGeocode(location.lat, location.lng);

      /*
       * Ignore stale request.
       */
      if (requestId !== requestIdRef.current) {
        return;
      }

      setAddress(result || "Address unavailable");
    } catch (error) {
      console.error("[MobileLocation] Reverse geocoding failed:", error);

      if (requestId === requestIdRef.current) {
        setAddress("Address unavailable");
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [hasLocation, location.lat, location.lng, address]);

  /* ---------------------------------------------------------------------- */
  /* Open Popup                                                             */
  /* ---------------------------------------------------------------------- */

  const handleClick = useCallback(() => {
    if (!hasLocation || !buttonRef.current) {
      return;
    }

    const rect = buttonRef.current.getBoundingClientRect();

    const popupWidth = Math.min(320, window.innerWidth - 32);

    /*
     * Estimated popup height.
     *
     * We use this to decide whether the popup should
     * open above or below the location row.
     */
    const popupEstimatedHeight = 190;

    const gap = 8;

    const viewportPadding = 16;

    /* ------------------------------------------------------------------ */
    /* Horizontal Position                                                */
    /* ------------------------------------------------------------------ */

    let left = rect.left + rect.width / 2 - popupWidth / 2;

    /*
     * Keep popup inside viewport.
     */
    if (left + popupWidth > window.innerWidth - viewportPadding) {
      left = window.innerWidth - popupWidth - viewportPadding;
    }

    if (left < viewportPadding) {
      left = viewportPadding;
    }

    /* ------------------------------------------------------------------ */
    /* Vertical Position                                                  */
    /* ------------------------------------------------------------------ */

    const spaceAbove = rect.top;

    const spaceBelow = window.innerHeight - rect.bottom;

    let top: number;

    /*
     * If there isn't enough room below,
     * show popup ABOVE the row.
     */
    if (
      spaceBelow < popupEstimatedHeight + gap &&
      spaceAbove >= popupEstimatedHeight + gap
    ) {
      top = rect.top - popupEstimatedHeight - gap;
    } else {
      /*
       * Normal case:
       * show popup BELOW the row.
       */
      top = rect.bottom + gap;
    }

    /* ------------------------------------------------------------------ */
    /* Final Viewport Safety                                              */
    /* ------------------------------------------------------------------ */

    if (top < viewportPadding) {
      top = viewportPadding;
    }

    if (top + popupEstimatedHeight > window.innerHeight - viewportPadding) {
      top = window.innerHeight - popupEstimatedHeight - viewportPadding;
    }

    setPosition({
      top,
      left,
    });

    setOpen(true);

    void loadAddress();
  }, [hasLocation, loadAddress]);

  /* ---------------------------------------------------------------------- */
  /* Close on Outside Tap                                                   */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      /*
       * Ignore tap on the location button.
       */
      if (buttonRef.current?.contains(target)) {
        return;
      }

      /*
       * Ignore tap inside popup.
       */
      const popup = document.getElementById("sultan-mobile-location-popup");

      if (popup?.contains(target)) {
        return;
      }

      closePopup();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePopup();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);

      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closePopup]);

  /* ---------------------------------------------------------------------- */
  /* No Location                                                            */
  /* ---------------------------------------------------------------------- */

  if (!hasLocation) {
    return (
      <div className="flex min-w-0 items-center gap-3 px-4 py-3">
        <div
          className={[
            "flex size-8 shrink-0 items-center justify-center rounded-xl",
            iconClassName,
          ].join(" ")}
        >
          <MapPin className="size-3.5" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {label}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">Location unavailable</p>
        </div>
      </div>
    );
  }

  /*
   * After the validation above TypeScript knows these are numbers.
   */
  const lat = location.lat;
  const lng = location.lng;

  if (lat === null || lng === null) {
    return null;
  }

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        className="
          flex w-full min-w-0 items-center gap-3
          px-4 py-3
          text-left
          transition
          active:bg-muted/50
        "
        aria-label={`View ${label} address`}
      >
        {/* Icon */}
        <div
          className={[
            "flex size-8 shrink-0 items-center justify-center rounded-xl",
            iconClassName,
          ].join(" ")}
        >
          <MapPin className="size-3.5" />
        </div>

        {/* Location */}
        <div className="min-w-0 flex-1">
          <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {label}
          </p>

          <p
            className="
              mt-1 truncate
              font-mono text-[10px]
              font-medium text-foreground/80
            "
          >
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </p>
        </div>

        {/* Chevron */}
        <span
          className="
            shrink-0
            text-xs text-muted-foreground/60
            transition
          "
        >
          ›
        </span>
      </button>

      {/* ================================================================== */}
      {/* Address Popup                                                      */}
      {/* ================================================================== */}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            id="sultan-mobile-location-popup"
            className="
              fixed z-99999
              w-[320px]
              max-w-[calc(100vw-32px)]
              overflow-hidden
              rounded-xl
              border border-border
              bg-card
              shadow-xl shadow-black/5
            "
            style={{
              top: position.top,
              left: position.left,
            }}
          >
            {/* ------------------------------------------------------------ */}
            {/* Header                                                       */}
            {/* ------------------------------------------------------------ */}

            <div
              className="
                flex items-center justify-between
                border-b border-border
                px-3.5 py-3
              "
            >
              <div className="flex min-w-0 items-center gap-2">
                <div
                  className="
                    flex size-7 shrink-0
                    items-center justify-center
                    rounded-lg
                    bg-primary/10
                    text-primary
                  "
                >
                  <MapPin className="size-3.5" />
                </div>

                <div className="min-w-0">
                  <p
                    className="
                      text-[9px] font-bold
                      uppercase tracking-[0.12em]
                      text-muted-foreground
                    "
                  >
                    {label}
                  </p>

                  <p className="text-xs font-semibold text-foreground">
                    Vehicle Address
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closePopup}
                className="
                  flex size-7 shrink-0
                  items-center justify-center
                  rounded-lg
                  text-muted-foreground
                  transition
                  hover:bg-muted/50
                  hover:text-foreground/80
                  active:bg-muted
                "
                aria-label="Close address"
              >
                ×
              </button>
            </div>

            {/* ------------------------------------------------------------ */}
            {/* Address                                                       */}
            {/* ------------------------------------------------------------ */}

            <div className="px-3.5 py-3">
              {loading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin text-primary" />

                  <span className="text-xs text-muted-foreground">
                    Loading address...
                  </span>
                </div>
              ) : (
                <p
                  className="
                    text-xs leading-5
                    text-foreground/80
                    wrap-break-word
                  "
                >
                  {address || "Address unavailable"}
                </p>
              )}
            </div>

            {/* ------------------------------------------------------------ */}
            {/* Coordinates                                                   */}
            {/* ------------------------------------------------------------ */}

            <div
              className="
                border-t border-border
                bg-muted/50
                px-3.5 py-2.5
              "
            >
              <p className="font-mono text-[9px] text-muted-foreground">
                {lat.toFixed(6)}, {lng.toFixed(6)}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/* ==========================================================================
 * Location Cell
 * ========================================================================== */

function LocationCell({
  location,
}: {
  location: {
    lat: number | null;
    lng: number | null;
  };
}) {
  const [open, setOpen] = useState(false);

  const [address, setAddress] = useState("");

  const [loading, setLoading] = useState(false);

  const [position, setPosition] = useState({
    top: 0,
    left: 0,
  });

  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const requestIdRef = useRef(0);

  const hasLocation =
    location.lat !== null &&
    location.lng !== null &&
    Number.isFinite(location.lat) &&
    Number.isFinite(location.lng);

  /* ---------------------------------------------------------------------- */
  /* Close popup                                                            */
  /* ---------------------------------------------------------------------- */

  const closePopup = useCallback(() => {
    setOpen(false);
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Load Address                                                           */
  /* ---------------------------------------------------------------------- */

  const loadAddress = useCallback(async () => {
    if (!hasLocation || location.lat === null || location.lng === null) {
      return;
    }

    /*
     * Don't request again if we already have the address.
     */
    if (address) {
      return;
    }

    const requestId = ++requestIdRef.current;

    try {
      setLoading(true);
      setAddress("");

      const result = await reverseGeocode(location.lat, location.lng);

      /*
       * Ignore an old request.
       */
      if (requestId !== requestIdRef.current) {
        return;
      }

      setAddress(result || "Address unavailable");
    } catch (error) {
      console.error("[LocationCell] Reverse geocoding failed:", error);

      if (requestId === requestIdRef.current) {
        setAddress("Address unavailable");
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [hasLocation, location.lat, location.lng, address]);

  /* ---------------------------------------------------------------------- */
  /* Open Popup                                                             */
  /* ---------------------------------------------------------------------- */

  const handleClick = useCallback(() => {
    if (!hasLocation || !buttonRef.current) {
      return;
    }

    const rect = buttonRef.current.getBoundingClientRect();

    const popupWidth = 320;
    const popupEstimatedHeight = 180;
    const gap = 8;
    const viewportPadding = 16;

    /*
     * ------------------------------------------------------------
     * Horizontal position
     * ------------------------------------------------------------
     */

    let left = rect.left;

    if (left + popupWidth > window.innerWidth - viewportPadding) {
      left = window.innerWidth - popupWidth - viewportPadding;
    }

    if (left < viewportPadding) {
      left = viewportPadding;
    }

    /*
     * ------------------------------------------------------------
     * Vertical position
     * ------------------------------------------------------------
     */

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let top: number;

    /*
     * Not enough space below, but enough space above.
     *
     * Show popup ABOVE the location cell.
     */
    if (
      spaceBelow < popupEstimatedHeight + gap &&
      spaceAbove >= popupEstimatedHeight + gap
    ) {
      top = rect.top - popupEstimatedHeight - gap;
    } else {
      /*
       * Normal case:
       * Show popup BELOW the location cell.
       */
      top = rect.bottom + gap;
    }

    /*
     * Make sure popup doesn't go outside viewport.
     */
    if (top < viewportPadding) {
      top = viewportPadding;
    }

    if (top + popupEstimatedHeight > window.innerHeight - viewportPadding) {
      top = window.innerHeight - popupEstimatedHeight - viewportPadding;
    }

    setPosition({
      top,
      left,
    });

    setOpen(true);

    void loadAddress();
  }, [hasLocation, loadAddress]);

  /* ---------------------------------------------------------------------- */
  /* Close on outside click                                                  */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      if (buttonRef.current?.contains(target)) {
        return;
      }

      const popup = document.getElementById("sultan-location-popup");

      if (popup?.contains(target)) {
        return;
      }

      closePopup();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePopup();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);

      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closePopup]);

  /* ---------------------------------------------------------------------- */
  /* No Location                                                            */
  /* ---------------------------------------------------------------------- */

  if (!hasLocation) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  /*
   * Store the values locally after the null check.
   *
   * This gives TypeScript a guaranteed:
   *
   *   lat: number
   *   lng: number
   */
  const lat = location.lat;
  const lng = location.lng;

  if (lat === null || lng === null) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        className="
    group flex max-w-full items-center gap-1.5
    cursor-pointer
    rounded-md px-1.5 py-1
    text-left transition
    hover:bg-primary/10
  "
        title="Click to view address"
      >
        <MapPin
          className="
          size-3.5 shrink-0
          text-muted-foreground
          transition
          group-hover:text-primary
        "
        />

        <span
          className="
          font-mono text-[10px]
          text-muted-foreground
          transition
          group-hover:text-primary
        "
        >
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
      </button>

      {/* ------------------------------------------------------------------ */}
      {/* Address Popup                                                      */}
      {/* ------------------------------------------------------------------ */}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            id="sultan-location-popup"
            className="
            fixed z-99999
            w-[320px] max-w-[calc(100vw-32px)]
            overflow-hidden
            rounded-xl
            border border-border
            bg-card
            shadow-xl shadow-black/5
          "
            style={{
              top: position.top,
              left: position.left,
            }}
          >
            {/* Header */}
            <div
              className="
              flex items-center justify-between
              border-b border-border
              px-3.5 py-3
            "
            >
              <div className="flex items-center gap-2">
                <div
                  className="
                  flex size-7 items-center justify-center
                  rounded-lg
                  bg-primary/10
                  text-primary
                "
                >
                  <MapPin className="size-3.5" />
                </div>

                <div>
                  <p
                    className="
                    text-[10px] font-bold
                    uppercase tracking-[0.12em]
                    text-muted-foreground
                  "
                  >
                    Location
                  </p>

                  <p className="text-xs font-semibold text-foreground">
                    Vehicle Address
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closePopup}
                className="
                flex size-7 items-center justify-center
                rounded-lg
                text-muted-foreground
                transition
                hover:bg-muted/50
                hover:text-foreground/80
              "
                aria-label="Close address"
              >
                ×
              </button>
            </div>

            {/* Address */}
            <div className="px-3.5 py-3">
              {loading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin text-primary" />

                  <span className="text-xs text-muted-foreground">
                    Loading address...
                  </span>
                </div>
              ) : (
                <p className="text-xs leading-5 text-foreground/80">
                  {address || "Address unavailable"}
                </p>
              )}
            </div>

            {/* Coordinates */}
            <div
              className="
              border-t border-border
              bg-muted/50
              px-3.5 py-2.5
            "
            >
              <p className="font-mono text-[9px] text-muted-foreground">
                {lat.toFixed(6)}, {lng.toFixed(6)}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
