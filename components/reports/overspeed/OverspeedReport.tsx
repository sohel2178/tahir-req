"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";

import { createPortal } from "react-dom";

import {
  AlertTriangle,
  CarFront,
  Clock3,
  Gauge,
  Loader2,
  MapPin,
  ShieldAlert,
  Timer,
  TrendingUp,
} from "lucide-react";

import {
  getOverspeedReport,
  type OverspeedReportData,
  type OverspeedReportEvent,
} from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

import ReportFilter from "@/components/reports/ReportFilter";

import { reverseGeocode } from "@/lib/reports-v2/reverseGeocode";
import { exportReportToExcel } from "@/lib/reports-v2/exportExcel";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Convert browser-local date + time to UTC ISO.
 *
 * Example for Bangladesh (UTC+6):
 *
 * Local:
 * 2026-09-02 08:30
 *
 * UTC:
 * 2026-09-02T02:30:00.000Z
 */
function localDateTimeToUTC(date: string, time: string) {
  if (!date || !time) {
    return "";
  }

  const localDateTime = new Date(`${date}T${time}:00`);

  if (Number.isNaN(localDateTime.getTime())) {
    return "";
  }

  return localDateTime.toISOString();
}

/* -------------------------------------------------------------------------- */
/* Date Formatting                                                            */
/* -------------------------------------------------------------------------- */

function formatDate(value: string) {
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
  }).format(date);
}

function formatDateTime(value: string) {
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
    second: "2-digit",
    hour12: true,
  }).format(date);
}

function formatTime(value: string) {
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
    second: "2-digit",
    hour12: true,
  }).format(date);
}

function formatDuration(seconds: number) {
  const value = Math.max(0, Math.round(Number(seconds) || 0));

  const hours = Math.floor(value / 3600);

  const minutes = Math.floor((value % 3600) / 60);

  const secs = value % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  }

  if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  }

  return `${secs}s`;
}

function formatCoordinate(value: number | null | undefined) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "-";
  }

  return Number(value).toFixed(5);
}

function getSeverity(maxSpeed: number, limit: number) {
  if (limit <= 0) {
    return "high";
  }

  const ratio = maxSpeed / limit;

  if (ratio >= 1.3) {
    return "high";
  }

  if (ratio >= 1.15) {
    return "medium";
  }

  return "low";
}

/* ========================================================================== */
/* Location Display                                                           */
/* ========================================================================== */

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

  const [loading, setLoading] = useState(false);

  const [address, setAddress] = useState("");

  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const popupRef = useRef<HTMLDivElement | null>(null);

  const latitude = Number(lat);
  const longitude = Number(lng);

  const validCoordinates =
    Number.isFinite(latitude) && Number.isFinite(longitude);

  const coordinateText = validCoordinates
    ? `${formatCoordinate(latitude)}, ${formatCoordinate(longitude)}`
    : "-";

  /* ---------------------------------------------------------------------- */
  /* Load Address                                                           */
  /* ---------------------------------------------------------------------- */

  const handleClick = useCallback(async () => {
    if (!validCoordinates) {
      return;
    }

    setOpen(true);

    /*
     * Don't request again when this location
     * has already been resolved.
     */
    if (address) {
      return;
    }

    try {
      setLoading(true);

      const result = await reverseGeocode(latitude, longitude);

      setAddress(result?.trim() || "Address unavailable");
    } catch (error) {
      console.error("Failed to reverse geocode location:", error);

      setAddress("Address unavailable");
    } finally {
      setLoading(false);
    }
  }, [validCoordinates, latitude, longitude, address]);

  /* ---------------------------------------------------------------------- */
  /* Outside Click / Escape                                                */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;

      if (buttonRef.current?.contains(target)) {
        return;
      }

      if (popupRef.current?.contains(target)) {
        return;
      }

      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);

      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  /* ---------------------------------------------------------------------- */
  /* Popup Position                                                         */
  /* ---------------------------------------------------------------------- */

  const [popupPosition, setPopupPosition] = useState({
    top: 0,
    left: 0,
  });

  useEffect(() => {
    if (!open || !buttonRef.current) {
      return;
    }

    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();

      if (!rect) {
        return;
      }

      const popupWidth = mobile ? 300 : 360;

      let left = rect.left;

      /*
       * Keep popup inside viewport.
       */
      if (left + popupWidth > window.innerWidth - 16) {
        left = window.innerWidth - popupWidth - 16;
      }

      if (left < 16) {
        left = 16;
      }

      let top = rect.bottom + 8;

      /*
       * If there isn't enough room below,
       * show above the button.
       */
      const estimatedPopupHeight = 150;

      if (top + estimatedPopupHeight > window.innerHeight - 16) {
        top = rect.top - estimatedPopupHeight - 8;
      }

      if (top < 16) {
        top = 16;
      }

      setPopupPosition({
        top,
        left,
      });
    };

    updatePosition();

    window.addEventListener("resize", updatePosition);

    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);

      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, mobile]);

  /* ---------------------------------------------------------------------- */
  /* Invalid Location                                                       */
  /* ---------------------------------------------------------------------- */

  if (!validCoordinates) {
    return <span className="text-xs text-muted-foreground">-</span>;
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
        title="Click to view address"
        className={[
          "group inline-flex max-w-full items-center gap-2 rounded-lg",
          "text-left transition-colors hover:bg-primary/10",
          "focus:outline-none focus:ring-2 focus:ring-primary/25",
          mobile ? "px-1.5 py-1" : "px-1.5 py-1",
        ].join(" ")}
      >
        <MapPin
          className={[
            "shrink-0 text-primary transition-transform",
            "group-hover:scale-110",
            mobile ? "size-4" : "size-3.5",
          ].join(" ")}
        />

        <span
          className={[
            "truncate font-mono text-xs text-foreground/80",
            "group-hover:text-primary",
            "group-hover:underline",
            "group-hover:underline-offset-2",
          ].join(" ")}
        >
          {coordinateText}
        </span>
      </button>

      {/* ------------------------------------------------------------------ */}
      {/* Address Popup                                                      */}
      {/* ------------------------------------------------------------------ */}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            className="fixed z-9999"
            style={{
              top: popupPosition.top,
              left: popupPosition.left,
              width: mobile ? 300 : 360,
            }}
          >
            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xl">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <MapPin className="size-4" />
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Location
                    </p>

                    <p className="text-[10px] text-muted-foreground">
                      GPS coordinates
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground/80"
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              {/* Address */}
              <div className="px-4 py-3">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Address
                </p>

                {loading ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" />

                    <span>Loading address...</span>
                  </div>
                ) : (
                  <p className="text-sm leading-5 text-foreground/80">
                    {address || "Address unavailable"}
                  </p>
                )}
              </div>

              {/* Coordinates */}
              <div className="border-t border-border bg-muted/50 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Coordinates
                </p>

                <p className="mt-1 font-mono text-xs text-foreground/80">
                  {coordinateText}
                </p>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/* ========================================================================== */
/* Component                                                                  */
/* ========================================================================== */

export default function OverspeedReport() {
  /* ---------------------------------------------------------------------- */
  /* Auth                                                                   */
  /* ---------------------------------------------------------------------- */

  const firebaseUser = useAuthStore((state) => state.firebaseUser);

  const authLoading = useAuthStore((state) => state.loading);

  /* ---------------------------------------------------------------------- */
  /* Vehicles                                                               */
  /* ---------------------------------------------------------------------- */

  const [devices, setDevices] = useState<ApiDevice[]>([]);

  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  useInitialVehicle(setSelectedDeviceId);

  const [deviceSearch, setDeviceSearch] = useState("");

  const [devicesLoading, setDevicesLoading] = useState(true);

  const [searchLoading, setSearchLoading] = useState(false);

  /* ---------------------------------------------------------------------- */
  /* Date / Time                                                            */
  /* ---------------------------------------------------------------------- */

  const today = useMemo(() => getDateInputValue(new Date()), []);

  const [fromDate, setFromDate] = useState(today);

  const [fromTime, setFromTime] = useState("00:00");

  const [toDate, setToDate] = useState(today);

  const [toTime, setToTime] = useState("23:59");

  /* ---------------------------------------------------------------------- */
  /* Speed Limit                                                            */
  /* ---------------------------------------------------------------------- */

  const [speedLimit, setSpeedLimit] = useState("60");

  /* ---------------------------------------------------------------------- */
  /* Report                                                                 */
  /* ---------------------------------------------------------------------- */

  const [report, setReport] = useState<OverspeedReportData | null>(null);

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

          /*
           * Add server results.
           */
          for (const device of nextDevices) {
            deviceMap.set(device._id, device);
          }

          /*
           * Preserve selected vehicle.
           */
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

  /* ---------------------------------------------------------------------- */
  /* Initial Vehicle Load                                                   */
  /* ---------------------------------------------------------------------- */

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

  /* ---------------------------------------------------------------------- */
  /* Selected Device                                                        */
  /* ---------------------------------------------------------------------- */

  const selectedDevice = useMemo(
    () => devices.find((device) => device.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  /* ---------------------------------------------------------------------- */
  /* Statistics                                                             */
  /* ---------------------------------------------------------------------- */

  const statistics = useMemo(() => {
    if (!report) {
      return {
        totalEvents: 0,
        totalDuration: 0,
        highestSpeed: 0,
        averageExcess: 0,
      };
    }

    const events = report.events ?? [];

    const totalDuration = events.reduce(
      (sum, event) => sum + (Number(event.duration_seconds) || 0),
      0,
    );

    const highestSpeed = events.reduce(
      (max, event) => Math.max(max, Number(event.max_speed) || 0),
      0,
    );

    const averageExcess = events.length
      ? events.reduce(
          (sum, event) =>
            sum +
            Math.max(
              0,
              (Number(event.max_speed) || 0) - (Number(event.speed_limit) || 0),
            ),
          0,
        ) / events.length
      : 0;

    return {
      totalEvents: Number(report.total_events) || events.length,

      totalDuration,

      highestSpeed,

      averageExcess,
    };
  }, [report]);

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
      setError("Start date/time cannot be after End date/time.");

      return;
    }

    const parsedLimit = Number(speedLimit);

    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      setError("Please enter a valid speed limit.");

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

      const response = await getOverspeedReport({
        device_id: selectedDeviceId,
        from: utcFrom,
        to: utcTo,
        speed_limit: parsedLimit,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate overspeed report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate overspeed report.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, fromDate, fromTime, toDate, toTime, speedLimit]);

  function handleDownload() {
    if (!report) {
      return;
    }

    exportReportToExcel({
      type: "overspeed",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `overspeed-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Vehicle Change                                                         */
  /* ---------------------------------------------------------------------- */

  function handleDeviceChange(value: string) {
    setSelectedDeviceId(value);
    setReport(null);
    setError("");
  }

  /* ---------------------------------------------------------------------- */
  /* Refresh                                                                */
  /* ---------------------------------------------------------------------- */

  function handleRefresh() {
    loadVehicles(deviceSearch.trim());
  }

  /* ---------------------------------------------------------------------- */
  /* Auth Loading                                                           */
  /* ---------------------------------------------------------------------- */

  if (authLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Authentication                                                         */
  /* ---------------------------------------------------------------------- */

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
      {/* Header */}
      <div>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-destructive/25 bg-destructive/10 px-3 py-1 text-xs font-medium text-destructive">
          <ShieldAlert className="size-3.5" />
          Safety Report
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Overspeed Report
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Identify periods when a vehicle exceeded the configured speed limit.
        </p>
      </div>

      {/* Filter */}
      <div className="space-y-3">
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
          generateLabel="Generate Overspeed"
          onDownload={handleDownload}
          downloadLoading={downloadLoading}
          downloadDisabled={!report}
        />

        {/* Speed Limit */}
        <div className="rounded-xl border border-primary/25 bg-primary/10 p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary shadow-sm">
                <Gauge className="size-4" />
              </div>

              <div>
                <p className="text-sm font-semibold text-foreground">
                  Overspeed Limit
                </p>

                <p className="text-[11px] text-muted-foreground">
                  Vehicle speed above this value will be reported.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={300}
                value={speedLimit}
                onChange={(event) => setSpeedLimit(event.target.value)}
                className="h-10 w-28 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/25"
              />

              <span className="text-xs font-semibold text-primary">
                km/h
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Empty */}
      {!report && !loading && (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-6" />
          </div>

          <h2 className="font-semibold text-foreground">
            Generate an overspeed report
          </h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Select a vehicle, date/time range and speed limit to analyze
            overspeed events.
          </p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex min-h-80 items-center justify-center rounded-2xl border border-border bg-card">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-7 animate-spin text-primary" />

            <p className="text-sm text-muted-foreground">
              Analyzing vehicle speed data...
            </p>
          </div>
        </div>
      )}

      {/* Report */}
      {report && !loading && (
        <>
          {/* Vehicle Header */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm md:flex-row md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <CarFront className="size-5" />
              </div>

              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">
                  {selectedDevice?.registration_number || report.device_id}
                </p>

                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {selectedDevice?.vehicle_model || "GPS Vehicle"}
                </p>
              </div>
            </div>

            <div className="text-left md:text-right">
              <p className="text-xs font-medium text-muted-foreground">
                Report period
              </p>

              <p className="mt-1 text-sm font-semibold text-foreground">
                {formatDateTime(report.from)}
                {" — "}
                {formatDateTime(report.to)}
              </p>
            </div>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <OverspeedSummaryCard
              title="Overspeed Events"
              value={statistics.totalEvents.toLocaleString()}
              description="Detected violations"
              icon={ShieldAlert}
              iconClassName="bg-destructive/10 text-destructive"
            />

            <OverspeedSummaryCard
              title="Highest Speed"
              value={`${statistics.highestSpeed.toFixed(1)} km/h`}
              description={`Limit ${report.speed_limit} km/h`}
              icon={TrendingUp}
              iconClassName="bg-primary/10 text-primary"
            />

            <OverspeedSummaryCard
              title="Overspeed Duration"
              value={formatDuration(statistics.totalDuration)}
              description="Total time above limit"
              icon={Timer}
              iconClassName="bg-violet-500/10 text-violet-500"
            />

            <OverspeedSummaryCard
              title="Average Excess"
              value={`+${statistics.averageExcess.toFixed(1)} km/h`}
              description="Average speed above limit"
              icon={Gauge}
              iconClassName="bg-warning/10 text-warning"
            />
          </div>

          {/* Configured Limit */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-primary/25 bg-primary/10 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-lg bg-card text-primary shadow-sm">
                <Gauge className="size-4" />
              </div>

              <div>
                <p className="text-sm font-semibold text-foreground">
                  Configured speed limit
                </p>

                <p className="text-xs text-muted-foreground">
                  Events are recorded when speed exceeds this value.
                </p>
              </div>
            </div>

            <div className="text-2xl font-bold text-primary">
              {report.speed_limit}

              <span className="ml-1 text-xs font-medium text-primary">
                km/h
              </span>
            </div>
          </div>

          {/* No Events */}
          {report.events?.length === 0 ? (
            <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-success/10 text-success">
                <ShieldAlert className="size-6" />
              </div>

              <h2 className="font-semibold text-foreground">
                No overspeed events
              </h2>

              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                This vehicle did not exceed {report.speed_limit} km/h during the
                selected period.
              </p>
            </div>
          ) : (
            <>
              {/* Event Cards */}
              <div>
                <div className="mb-4">
                  <h2 className="font-semibold text-foreground">
                    Overspeed Events
                  </h2>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Each event represents one continuous period above the speed
                    limit.
                  </p>
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                  {(report.events ?? []).map((event, index) => (
                    <OverspeedEventCard
                      key={`${event.start_time}-${index}`}
                      event={event}
                      index={index}
                    />
                  ))}
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:block">
                <div className="border-b border-border px-5 py-4">
                  <h2 className="font-semibold text-foreground">
                    Overspeed History
                  </h2>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Detailed speed violations detected by the tracker.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-250 text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          #
                        </th>

                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Start
                        </th>

                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          End
                        </th>

                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Duration
                        </th>

                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Limit
                        </th>

                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Max Speed
                        </th>

                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Excess
                        </th>

                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Location
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {(report.events ?? []).map((event, index) => (
                        <OverspeedTableRow
                          key={`${event.start_time}-${index}`}
                          event={event}
                          index={index}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile History */}
              <div className="space-y-3 md:hidden">
                <div>
                  <h2 className="font-semibold text-foreground">
                    Overspeed History
                  </h2>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Detailed speed violations.
                  </p>
                </div>

                {(report.events ?? []).map((event, index) => (
                  <OverspeedMobileEventCard
                    key={`${event.start_time}-${index}`}
                    event={event}
                    index={index}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Summary Card                                                               */
/* ========================================================================== */

function OverspeedSummaryCard({
  title,
  value,
  description,
  icon: Icon,
  iconClassName,
}: {
  title: string;
  value: string;
  description: string;
  icon: ComponentType<{
    className?: string;
  }>;
  iconClassName: string;
}) {
  return (
    <div className="rounded-xl border border-border/80 bg-card p-3 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
            {title}
          </p>

          <p className="mt-1 truncate text-xl font-bold tracking-tight text-foreground sm:mt-2 sm:text-2xl">
            {value}
          </p>

          <p className="mt-0.5 truncate text-[9px] text-muted-foreground sm:mt-1 sm:text-[11px]">
            {description}
          </p>
        </div>

        <div
          className={[
            "flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-10 sm:rounded-xl",
            iconClassName,
          ].join(" ")}
        >
          <Icon className="size-4 sm:size-5" />
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Event Card                                                                 */
/* ========================================================================== */

function OverspeedEventCard({
  event,
  index,
}: {
  event: OverspeedReportEvent;
  index: number;
}) {
  const maxSpeed = Number(event.max_speed) || 0;

  const limit = Number(event.speed_limit) || 0;

  const excess = Math.max(0, maxSpeed - limit);

  const severity = getSeverity(maxSpeed, limit);

  const severityClass =
    severity === "high"
      ? "border-destructive/25 bg-destructive/10 text-destructive"
      : severity === "medium"
        ? "border-primary/25 bg-primary/10 text-primary"
        : "border-warning/25 bg-warning/10 text-warning";

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              Overspeed Event #{index + 1}
            </p>

            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {formatDateTime(event.start_time)}
            </p>
          </div>
        </div>

        <span
          className={[
            "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide",
            severityClass,
          ].join(" ")}
        >
          {severity}
        </span>
      </div>

      {/* Speed Stats */}
      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:text-[10px]">
            Max Speed
          </p>

          <p className="mt-1 text-lg font-bold text-destructive">
            {maxSpeed.toFixed(1)}
          </p>

          <p className="text-[10px] text-muted-foreground">km/h</p>
        </div>

        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:text-[10px]">
            Limit
          </p>

          <p className="mt-1 text-lg font-bold text-foreground">
            {limit.toFixed(1)}
          </p>

          <p className="text-[10px] text-muted-foreground">km/h</p>
        </div>

        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:text-[10px]">
            Excess
          </p>

          <p className="mt-1 text-lg font-bold text-primary">
            +{excess.toFixed(1)}
          </p>

          <p className="text-[10px] text-muted-foreground">km/h</p>
        </div>
      </div>

      {/* Event Details */}
      <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <div className="flex items-start gap-2 text-xs text-foreground/80">
          <Clock3 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />

          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">Start</p>

            <p className="mt-0.5 truncate font-medium">
              {formatDateTime(event.start_time)}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-foreground/80">
          <Clock3 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />

          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">End</p>

            <p className="mt-0.5 truncate font-medium">
              {formatDateTime(event.end_time)}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-foreground/80">
          <Timer className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />

          <div>
            <p className="text-[10px] text-muted-foreground">Duration</p>

            <p className="mt-0.5 font-medium">
              {formatDuration(event.duration_seconds)}
            </p>
          </div>
        </div>
      </div>

      {/* Location */}
      <div className="mt-3">
        <p className="mb-1 text-[10px] text-muted-foreground">Location</p>

        <LocationDisplay
          lat={event.location?.lat}
          lng={event.location?.lng}
          mobile
        />
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Desktop Table Row                                                          */
/* ========================================================================== */

function OverspeedTableRow({
  event,
  index,
}: {
  event: OverspeedReportEvent;
  index: number;
}) {
  const maxSpeed = Number(event.max_speed) || 0;

  const limit = Number(event.speed_limit) || 0;

  const excess = Math.max(0, maxSpeed - limit);

  return (
    <tr className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
      <td className="px-5 py-4 text-xs font-medium text-muted-foreground">
        {index + 1}
      </td>

      <td className="px-5 py-4">
        <div className="flex items-center gap-2">
          <Clock3 className="size-3.5 text-muted-foreground" />

          <span className="text-xs font-medium text-foreground/80">
            {formatDateTime(event.start_time)}
          </span>
        </div>
      </td>

      <td className="px-5 py-4 text-xs text-foreground/80">
        {formatDateTime(event.end_time)}
      </td>

      <td className="px-5 py-4">
        <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
          {formatDuration(event.duration_seconds)}
        </span>
      </td>

      <td className="px-5 py-4 text-xs font-medium text-foreground/80">
        {limit.toFixed(1)} km/h
      </td>

      <td className="px-5 py-4">
        <span className="font-semibold text-destructive">
          {maxSpeed.toFixed(1)} km/h
        </span>
      </td>

      <td className="px-5 py-4">
        <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
          +{excess.toFixed(1)} km/h
        </span>
      </td>

      <td className="px-5 py-4">
        <LocationDisplay lat={event.location?.lat} lng={event.location?.lng} />
      </td>
    </tr>
  );
}

/* ========================================================================== */
/* Mobile Event Card                                                          */
/* ========================================================================== */

function OverspeedMobileEventCard({
  event,
  index,
}: {
  event: OverspeedReportEvent;
  index: number;
}) {
  const maxSpeed = Number(event.max_speed) || 0;

  const limit = Number(event.speed_limit) || 0;

  const excess = Math.max(0, maxSpeed - limit);

  const severity = getSeverity(maxSpeed, limit);

  const severityClass =
    severity === "high"
      ? "border-destructive/25 bg-destructive/10 text-destructive"
      : severity === "medium"
        ? "border-primary/25 bg-primary/10 text-primary"
        : "border-warning/25 bg-warning/10 text-warning";

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-4" />
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              Event #{index + 1}
            </p>

            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {formatDateTime(event.start_time)}
            </p>
          </div>
        </div>

        <span
          className={[
            "shrink-0 rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-wide",
            severityClass,
          ].join(" ")}
        >
          {severity}
        </span>
      </div>

      {/* Speed */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-destructive/10 p-2.5">
          <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
            Max
          </p>

          <p className="mt-1 text-base font-bold text-destructive">
            {maxSpeed.toFixed(1)}
          </p>

          <p className="text-[9px] text-muted-foreground">km/h</p>
        </div>

        <div className="rounded-lg bg-muted/50 p-2.5">
          <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
            Limit
          </p>

          <p className="mt-1 text-base font-bold text-foreground/80">
            {limit.toFixed(1)}
          </p>

          <p className="text-[9px] text-muted-foreground">km/h</p>
        </div>

        <div className="rounded-lg bg-primary/10 p-2.5">
          <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
            Excess
          </p>

          <p className="mt-1 text-base font-bold text-primary">
            +{excess.toFixed(1)}
          </p>

          <p className="text-[9px] text-muted-foreground">km/h</p>
        </div>
      </div>

      {/* Details */}
      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <div className="flex items-center gap-2">
          <Clock3 className="size-3.5 shrink-0 text-muted-foreground" />

          <div className="min-w-0">
            <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
              Start
            </p>

            <p className="truncate text-xs font-medium text-foreground/80">
              {formatDateTime(event.start_time)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Clock3 className="size-3.5 shrink-0 text-muted-foreground" />

          <div className="min-w-0">
            <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
              End
            </p>

            <p className="truncate text-xs font-medium text-foreground/80">
              {formatDateTime(event.end_time)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Timer className="size-3.5 shrink-0 text-muted-foreground" />

          <div>
            <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
              Duration
            </p>

            <p className="text-xs font-medium text-foreground/80">
              {formatDuration(event.duration_seconds)}
            </p>
          </div>
        </div>

        {/* Location */}
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />

          <div className="min-w-0">
            <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
              Location
            </p>

            <LocationDisplay
              lat={event.location?.lat}
              lng={event.location?.lng}
              mobile
            />
          </div>
        </div>
      </div>
    </div>
  );
}
