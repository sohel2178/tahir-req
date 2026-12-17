"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CalendarDays,
  CarFront,
  Clock3,
  FileSpreadsheet,
  Gauge,
  Loader2,
  RefreshCw,
  Route,
} from "lucide-react";

import MonthlyReportFilter from "@/components/reports/MonthlyReportFilter";

import {
  getAdminMonthlyReport,
  type MonthlyReportItem,
} from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";
import { isLowTier, MONTHLY_NOT_AVAILABLE_MSG } from "@/lib/tier";

import { useAuthStore } from "@/lib/reports-v2/auth";

import { exportMonthlyReportExcel } from "@/lib/reports-v2/exportMonthlyReportExcel";

const CURRENT_DATE = new Date();
const CURRENT_YEAR = CURRENT_DATE.getFullYear();
const CURRENT_MONTH = CURRENT_DATE.getMonth();

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function formatNumber(value: number | null | undefined) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function formatDistance(value: number | null | undefined) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((value ?? 0) / 1000);
}

function formatDuration(seconds: number | null | undefined) {
  const totalSeconds = Math.max(0, Math.floor(Number(seconds ?? 0)));

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (hours === 0 && minutes === 0) {
    return "0m";
  }

  if (hours === 0) {
    return `${minutes}m`;
  }

  return `${hours}h ${minutes}m`;
}

function formatDurationLong(seconds: number | null | undefined) {
  const totalSeconds = Math.max(0, Math.floor(Number(seconds ?? 0)));

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  const parts: string[] = [];

  if (days > 0) {
    parts.push(`${days}d`);
  }

  if (hours > 0) {
    parts.push(`${hours}h`);
  }

  if (minutes > 0) {
    parts.push(`${minutes}m`);
  }

  return parts.length > 0 ? parts.join(" ") : "0m";
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(value: string | null | undefined) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleTimeString("en-BD", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getVehicleLabel(device: ApiDevice | null) {
  if (!device) return "Unknown Vehicle";

  return (
    device.registration_number ||
    device.chasis_number ||
    device.vehicle_model ||
    device.id ||
    device.code ||
    "Unknown Vehicle"
  );
}

/* -------------------------------------------------------------------------- */
/* Small UI components                                                        */
/* -------------------------------------------------------------------------- */

interface SummaryCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  description?: string;
}

function SummaryCard({ title, value, icon, description }: SummaryCardProps) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>

          <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>

          {description && (
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          )}
        </div>

        <div className="rounded-lg border bg-muted/40 p-2">{icon}</div>
      </div>
    </div>
  );
}

function EmptyState({
  selectedDeviceId,
  loading,
  generated,
}: {
  selectedDeviceId: string;
  loading: boolean;
  generated: boolean;
}) {
  return (
    <div className="flex min-h-70 flex-col items-center justify-center rounded-xl border bg-card p-8 text-center">
      {loading ? (
        <>
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />

          <p className="mt-4 font-medium">Generating monthly report...</p>

          <p className="mt-1 text-sm text-muted-foreground">
            Please wait while the vehicle data is being processed.
          </p>
        </>
      ) : selectedDeviceId && !generated ? (
        <>
          <CalendarDays className="h-10 w-10 text-muted-foreground" />

          <p className="mt-4 font-medium">Click Generate Report</p>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Choose the vehicle and month, then click Generate Report to load
            the data.
          </p>
        </>
      ) : (
        <>
          <CalendarDays className="h-10 w-10 text-muted-foreground" />

          <p className="mt-4 font-medium">
            {selectedDeviceId
              ? "No report data found"
              : "Select a vehicle to view the report"}
          </p>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {selectedDeviceId
              ? "There are no GPS records available for the selected vehicle and month."
              : "Choose a vehicle, year and month from the filter above."}
          </p>
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Page                                                                  */
/* -------------------------------------------------------------------------- */

export default function VehicleWiseMonthlyReportPage() {
  const firebaseUser = useAuthStore((state) => state.firebaseUser);
  const authLoading = useAuthStore((state) => state.loading);

  const [devices, setDevices] = useState<ApiDevice[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);

  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  useInitialVehicle(setSelectedDeviceId);
  const selectedDeviceIdRef = useRef(selectedDeviceId);
  useEffect(() => {
    selectedDeviceIdRef.current = selectedDeviceId;
  }, [selectedDeviceId]);

  const [selectedYear, setSelectedYear] = useState(CURRENT_YEAR);
  const [selectedMonth, setSelectedMonth] = useState(CURRENT_MONTH);

  const [report, setReport] = useState<MonthlyReportItem[]>([]);

  /*
   * Filter (vehicle|year|month) the shown report was generated for.
   * The report is only displayed while the filter still matches, so
   * changing a filter never shows stale data.
   */
  const [generatedKey, setGeneratedKey] = useState("");

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const [deviceSearch, setDeviceSearch] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);

  /* ------------------------------------------------------------------------ */
  /* Load last 50 devices                                                    */
  /* ------------------------------------------------------------------------ */

  const loadDevices = useCallback(
    async (search = "") => {
      if (!firebaseUser) return;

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

        const allDevices = response.data ?? [];
        const loadedDevices = allDevices.filter((device) => !isLowTier(device));

        setDevices(loadedDevices);

        // A low-tier vehicle opened via ?vehicle= is dropped from the list: say why.
        const requested = selectedDeviceIdRef.current;
        if (
          requested &&
          !loadedDevices.some((device) => device.id === requested) &&
          allDevices.some((device) => device.id === requested)
        ) {
          setError(MONTHLY_NOT_AVAILABLE_MSG);
        }

        setSelectedDeviceId((current) => {
          if (
            current &&
            loadedDevices.some((device) => device.id === current)
          ) {
            return current;
          }

          return loadedDevices[0]?.id ?? "";
        });
      } catch (error) {
        console.error("Failed to load monthly report devices:", error);

        setDevices([]);
      } finally {
        if (trimmedSearch) {
          setSearchLoading(false);
        } else {
          setDevicesLoading(false);
        }
      }
    },
    [firebaseUser],
  );

  useEffect(() => {
    if (!firebaseUser || authLoading) return;

    const timer = setTimeout(() => {
      loadDevices(deviceSearch);
    }, 300);

    return () => clearTimeout(timer);
  }, [deviceSearch, firebaseUser, authLoading, loadDevices]);

  /* ------------------------------------------------------------------------ */
  /* Selected device                                                          */
  /* ------------------------------------------------------------------------ */

  const selectedDevice = useMemo(
    () => devices.find((device) => device.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  /* ------------------------------------------------------------------------ */
  /* Generate report                                                          */
  /* ------------------------------------------------------------------------ */

  const generateReport = useCallback(async () => {
    if (!selectedDeviceId) {
      setReport([]);
      setError("Please select a vehicle.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await getAdminMonthlyReport({
        device_id: selectedDeviceId,
        year: selectedYear,
        month: selectedMonth,
      });

      setReport(response.data ?? []);

      setGeneratedKey(`${selectedDeviceId}|${selectedYear}|${selectedMonth}`);
    } catch (err) {
      console.error("Failed to generate monthly report:", err);

      setReport([]);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate monthly report.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, selectedYear, selectedMonth]);

  /* ------------------------------------------------------------------------ */
  /* Filter handlers                                                          */
  /* ------------------------------------------------------------------------ */

  const handleDeviceChange = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setReport([]);
    setError("");
  };

  /*
   * The report is only requested from the "Generate Report" button.
   */
  const generated =
    generatedKey === `${selectedDeviceId}|${selectedYear}|${selectedMonth}`;

  const hasReport = generated && report.length > 0;

  const handleRefresh = async () => {
    await loadDevices();
  };

  /* ------------------------------------------------------------------------ */
  /* Summary                                                                  */
  /* ------------------------------------------------------------------------ */

  const summary = useMemo(() => {
    return report.reduce(
      (acc, item) => {
        acc.running += Number(item.running_time ?? 0);
        acc.congestion += Number(item.congestion_time ?? 0);
        acc.idle += Number(item.idle_time ?? 0);
        acc.distance += Number(item.distance ?? 0);
        acc.records += Number(item.count ?? 0);
        acc.totalTime += Number(item.total_time ?? 0);

        return acc;
      },
      {
        running: 0,
        congestion: 0,
        idle: 0,
        distance: 0,
        records: 0,
        totalTime: 0,
      },
    );
  }, [report]);

  /* ------------------------------------------------------------------------ */
  /* CSV export                                                               */
  /* ------------------------------------------------------------------------ */

  const handleDownload = async () => {
    if (!report.length || exporting) return;

    try {
      setExporting(true);

      await exportMonthlyReportExcel({
        items: report,
        device: selectedDevice,
        year: selectedYear,
        month: selectedMonth,
      });
    } catch (err) {
      console.error("Failed to export monthly report:", err);

      setError(
        err instanceof Error ? err.message : "Failed to download Excel file.",
      );
    } finally {
      setExporting(false);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CarFront className="h-6 w-6" />

            <h1 className="text-2xl font-bold tracking-tight">
              Vehicle Wise Monthly Report
            </h1>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            View daily GPS activity, running time, congestion, idle time and
            distance for a vehicle.
          </p>
        </div>

        {hasReport && (
          <button
            type="button"
            onClick={handleDownload}
            disabled={exporting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border bg-background px-4 text-sm font-medium shadow-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            Download Excel
          </button>
        )}
      </div>

      {/* Filter */}
      <MonthlyReportFilter
        devices={devices}
        selectedDeviceId={selectedDeviceId}
        onDeviceChange={handleDeviceChange}
        devicesLoading={devicesLoading}
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        onYearChange={setSelectedYear}
        onMonthChange={setSelectedMonth}
        onGenerate={generateReport}
        loading={loading}
        deviceSearch={deviceSearch}
        onDeviceSearchChange={setDeviceSearch}
        searchLoading={searchLoading}
        onRefresh={handleRefresh}
        showSearch
      />

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Selected vehicle */}
      {selectedDevice && (
        <div className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border bg-muted/40 p-2">
              <CarFront className="h-5 w-5" />
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Vehicle</p>

              <p className="font-semibold">{getVehicleLabel(selectedDevice)}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" />

            {new Date(selectedYear, selectedMonth, 1).toLocaleDateString(
              "en-US",
              {
                month: "long",
                year: "numeric",
              },
            )}
          </div>
        </div>
      )}

      {/* Summary */}
      {hasReport && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard
            title="Total Distance"
            value={`${formatDistance(summary.distance)} km`}
            icon={<Route className="h-5 w-5" />}
          />

          <SummaryCard
            title="Running Time"
            value={formatDuration(summary.running)}
            icon={<Activity className="h-5 w-5" />}
          />

          <SummaryCard
            title="Congestion"
            value={formatDuration(summary.congestion)}
            icon={<Gauge className="h-5 w-5" />}
          />

          <SummaryCard
            title="Idle Time"
            value={formatDuration(summary.idle)}
            icon={<Clock3 className="h-5 w-5" />}
          />

          <SummaryCard
            title="GPS Records"
            value={formatNumber(summary.records)}
            icon={<CalendarDays className="h-5 w-5" />}
          />
        </div>
      )}

      {/* Total duration */}
      {hasReport && (
        <div className="flex flex-col gap-1 rounded-xl border bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            Total tracked duration
          </span>

          <span className="font-semibold">
            {formatDurationLong(summary.totalTime)}
          </span>
        </div>
      )}

      {/* Report */}
      {loading || !hasReport ? (
        <EmptyState
          selectedDeviceId={selectedDeviceId}
          loading={loading}
          generated={generated}
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm lg:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Date</th>

                    <th className="px-4 py-3 text-right font-semibold">
                      Running
                    </th>

                    <th className="px-4 py-3 text-right font-semibold">
                      Congestion
                    </th>

                    <th className="px-4 py-3 text-right font-semibold">Idle</th>

                    <th className="px-4 py-3 text-right font-semibold">
                      Duration
                    </th>

                    <th className="px-4 py-3 text-right font-semibold">
                      Distance
                    </th>

                    <th className="px-4 py-3 text-right font-semibold">
                      GPS Records
                    </th>

                    <th className="px-4 py-3 text-left font-semibold">Start</th>

                    <th className="px-4 py-3 text-left font-semibold">End</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {report.map((item, index) => (
                    <tr
                      key={`${item._id?.year}-${item._id?.month}-${item._id?.day}-${index}`}
                      className="transition-colors hover:bg-muted/20"
                    >
                      <td className="px-4 py-3">
                        {item._id
                          ? `${String(item._id.day).padStart(2, "0")}/${String(
                              item._id.month + 1,
                            ).padStart(2, "0")}/${item._id.year}`
                          : "-"}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatDuration(item.running_time)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatDuration(item.congestion_time)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatDuration(item.idle_time)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatDurationLong(item.total_time)}
                      </td>

                      <td className="px-4 py-3 text-right font-medium">
                        {formatDistance(item.distance)} km
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatNumber(item.count)}
                      </td>

                      <td className="px-4 py-3 text-muted-foreground">
                        {formatTime(item.start_time)}
                      </td>

                      <td className="px-4 py-3 text-muted-foreground">
                        {formatTime(item.end_time)}
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot className="border-t bg-muted/40">
                  <tr>
                    <td className="px-4 py-3 font-semibold">
                      Total
                    </td>

                    <td className="px-4 py-3 text-right font-semibold">
                      {formatDuration(summary.running)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold">
                      {formatDuration(summary.congestion)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold">
                      {formatDuration(summary.idle)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold">
                      {formatDurationLong(summary.totalTime)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold">
                      {formatDistance(summary.distance)} km
                    </td>

                    <td className="px-4 py-3 text-right font-semibold">
                      {formatNumber(summary.records)}
                    </td>

                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 lg:hidden">
            {report.map((item, index) => {
              const day = item._id.day;
              const month = item._id.month;
              const year = item._id.year;

              const reportDate = `${String(day).padStart(2, "0")}/${String(
                month + 1,
              ).padStart(2, "0")}/${year}`;

              return (
                <div
                  key={`${year}-${month}-${day}-${index}`}
                  className="rounded-xl border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3 border-b pb-3">
                    <div>
                      <p className="font-semibold">Day {day}</p>

                      <p className="text-sm text-muted-foreground">
                        {reportDate}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-semibold">
                        {formatDistance(item.distance)} km
                      </p>

                      <p className="text-xs text-muted-foreground">Distance</p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <MobileMetric
                      label="Running"
                      value={formatDuration(item.running_time)}
                    />

                    <MobileMetric
                      label="Congestion"
                      value={formatDuration(item.congestion_time)}
                    />

                    <MobileMetric
                      label="Idle"
                      value={formatDuration(item.idle_time)}
                    />

                    <MobileMetric
                      label="Duration"
                      value={formatDurationLong(item.total_time)}
                    />

                    <MobileMetric
                      label="GPS Records"
                      value={formatNumber(item.count)}
                    />

                    <MobileMetric
                      label="Start"
                      value={formatTime(item.start_time)}
                    />

                    <MobileMetric
                      label="End"
                      value={formatTime(item.end_time)}
                    />
                  </div>
                </div>
              );
            })}

            {/* Mobile total */}
            <div className="rounded-xl border bg-muted/40 p-4">
              <p className="mb-3 font-semibold">Monthly Total</p>

              <div className="grid grid-cols-2 gap-3">
                <MobileMetric
                  label="Distance"
                  value={`${formatDistance(summary.distance)} km`}
                />

                <MobileMetric
                  label="Running"
                  value={formatDuration(summary.running)}
                />

                <MobileMetric
                  label="Congestion"
                  value={formatDuration(summary.congestion)}
                />

                <MobileMetric
                  label="Idle"
                  value={formatDuration(summary.idle)}
                />

                <MobileMetric
                  label="Duration"
                  value={formatDurationLong(summary.totalTime)}
                />

                <MobileMetric
                  label="GPS Records"
                  value={formatNumber(summary.records)}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mobile metric                                                              */
/* -------------------------------------------------------------------------- */

function MobileMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/20 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>

      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}
