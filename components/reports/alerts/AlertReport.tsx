"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import { createPortal } from "react-dom";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";

import {
  AlertTriangle,
  Bell,
  CarFront,
  Clock3,
  Loader2,
  MapPin,
  ShieldAlert,
} from "lucide-react";

import {
  getAlertReport,
  type AlertReportData,
  type AlertReportItem,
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
 * Example:
 * Bangladesh local:
 * 2026-09-02 08:30
 *
 * API:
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
 * Format date/time using AM/PM.
 */
function formatDateTime(value: string) {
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

function formatDate(value: string) {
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

function getAlertTypeLabel(type: number) {
  /*
   * Keep this mapping in one place.
   *
   * Update these values according to
   * your actual tracker alert types.
   */
  const labels: Record<number, string> = {
    0: "General Alert",
    1: "Overspeed",
    2: "ACC",
    3: "Geofence",
    4: "Power",
    5: "Low Voltage",
    6: "Vibration",
    7: "SOS",
    8: "Ignition",
  };

  return labels[type] || `Alert Type ${type}`;
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function AlertReport() {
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

  const [alertType, setAlertType] = useState<number | "all">("all");

  /* ---------------------------------------------------------------------- */
  /* Report                                                                 */
  /* ---------------------------------------------------------------------- */

  const [report, setReport] = useState<AlertReportData | null>(null);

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
           * Preserve selected vehicle when backend
           * search results change.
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

      const response = await getAlertReport({
        device_id: selectedDeviceId,
        from: utcFrom,
        to: utcTo,
        type: alertType,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate alert report:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate alert report.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, fromDate, fromTime, toDate, toTime, alertType]);

  function handleDownload() {
    if (!report) {
      return;
    }

    exportReportToExcel({
      type: "alert",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `alert-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Auth                                                                   */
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
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-destructive/25 bg-destructive/10 px-3 py-1 text-xs font-medium text-destructive">
          <Bell className="size-3.5" />
          Safety & Events
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Alert Report
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Review vehicle alerts and events recorded during the selected period.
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
      {/* Alert Type Setting                                                 */}
      {/* ------------------------------------------------------------------ */}

      <div className="rounded-xl border border-destructive/25 bg-destructive/10 p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-destructive shadow-sm">
              <ShieldAlert className="size-4" />
            </div>

            <div>
              <p className="text-sm font-semibold text-foreground">Alert Type</p>

              <p className="text-[11px] text-muted-foreground">
                Select which type of alert should be included in the report.
              </p>
            </div>
          </div>

          <select
            value={alertType}
            onChange={(event) => {
              const value = event.target.value;

              setAlertType(value === "all" ? "all" : Number(value));

              setReport(null);
            }}
            className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/25 sm:w-52"
          >
            <option value="all">All Alerts</option>

            <option value="1">Overspeed</option>

            <option value="2">ACC</option>

            <option value="3">Geofence</option>

            <option value="4">Power</option>

            <option value="5">Low Voltage</option>

            <option value="6">Vibration</option>

            <option value="7">SOS</option>

            <option value="8">Ignition</option>
          </select>
        </div>
      </div>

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
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Bell className="size-7" />
          </div>

          <h2 className="font-semibold text-foreground">
            Generate an alert report
          </h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Select a vehicle and date/time range to view its alert history.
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

            <p className="text-sm text-muted-foreground">Analyzing alert data...</p>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Report                                                             */}
      {/* ------------------------------------------------------------------ */}

      {report && !loading && (
        <>
          {/* Vehicle */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card px-4 py-4 shadow-sm sm:px-5 md:flex-row md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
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

          {/* Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            <SummaryCard
              title="Total Alerts"
              value={Number(report.total_alerts || 0).toLocaleString()}
              description="Recorded events"
              icon={Bell}
              className="bg-destructive/10 text-destructive"
            />

            <SummaryCard
              title="Alert Types"
              value={report.type_summary?.length?.toLocaleString() || "0"}
              description="Different alert types"
              icon={AlertTriangle}
              className="bg-primary/10 text-primary"
            />

            <SummaryCard
              title="Most Frequent"
              value={
                report.type_summary?.length
                  ? getAlertTypeLabel(report.type_summary[0].type)
                  : "-"
              }
              description={
                report.type_summary?.length
                  ? `${report.type_summary[0].count} events`
                  : "No alerts"
              }
              icon={ShieldAlert}
              className="bg-violet-500/10 text-violet-500"
            />

            <SummaryCard
              title="Period"
              value={formatDate(report.from)}
              description={`Until ${formatDate(report.to)}`}
              icon={Clock3}
              className="bg-blue-500/10 text-blue-500"
            />
          </div>

          {/* Alert Breakdown */}
          {report.type_summary?.length > 0 && (
            <AlertBreakdown summary={report.type_summary} />
          )}

          {/* Alert History */}
          {!report.alerts?.length ? (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-5 text-center">
              <Bell className="mb-3 size-8 text-muted-foreground/60" />

              <h2 className="font-semibold text-foreground">No alerts found</h2>

              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                No alerts were recorded for this vehicle during the selected
                period.
              </p>
            </div>
          ) : (
            <AlertHistory alerts={report.alerts} />
          )}
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Alert Breakdown                                                            */
/* ========================================================================== */

function AlertBreakdown({
  summary,
}: {
  summary: AlertReportData["type_summary"];
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="font-semibold text-foreground">Alert breakdown</h2>

        <p className="mt-1 text-xs text-muted-foreground">
          Distribution of alerts by type.
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {summary.map((item) => {
          const percentage = Math.min(
            100,
            Math.max(0, Number(item.percentage) || 0),
          );

          return (
            <div key={item.type}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-medium text-foreground/80">
                  {getAlertTypeLabel(item.type)}
                </span>

                <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                  {item.count} · {item.percentage}%
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{
                    width: `${percentage}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Summary Card                                                               */
/* ========================================================================== */

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  className,
}: {
  title: string;
  value: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  className: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
            {title}
          </p>

          <p className="mt-1.5 truncate text-lg font-bold text-foreground sm:mt-2 sm:text-xl">
            {value}
          </p>

          <p className="mt-1 truncate text-[9px] text-muted-foreground sm:text-[11px]">
            {description}
          </p>
        </div>

        <div
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-10 sm:rounded-xl ${className}`}
        >
          <Icon className="size-4 sm:size-5" />
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Alert History                                                              */
/* ========================================================================== */

function AlertHistory({ alerts }: { alerts: AlertReportItem[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-4 py-4 sm:px-5">
        <h2 className="font-semibold text-foreground">Alert History</h2>

        <p className="mt-1 text-xs text-muted-foreground">
          Latest alerts recorded by the tracker.
        </p>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Desktop Table                                                   */}
      {/* ---------------------------------------------------------------- */}

      <div className="hidden md:block">
        <div className="max-h-162.5 overflow-auto">
          <table className="w-full min-w-225 text-sm">
            <thead className="sticky top-0 z-10 bg-muted/50">
              <tr className="border-b border-border">
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Time
                </th>

                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Type
                </th>

                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Alert
                </th>

                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Message
                </th>

                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Location
                </th>
              </tr>
            </thead>

            <tbody>
              {alerts.map((alert) => (
                <tr
                  key={alert.id}
                  className="border-b border-border last:border-0 hover:bg-muted/50"
                >
                  <td className="whitespace-nowrap px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Clock3 className="size-3.5 text-muted-foreground" />

                      <span className="text-xs font-medium text-foreground/80">
                        {formatDateTime(alert.date)}
                      </span>
                    </div>
                  </td>

                  <td className="px-5 py-3">
                    <AlertTypeBadge type={alert.type} />
                  </td>

                  <td className="max-w-45 px-5 py-3">
                    <p className="truncate font-medium text-foreground">
                      {alert.title || "-"}
                    </p>
                  </td>

                  <td className="max-w-75 px-5 py-3">
                    <p className="truncate text-xs text-muted-foreground">
                      {alert.message || "-"}
                    </p>
                  </td>

                  <td className="px-5 py-3">
                    <AlertLocation alert={alert} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Mobile Cards                                                     */}
      {/* ---------------------------------------------------------------- */}

      <div className="divide-y divide-border md:hidden">
        {alerts.map((alert) => (
          <div key={alert.id} className="p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <AlertTriangle className="size-4" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {alert.title || "Alert"}
                    </p>

                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatDateTime(alert.date)}
                    </p>
                  </div>

                  <AlertTypeBadge type={alert.type} />
                </div>

                {alert.message && (
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    {alert.message}
                  </p>
                )}

                <div className="mt-3">
                  <AlertLocation alert={alert} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Footer                                                           */}
      {/* ---------------------------------------------------------------- */}

      <div className="border-t border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        Showing{" "}
        <span className="font-semibold text-foreground/80">
          {alerts.length.toLocaleString()}
        </span>{" "}
        alerts
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Alert Type Badge                                                           */
/* ========================================================================== */

function AlertTypeBadge({ type }: { type: number }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-primary/25 bg-primary/10 px-2 py-1 text-[9px] font-semibold text-primary sm:px-2.5 sm:text-[10px]">
      {getAlertTypeLabel(type)}
    </span>
  );
}

/* ========================================================================== */
/* Alert Location                                                             */
/* ========================================================================== */

function AlertLocation({ alert }: { alert: AlertReportItem }) {
  const lat =
    alert.lat !== null && alert.lat !== undefined ? Number(alert.lat) : null;

  const lng =
    alert.lng !== null && alert.lng !== undefined ? Number(alert.lng) : null;

  const hasCoordinates =
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);

  const [open, setOpen] = useState(false);

  const [address, setAddress] = useState("");

  const [loading, setLoading] = useState(false);

  const [popupPosition, setPopupPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const popupRef = useRef<HTMLDivElement | null>(null);

  /* ---------------------------------------------------------------------- */
  /* Position popup                                                         */
  /* ---------------------------------------------------------------------- */

  const updatePopupPosition = useCallback(() => {
    if (!buttonRef.current || !popupRef.current) {
      return;
    }

    const buttonRect = buttonRef.current.getBoundingClientRect();

    const popupRect = popupRef.current.getBoundingClientRect();

    const gap = 8;

    const viewportPadding = 12;

    let top = buttonRect.bottom + gap;

    let left = buttonRect.left;

    /*
     * Keep popup inside viewport horizontally.
     */
    if (left + popupRect.width > window.innerWidth - viewportPadding) {
      left = window.innerWidth - popupRect.width - viewportPadding;
    }

    if (left < viewportPadding) {
      left = viewportPadding;
    }

    /*
     * If there isn't enough room below,
     * place it above the button.
     */
    if (top + popupRect.height > window.innerHeight - viewportPadding) {
      top = buttonRect.top - popupRect.height - gap;
    }

    /*
     * Final vertical safety.
     */
    if (top < viewportPadding) {
      top = viewportPadding;
    }

    setPopupPosition({
      top,
      left,
    });
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Load address                                                           */
  /* ---------------------------------------------------------------------- */

  const openLocation = useCallback(async () => {
    if (!hasCoordinates || lat === null || lng === null) {
      return;
    }

    setOpen(true);
    setLoading(true);
    setAddress("");

    try {
      const result = await reverseGeocode(lat, lng);

      setAddress(result?.trim() || "Address unavailable");
    } catch (error) {
      console.error("Failed to reverse geocode alert location:", error);

      setAddress("Address unavailable");
    } finally {
      setLoading(false);
    }
  }, [hasCoordinates, lat, lng]);

  /* ---------------------------------------------------------------------- */
  /* Position after popup is rendered                                       */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!open) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      updatePopupPosition();
    });

    const handleViewportChange = () => {
      updatePopupPosition();
    };

    window.addEventListener("resize", handleViewportChange);

    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      window.cancelAnimationFrame(frame);

      window.removeEventListener("resize", handleViewportChange);

      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, loading, address, updatePopupPosition]);

  /* ---------------------------------------------------------------------- */
  /* Outside click + Escape                                                */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;

      if (buttonRef.current?.contains(target)) {
        return;
      }

      if (popupRef.current?.contains(target)) {
        return;
      }

      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);

      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  /* ---------------------------------------------------------------------- */
  /* No coordinates                                                         */
  /* ---------------------------------------------------------------------- */

  if (!hasCoordinates || lat === null || lng === null) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <MapPin className="size-3.5 shrink-0 text-muted-foreground/60" />

        <span className="text-xs">No location</span>
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={openLocation}
        className="group flex max-w-full items-center gap-2 rounded-md px-1 py-1 text-left transition hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/25"
        title="Click to view address"
      >
        <MapPin className="size-3.5 shrink-0 text-primary transition group-hover:text-primary" />

        <span className="font-mono text-[10px] text-muted-foreground underline decoration-slate-300 underline-offset-2 transition group-hover:text-primary group-hover:decoration-orange-300 sm:text-[11px]">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            className="fixed z-9999 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-xl border border-border bg-card shadow-xl"
            style={
              popupPosition
                ? {
                    top: popupPosition.top,
                    left: popupPosition.left,
                  }
                : {
                    top: 0,
                    left: 0,
                    visibility: "hidden",
                  }
            }
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="size-4" />
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Alert Location
                  </p>

                  <p className="text-[10px] text-muted-foreground">
                    Reverse geocoded address
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground/80"
                aria-label="Close location"
              >
                ×
              </button>
            </div>

            {/* Content */}
            <div className="p-4">
              {loading ? (
                <div className="flex items-center gap-3 py-3">
                  <Loader2 className="size-4 animate-spin text-primary" />

                  <div>
                    <p className="text-sm font-medium text-foreground/80">
                      Loading address...
                    </p>

                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Looking up this GPS location
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium leading-6 text-foreground">
                    {address || "Address unavailable"}
                  </p>
                </div>
              )}

              {/* Coordinates */}
              <div className="mt-4 rounded-lg bg-muted/50 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Coordinates
                </p>

                <p className="mt-1 font-mono text-[11px] text-foreground/80">
                  {lat.toFixed(6)}, {lng.toFixed(6)}
                </p>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
