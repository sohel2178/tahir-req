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
  BatteryCharging,
  CarFront,
  Clock3,
  Gauge,
  Loader2,
  MapPin,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";

import {
  getVoltageReport,
  type VoltageReportData,
  type VoltageReading,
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
 * Example for Bangladesh:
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

function formatVoltage(value: number | null | undefined) {
  const voltage = Number(value);

  if (!Number.isFinite(voltage)) {
    return "-";
  }

  return `${voltage.toFixed(2)} V`;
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
     * Do not request the same address again
     * after it has already been resolved.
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
          "px-1.5 py-1 text-left transition-colors",
          "hover:bg-primary/10",
          "focus:outline-none focus:ring-2 focus:ring-primary/25",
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

export default function VoltageReport() {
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
  /* Voltage Limit                                                          */
  /* ---------------------------------------------------------------------- */

  const [lowVoltage, setLowVoltage] = useState("11.5");

  /* ---------------------------------------------------------------------- */
  /* Report                                                                 */
  /* ---------------------------------------------------------------------- */

  const [report, setReport] = useState<VoltageReportData | null>(null);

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
           * Preserve selected
           * vehicle when it isn't
           * in the current search.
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
    if (authLoading || !firebaseUser || !deviceSearch.trim()) {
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
      setError("Start date/time cannot be after End date/time.");

      return;
    }

    const limit = Number(lowVoltage);

    if (!Number.isFinite(limit) || limit <= 0) {
      setError("Please enter a valid low voltage limit.");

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

      console.log("Voltage Report Date/Time:", {
        localFrom: `${fromDate} ${fromTime}`,
        localTo: `${toDate} ${toTime}`,
        utcFrom,
        utcTo,
        lowVoltage: limit,
      });

      const response = await getVoltageReport({
        device_id: selectedDeviceId,
        from: utcFrom,
        to: utcTo,
        low_voltage: limit,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate voltage report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate voltage report.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, fromDate, fromTime, toDate, toTime, lowVoltage]);

  function handleDownload() {
    if (!report) {
      return;
    }

    exportReportToExcel({
      type: "voltage",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `voltage-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Statistics                                                             */
  /* ---------------------------------------------------------------------- */

  const statistics = useMemo(() => {
    if (!report) {
      return {
        minimum: 0,
        maximum: 0,
        average: 0,
        lowEvents: 0,
      };
    }

    return {
      minimum: Number(report.minimum_voltage) || 0,

      maximum: Number(report.maximum_voltage) || 0,

      average: Number(report.average_voltage) || 0,

      lowEvents: Number(report.low_voltage_events) || 0,
    };
  }, [report]);

  /* ---------------------------------------------------------------------- */
  /* Refresh                                                                */
  /* ---------------------------------------------------------------------- */

  function handleRefresh() {
    loadVehicles(deviceSearch.trim());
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
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-500">
          <BatteryCharging className="size-3.5" />
          Electrical Report
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Voltage Report
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Monitor vehicle battery and external voltage readings.
        </p>
      </div>

      {/* Report Filter */}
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
        generateLabel="Generate Voltage"
        onDownload={handleDownload}
        downloadLoading={downloadLoading}
        downloadDisabled={!report}
      />

      {/* Low Voltage Setting */}
      <div className="rounded-xl border border-blue-500/25 bg-blue-500/10 p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-blue-500 shadow-sm">
              <BatteryCharging className="size-4" />
            </div>

            <div>
              <p className="text-sm font-semibold text-foreground">
                Low Voltage Threshold
              </p>

              <p className="text-[11px] text-muted-foreground">
                Readings below this value will be flagged as low voltage.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              min="1"
              value={lowVoltage}
              onChange={(event) => setLowVoltage(event.target.value)}
              className="h-10 w-28 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/25"
            />

            <span className="text-xs font-semibold text-blue-500">Volts</span>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Empty State */}
      {!report && !loading && (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
            <BatteryCharging className="size-7" />
          </div>

          <h2 className="font-semibold text-foreground">
            Generate a voltage report
          </h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Select a vehicle and date/time range to analyze its voltage
            readings.
          </p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex min-h-80 items-center justify-center rounded-2xl border border-border bg-card">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-7 animate-spin text-primary" />

            <p className="text-sm text-muted-foreground">Analyzing voltage data...</p>
          </div>
        </div>
      )}

      {/* Report */}
      {report && !loading && (
        <>
          {/* Vehicle Header */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm md:flex-row md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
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
            <VoltageSummaryCard
              title="Minimum Voltage"
              value={formatVoltage(statistics.minimum)}
              description="Lowest recorded"
              icon={TrendingDown}
              iconClassName="bg-destructive/10 text-destructive"
            />

            <VoltageSummaryCard
              title="Maximum Voltage"
              value={formatVoltage(statistics.maximum)}
              description="Highest recorded"
              icon={TrendingUp}
              iconClassName="bg-success/10 text-success"
            />

            <VoltageSummaryCard
              title="Average Voltage"
              value={formatVoltage(statistics.average)}
              description="Average reading"
              icon={Gauge}
              iconClassName="bg-blue-500/10 text-blue-500"
            />

            <VoltageSummaryCard
              title="Low Voltage Events"
              value={statistics.lowEvents.toLocaleString()}
              description={`Below ${formatVoltage(report.low_voltage_limit)}`}
              icon={ShieldAlert}
              iconClassName="bg-primary/10 text-primary"
            />
          </div>

          {/* Voltage Status */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold text-foreground">Voltage Status</h2>

                <p className="mt-1 text-xs text-muted-foreground">
                  Voltage range recorded during the selected period.
                </p>
              </div>

              <div className="rounded-xl bg-primary/10 px-4 py-3">
                <p className="text-[10px] font-medium uppercase tracking-wide text-primary">
                  Low Voltage Threshold
                </p>

                <p className="mt-1 text-lg font-bold text-primary">
                  {formatVoltage(report.low_voltage_limit)}
                </p>
              </div>
            </div>

            {/* Voltage Range */}
            <div className="mt-6">
              <div className="mb-2 flex justify-between text-xs text-muted-foreground">
                <span>Min {formatVoltage(report.minimum_voltage)}</span>

                <span>Max {formatVoltage(report.maximum_voltage)}</span>
              </div>

              <div className="relative h-3 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-blue-500"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        5,
                        ((statistics.average - statistics.minimum) /
                          Math.max(
                            0.1,
                            statistics.maximum - statistics.minimum,
                          )) *
                          100,
                      ),
                    )}%`,
                  }}
                />
              </div>

              <div className="mt-2 flex justify-center">
                <span className="text-xs font-semibold text-foreground/80">
                  Average {formatVoltage(statistics.average)}
                </span>
              </div>
            </div>
          </div>

          {/* Readings */}
          {report.readings?.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 text-center">
              <BatteryCharging className="mb-3 size-8 text-muted-foreground/60" />

              <h2 className="font-semibold text-foreground">
                No voltage readings
              </h2>

              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                No valid external voltage readings were found for this period.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block">
                <VoltageTable readings={report.readings ?? []} />
              </div>

              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden">
                <div>
                  <h2 className="font-semibold text-foreground">
                    Voltage History
                  </h2>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Recorded external voltage readings.
                  </p>
                </div>

                {(report.readings ?? []).map((reading, index) => (
                  <VoltageMobileCard
                    key={`${reading.time}-${index}`}
                    reading={reading}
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

function VoltageSummaryCard({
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
/* Desktop Voltage Table                                                     */
/* ========================================================================== */

function VoltageTable({ readings }: { readings: VoltageReading[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-semibold text-foreground">Voltage History</h2>

        <p className="mt-1 text-xs text-muted-foreground">
          Recorded external voltage readings.
        </p>
      </div>

      <div className="max-h-150 overflow-auto">
        <table className="w-full min-w-190 text-sm">
          <thead className="sticky top-0 z-10 bg-muted/50">
            <tr className="border-b border-border">
              <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                #
              </th>

              <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Time
              </th>

              <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Voltage
              </th>

              <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </th>

              <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Location
              </th>
            </tr>
          </thead>

          <tbody>
            {readings.map((reading, index) => {
              const voltage = Number(reading.voltage) || 0;

              const isLow = Boolean(reading.low);

              return (
                <tr
                  key={`${reading.time}-${index}`}
                  className={[
                    "border-b border-border last:border-0",
                    isLow ? "bg-destructive/10" : "hover:bg-muted/50",
                  ].join(" ")}
                >
                  <td className="px-5 py-3 text-xs text-muted-foreground">
                    {index + 1}
                  </td>

                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Clock3 className="size-3.5 text-muted-foreground" />

                      <span className="text-xs font-medium text-foreground/80">
                        {formatDateTime(reading.time)}
                      </span>
                    </div>
                  </td>

                  <td className="px-5 py-3">
                    <span
                      className={[
                        "font-semibold",
                        isLow ? "text-destructive" : "text-foreground",
                      ].join(" ")}
                    >
                      {formatVoltage(voltage)}
                    </span>
                  </td>

                  <td className="px-5 py-3">
                    {isLow ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/25 bg-destructive/10 px-2.5 py-1 text-[10px] font-semibold text-destructive">
                        <ShieldAlert className="size-3" />
                        Low
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2.5 py-1 text-[10px] font-semibold text-success">
                        <Zap className="size-3" />
                        Normal
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-3">
                    <LocationDisplay lat={reading.lat} lng={reading.lng} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-border bg-muted/50 px-5 py-3 text-xs text-muted-foreground">
        Showing{" "}
        <span className="font-semibold text-foreground/80">
          {readings.length.toLocaleString()}
        </span>{" "}
        voltage readings
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Mobile Voltage Card                                                        */
/* ========================================================================== */

function VoltageMobileCard({ reading }: { reading: VoltageReading }) {
  const voltage = Number(reading.voltage) || 0;

  const isLow = Boolean(reading.low);

  return (
    <div
      className={[
        "rounded-xl border bg-card p-4 shadow-sm",
        isLow ? "border-destructive/25" : "border-border",
      ].join(" ")}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={[
              "flex size-9 items-center justify-center rounded-lg",
              isLow ? "bg-destructive/10 text-destructive" : "bg-blue-500/10 text-blue-500",
            ].join(" ")}
          >
            <BatteryCharging className="size-4" />
          </div>

          <div>
            <p className="text-sm font-semibold text-foreground">
              {formatVoltage(voltage)}
            </p>

            <p className="text-[11px] text-muted-foreground">External voltage</p>
          </div>
        </div>

        {isLow ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-destructive/25 bg-destructive/10 px-2 py-1 text-[9px] font-semibold text-destructive">
            <ShieldAlert className="size-3" />
            LOW
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-success/25 bg-success/10 px-2 py-1 text-[9px] font-semibold text-success">
            <Zap className="size-3" />
            NORMAL
          </span>
        )}
      </div>

      {/* Details */}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4">
        {/* Time */}
        <div className="flex items-start gap-2">
          <Clock3 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />

          <div className="min-w-0">
            <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
              Time
            </p>

            <p className="mt-0.5 truncate text-xs font-medium text-foreground/80">
              {formatDateTime(reading.time)}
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

            <LocationDisplay lat={reading.lat} lng={reading.lng} mobile />
          </div>
        </div>
      </div>
    </div>
  );
}
