"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Activity,
  CarFront,
  CheckCircle2,
  Clock3,
  Gauge,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Server,
  Signal,
  SignalLow,
  Smartphone,
  XCircle,
  Zap,
} from "lucide-react";

import { getDeviceHealth, type DeviceHealthData } from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function formatDateTime(value?: string | null) {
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

function formatDelay(seconds?: number | null) {
  if (seconds === null || seconds === undefined) {
    return "-";
  }

  const value = Math.max(0, Math.round(seconds));

  if (value < 60) {
    return `${value}s`;
  }

  const minutes = Math.floor(value / 60);

  const remainingSeconds = value % 60;

  if (minutes < 60) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  const hours = Math.floor(minutes / 60);

  const remainingMinutes = minutes % 60;

  return `${hours}h ${remainingMinutes}m`;
}

function formatCoordinate(value?: number | null) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "-";
  }

  return value.toFixed(6);
}

function getDelayStatus(seconds?: number | null) {
  if (seconds === null || seconds === undefined) {
    return {
      label: "Unknown",
      className: "bg-muted text-foreground/80",
    };
  }

  if (seconds <= 30) {
    return {
      label: "Excellent",
      className: "bg-success/10 text-success",
    };
  }

  if (seconds <= 120) {
    return {
      label: "Good",
      className: "bg-blue-500/10 text-blue-500",
    };
  }

  if (seconds <= 300) {
    return {
      label: "Delayed",
      className: "bg-warning/10 text-warning",
    };
  }

  return {
    label: "Critical",
    className: "bg-destructive/10 text-destructive",
  };
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function DeviceHealth() {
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

  const [vehicleSearch, setVehicleSearch] = useState("");

  const [vehiclesLoading, setVehiclesLoading] = useState(true);

  const [vehicleSearchLoading, setVehicleSearchLoading] = useState(false);

  /* ---------------------------------------------------------------------- */
  /* Report                                                                 */
  /* ---------------------------------------------------------------------- */

  const [health, setHealth] = useState<DeviceHealthData | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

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
           * Preserve the selected
           * vehicle if it came from
           * backend search.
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

  /* ---------------------------------------------------------------------- */
  /* Initial Vehicles                                                       */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

    loadVehicles();
  }, [authLoading, firebaseUser, loadVehicles]);

  /* ---------------------------------------------------------------------- */
  /* Backend Search                                                         */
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
  /* Load Health                                                            */
  /* ---------------------------------------------------------------------- */

  const loadHealth = useCallback(async () => {
    if (!selectedDeviceId) {
      setError("Please select a vehicle.");

      return;
    }

    try {
      setLoading(true);

      setError("");

      const response = await getDeviceHealth({
        device_id: selectedDeviceId,
      });

      setHealth(response.data);
    } catch (error) {
      console.error("Failed to load device health:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to load device health.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId]);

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
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-success/25 bg-success/10 px-3 py-1 text-xs font-medium text-success">
          <Activity className="size-3.5" />
          Device Monitoring
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Device Health
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Monitor GPS connectivity, location freshness and device status.
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Vehicle Selector                                                   */}
      {/* ------------------------------------------------------------------ */}

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_auto] lg:items-end">
          {/* Vehicle */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Vehicle
            </label>

            <div className="relative">
              <CarFront className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <select
                value={selectedDeviceId}
                onChange={(event) => {
                  setSelectedDeviceId(event.target.value);

                  setHealth(null);

                  setError("");
                }}
                className="h-10 w-full appearance-none rounded-lg border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/25"
              >
                <option value="">Select vehicle</option>

                {devices.map((device) => (
                  <option key={device._id} value={device.id}>
                    {device.code || device.id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Refresh Health */}
          <button
            type="button"
            onClick={loadHealth}
            disabled={loading || !selectedDeviceId}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Checking...
              </>
            ) : (
              <>
                <RefreshCw className="size-4" />
                Check Health
              </>
            )}
          </button>
        </div>

        {/* Backend Vehicle Search */}
        <div className="mt-4 flex gap-2">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <input
              value={vehicleSearch}
              onChange={(event) => setVehicleSearch(event.target.value)}
              placeholder="Search registration, IMEI or vehicle model..."
              className="h-9 w-full rounded-lg border border-border bg-muted/50 pl-9 pr-9 text-xs outline-none focus:border-primary/50 focus:bg-card"
            />

            {vehicleSearchLoading && (
              <Loader2 className="absolute right-3 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-primary" />
            )}
          </div>

          <button
            type="button"
            onClick={() => loadVehicles(vehicleSearch.trim())}
            disabled={vehiclesLoading || vehicleSearchLoading}
            className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted/50 disabled:opacity-50"
          >
            <RefreshCw className="size-4" />
          </button>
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

      {!health && !loading && (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-success/10 text-success">
            <Server className="size-7" />
          </div>

          <h2 className="font-semibold text-foreground">Check device health</h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Select a vehicle to inspect its latest GPS connection, location and
            communication delay.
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
              Checking GPS device health...
            </p>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Health                                                             */}
      {/* ------------------------------------------------------------------ */}

      {health && !loading && (
        <HealthContent
          health={health}
          selectedDevice={selectedDevice}
          onRefresh={loadHealth}
        />
      )}
    </div>
  );
}

/* ========================================================================== */
/* Health Content                                                             */
/* ========================================================================== */

function HealthContent({
  health,
  selectedDevice,
  onRefresh,
}: {
  health: DeviceHealthData;

  selectedDevice: ApiDevice | null;

  onRefresh: () => void;
}) {
  const location = health.last_location;

  const delayStatus = getDelayStatus(health.delay_seconds);

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* Device Header                                                      */}
      {/* ------------------------------------------------------------------ */}

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <div
            className={[
              "flex size-11 items-center justify-center rounded-xl",
              health.online
                ? "bg-success/10 text-success"
                : "bg-destructive/10 text-destructive",
            ].join(" ")}
          >
            <Smartphone className="size-5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-foreground">
                {selectedDevice?.registration_number || health.device_id}
              </p>

              <span
                className={[
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  health.online
                    ? "bg-success/10 text-success"
                    : "bg-destructive/10 text-destructive",
                ].join(" ")}
              >
                <span
                  className={[
                    "size-1.5 rounded-full",
                    health.online ? "bg-success" : "bg-destructive",
                  ].join(" ")}
                />

                {health.online ? "Online" : "Offline"}
              </span>
            </div>

            <p className="text-xs text-muted-foreground">
              {selectedDevice?.vehicle_model || "GPS Tracker"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-foreground/80 transition hover:bg-muted/50"
        >
          <RefreshCw className="size-3.5" />
          Refresh
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Main Status                                                        */}
      {/* ------------------------------------------------------------------ */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HealthCard
          title="Connection"
          value={health.online ? "Online" : "Offline"}
          description={
            health.online ? "Device is communicating" : "No recent GPS update"
          }
          icon={health.online ? Signal : SignalLow}
          iconClassName={
            health.online
              ? "bg-success/10 text-success"
              : "bg-destructive/10 text-destructive"
          }
        />

        <HealthCard
          title="GPS Delay"
          value={formatDelay(health.delay_seconds)}
          description={delayStatus.label}
          icon={Clock3}
          iconClassName={delayStatus.className}
        />

        <HealthCard
          title="Current Speed"
          value={`${location?.speed ?? 0} km/h`}
          description="Latest GPS reading"
          icon={Gauge}
          iconClassName="bg-blue-500/10 text-blue-500"
        />

        <HealthCard
          title="ACC / Ignition"
          value={location?.acc === "ON" ? "ON" : "OFF"}
          description={
            location?.acc === "ON"
              ? "Vehicle ignition active"
              : "Vehicle ignition inactive"
          }
          icon={Zap}
          iconClassName={
            location?.acc === "ON"
              ? "bg-warning/10 text-warning"
              : "bg-muted text-muted-foreground"
          }
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Details                                                            */}
      {/* ------------------------------------------------------------------ */}

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        {/* Latest Location */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="font-semibold text-foreground">
              Latest GPS location
            </h2>

            <p className="mt-1 text-xs text-muted-foreground">
              Most recent location received from the tracker.
            </p>
          </div>

          {location ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl bg-muted/50 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <MapPin className="size-5" />
                  </div>

                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Coordinates
                    </p>

                    <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                      {formatCoordinate(location.lat)}
                      <span className="mx-1 text-muted-foreground/60">,</span>
                      {formatCoordinate(location.lng)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <DetailRow
                  label="Device time"
                  value={formatDateTime(location.devicetime)}
                />

                <DetailRow
                  label="Server time"
                  value={formatDateTime(location.servertime)}
                />

                <DetailRow
                  label="Speed"
                  value={`${location.speed ?? 0} km/h`}
                />

                <DetailRow label="ACC" value={location.acc || "OFF"} />
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
              <MapPin className="mx-auto size-7 text-muted-foreground/60" />

              <p className="mt-2 text-sm text-muted-foreground">
                No location data available.
              </p>
            </div>
          )}
        </div>

        {/* Health Details */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="font-semibold text-foreground">
              Communication health
            </h2>

            <p className="mt-1 text-xs text-muted-foreground">
              GPS communication and freshness diagnostics.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            <HealthStatusRow
              label="GPS connection"
              status={health.online ? "Operational" : "Offline"}
              ok={health.online}
            />

            <HealthStatusRow
              label="Latest location"
              status={location ? "Available" : "Unavailable"}
              ok={location !== null}
            />

            <HealthStatusRow
              label="Location freshness"
              status={delayStatus.label}
              ok={health.delay_seconds !== null && health.delay_seconds <= 120}
            />

            <HealthStatusRow
              label="Device time"
              status={location?.devicetime ? "Available" : "Unavailable"}
              ok={Boolean(location?.devicetime)}
            />

            <HealthStatusRow
              label="Server time"
              status={location?.servertime ? "Available" : "Unavailable"}
              ok={Boolean(location?.servertime)}
            />
          </div>

          {/* Status Message */}
          <div
            className={[
              "mt-6 rounded-xl border p-4",
              health.online
                ? "border-success/25 bg-success/10"
                : "border-destructive/25 bg-destructive/10",
            ].join(" ")}
          >
            <div className="flex gap-3">
              {health.online ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
              ) : (
                <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
              )}

              <div>
                <p
                  className={[
                    "text-sm font-semibold",
                    health.online ? "text-success" : "text-destructive",
                  ].join(" ")}
                >
                  {health.online
                    ? "Device is healthy"
                    : "Device requires attention"}
                </p>

                <p
                  className={[
                    "mt-1 text-xs",
                    health.online ? "text-success" : "text-destructive",
                  ].join(" ")}
                >
                  {health.online
                    ? `Last GPS update was ${formatDelay(
                        health.delay_seconds,
                      )} ago.`
                    : `Last GPS update was ${formatDelay(
                        health.delay_seconds,
                      )} ago. Check the tracker, SIM connection or vehicle power.`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ========================================================================== */
/* Health Card                                                                */
/* ========================================================================== */

function HealthCard({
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
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>

          <p className="mt-2 truncate text-xl font-bold text-foreground">
            {value}
          </p>

          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            {description}
          </p>
        </div>

        <div
          className={[
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            iconClassName,
          ].join(" ")}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Detail Row                                                                 */
/* ========================================================================== */

function DetailRow({
  label,
  value,
}: {
  label: string;

  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/50 px-4 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>

      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

/* ========================================================================== */
/* Health Status Row                                                          */
/* ========================================================================== */

function HealthStatusRow({
  label,
  status,
  ok,
}: {
  label: string;

  status: string;

  ok: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-3 last:border-0 last:pb-0">
      <div className="flex items-center gap-2">
        {ok ? (
          <CheckCircle2 className="size-4 text-success" />
        ) : (
          <XCircle className="size-4 text-destructive" />
        )}

        <span className="text-sm text-foreground/80">{label}</span>
      </div>

      <span
        className={[
          "text-xs font-semibold",
          ok ? "text-success" : "text-destructive",
        ].join(" ")}
      >
        {status}
      </span>
    </div>
  );
}
