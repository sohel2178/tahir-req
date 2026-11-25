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
  Activity,
  CarFront,
  CirclePower,
  Clock3,
  Loader2,
  MapPin,
  Zap,
} from "lucide-react";

import {
  getAccReport,
  type AccReportData,
  type AccReportEvent,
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
 * Converts browser-local date + time into UTC ISO.
 *
 * Example in Bangladesh (UTC+6):
 *
 * 2026-09-02 08:30
 * ->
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
     * Do not request the address again if already loaded.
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
       * show it above the button.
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
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  if (!validCoordinates) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        title="Click to view address"
        className={[
          "group inline-flex max-w-full items-center gap-2 rounded-lg text-left",
          "transition-colors hover:bg-primary/10 focus:outline-none focus:ring-2",
          "focus:ring-primary/25",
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
            "group-hover:text-primary group-hover:underline",
            "group-hover:underline-offset-2",
          ].join(" ")}
        >
          {coordinateText}
        </span>
      </button>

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

export default function AccReport() {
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
  /* Report                                                                 */
  /* ---------------------------------------------------------------------- */

  const [report, setReport] = useState<AccReportData | null>(null);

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
           * Preserve selected vehicle when searching.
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
  /* Server Vehicle Search                                                  */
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
        total: 0,
        on: 0,
        off: 0,
        firstEvent: null as AccReportEvent | null,
        lastEvent: null as AccReportEvent | null,
      };
    }

    const events = report.events ?? [];

    const on = events.filter((event) => event.type === "ON").length;

    const off = events.filter((event) => event.type === "OFF").length;

    return {
      total: Number(report.total_events) || events.length,
      on,
      off,
      firstEvent: events[0] ?? null,
      lastEvent: events[events.length - 1] ?? null,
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

    const utcFrom = localDateTimeToUTC(fromDate, fromTime);

    const utcTo = localDateTimeToUTC(toDate, toTime);

    if (!utcFrom || !utcTo) {
      setError("Failed to convert date/time to UTC.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await getAccReport({
        device_id: selectedDeviceId,
        from: utcFrom,
        to: utcTo,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate ACC report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate ACC report.",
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
      type: "acc",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `acc-report-${selectedDeviceId}.xlsx`,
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
      {/* ------------------------------------------------------------------ */}
      {/* Header                                                             */}
      {/* ------------------------------------------------------------------ */}

      <div>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <Zap className="size-3.5" />
          ACC / Ignition
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          ACC / Ignition Report
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Track ignition ON and OFF events throughout the selected period.
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Report Filter                                                      */}
      {/* ------------------------------------------------------------------ */}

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
        generateLabel="Generate ACC Report"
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
      {/* Empty State                                                        */}
      {/* ------------------------------------------------------------------ */}

      {!report && !loading && (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CirclePower className="size-6" />
          </div>

          <h2 className="font-semibold text-foreground">
            Generate an ACC report
          </h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Select a vehicle and date/time range to view ignition ON and OFF
            events.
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
              Analyzing ignition events...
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
          {/* Vehicle Header                                                  */}
          {/* -------------------------------------------------------------- */}

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm md:flex-row md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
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

          {/* -------------------------------------------------------------- */}
          {/* Summary                                                         */}
          {/* -------------------------------------------------------------- */}

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
            <AccSummaryCard
              title="Total Events"
              value={statistics.total.toLocaleString()}
              description="Ignition state changes"
              icon={Activity}
              iconClassName="bg-primary/10 text-primary"
            />

            <AccSummaryCard
              title="Ignition ON"
              value={statistics.on.toLocaleString()}
              description="ACC turned ON"
              icon={Zap}
              iconClassName="bg-success/10 text-success"
            />

            <AccSummaryCard
              title="Ignition OFF"
              value={statistics.off.toLocaleString()}
              description="ACC turned OFF"
              icon={CirclePower}
              iconClassName="bg-muted text-foreground/80"
            />
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Timeline                                                        */}
          {/* -------------------------------------------------------------- */}

          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-foreground">
                  Ignition Timeline
                </h2>

                <p className="mt-1 text-xs text-muted-foreground">
                  State changes detected from tracker ACC data.
                </p>
              </div>

              <div className="hidden items-center gap-4 text-[11px] sm:flex">
                <span className="flex items-center gap-1.5 text-success">
                  <span className="size-2 rounded-full bg-success" />
                  ON
                </span>

                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-2 rounded-full bg-muted-foreground/40" />
                  OFF
                </span>
              </div>
            </div>

            {report.events?.length === 0 ? (
              <div className="flex min-h-52 flex-col items-center justify-center text-center">
                <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted/50 text-muted-foreground">
                  <Activity className="size-5" />
                </div>

                <p className="font-medium text-foreground">
                  No ignition events found
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  No ACC state changes were detected for this period.
                </p>
              </div>
            ) : (
              <div className="mt-6">
                <div className="relative ml-3 border-l border-border sm:ml-4">
                  {(report.events ?? []).map((event, index) => (
                    <AccTimelineItem
                      key={`${event.time}-${index}`}
                      event={event}
                      index={index}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Desktop Event Table                                             */}
          {/* -------------------------------------------------------------- */}

          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:block">
            <div className="border-b border-border px-5 py-4">
              <h2 className="font-semibold text-foreground">
                Ignition Event History
              </h2>

              <p className="mt-1 text-xs text-muted-foreground">
                Detailed ACC state changes recorded by the tracker.
              </p>
            </div>

            {report.events?.length === 0 ? (
              <div className="flex min-h-52 items-center justify-center text-sm text-muted-foreground">
                No events found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-190 text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        #
                      </th>

                      <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Status
                      </th>

                      <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Time
                      </th>

                      <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Latitude
                      </th>

                      <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Longitude
                      </th>

                      <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Location
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {(report.events ?? []).map((event, index) => (
                      <AccTableRow
                        key={`${event.time}-${index}`}
                        event={event}
                        index={index}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Mobile Event History                                            */}
          {/* -------------------------------------------------------------- */}

          <div className="space-y-3 md:hidden">
            <div>
              <h2 className="font-semibold text-foreground">
                Ignition Event History
              </h2>

              <p className="mt-1 text-xs text-muted-foreground">
                Detailed ACC state changes.
              </p>
            </div>

            {(report.events ?? []).length === 0 ? (
              <div className="flex min-h-40 items-center justify-center rounded-xl border border-border bg-card text-sm text-muted-foreground">
                No events found.
              </div>
            ) : (
              (report.events ?? []).map((event, index) => (
                <AccMobileEventCard
                  key={`${event.time}-${index}`}
                  event={event}
                  index={index}
                />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Summary Card                                                               */
/* ========================================================================== */

function AccSummaryCard({
  title,
  value,
  description,
  icon: Icon,
  iconClassName,
}: {
  title: string;
  value: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  iconClassName: string;
}) {
  return (
    <div className="rounded-xl border border-border/80 bg-card p-3 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
            {title}
          </p>

          <p className="mt-1 text-xl font-bold tracking-tight text-foreground sm:mt-2 sm:text-2xl">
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
/* Timeline Item                                                              */
/* ========================================================================== */

function AccTimelineItem({
  event,
  index,
}: {
  event: AccReportEvent;
  index: number;
}) {
  const isOn = event.type === "ON";

  return (
    <div className="relative pb-5 pl-6 last:pb-0 sm:pb-7 sm:pl-8">
      {/* Timeline dot */}
      <div
        className={[
          "absolute -left-1.75 top-1 flex size-3 items-center justify-center rounded-full border-2 border-card ring-2",
          isOn
            ? "bg-success ring-success/25"
            : "bg-muted-foreground/40 ring-border",
        ].join(" ")}
      />

      <div className="rounded-xl border border-border bg-muted/50 p-3 transition-colors hover:bg-muted/50 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={[
                "flex size-9 shrink-0 items-center justify-center rounded-lg",
                isOn
                  ? "bg-success/10 text-success"
                  : "bg-muted text-muted-foreground",
              ].join(" ")}
            >
              {isOn ? (
                <Zap className="size-4" />
              ) : (
                <CirclePower className="size-4" />
              )}
            </div>

            <div className="min-w-0">
              <p
                className={[
                  "text-sm font-semibold",
                  isOn ? "text-success" : "text-foreground/80",
                ].join(" ")}
              >
                Ignition {event.type}
              </p>

              <p className="mt-0.5 text-xs text-muted-foreground">
                Event #{index + 1}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
            <Clock3 className="size-3.5 shrink-0 text-muted-foreground" />

            <span>{formatDateTime(event.time)}</span>
          </div>
        </div>

        {/* Location */}
        <div className="mt-3">
          <LocationDisplay lat={event.lat} lng={event.lng} mobile />
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Desktop Table Row                                                          */
/* ========================================================================== */

function AccTableRow({
  event,
  index,
}: {
  event: AccReportEvent;
  index: number;
}) {
  const isOn = event.type === "ON";

  return (
    <tr className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
      <td className="px-5 py-4 text-xs font-medium text-muted-foreground">
        {index + 1}
      </td>

      <td className="px-5 py-4">
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
            isOn
              ? "border-success/25 bg-success/10 text-success"
              : "border-border bg-muted text-foreground/80",
          ].join(" ")}
        >
          <span
            className={[
              "size-1.5 rounded-full",
              isOn ? "bg-success" : "bg-muted-foreground/40",
            ].join(" ")}
          />

          {event.type}
        </span>
      </td>

      <td className="px-5 py-4 text-xs font-medium text-foreground/80">
        {formatDateTime(event.time)}
      </td>

      <td className="px-5 py-4 font-mono text-xs text-muted-foreground">
        {formatCoordinate(event.lat)}
      </td>

      <td className="px-5 py-4 font-mono text-xs text-muted-foreground">
        {formatCoordinate(event.lng)}
      </td>

      <td className="px-5 py-4">
        <LocationDisplay lat={event.lat} lng={event.lng} />
      </td>
    </tr>
  );
}

/* ========================================================================== */
/* Mobile Event Card                                                          */
/* ========================================================================== */

function AccMobileEventCard({
  event,
  index,
}: {
  event: AccReportEvent;
  index: number;
}) {
  const isOn = event.type === "ON";

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={[
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              isOn
                ? "bg-success/10 text-success"
                : "bg-muted text-muted-foreground",
            ].join(" ")}
          >
            {isOn ? (
              <Zap className="size-4" />
            ) : (
              <CirclePower className="size-4" />
            )}
          </div>

          <div className="min-w-0">
            <div
              className={[
                "text-sm font-semibold",
                isOn ? "text-success" : "text-foreground/80",
              ].join(" ")}
            >
              Ignition {event.type}
            </div>

            <p className="text-[11px] text-muted-foreground">Event #{index + 1}</p>
          </div>
        </div>

        <span
          className={[
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-semibold",
            isOn
              ? "border-success/25 bg-success/10 text-success"
              : "border-border bg-muted text-foreground/80",
          ].join(" ")}
        >
          <span
            className={[
              "size-1.5 rounded-full",
              isOn ? "bg-success" : "bg-muted-foreground/40",
            ].join(" ")}
          />

          {event.type}
        </span>
      </div>

      {/* Time */}
      <div className="mt-4 flex items-start gap-2">
        <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />

        <div>
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Time
          </p>

          <p className="mt-0.5 text-xs font-medium text-foreground/80">
            {formatDateTime(event.time)}
          </p>
        </div>
      </div>

      {/* Location */}
      <div className="mt-3 flex items-start gap-2">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />

        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Location
          </p>

          <LocationDisplay lat={event.lat} lng={event.lng} mobile />
        </div>
      </div>
    </div>
  );
}
