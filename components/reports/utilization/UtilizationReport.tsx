"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react";

import {
  Activity,
  CarFront,
  Clock3,
  Loader2,
  ParkingSquare,
  Timer,
  TrendingUp,
  WifiOff,
} from "lucide-react";

import {
  getUtilizationReport,
  type UtilizationReportData,
} from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

import ReportFilter from "@/components/reports/ReportFilter";
import { exportReportToExcel } from "@/lib/reports-v2/exportExcel";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getDateInputValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

function getTimeInputValue(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes(),
  ).padStart(2, "0")}`;
}

/**
 * Convert browser-local date + time to UTC ISO string.
 *
 * Example in Bangladesh:
 *
 * Local:
 * 2026-09-02 08:30
 *
 * UTC:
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

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(date);
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

function formatDuration(seconds: number) {
  const totalSeconds = Math.max(0, Math.round(Number(seconds) || 0));

  const days = Math.floor(totalSeconds / 86400);

  const hours = Math.floor((totalSeconds % 86400) / 3600);

  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}

function getPercentage(value: number) {
  return Math.min(100, Math.max(0, Number(value) || 0));
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function UtilizationReport() {
  const firebaseUser = useAuthStore((state) => state.firebaseUser);

  const authLoading = useAuthStore((state) => state.loading);

  /* ---------------------------------------------------------------------- */
  /* Vehicles                                                               */
  /* ---------------------------------------------------------------------- */

  const [devices, setDevices] = useState<ApiDevice[]>([]);

  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  useInitialVehicle(setSelectedDeviceId);

  const [vehicleSearch, setVehicleSearch] = useState("");

  const [vehiclesLoading, setVehiclesLoading] = useState(true);

  const [vehicleSearchLoading, setVehicleSearchLoading] = useState(false);

  /* ---------------------------------------------------------------------- */
  /* Filters                                                                */
  /* ---------------------------------------------------------------------- */

  const today = useMemo(() => getDateInputValue(new Date()), []);

  const currentTime = useMemo(() => getTimeInputValue(new Date()), []);

  const [fromDate, setFromDate] = useState(today);

  const [fromTime, setFromTime] = useState("00:00");

  const [toDate, setToDate] = useState(today);

  const [toTime, setToTime] = useState(currentTime);

  /* ---------------------------------------------------------------------- */
  /* Report                                                                 */
  /* ---------------------------------------------------------------------- */

  const [report, setReport] = useState<UtilizationReportData | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [downloadLoading, setDownloadLoading] = useState(false);

  /* ---------------------------------------------------------------------- */
  /* Load Vehicles                                                          */
  /* ---------------------------------------------------------------------- */

  const loadVehicles = useCallback(
    async (search = "") => {
      if (authLoading || !firebaseUser) {
        return;
      }

      try {
        if (search.trim()) {
          setVehicleSearchLoading(true);
        } else {
          setVehiclesLoading(true);
        }

        const response = await getDevices({
          search: search.trim(),
          page: 1,
          limit: search.trim() ? 20 : 50,
        });

        const nextDevices = response.data ?? [];

        setDevices((current) => {
          const map = new Map<string, ApiDevice>();

          for (const device of nextDevices) {
            map.set(device._id, device);
          }

          /*
           * Preserve the currently selected vehicle if it
           * came from a backend search and is not included
           * in the current result set.
           */
          const selected = current.find(
            (device) => device.id === selectedDeviceId,
          );

          if (selected && !map.has(selected._id)) {
            map.set(selected._id, selected);
          }

          return Array.from(map.values());
        });
      } catch (error) {
        console.error("Failed to load vehicles:", error);

        setError(
          error instanceof Error ? error.message : "Failed to load vehicles.",
        );
      } finally {
        setVehiclesLoading(false);
        setVehicleSearchLoading(false);
      }
    },
    [authLoading, firebaseUser, selectedDeviceId],
  );

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

    loadVehicles();
  }, [authLoading, firebaseUser, loadVehicles]);

  /* ---------------------------------------------------------------------- */
  /* Backend Vehicle Search                                                 */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (authLoading || !firebaseUser || !vehicleSearch.trim()) {
      return;
    }

    const timer = window.setTimeout(() => {
      loadVehicles(vehicleSearch.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [vehicleSearch, authLoading, firebaseUser, loadVehicles]);

  /* ---------------------------------------------------------------------- */
  /* Selected Vehicle                                                       */
  /* ---------------------------------------------------------------------- */

  const selectedDevice = useMemo(
    () => devices.find((device) => device.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  /* ---------------------------------------------------------------------- */
  /* Generate Report                                                        */
  /* ---------------------------------------------------------------------- */

  const generateReport = useCallback(async () => {
    if (!selectedDeviceId) {
      setError("Please select a vehicle.");
      return;
    }

    if (!fromDate || !fromTime || !toDate || !toTime) {
      setError("Please select a complete date and time range.");
      return;
    }

    const localFrom = new Date(`${fromDate}T${fromTime}:00`);

    const localTo = new Date(`${toDate}T${toTime}:00`);

    if (Number.isNaN(localFrom.getTime()) || Number.isNaN(localTo.getTime())) {
      setError("Invalid date or time.");
      return;
    }

    if (localFrom > localTo) {
      setError("Start date and time cannot be after End date and time.");
      return;
    }

    const utcFrom = localDateTimeToUTC(fromDate, fromTime);

    const utcTo = localDateTimeToUTC(toDate, toTime);

    if (!utcFrom || !utcTo) {
      setError("Unable to convert the selected date and time.");
      return;
    }

    try {
      setLoading(true);

      setError("");

      const response = await getUtilizationReport({
        device_id: selectedDeviceId,
        from: utcFrom,
        to: utcTo,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate utilization report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate utilization report.",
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
      type: "utilization",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `utilization-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Authentication                                                         */
  /* ---------------------------------------------------------------------- */

  if (authLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive">
        Authentication required
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Header                                                             */}
      {/* ------------------------------------------------------------------ */}

      <div>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-500">
          <Activity className="size-3.5" />
          Fleet Analytics
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Utilization Report
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Understand how your vehicle spent its time during the selected period.
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Common Report Filter                                               */}
      {/* ------------------------------------------------------------------ */}

      <ReportFilter
        devices={devices}
        selectedDeviceId={selectedDeviceId}
        onDeviceChange={(value) => {
          setSelectedDeviceId(value);
          setReport(null);
          setError("");
        }}
        devicesLoading={vehiclesLoading}
        fromDate={fromDate}
        fromTime={fromTime}
        toDate={toDate}
        toTime={toTime}
        onFromDateChange={(value) => {
          setFromDate(value);
          setReport(null);
        }}
        onFromTimeChange={(value) => {
          setFromTime(value);
          setReport(null);
        }}
        onToDateChange={(value) => {
          setToDate(value);
          setReport(null);
        }}
        onToTimeChange={(value) => {
          setToTime(value);
          setReport(null);
        }}
        onGenerate={generateReport}
        loading={loading}
        generateLabel="Generate"
        deviceSearch={vehicleSearch}
        onDeviceSearchChange={setVehicleSearch}
        searchLoading={vehicleSearchLoading}
        onRefresh={() => loadVehicles(vehicleSearch.trim())}
        onDownload={handleDownload}
        downloadLoading={downloadLoading}
        downloadDisabled={!report}
      />

      {/* ------------------------------------------------------------------ */}
      {/* Error                                                              */}
      {/* ------------------------------------------------------------------ */}

      {error && (
        <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Empty                                                              */}
      {/* ------------------------------------------------------------------ */}

      {!report && !loading && (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-5 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
            <Activity className="size-7" />
          </div>

          <h2 className="font-semibold text-foreground">
            Generate a utilization report
          </h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Select a vehicle and date/time range to see moving, idle, parking
            and offline time.
          </p>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Loading                                                            */}
      {/* ------------------------------------------------------------------ */}

      {loading && (
        <div className="flex min-h-80 items-center justify-center rounded-2xl border border-border bg-card">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-7 animate-spin text-primary" />

            <p className="text-sm text-muted-foreground">
              Calculating vehicle utilization...
            </p>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Report                                                             */}
      {/* ------------------------------------------------------------------ */}

      {report && !loading && (
        <>
          {/* -------------------------------------------------------------- */}
          {/* Vehicle / Period                                               */}
          {/* -------------------------------------------------------------- */}

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card px-4 py-4 shadow-sm sm:px-5 md:flex-row md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                <CarFront className="size-5" />
              </div>

              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">
                  {selectedDevice?.registration_number || report.device_id}
                </p>

                <p className="truncate text-xs text-muted-foreground">
                  {selectedDevice?.vehicle_model || "GPS Vehicle"}
                </p>
              </div>
            </div>

            <div className="text-sm font-semibold text-foreground/80">
              {formatDateTime(report.from)}
              {" — "}
              {formatDateTime(report.to)}
            </div>
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Summary Cards                                                   */}
          {/* -------------------------------------------------------------- */}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            <UtilizationCard
              title="Moving"
              duration={formatDuration(report.moving_seconds)}
              percentage={report.percentages.moving}
              icon={TrendingUp}
              iconClassName="bg-success/10 text-success"
              barClassName="bg-success"
            />

            <UtilizationCard
              title="Idle"
              duration={formatDuration(report.idle_seconds)}
              percentage={report.percentages.idle}
              icon={Timer}
              iconClassName="bg-warning/10 text-warning"
              barClassName="bg-warning"
            />

            <UtilizationCard
              title="Parking"
              duration={formatDuration(report.parking_seconds)}
              percentage={report.percentages.parking}
              icon={ParkingSquare}
              iconClassName="bg-violet-500/10 text-violet-500"
              barClassName="bg-violet-500"
            />

            <UtilizationCard
              title="Offline"
              duration={formatDuration(report.offline_seconds)}
              percentage={report.percentages.offline}
              icon={WifiOff}
              iconClassName="bg-muted text-foreground/80"
              barClassName="bg-muted-foreground/40"
            />
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Visualization                                                   */}
          {/* -------------------------------------------------------------- */}

          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            {/* Time Distribution */}
            <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
              <div>
                <h2 className="font-semibold text-foreground">
                  Time distribution
                </h2>

                <p className="mt-1 text-xs text-muted-foreground">
                  Percentage of the selected period spent in each state.
                </p>
              </div>

              {/* Distribution Bar */}
              <div className="mt-6">
                <div className="flex h-8 overflow-hidden rounded-full bg-muted">
                  <DistributionSegment
                    percentage={report.percentages.moving}
                    className="bg-success"
                  />

                  <DistributionSegment
                    percentage={report.percentages.idle}
                    className="bg-warning"
                  />

                  <DistributionSegment
                    percentage={report.percentages.parking}
                    className="bg-violet-500"
                  />

                  <DistributionSegment
                    percentage={report.percentages.offline}
                    className="bg-muted-foreground/40"
                  />
                </div>
              </div>

              {/* Legend */}
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <LegendItem
                  label="Moving"
                  percentage={report.percentages.moving}
                  duration={formatDuration(report.moving_seconds)}
                  dotClassName="bg-success"
                />

                <LegendItem
                  label="Idle"
                  percentage={report.percentages.idle}
                  duration={formatDuration(report.idle_seconds)}
                  dotClassName="bg-warning"
                />

                <LegendItem
                  label="Parking"
                  percentage={report.percentages.parking}
                  duration={formatDuration(report.parking_seconds)}
                  dotClassName="bg-violet-500"
                />

                <LegendItem
                  label="Offline"
                  percentage={report.percentages.offline}
                  duration={formatDuration(report.offline_seconds)}
                  dotClassName="bg-muted-foreground/40"
                />
              </div>
            </div>

            {/* Utilization Summary */}
            <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
              <div>
                <h2 className="font-semibold text-foreground">
                  Utilization summary
                </h2>

                <p className="mt-1 text-xs text-muted-foreground">
                  Total tracked period.
                </p>
              </div>

              <div className="mt-6 flex items-center gap-4">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Clock3 className="size-7" />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">
                    Selected period
                  </p>

                  <p className="mt-1 truncate text-2xl font-bold text-foreground">
                    {formatDuration(
                      report.moving_seconds +
                        report.idle_seconds +
                        report.parking_seconds +
                        report.offline_seconds,
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-7 space-y-4">
                <SummaryRow
                  label="Vehicle active"
                  value={`${(
                    report.percentages.moving + report.percentages.idle
                  ).toFixed(2)}%`}
                />

                <SummaryRow
                  label="Vehicle stationary"
                  value={`${report.percentages.parking.toFixed(2)}%`}
                />

                <SummaryRow
                  label="Offline"
                  value={`${report.percentages.offline.toFixed(2)}%`}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Utilization Card                                                           */
/* ========================================================================== */

function UtilizationCard({
  title,
  duration,
  percentage,
  icon: Icon,
  iconClassName,
  barClassName,
}: {
  title: string;
  duration: string;
  percentage: number;
  icon: ComponentType<{ className?: string }>;
  iconClassName: string;
  barClassName: string;
}) {
  const safePercentage = getPercentage(percentage);

  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
            {title}
          </p>

          <p className="mt-1.5 truncate text-lg font-bold text-foreground sm:mt-2 sm:text-xl">
            {duration}
          </p>

          <p className="mt-1 text-[10px] font-semibold text-muted-foreground sm:text-xs">
            {safePercentage.toFixed(2)}%
          </p>
        </div>

        <div
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-10 sm:rounded-xl ${iconClassName}`}
        >
          <Icon className="size-4 sm:size-5" />
        </div>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted sm:mt-4">
        <div
          className={`h-full rounded-full ${barClassName}`}
          style={{
            width: `${safePercentage}%`,
          }}
        />
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Distribution Segment                                                       */
/* ========================================================================== */

function DistributionSegment({
  percentage,
  className,
}: {
  percentage: number;
  className: string;
}) {
  const safePercentage = getPercentage(percentage);

  if (safePercentage <= 0) {
    return null;
  }

  return (
    <div
      className={`h-full ${className}`}
      style={{
        width: `${safePercentage}%`,
      }}
    />
  );
}

/* ========================================================================== */
/* Legend                                                                     */
/* ========================================================================== */

function LegendItem({
  label,
  percentage,
  duration,
  dotClassName,
}: {
  label: string;
  percentage: number;
  duration: string;
  dotClassName: string;
}) {
  const safePercentage = getPercentage(percentage);

  return (
    <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <span className={`size-2.5 shrink-0 rounded-full ${dotClassName}`} />

        <span className="truncate text-sm font-medium text-foreground/80">
          {label}
        </span>
      </div>

      <div className="ml-3 shrink-0 text-right">
        <p className="text-sm font-semibold text-foreground">
          {safePercentage.toFixed(2)}%
        </p>

        <p className="text-[10px] text-muted-foreground">{duration}</p>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Summary Row                                                                */
/* ========================================================================== */

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border pb-3 last:border-0 last:pb-0">
      <span className="text-sm text-muted-foreground">{label}</span>

      <span className="shrink-0 text-sm font-semibold text-foreground">
        {value}
      </span>
    </div>
  );
}
