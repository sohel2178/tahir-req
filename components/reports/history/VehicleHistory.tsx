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

import { reverseGeocode } from "@/lib/reports-v2/reverseGeocode";

import {
  Activity,
  CarFront,
  Clock3,
  Gauge,
  Loader2,
  MapPin,
  Navigation,
  Route,
  Zap,
} from "lucide-react";

import {
  getVehicleHistory,
  type VehicleHistoryData,
  type VehicleHistoryPoint,
} from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

import ReportFilter from "@/components/reports/ReportFilter";
import { exportReportToExcel } from "@/lib/reports-v2/exportExcel";

/* ==========================================================================
 * Constants
 * ========================================================================== */

/*
 * Desktop row height.
 *
 * Keep this fixed because virtualization depends
 * on predictable row heights.
 */
const DESKTOP_ROW_HEIGHT = 64;

/*
 * Mobile card height.
 *
 * The mobile card is intentionally fixed-height.
 * This makes scrolling through thousands of points
 * extremely cheap.
 */
const MOBILE_ROW_HEIGHT = 220;

/*
 * Number of extra rows rendered above/below the viewport.
 *
 * This is called overscan.
 *
 * Example:
 *
 * Visible: 10 rows
 * Overscan: 5
 *
 * Browser renders around 20 rows instead of 10.
 *
 * This prevents visible blank areas during fast scrolling.
 */
const OVERSCAN = 5;

/*
 * Virtualized container height.
 *
 * Desktop:
 * Large enough to inspect data while keeping
 * the page compact.
 */
const DESKTOP_CONTAINER_HEIGHT = 600;

/*
 * Mobile:
 * Smaller because screen height is limited.
 */
const MOBILE_CONTAINER_HEIGHT = 560;

/* ==========================================================================
 * Helpers
 * ========================================================================== */

/**
 * Convert Date -> YYYY-MM-DD for <input type="date">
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
 */
function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

/**
 * Format time safely.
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
    second: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Format distance.
 */
function formatDistance(value: number | null | undefined): string {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "0.00 km";
  }

  return `${number.toFixed(2)} km`;
}

/**
 * Format speed.
 */
function formatSpeed(value: number | null | undefined): string {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "0.0 km/h";
  }

  return `${number.toFixed(1)} km/h`;
}

/**
 * Format coordinate.
 */
function formatCoordinate(value: number | null | undefined): string {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "-";
  }

  return number.toFixed(5);
}

/**
 * Normalize ACC values returned by the API.
 */
function isAccOn(value: unknown): boolean {
  const normalized = String(value ?? "").toUpperCase();

  return normalized === "ON" || normalized === "1" || normalized === "TRUE";
}

/* ==========================================================================
 * Component
 * ========================================================================== */

export default function VehicleHistory() {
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
   * History
   * ---------------------------------------------------------------------- */

  const [history, setHistory] = useState<VehicleHistoryData | null>(null);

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

          /*
           * Preserve selected vehicle when
           * search results don't contain it.
           */
          if (selectedDeviceId) {
            const selected = currentDevices.find(
              (device) => device.id === selectedDeviceId,
            );

            if (selected && !deviceMap.has(selected._id)) {
              deviceMap.set(selected._id, selected);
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

  const selectedDevice = useMemo(() => {
    return devices.find((device) => device.id === selectedDeviceId) ?? null;
  }, [devices, selectedDeviceId]);

  /* ==========================================================================
   * Generate History
   * ========================================================================== */

  const generateHistory = useCallback(async () => {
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

      const response = await getVehicleHistory({
        device_id: selectedDeviceId,

        from: utcFrom,

        to: utcTo,
      });

      setHistory(response.data);
    } catch (error) {
      console.error("Failed to generate vehicle history:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate vehicle history.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, fromDate, fromTime, toDate, toTime]);

  function handleDownload() {
    if (!history) {
      return;
    }

    exportReportToExcel({
      type: "vehicle-history",
      data: history,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `vehicle-history-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ==========================================================================
   * Vehicle Change
   * ========================================================================== */

  const handleDeviceChange = useCallback((value: string) => {
    setSelectedDeviceId(value);

    setHistory(null);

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
          <Navigation className="size-3 sm:size-3.5" />
          Vehicle History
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
          Vehicle History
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
          Review historical GPS locations, speed and vehicle movement.
        </p>
      </div>

      {/* ================================================================== */}
      {/* Filter                                                             */}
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
        onGenerate={generateHistory}
        loading={loading}
        deviceSearch={deviceSearch}
        onDeviceSearchChange={setDeviceSearch}
        searchLoading={searchLoading}
        onRefresh={handleRefresh}
        generateLabel="Generate History"
        onDownload={handleDownload}
        downloadLoading={downloadLoading}
        downloadDisabled={!history}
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

      {!history && !loading && (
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
            <Navigation className="size-6 sm:size-7" />
          </div>

          <h2 className="text-sm font-semibold text-foreground sm:text-base">
            Generate vehicle history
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
            Select a vehicle and date/time range to view its historical GPS
            locations and movement.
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
              Loading vehicle history...
            </p>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* History                                                            */}
      {/* ================================================================== */}

      {history && !loading && (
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
                    {selectedDevice?.registration_number || history.device_id}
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
                  {formatDate(history.from)}
                  {" — "}
                  {formatDate(history.to)}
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
            <HistorySummaryCard
              title="GPS Points"
              value={Number(history.total_points).toLocaleString()}
              description="Recorded locations"
              icon={MapPin}
              iconClassName="bg-primary/10 text-primary"
            />

            <HistorySummaryCard
              title="Distance"
              value={formatDistance(history.distance_km)}
              description="Calculated from GPS"
              icon={Route}
              iconClassName="bg-success/10 text-success"
            />

            <HistorySummaryCard
              title="Average Speed"
              value={formatSpeed(history.average_speed)}
              description="Average moving speed"
              icon={Gauge}
              iconClassName="bg-blue-500/10 text-blue-500"
            />

            <HistorySummaryCard
              title="Max Speed"
              value={formatSpeed(history.max_speed)}
              description="Highest recorded speed"
              icon={Activity}
              iconClassName="bg-destructive/10 text-destructive"
            />
          </div>

          {/* ================================================================ */}
          {/* GPS History                                                      */}
          {/* ================================================================ */}

          <VirtualizedHistory points={history.points ?? []} />
        </>
      )}
    </div>
  );
}

/* ==========================================================================
 * Summary Card
 * ========================================================================== */

function HistorySummaryCard({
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
      <div className="flex items-start justify-between gap-2 sm:gap-3">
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
 * Virtualized History
 * ========================================================================== */

function VirtualizedHistory({ points }: { points: VehicleHistoryPoint[] }) {
  const [isMobile, setIsMobile] = useState(false);

  /*
   * Detect mobile breakpoint.
   *
   * We only use this to select the appropriate
   * virtualization layout.
   */
  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 639px)");

    const update = () => {
      setIsMobile(mediaQuery.matches);
    };

    update();

    mediaQuery.addEventListener("change", update);

    return () => {
      mediaQuery.removeEventListener("change", update);
    };
  }, []);

  if (points.length === 0) {
    return (
      <div
        className="
          flex
          min-h-56
          flex-col
          items-center
          justify-center
          rounded-xl
          border
          border-dashed
          border-border
          bg-card
          px-5
          text-center

          sm:rounded-2xl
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
          <MapPin className="size-5" />
        </div>

        <p className="text-sm font-medium text-foreground/80">
          No location data found
        </p>

        <p className="mt-1 text-xs text-muted-foreground">
          No GPS locations were recorded during this period.
        </p>
      </div>
    );
  }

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
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground sm:text-base">
              Location History
            </h2>

            {points.length > 1000 && (
              <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide text-blue-500 sm:text-[9px]">
                Virtualized
              </span>
            )}
          </div>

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
            Historical GPS positions recorded by the vehicle.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary sm:px-3 sm:text-xs">
            {points.length.toLocaleString()} points
          </div>
        </div>
      </div>

      {/* Performance info */}
      <div
        className="
          flex
          items-center
          justify-between
          gap-3
          border-b
          border-border
          bg-muted/50
          px-3
          py-2

          sm:px-5
        "
      >
        <div className="flex min-w-0 items-center gap-2">
          <Zap className="size-3 shrink-0 text-success" />

          <span className="truncate text-[9px] text-muted-foreground sm:text-[10px]">
            Large dataset optimized for smooth scrolling
          </span>
        </div>

        <span className="shrink-0 text-[9px] font-medium text-muted-foreground">
          {isMobile ? "Mobile" : "Desktop"}
        </span>
      </div>

      {/* Desktop */}
      <div className="hidden sm:block">
        <VirtualizedDesktopTable points={points} />
      </div>

      {/* Mobile */}
      <div className="sm:hidden">
        <VirtualizedMobileList points={points} />
      </div>
    </div>
  );
}

/* ==========================================================================
 * Virtualized Desktop Table
 * ========================================================================== */

function VirtualizedDesktopTable({
  points,
}: {
  points: VehicleHistoryPoint[];
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [scrollTop, setScrollTop] = useState(0);

  const [viewportHeight, setViewportHeight] = useState(
    DESKTOP_CONTAINER_HEIGHT,
  );

  /* ------------------------------------------------------------------------
   * Scroll listener
   * ---------------------------------------------------------------------- */

  const handleScroll = useCallback(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    setScrollTop(element.scrollTop);
  }, []);

  /* ------------------------------------------------------------------------
   * Resize observer
   * ---------------------------------------------------------------------- */

  useEffect(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    const updateHeight = () => {
      setViewportHeight(element.clientHeight);
    };

    updateHeight();

    const observer = new ResizeObserver(updateHeight);

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  /* ------------------------------------------------------------------------
   * Calculate visible range
   * ---------------------------------------------------------------------- */

  const totalHeight = points.length * DESKTOP_ROW_HEIGHT;

  const visibleCount = Math.ceil(viewportHeight / DESKTOP_ROW_HEIGHT);

  const firstVisibleIndex = Math.floor(scrollTop / DESKTOP_ROW_HEIGHT);

  const startIndex = Math.max(0, firstVisibleIndex - OVERSCAN);

  const endIndex = Math.min(
    points.length,
    firstVisibleIndex + visibleCount + OVERSCAN,
  );

  const visiblePoints = points.slice(startIndex, endIndex);

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="relative h-150 overflow-auto"
    >
      {/* -------------------------------------------------------------- */}
      {/* Sticky Header                                                  */}
      {/* -------------------------------------------------------------- */}

      <div
        className="
          sticky
          top-0
          z-20
          grid
          min-w-245
         grid-cols-[56px_minmax(140px,1fr)_minmax(240px,1.5fr)_minmax(120px,.8fr)_minmax(100px,.7fr)_minmax(180px,1.2fr)]
          border-b
          border-border
          bg-muted/50
        "
      >
        <TableHeaderCell>#</TableHeaderCell>

        <TableHeaderCell>Device Time</TableHeaderCell>

        <TableHeaderCell>Location</TableHeaderCell>

        <TableHeaderCell>Speed</TableHeaderCell>

        <TableHeaderCell>ACC</TableHeaderCell>

        <TableHeaderCell>Server Time</TableHeaderCell>
      </div>

      {/* -------------------------------------------------------------- */}
      {/* Virtual Content                                                */}
      {/* -------------------------------------------------------------- */}

      <div
        className="relative min-w-245"
        style={{
          height: totalHeight,
        }}
      >
        {visiblePoints.map((point, visibleIndex) => {
          const index = startIndex + visibleIndex;

          return (
            <VirtualDesktopRow
              key={
                point.id ??
                `${point.devicetime}-${point.lat}-${point.lng}-${index}`
              }
              point={point}
              index={index}
              top={index * DESKTOP_ROW_HEIGHT}
            />
          );
        })}
      </div>

      {/* -------------------------------------------------------------- */}
      {/* Bottom count                                                   */}
      {/* -------------------------------------------------------------- */}

      <div
        className="
          sticky
          bottom-0
          z-20
          border-t
          border-border
          bg-muted/50
          px-5
          py-2
          text-[10px]
          text-muted-foreground
          backdrop-blur
        "
      >
        Showing visible GPS points from{" "}
        <span className="font-semibold text-foreground/80">{startIndex + 1}</span>{" "}
        to{" "}
        <span className="font-semibold text-foreground/80">
          {Math.min(endIndex, points.length)}
        </span>{" "}
        of{" "}
        <span className="font-semibold text-foreground/80">
          {points.length.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

/* ==========================================================================
 * Desktop Table Header Cell
 * ========================================================================== */

function TableHeaderCell({ children }: { children: ReactNode }) {
  return (
    <div
      className="
        px-4
        py-3
        text-[10px]
        font-bold
        uppercase
        tracking-[0.12em]
        text-muted-foreground
      "
    >
      {children}
    </div>
  );
}

/* ==========================================================================
 * Virtual Desktop Row
 * ========================================================================== */

function VirtualDesktopRow({
  point,
  index,
  top,
}: {
  point: VehicleHistoryPoint;
  index: number;
  top: number;
}) {
  const speed = Number(point.speed) || 0;

  const moving = speed > 0;

  const accOn = isAccOn(point.acc);

  return (
    <div
      className="
        absolute
        left-0
        right-0
        grid
        grid-cols-[56px_minmax(140px,1fr)_minmax(240px,1.5fr)_minmax(120px,.8fr)_minmax(100px,.7fr)_minmax(180px,1.2fr)]
        border-b
        border-border
        transition-colors
        hover:bg-muted/50
      "
      style={{
        top,
        height: DESKTOP_ROW_HEIGHT,
      }}
    >
      {/* Number */}
      <div className="flex items-center px-4">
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
      </div>

      {/* Device Time */}
      <div className="flex items-center px-4">
        <div className="flex items-center gap-2">
          <Clock3 className="size-4 text-muted-foreground" />

          <div>
            <p className="text-xs font-medium text-foreground">
              {formatTime(point.devicetime)}
            </p>

            <p className="text-[10px] text-muted-foreground">
              {formatDate(point.devicetime)}
            </p>
          </div>
        </div>
      </div>

      {/* Location */}
      <div className="flex items-center px-4">
        <HistoryLocationCell lat={point.lat} lng={point.lng} />
      </div>

      {/* Speed */}
      <div className="flex items-center px-4">
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
            moving ? "bg-blue-500/10 text-blue-500" : "bg-muted text-muted-foreground",
          ].join(" ")}
        >
          <Gauge className="size-3.5" />

          {formatSpeed(speed)}
        </span>
      </div>

      {/* ACC */}
      <div className="flex items-center px-4">
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
            accOn
              ? "bg-success/10 text-success"
              : "bg-muted text-muted-foreground",
          ].join(" ")}
        >
          <span
            className={[
              "size-1.5 rounded-full",
              accOn ? "bg-success" : "bg-muted-foreground/40",
            ].join(" ")}
          />

          {accOn ? "ON" : "OFF"}
        </span>
      </div>

      {/* Server Time */}
      <div className="flex items-center px-4">
        <p className="text-xs text-foreground/80">
          {formatDateTime(point.servertime)}
        </p>
      </div>
    </div>
  );
}

/* ==========================================================================
 * Virtualized Mobile List
 * ========================================================================== */

function VirtualizedMobileList({ points }: { points: VehicleHistoryPoint[] }) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [scrollTop, setScrollTop] = useState(0);

  const [viewportHeight, setViewportHeight] = useState(MOBILE_CONTAINER_HEIGHT);

  /* ------------------------------------------------------------------------
   * Scroll
   * ---------------------------------------------------------------------- */

  const handleScroll = useCallback(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    setScrollTop(element.scrollTop);
  }, []);

  /* ------------------------------------------------------------------------
   * Resize
   * ---------------------------------------------------------------------- */

  useEffect(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    const updateHeight = () => {
      setViewportHeight(element.clientHeight);
    };

    updateHeight();

    const observer = new ResizeObserver(updateHeight);

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  /* ------------------------------------------------------------------------
   * Visible range
   * ---------------------------------------------------------------------- */

  const totalHeight = points.length * MOBILE_ROW_HEIGHT;

  const visibleCount = Math.ceil(viewportHeight / MOBILE_ROW_HEIGHT);

  const firstVisibleIndex = Math.floor(scrollTop / MOBILE_ROW_HEIGHT);

  const startIndex = Math.max(0, firstVisibleIndex - OVERSCAN);

  const endIndex = Math.min(
    points.length,
    firstVisibleIndex + visibleCount + OVERSCAN,
  );

  const visiblePoints = points.slice(startIndex, endIndex);

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="h-140 overflow-y-auto"
    >
      {/* -------------------------------------------------------------- */}
      {/* Virtual content                                                */}
      {/* -------------------------------------------------------------- */}

      <div
        className="relative"
        style={{
          height: totalHeight,
        }}
      >
        {visiblePoints.map((point, visibleIndex) => {
          const index = startIndex + visibleIndex;

          return (
            <VirtualMobileCard
              key={
                point.id ??
                `${point.devicetime}-${point.lat}-${point.lng}-${index}`
              }
              point={point}
              index={index}
              top={index * MOBILE_ROW_HEIGHT}
            />
          );
        })}
      </div>

      {/* -------------------------------------------------------------- */}
      {/* Position indicator                                             */}
      {/* -------------------------------------------------------------- */}

      <div
        className="
          sticky
          bottom-0
          z-20
          border-t
          border-border
          bg-card/95
          px-3
          py-2
          text-center
          text-[9px]
          text-muted-foreground
          backdrop-blur
        "
      >
        Points{" "}
        <span className="font-semibold text-foreground/80">{startIndex + 1}</span>
        {" — "}
        <span className="font-semibold text-foreground/80">
          {Math.min(endIndex, points.length)}
        </span>
        {" / "}
        <span className="font-semibold text-foreground/80">
          {points.length.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

/* ==========================================================================
 * Virtual Mobile Card
 * ========================================================================== */

function VirtualMobileCard({
  point,
  index,
  top,
}: {
  point: VehicleHistoryPoint;
  index: number;
  top: number;
}) {
  const speed = Number(point.speed) || 0;

  const moving = speed > 0;

  const accOn = isAccOn(point.acc);

  return (
    <div
      className="absolute left-0 right-0 px-3 pb-3"
      style={{
        top,
        height: MOBILE_ROW_HEIGHT,
      }}
    >
      <div
        className="
          h-full
          overflow-hidden
          rounded-xl
          border
          border-border
          bg-card
          shadow-sm
        "
      >
        {/* ============================================================ */}
        {/* Card Header                                                   */}
        {/* ============================================================ */}

        <div className="flex items-center justify-between gap-3 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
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
              "
            >
              <MapPin className="size-4" />
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                GPS Point #{index + 1}
              </p>

              <p className="mt-0.5 truncate text-[9px] text-muted-foreground">
                {formatTime(point.devicetime)}
              </p>
            </div>
          </div>

          <span
            className={[
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold",
              moving
                ? "bg-blue-500/10 text-blue-500"
                : "bg-muted text-muted-foreground",
            ].join(" ")}
          >
            <Gauge className="size-3" />

            {formatSpeed(speed)}
          </span>
        </div>

        {/* ============================================================ */}
        {/* Coordinates                                                   */}
        {/* ============================================================ */}

        <div
          className="
    border-y
    border-border
    bg-muted/50
  "
        >
          <div className="px-1">
            <HistoryLocationCell lat={point.lat} lng={point.lng} />
          </div>
        </div>

        {/* ============================================================ */}
        {/* Details                                                       */}
        {/* ============================================================ */}

        <div className="grid grid-cols-2 gap-3 px-3 py-2.5">
          {/* Device Time */}
          <MobileDetail
            icon={<Clock3 className="size-3.5 text-muted-foreground" />}
            label="Device Time"
            value={formatDateTime(point.devicetime)}
          />

          {/* ACC */}
          <MobileDetail
            icon={
              <span
                className={[
                  "size-2 rounded-full",
                  accOn ? "bg-success" : "bg-muted-foreground/40",
                ].join(" ")}
              />
            }
            label="ACC"
            value={accOn ? "ON" : "OFF"}
            valueClassName={accOn ? "text-success" : "text-muted-foreground"}
          />

          {/* Server */}
          <MobileDetail
            icon={<Navigation className="size-3.5 text-blue-500" />}
            label="Server Time"
            value={formatDateTime(point.servertime)}
          />

          {/* Speed */}
          <MobileDetail
            icon={<Gauge className="size-3.5 text-blue-500" />}
            label="Speed"
            value={formatSpeed(speed)}
            valueClassName={moving ? "text-blue-500" : "text-muted-foreground"}
          />
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
 * History Location Cell
 * ========================================================================== */

function HistoryLocationCell({
  lat,
  lng,
}: {
  lat: number | null | undefined;
  lng: number | null | undefined;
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
  /* Validate Location                                                     */
  /* ---------------------------------------------------------------------- */

  const latitude = Number(lat);
  const longitude = Number(lng);

  const hasLocation = Number.isFinite(latitude) && Number.isFinite(longitude);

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
    if (!hasLocation) {
      return;
    }

    /*
     * Don't request again if already loaded.
     */
    if (address) {
      return;
    }

    const requestId = ++requestIdRef.current;

    try {
      setLoading(true);

      const result = await reverseGeocode(latitude, longitude);

      /*
       * Ignore stale request.
       */
      if (requestId !== requestIdRef.current) {
        return;
      }

      setAddress(result || "Address unavailable");
    } catch (error) {
      console.error("[HistoryLocation] Reverse geocoding failed:", error);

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

    const popupWidth = Math.min(320, window.innerWidth - 32);

    /*
     * Estimated popup height.
     *
     * Used to decide whether popup should
     * appear above or below the button.
     */
    const popupEstimatedHeight = 190;

    const gap = 8;

    const viewportPadding = 16;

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
     * Not enough room below.
     * Show popup above.
     */
    if (
      spaceBelow < popupEstimatedHeight + gap &&
      spaceAbove >= popupEstimatedHeight + gap
    ) {
      top = rect.top - popupEstimatedHeight - gap;
    } else {
      /*
       * Normal case.
       * Show popup below.
       */
      top = rect.bottom + gap;
    }

    /* ------------------------------------------------------------------ */
    /* Viewport Safety                                                    */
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
  /* Outside Click / Escape                                                */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      /*
       * Ignore click on the location button.
       */
      if (buttonRef.current?.contains(target)) {
        return;
      }

      /*
       * Ignore click inside popup.
       */
      const popup = document.getElementById("sultan-history-location-popup");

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
          gap-1.5
          rounded-md
          px-1.5
          py-1
          text-left
          transition
          hover:bg-primary/10
          active:bg-primary/10
        "
        title="Click to view address"
        aria-label="View location address"
      >
        <MapPin
          className="
            size-3.5
            shrink-0
            text-muted-foreground
            transition
            group-hover:text-primary
          "
        />

        <span
          className="
            font-mono
            text-[10px]
            text-muted-foreground
            transition
            group-hover:text-primary
          "
        >
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>
      </button>

      {/* ================================================================== */}
      {/* Address Popup                                                      */}
      {/* ================================================================== */}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            id="sultan-history-location-popup"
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
                {latitude.toFixed(6)}, {longitude.toFixed(6)}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/* ==========================================================================
 * Mobile Detail
 * ========================================================================== */

function MobileDetail({
  icon,
  label,
  value,
  valueClassName = "text-foreground/80",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <div className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-[8px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>

        <p
          className={[
            "mt-0.5 wrap-break-word text-[9px] font-medium leading-4",
            valueClassName,
          ].join(" ")}
        >
          {value}
        </p>
      </div>
    </div>
  );
}
