"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { createPortal } from "react-dom";

import {
  CarFront,
  Clock3,
  Loader2,
  MapPin,
  ParkingSquare,
  Timer,
  CircleStop,
} from "lucide-react";

import {
  getStopReport,
  type StopReportData,
  type StopReportItem,
} from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

import ReportFilter from "@/components/reports/ReportFilter";

import { reverseGeocode } from "@/lib/reports-v2/reverseGeocode";
import { exportReportToExcel } from "@/lib/reports-v2/exportExcel";

/* ==========================================================================
 * Helpers
 * ========================================================================== */

/**
 * Convert Date -> YYYY-MM-DD for date input.
 */
function getDateInputValue(date: Date): string {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Convert LOCAL date + time to UTC ISO.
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

/**
 * Format date safely.
 */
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

/**
 * Format date + time safely.
 *
 * Example:
 * Sep 12, 2026, 9:35 PM
 */
function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Format time only.
 *
 * Example:
 * 9:35 PM
 */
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
  }).format(date);
}

/**
 * Format duration in seconds.
 */
function formatDuration(seconds: number | null | undefined): string {
  const totalSeconds = Math.max(0, Math.round(Number(seconds) || 0));

  const hours = Math.floor(totalSeconds / 3600);

  const minutes = Math.floor((totalSeconds % 3600) / 60);

  const remainingSeconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${remainingSeconds}s`;
}

/**
 * Format GPS coordinate safely.
 */
function formatCoordinate(value: number | null | undefined): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "-";
  }

  return Number(value).toFixed(5);
}

/**
 * Stop type label.
 */
function getStopTypeLabel(type: StopReportItem["type"]): string {
  return type === "parking" ? "Parking" : "Idle";
}

/**
 * Normalize ACC.
 */
function isAccOn(value: unknown): boolean {
  const normalized = String(value ?? "").toUpperCase();

  return normalized === "ON" || normalized === "1" || normalized === "TRUE";
}

/* ==========================================================================
 * Component
 * ========================================================================== */

export default function StopReport() {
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

  const [report, setReport] = useState<StopReportData | null>(null);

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

        setDevices((currentDevices) => {
          const deviceMap = new Map<string, ApiDevice>();

          for (const device of nextDevices) {
            deviceMap.set(device._id, device);
          }

          if (selectedDeviceId) {
            const selectedDevice = currentDevices.find(
              (device) => device.id === selectedDeviceId,
            );

            if (selectedDevice && !deviceMap.has(selectedDevice._id)) {
              deviceMap.set(selectedDevice._id, selectedDevice);
            }
          }

          return Array.from(deviceMap.values());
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
   * Backend Vehicle Search
   * ========================================================================== */

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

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

  const selectedDevice = useMemo(
    () => devices.find((device) => device.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  /* ==========================================================================
   * Report Summary
   * ========================================================================== */

  const summary = useMemo(() => {
    if (!report) {
      return {
        total: 0,
        parking: 0,
        idle: 0,
        totalDuration: 0,
        longestStop: 0,
      };
    }

    const stops = report.stops ?? [];

    const parking = stops.filter((stop) => stop.type === "parking").length;

    const idle = stops.filter((stop) => stop.type === "idle").length;

    const totalDuration = stops.reduce(
      (total, stop) => total + (Number(stop.duration_seconds) || 0),
      0,
    );

    const longestStop = stops.reduce(
      (longest, stop) => Math.max(longest, Number(stop.duration_seconds) || 0),
      0,
    );

    return {
      total: Number(report.total_stops) || stops.length,
      parking,
      idle,
      totalDuration,
      longestStop,
    };
  }, [report]);

  /* ==========================================================================
   * Generate Stop Report
   * ========================================================================== */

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
      setError("Start date/time cannot be after End date/time.");
      return;
    }

    const utcFrom = localDateTimeToUTC(fromDate, fromTime);

    const utcTo = localDateTimeToUTC(toDate, toTime);

    if (!utcFrom || !utcTo) {
      setError("Failed to convert date/time to UTC.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await getStopReport({
        device_id: selectedDeviceId,
        from: utcFrom,
        to: utcTo,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate stop report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate stop report.",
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
      type: "stop",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `stop-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ==========================================================================
   * Vehicle Change
   * ========================================================================== */

  const handleDeviceChange = useCallback((value: string) => {
    setSelectedDeviceId(value);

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
    <div
      className="
        mx-auto
        w-full
        max-w-[1600px]
        space-y-4
        sm:space-y-5
        lg:space-y-6
      "
    >
      {/* ================================================================== */}
      {/* Header                                                             */}
      {/* ================================================================== */}

      <div className="min-w-0">
        <div
          className="
            mb-1.5
            inline-flex
            items-center
            gap-1.5
            rounded-full
            border
            border-primary/25
            bg-primary/10
            px-2.5
            py-1
            text-[10px]
            font-medium
            text-primary
            sm:mb-2
            sm:gap-2
            sm:px-3
            sm:text-xs
          "
        >
          <ParkingSquare className="size-3 sm:size-3.5" />
          Stop & Parking
        </div>

        <h1
          className="
            text-2xl
            font-bold
            tracking-tight
            text-foreground
            sm:text-3xl
          "
        >
          Stop & Parking Report
        </h1>

        <p
          className="
            mt-1
            max-w-2xl
            text-xs
            leading-5
            text-muted-foreground
            sm:text-sm
          "
        >
          Analyze vehicle stopping, idle and parking periods from historical GPS
          data.
        </p>
      </div>

      {/* ================================================================== */}
      {/* Report Filter                                                      */}
      {/* ================================================================== */}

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
        onGenerate={generateReport}
        loading={loading}
        deviceSearch={deviceSearch}
        onDeviceSearchChange={setDeviceSearch}
        searchLoading={searchLoading}
        onRefresh={handleRefresh}
        generateLabel="Generate Stop Report"
        onDownload={handleDownload}
        downloadLoading={downloadLoading}
        downloadDisabled={!report}
      />

      {/* ================================================================== */}
      {/* Error                                                              */}
      {/* ================================================================== */}

      {error && (
        <div
          className="
            rounded-xl
            border
            border-destructive/25
            bg-destructive/10
            px-3
            py-3
            text-xs
            leading-5
            text-destructive
            sm:px-4
            sm:text-sm
          "
        >
          {error}
        </div>
      )}

      {/* ================================================================== */}
      {/* Empty State                                                        */}
      {/* ================================================================== */}

      {!report && !loading && (
        <div
          className="
            flex
            min-h-64
            flex-col
            items-center
            justify-center
            rounded-xl
            border
            border-dashed
            border-border
            bg-card
            px-5
            py-10
            text-center
            sm:min-h-80
            sm:rounded-2xl
            sm:px-6
          "
        >
          <div
            className="
              mb-4
              flex
              size-12
              items-center
              justify-center
              rounded-full
              bg-primary/10
              text-primary
              sm:size-14
            "
          >
            <ParkingSquare className="size-6 sm:size-7" />
          </div>

          <h2 className="text-sm font-semibold text-foreground sm:text-base">
            Generate a stop report
          </h2>

          <p
            className="
              mt-1
              max-w-md
              text-xs
              leading-5
              text-muted-foreground
              sm:text-sm
            "
          >
            Select a vehicle and date/time range to analyze its stopped, idle
            and parking periods.
          </p>
        </div>
      )}

      {/* ================================================================== */}
      {/* Loading                                                            */}
      {/* ================================================================== */}

      {loading && (
        <div
          className="
            flex
            min-h-64
            items-center
            justify-center
            rounded-xl
            border
            border-border
            bg-card
            sm:min-h-80
            sm:rounded-2xl
          "
        >
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-7 animate-spin text-primary" />

            <p className="text-xs text-muted-foreground sm:text-sm">
              Analyzing vehicle stops...
            </p>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* Report                                                             */}
      {/* ================================================================== */}

      {report && !loading && (
        <>
          {/* ================================================================ */}
          {/* Vehicle Information                                             */}
          {/* ================================================================ */}

          <div
            className="
              rounded-xl
              border
              border-border
              bg-card
              px-3
              py-3
              shadow-sm
              sm:rounded-2xl
              sm:px-5
              sm:py-4
            "
          >
            <div
              className="
                flex
                min-w-0
                flex-col
                gap-3
                sm:flex-row
                sm:items-center
                sm:justify-between
              "
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="
                    flex
                    size-9
                    shrink-0
                    items-center
                    justify-center
                    rounded-xl
                    bg-primary/10
                    text-primary
                    sm:size-11
                  "
                >
                  <CarFront className="size-4 sm:size-5" />
                </div>

                <div className="min-w-0">
                  <p
                    className="
                      truncate
                      text-sm
                      font-semibold
                      text-foreground
                      sm:text-base
                    "
                  >
                    {selectedDevice?.registration_number || report.device_id}
                  </p>

                  <p
                    className="
                      mt-0.5
                      truncate
                      text-[10px]
                      text-muted-foreground
                      sm:text-xs
                    "
                  >
                    {selectedDevice?.vehicle_model || "GPS Vehicle"}
                  </p>
                </div>
              </div>

              <div
                className="
                  min-w-0
                  border-t
                  border-border
                  pt-2
                  sm:border-t-0
                  sm:pt-0
                  sm:text-right
                "
              >
                <p className="text-[10px] font-medium text-muted-foreground sm:text-xs">
                  Report period
                </p>

                <p
                  className="
                    mt-0.5
                    wrap-break-word
                    text-[10px]
                    font-semibold
                    leading-4
                    text-foreground/80
                    sm:mt-1
                    sm:text-sm
                  "
                >
                  {formatDate(report.from)}
                  {" — "}
                  {formatDate(report.to)}
                </p>
              </div>
            </div>
          </div>

          {/* ================================================================ */}
          {/* Summary                                                          */}
          {/* ================================================================ */}

          <div
            className="
              grid
              grid-cols-2
              gap-2.5
              sm:grid-cols-2
              sm:gap-4
              lg:grid-cols-4
            "
          >
            <StopSummaryCard
              title="Total Stops"
              value={summary.total.toLocaleString()}
              description="Detected stop periods"
              icon={CircleStop}
              iconClassName="bg-primary/10 text-primary"
            />

            <StopSummaryCard
              title="Parking"
              value={summary.parking.toLocaleString()}
              description="ACC OFF / parked"
              icon={ParkingSquare}
              iconClassName="bg-blue-500/10 text-blue-500"
            />

            <StopSummaryCard
              title="Idle"
              value={summary.idle.toLocaleString()}
              description="Stopped with ACC ON"
              icon={Timer}
              iconClassName="bg-warning/10 text-warning"
            />

            <StopSummaryCard
              title="Stopped Time"
              value={formatDuration(summary.totalDuration)}
              description="Combined duration"
              icon={Clock3}
              iconClassName="bg-violet-500/10 text-violet-500"
            />
          </div>

          {/* ================================================================ */}
          {/* Longest Stop                                                     */}
          {/* ================================================================ */}

          <div
            className="
              rounded-xl
              border
              border-border
              bg-card
              p-3
              shadow-sm
              sm:rounded-2xl
              sm:p-5
            "
          >
            <div
              className="
                flex
                flex-col
                gap-3
                sm:flex-row
                sm:items-center
                sm:justify-between
              "
            >
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground sm:text-base">
                  Longest Stop
                </h2>

                <p
                  className="
                    mt-0.5
                    text-[10px]
                    leading-4
                    text-muted-foreground
                    sm:mt-1
                    sm:text-xs
                  "
                >
                  Longest continuous stopped period detected.
                </p>
              </div>

              <div
                className="
                  flex
                  w-full
                  items-center
                  justify-between
                  rounded-xl
                  bg-muted/50
                  px-3
                  py-2.5
                  sm:w-fit
                  sm:justify-start
                  sm:gap-2
                  sm:px-4
                  sm:py-3
                "
              >
                <div className="flex items-center gap-2">
                  <Clock3 className="size-4 text-primary" />

                  <span className="text-xs font-medium text-muted-foreground sm:hidden">
                    Duration
                  </span>
                </div>

                <span className="text-sm font-bold text-foreground">
                  {formatDuration(summary.longestStop)}
                </span>
              </div>
            </div>
          </div>

          {/* ================================================================ */}
          {/* Stop History                                                     */}
          {/* ================================================================ */}

          <StopHistory stops={report.stops ?? []} />
        </>
      )}
    </div>
  );
}

/* ==========================================================================
 * Summary Card
 * ========================================================================== */

function StopSummaryCard({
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
    <div
      className="
        min-w-0
        rounded-xl
        border
        border-border/80
        bg-card
        p-3
        shadow-sm
        sm:p-5
      "
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className="
              truncate
              text-[9px]
              font-medium
              text-muted-foreground
              sm:text-xs
            "
          >
            {title}
          </p>

          <p
            className="
              mt-1
              truncate
              text-lg
              font-bold
              tracking-tight
              text-foreground
              sm:mt-2
              sm:text-2xl
            "
          >
            {value}
          </p>

          <p
            className="
              mt-0.5
              truncate
              text-[9px]
              text-muted-foreground
              sm:mt-1
              sm:text-[11px]
            "
          >
            {description}
          </p>
        </div>

        <div
          className={[
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            "sm:size-10 sm:rounded-xl",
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
 * Stop History
 * ========================================================================== */

function StopHistory({ stops }: { stops: StopReportItem[] }) {
  return (
    <div
      className="
        overflow-hidden
        rounded-xl
        border
        border-border/80
        bg-card
        shadow-sm
        sm:rounded-2xl
      "
    >
      {/* Header */}
      <div
        className="
          flex
          flex-col
          gap-2
          border-b
          border-border
          px-3
          py-3
          sm:flex-row
          sm:items-center
          sm:justify-between
          sm:px-5
          sm:py-4
        "
      >
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground sm:text-base">
            Stop History
          </h2>

          <p
            className="
              mt-0.5
              text-[10px]
              leading-4
              text-muted-foreground
              sm:mt-1
              sm:text-xs
            "
          >
            All detected stopped periods during the selected period.
          </p>
        </div>

        <div
          className="
            inline-flex
            w-fit
            rounded-full
            bg-primary/10
            px-2.5
            py-1
            text-[10px]
            font-semibold
            text-primary
            sm:px-3
            sm:text-xs
          "
        >
          {stops.length.toLocaleString()} stop
          {stops.length === 1 ? "" : "s"}
        </div>
      </div>

      {/* Empty */}
      {stops.length === 0 ? (
        <div
          className="
            flex
            min-h-56
            flex-col
            items-center
            justify-center
            px-5
            text-center
          "
        >
          <div
            className="
              mb-3
              flex
              size-11
              items-center
              justify-center
              rounded-full
              bg-muted/50
              text-muted-foreground
            "
          >
            <ParkingSquare className="size-5" />
          </div>

          <p className="text-sm font-medium text-foreground/80">No stops found</p>

          <p className="mt-1 text-xs text-muted-foreground">
            No stopped periods were detected during this period.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop */}
          <div className="hidden sm:block">
            <StopDesktopTable stops={stops} />
          </div>

          {/* Mobile */}
          <div className="space-y-3 p-3 sm:hidden">
            {stops.map((stop, index) => (
              <StopMobileCard
                key={`${stop.start_time}-${stop.end_time}-${index}`}
                stop={stop}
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
 * Desktop Stop Table
 * ========================================================================== */

function StopDesktopTable({ stops }: { stops: StopReportItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-237.5 text-left">
        <thead>
          <tr className="border-b border-border bg-muted/50">
            <TableHeaderCell>#</TableHeaderCell>
            <TableHeaderCell>Type</TableHeaderCell>
            <TableHeaderCell>Start</TableHeaderCell>
            <TableHeaderCell>End</TableHeaderCell>
            <TableHeaderCell>Duration</TableHeaderCell>
            <TableHeaderCell>ACC</TableHeaderCell>
            <TableHeaderCell>Location</TableHeaderCell>
          </tr>
        </thead>

        <tbody>
          {stops.map((stop, index) => (
            <StopTableRow
              key={`${stop.start_time}-${stop.end_time}-${index}`}
              stop={stop}
              index={index}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ==========================================================================
 * Table Header
 * ========================================================================== */

function TableHeaderCell({ children }: { children: ReactNode }) {
  return (
    <th
      className="
        whitespace-nowrap
        px-5
        py-3
        text-[10px]
        font-bold
        uppercase
        tracking-[0.12em]
        text-muted-foreground
      "
    >
      {children}
    </th>
  );
}

/* ==========================================================================
 * Desktop Stop Row
 * ========================================================================== */

function StopTableRow({
  stop,
  index,
}: {
  stop: StopReportItem;
  index: number;
}) {
  const accOn = isAccOn(stop.acc);

  return (
    <tr
      className="
        border-b
        border-border
        transition-colors
        last:border-0
        hover:bg-muted/50
      "
    >
      {/* Number */}
      <td className="px-5 py-3.5">
        <div
          className="
            flex
            size-7
            items-center
            justify-center
            rounded-lg
            bg-muted
            text-[11px]
            font-semibold
            text-foreground/80
          "
        >
          {index + 1}
        </div>
      </td>

      {/* Type */}
      <td className="px-5 py-3.5">
        <StopTypeBadge type={stop.type} />
      </td>

      {/* Start */}
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Clock3 className="size-4 text-success" />

          <div>
            <p className="text-xs font-semibold text-foreground/80">
              {formatTime(stop.start_time)}
            </p>

            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {formatDate(stop.start_time)}
            </p>
          </div>
        </div>
      </td>

      {/* End */}
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Clock3 className="size-4 text-destructive" />

          <div>
            <p className="text-xs font-semibold text-foreground/80">
              {formatTime(stop.end_time)}
            </p>

            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {formatDate(stop.end_time)}
            </p>
          </div>
        </div>
      </td>

      {/* Duration */}
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Timer className="size-3.5 text-muted-foreground" />

          <span className="text-xs font-semibold text-foreground">
            {formatDuration(stop.duration_seconds)}
          </span>
        </div>
      </td>

      {/* ACC */}
      <td className="px-5 py-3.5">
        <AccBadge accOn={accOn} />
      </td>

      {/* Location */}
      <td className="px-5 py-3.5">
        <LocationDisplay lat={stop.location?.lat} lng={stop.location?.lng} />
      </td>
    </tr>
  );
}

/* ==========================================================================
 * Mobile Stop Card
 * ========================================================================== */

function StopMobileCard({
  stop,
  index,
}: {
  stop: StopReportItem;
  index: number;
}) {
  const isParking = stop.type === "parking";

  const accOn = isAccOn(stop.acc);

  return (
    <div
      className={[
        "w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm",
        isParking ? "border-blue-500/25" : "border-warning/25",
      ].join(" ")}
    >
      {/* Header */}
      <div className="flex min-w-0 items-center justify-between gap-3 p-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={[
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              isParking
                ? "bg-blue-500/10 text-blue-500"
                : "bg-warning/10 text-warning",
            ].join(" ")}
          >
            {isParking ? (
              <ParkingSquare className="size-4" />
            ) : (
              <Timer className="size-4" />
            )}
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Stop #{index + 1}
            </p>

            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {getStopTypeLabel(stop.type)} period
            </p>
          </div>
        </div>

        <StopTypeBadge type={stop.type} />
      </div>

      {/* Duration */}
      <div className="border-y border-border bg-muted/50 px-3 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground shadow-sm">
              <Clock3 className="size-3.5" />
            </div>

            <div className="min-w-0">
              <p className="text-[8px] font-medium uppercase tracking-wide text-muted-foreground">
                Duration
              </p>

              <p className="mt-0.5 text-sm font-bold text-foreground">
                {formatDuration(stop.duration_seconds)}
              </p>
            </div>
          </div>

          <AccBadge accOn={accOn} />
        </div>
      </div>

      {/* Start / End */}
      <div className="grid grid-cols-1 gap-3 p-3 min-[390px]:grid-cols-2">
        {/* Start */}
        <div className="flex min-w-0 items-start gap-2">
          <Clock3 className="mt-0.5 size-3.5 shrink-0 text-success" />

          <div className="min-w-0">
            <p className="text-[8px] font-medium uppercase tracking-wide text-muted-foreground">
              Started
            </p>

            <p className="mt-0.5 text-[10px] font-semibold leading-4 text-foreground/80">
              {formatTime(stop.start_time)}
            </p>

            <p className="mt-0.5 text-[9px] text-muted-foreground">
              {formatDate(stop.start_time)}
            </p>
          </div>
        </div>

        {/* End */}
        <div className="flex min-w-0 items-start gap-2">
          <Clock3 className="mt-0.5 size-3.5 shrink-0 text-destructive" />

          <div className="min-w-0">
            <p className="text-[8px] font-medium uppercase tracking-wide text-muted-foreground">
              Ended
            </p>

            <p className="mt-0.5 text-[10px] font-semibold leading-4 text-foreground/80">
              {formatTime(stop.end_time)}
            </p>

            <p className="mt-0.5 text-[9px] text-muted-foreground">
              {formatDate(stop.end_time)}
            </p>
          </div>
        </div>
      </div>

      {/* Location */}
      <div className="border-t border-border px-3 py-3">
        <LocationDisplay
          lat={stop.location?.lat}
          lng={stop.location?.lng}
          mobile
        />
      </div>
    </div>
  );
}

/* ==========================================================================
 * Stop Type Badge
 * ========================================================================== */

function StopTypeBadge({ type }: { type: StopReportItem["type"] }) {
  const isParking = type === "parking";

  return (
    <span
      className={[
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-semibold",
        "sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]",
        isParking
          ? "border-blue-500/25 bg-blue-500/10 text-blue-500"
          : "border-warning/25 bg-warning/10 text-warning",
      ].join(" ")}
    >
      {isParking ? (
        <ParkingSquare className="size-2.5 sm:size-3" />
      ) : (
        <Timer className="size-2.5 sm:size-3" />
      )}

      {getStopTypeLabel(type)}
    </span>
  );
}

/* ==========================================================================
 * ACC Badge
 * ========================================================================== */

function AccBadge({ accOn }: { accOn: boolean }) {
  return (
    <span
      className={[
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[9px] font-bold",
        accOn
          ? "bg-success/10 text-success"
          : "bg-muted text-foreground/80",
      ].join(" ")}
    >
      <span
        className={[
          "size-1.5 rounded-full",
          accOn ? "bg-success" : "bg-muted-foreground/40",
        ].join(" ")}
      />
      ACC {accOn ? "ON" : "OFF"}
    </span>
  );
}

/* ==========================================================================
 * Location Display
 * ========================================================================== */

function LocationDisplay({
  lat,
  lng,
  mobile = false,
}: {
  lat: number | null | undefined;
  lng: number | null | undefined;
  mobile?: boolean;
}) {
  const [open, setOpen] = useState(false);

  const [address, setAddress] = useState("");

  const [loading, setLoading] = useState(false);

  const [position, setPosition] = useState({
    top: 0,
    left: 0,
  });

  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const popupRef = useRef<HTMLDivElement | null>(null);

  const requestIdRef = useRef(0);

  const latitude = Number(lat);

  const longitude = Number(lng);

  const hasLocation = Number.isFinite(latitude) && Number.isFinite(longitude);

  /* ---------------------------------------------------------------------- */
  /* Load Address                                                           */
  /* ---------------------------------------------------------------------- */

  const loadAddress = useCallback(async () => {
    if (!hasLocation) {
      return;
    }

    /*
     * Address already loaded.
     */
    if (address) {
      return;
    }

    const requestId = ++requestIdRef.current;

    try {
      setLoading(true);

      const result = await reverseGeocode(latitude, longitude);

      /*
       * Ignore old request.
       */
      if (requestId !== requestIdRef.current) {
        return;
      }

      setAddress(result || "Address unavailable");
    } catch (error) {
      console.error("[STOP REPORT] Reverse geocoding failed:", error);

      if (requestId === requestIdRef.current) {
        setAddress("Address unavailable");
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [address, hasLocation, latitude, longitude]);

  /* ---------------------------------------------------------------------- */
  /* Open Popup                                                             */
  /* ---------------------------------------------------------------------- */

  const handleClick = useCallback(() => {
    if (!hasLocation || !buttonRef.current) {
      return;
    }

    const rect = buttonRef.current.getBoundingClientRect();

    const viewportPadding = 16;

    const gap = 8;

    const popupWidth = Math.min(320, window.innerWidth - 32);

    /*
     * Approximate popup height.
     */
    const popupHeight = 190;

    /* ------------------------------------------------------------------ */
    /* Horizontal                                                         */
    /* ------------------------------------------------------------------ */

    let left = rect.left + rect.width / 2 - popupWidth / 2;

    if (left + popupWidth > window.innerWidth - viewportPadding) {
      left = window.innerWidth - popupWidth - viewportPadding;
    }

    if (left < viewportPadding) {
      left = viewportPadding;
    }

    /* ------------------------------------------------------------------ */
    /* Vertical                                                           */
    /* ------------------------------------------------------------------ */

    const spaceAbove = rect.top;

    const spaceBelow = window.innerHeight - rect.bottom;

    let top: number;

    /*
     * If there isn't enough room below,
     * display above the location.
     */
    if (spaceBelow < popupHeight + gap && spaceAbove >= popupHeight + gap) {
      top = rect.top - popupHeight - gap;
    } else {
      top = rect.bottom + gap;
    }

    /* ------------------------------------------------------------------ */
    /* Final viewport safety                                              */
    /* ------------------------------------------------------------------ */

    if (top < viewportPadding) {
      top = viewportPadding;
    }

    if (top + popupHeight > window.innerHeight - viewportPadding) {
      top = window.innerHeight - popupHeight - viewportPadding;
    }

    setPosition({
      top,
      left,
    });

    setOpen(true);

    void loadAddress();
  }, [hasLocation, loadAddress]);

  /* ---------------------------------------------------------------------- */
  /* Close Popup                                                            */
  /* ---------------------------------------------------------------------- */

  const closePopup = useCallback(() => {
    setOpen(false);

    /*
     * Invalidate current request.
     */
    requestIdRef.current++;
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Outside Click + Escape                                                */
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

      if (popupRef.current?.contains(target)) {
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
  /* Close when row/card is unmounted                                      */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    return () => {
      requestIdRef.current++;
    };
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Invalid Location                                                       */
  /* ---------------------------------------------------------------------- */

  if (!hasLocation) {
    return <span className="text-xs text-muted-foreground">—</span>;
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
          group
          flex
          max-w-full
          cursor-pointer
          items-center
          gap-2
          rounded-lg
          px-1.5
          py-1
          text-left
          transition
          hover:bg-primary/10
          active:bg-primary/10
        "
        title="Click to view address"
        aria-label="View vehicle address"
      >
        <div
          className="
            flex
            size-8
            shrink-0
            items-center
            justify-center
            rounded-lg
            bg-primary/10
            text-primary
            transition
            group-hover:bg-primary/10
            group-hover:text-primary
          "
        >
          <MapPin
            className="
              size-3.5
              transition
              sm:size-4
            "
          />
        </div>

        <div className="min-w-0">
          <p
            className="
              truncate
              font-mono
              text-[9px]
              font-medium
              leading-4
              text-foreground/80
              transition
              group-hover:text-primary
              sm:text-[11px]
            "
          >
            {formatCoordinate(latitude)}
            {", "}
            {formatCoordinate(longitude)}
          </p>

          <p
            className="
              text-[8px]
              text-muted-foreground
              transition
              group-hover:text-primary
              sm:mt-0.5
              sm:text-[10px]
            "
          >
            Click to view address
          </p>
        </div>
      </button>

      {/* ================================================================== */}
      {/* Address Popup                                                      */}
      {/* ================================================================== */}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            className="
              fixed
              z-99999
              w-[320px]
              max-w-[calc(100vw-32px)]
              overflow-hidden
              rounded-xl
              border
              border-border
              bg-card
              shadow-xl
              shadow-black/5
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
                flex
                items-center
                justify-between
                border-b
                border-border
                px-3.5
                py-3
              "
            >
              <div className="flex items-center gap-2">
                <div
                  className="
                    flex
                    size-7
                    items-center
                    justify-center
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
                      text-[10px]
                      font-bold
                      uppercase
                      tracking-[0.12em]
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
                  flex
                  size-7
                  cursor-pointer
                  items-center
                  justify-center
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

            {/* ------------------------------------------------------------ */}
            {/* Address                                                       */}
            {/* ------------------------------------------------------------ */}

            <div className="px-3.5 py-3">
              {loading ? (
                <div className="flex items-center gap-2">
                  <Loader2
                    className="
                      size-3.5
                      animate-spin
                      text-primary
                    "
                  />

                  <span className="text-xs text-muted-foreground">
                    Loading address...
                  </span>
                </div>
              ) : (
                <p
                  className="
                    wrap-break-word
                    text-xs
                    leading-5
                    text-foreground/80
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
                border-t
                border-border
                bg-muted/50
                px-3.5
                py-2.5
              "
            >
              <p
                className="
                  font-mono
                  text-[9px]
                  text-muted-foreground
                "
              >
                {latitude.toFixed(6)}
                {", "}
                {longitude.toFixed(6)}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
