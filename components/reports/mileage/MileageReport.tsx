"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  CarFront,
  Database,
  Gauge,
  Loader2,
  MapPin,
  Route,
  TrendingUp,
} from "lucide-react";

import { getMileageReport, type MileageReportData } from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

import ReportFilter from "@/components/reports/ReportFilter";
import { exportReportToExcel } from "@/lib/reports-v2/exportExcel";

/* ==========================================================================
 * Helpers
 * ========================================================================== */

/**
 * Convert Date -> YYYY-MM-DD
 *
 * Used by <input type="date">.
 */
function getDateInputValue(date: Date): string {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Convert LOCAL date + time to UTC ISO string.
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

/**
 * Format report date safely.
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
 * Format distance safely.
 */
function formatDistance(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "0.00 km";
  }

  return `${value.toFixed(2)} km`;
}

/* ==========================================================================
 * Component
 * ========================================================================== */

export default function MileageReport() {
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

  const [report, setReport] = useState<MileageReportData | null>(null);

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

          /* --------------------------------------------------------------
           * Add API results
           * ------------------------------------------------------------ */

          for (const device of nextDevices) {
            deviceMap.set(device._id, device);
          }

          /* --------------------------------------------------------------
           * Preserve selected vehicle
           *
           * This prevents the selected vehicle
           * from disappearing when searching.
           * ------------------------------------------------------------ */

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

    /*
     * Do not perform another request
     * for empty search.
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
   * Generate Mileage Report
   * ========================================================================== */

  const generateReport = useCallback(async () => {
    /* --------------------------------------------------------------
     * Vehicle validation
     * ------------------------------------------------------------ */

    if (!selectedDeviceId) {
      setError("Please select a vehicle.");

      return;
    }

    /* --------------------------------------------------------------
     * Date / Time validation
     * ------------------------------------------------------------ */

    if (!fromDate || !fromTime || !toDate || !toTime) {
      setError("Please select a complete date and time range.");

      return;
    }

    /*
     * Parse LOCAL date/time.
     *
     * Validation happens before UTC conversion.
     */
    const localFrom = new Date(`${fromDate}T${fromTime}:00`);

    const localTo = new Date(`${toDate}T${toTime}:00`);

    if (Number.isNaN(localFrom.getTime()) || Number.isNaN(localTo.getTime())) {
      setError("Invalid date or time.");

      return;
    }

    /* --------------------------------------------------------------
     * Validate range
     * ------------------------------------------------------------ */

    if (localFrom > localTo) {
      setError("Start date/time cannot be after End date/time.");

      return;
    }

    /* --------------------------------------------------------------
     * LOCAL -> UTC
     * ------------------------------------------------------------ */

    const utcFrom = localDateTimeToUTC(fromDate, fromTime);

    const utcTo = localDateTimeToUTC(toDate, toTime);

    if (!utcFrom || !utcTo) {
      setError("Failed to convert date/time to UTC.");

      return;
    }

    try {
      setLoading(true);
      setError("");

      /*
       * Debug information.
       *
       * Remove this console.log in production
       * if you don't need it.
       */
      console.log("Mileage Report Date/Time", {
        deviceId: selectedDeviceId,

        localFrom: `${fromDate} ${fromTime}`,

        localTo: `${toDate} ${toTime}`,

        utcFrom,
        utcTo,
      });

      const response = await getMileageReport({
        device_id: selectedDeviceId,

        from: utcFrom,

        to: utcTo,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate mileage report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate mileage report.",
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
      type: "mileage",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `mileage-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ==========================================================================
   * Vehicle Change
   * ========================================================================== */

  const handleDeviceChange = useCallback((value: string) => {
    setSelectedDeviceId(value);

    /*
     * Previous report belongs to
     * the previous vehicle.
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
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Header                                                             */}
      {/* ------------------------------------------------------------------ */}

      <div>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <Route className="size-3.5" />
          Mileage Report
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Vehicle Mileage
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Calculate the distance travelled by a vehicle from historical GPS
          locations.
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Reusable Report Filter                                             */}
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
        generateLabel="Generate Mileage"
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
            <Route className="size-6" />
          </div>

          <h2 className="font-semibold text-foreground">
            Generate a mileage report
          </h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Select a vehicle and date/time range to calculate its total
            travelled distance.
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
              Calculating vehicle mileage...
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
          {/* Vehicle Information                                            */}
          {/* -------------------------------------------------------------- */}

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm md:flex-row md:items-center">
            <div className="flex items-center gap-3">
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
                {formatDate(report.from)}

                {" — "}

                {formatDate(report.to)}
              </p>
            </div>
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Summary Cards                                                   */}
          {/* -------------------------------------------------------------- */}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <MileageCard
              title="Total Mileage"
              value={formatDistance(report.distance_km)}
              description="GPS calculated distance"
              icon={Route}
              iconClassName="bg-primary/10 text-primary"
            />

            <MileageCard
              title="GPS Points"
              value={Number(report.total_points || 0).toLocaleString()}
              description="Location records analyzed"
              icon={MapPin}
              iconClassName="bg-blue-500/10 text-blue-500"
            />

            <MileageCard
              title="Calculation Source"
              value="GPS"
              description="Distance calculated between GPS points"
              icon={Database}
              iconClassName="bg-success/10 text-success"
            />
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Mileage Summary                                                */}
          {/* -------------------------------------------------------------- */}

          <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
            <div className="border-b border-border px-5 py-4">
              <h2 className="font-semibold text-foreground">Mileage Summary</h2>

              <p className="mt-1 text-xs text-muted-foreground">
                Distance calculated from consecutive GPS locations during the
                selected period.
              </p>
            </div>

            <div className="grid gap-6 p-5 lg:grid-cols-[1fr_320px] lg:p-6">
              {/* ---------------------------------------------------------- */}
              {/* Main Distance                                               */}
              {/* ---------------------------------------------------------- */}

              <div className="flex min-h-52 flex-col justify-center rounded-2xl bg-muted/50 p-5 sm:p-6">
                <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Gauge className="size-6" />
                </div>

                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Total Distance
                </p>

                <p className="mt-2 text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                  {Number(report.distance_km || 0).toFixed(2)}

                  <span className="ml-2 text-xl font-semibold text-muted-foreground">
                    km
                  </span>
                </p>

                <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
                  This mileage is calculated using the geographic distance
                  between consecutive GPS coordinates returned by the tracker.
                </p>
              </div>

              {/* ---------------------------------------------------------- */}
              {/* Details                                                     */}
              {/* ---------------------------------------------------------- */}

              <div className="space-y-3">
                <MileageDetail
                  icon={CarFront}
                  label="Vehicle"
                  value={
                    selectedDevice?.registration_number || report.device_id
                  }
                />

                <MileageDetail
                  icon={MapPin}
                  label="GPS Points"
                  value={Number(report.total_points || 0).toLocaleString()}
                />

                <MileageDetail
                  icon={TrendingUp}
                  label="Source"
                  value="GPS Calculated"
                />

                <MileageDetail
                  icon={Route}
                  label="Distance"
                  value={formatDistance(report.distance_km)}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ==========================================================================
 * Mileage Card
 * ========================================================================== */

function MileageCard({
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
    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>

          <p className="mt-2 truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {value}
          </p>

          <p className="mt-1 text-[11px] text-muted-foreground">{description}</p>
        </div>

        <div
          className={[
            "flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-10",
            iconClassName,
          ].join(" ")}
        >
          <Icon className="size-4.5 sm:size-5" />
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
 * Mileage Detail
 * ========================================================================== */

function MileageDetail({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{
    className?: string;
  }>;

  label: string;

  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground">
        <Icon className="size-4" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-muted-foreground">{label}</p>

        <p className="truncate text-sm font-semibold text-foreground">{value}</p>
      </div>
    </div>
  );
}
