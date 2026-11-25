"use client";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Activity,
  AlertTriangle,
  CarFront,
  Clock3,
  Gauge,
  Loader2,
  MapPin,
  Route,
  Zap,
} from "lucide-react";

import { getReportOverview, type ReportOverviewData } from "@/lib/reports-v2/api";

import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";

import { useAuthStore } from "@/lib/reports-v2/auth";

import ReportFilter from "@/components/reports/ReportFilter";
import { exportReportToExcel } from "@/lib/reports-v2/exportExcel";

/* ========================================================================== */
/* Helpers                                                                    */
/* ========================================================================== */

function formatDateTime(value: string) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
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
    hour12: true,
  }).format(new Date(value));
}

function formatDuration(seconds: number) {
  if (!seconds || seconds < 1) {
    return "0m";
  }

  const hours = Math.floor(seconds / 3600);

  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}

function getDateInputValue(date: Date) {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/* ========================================================================== */
/* Date / Timezone                                                            */
/* ========================================================================== */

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

/* ========================================================================== */
/* Component                                                                  */
/* ========================================================================== */

export default function ReportsOverview() {
  /* ====================================================================== */
  /* Auth                                                                   */
  /* ====================================================================== */

  const firebaseUser = useAuthStore((state) => state.firebaseUser);

  const authLoading = useAuthStore((state) => state.loading);

  /* ====================================================================== */
  /* Vehicles                                                               */
  /* ====================================================================== */

  const [devices, setDevices] = useState<ApiDevice[]>([]);

  const [devicesLoading, setDevicesLoading] = useState(true);

  const [deviceSearch, setDeviceSearch] = useState("");

  const [searchLoading, setSearchLoading] = useState(false);

  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  useInitialVehicle(setSelectedDeviceId);

  /* ====================================================================== */
  /* Dates                                                                  */
  /* ====================================================================== */

  const today = useMemo(() => getDateInputValue(new Date()), []);

  const [fromDate, setFromDate] = useState(today);
  const [fromTime, setFromTime] = useState("00:00");

  const [toDate, setToDate] = useState(today);
  const [toTime, setToTime] = useState("23:59");

  /* ====================================================================== */
  /* Report                                                                 */
  /* ====================================================================== */

  const [report, setReport] = useState<ReportOverviewData | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [downloadLoading, setDownloadLoading] = useState(false);

  /* ====================================================================== */
  /* Load Vehicles                                                          */
  /* ====================================================================== */

  const loadDevices = useCallback(
    async (search = "") => {
      if (authLoading || !firebaseUser) {
        return;
      }

      try {
        if (search.trim()) {
          setSearchLoading(true);
        } else {
          setDevicesLoading(true);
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

          if (selectedDeviceId) {
            const selected = current.find(
              (device) => device.id === selectedDeviceId,
            );

            if (selected && !map.has(selected._id)) {
              map.set(selected._id, selected);
            }
          }

          return Array.from(map.values());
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

  /* ====================================================================== */
  /* Initial Load                                                           */
  /* ====================================================================== */

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

    loadDevices("");
  }, [authLoading, firebaseUser, loadDevices]);

  /* ====================================================================== */
  /* Backend Vehicle Search                                                 */
  /* ====================================================================== */

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

    if (!deviceSearch.trim()) {
      return;
    }

    const timer = window.setTimeout(() => {
      loadDevices(deviceSearch.trim());
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [deviceSearch, authLoading, firebaseUser, loadDevices]);

  /* ====================================================================== */
  /* Selected Device                                                        */
  /* ====================================================================== */

  const selectedDevice = useMemo(() => {
    return devices.find((device) => device.id === selectedDeviceId) ?? null;
  }, [devices, selectedDeviceId]);

  /* ====================================================================== */
  /* Generate Report                                                        */
  /* ====================================================================== */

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

    const fromUTC = localDateTimeToUTC(fromDate, fromTime);

    const toUTC = localDateTimeToUTC(toDate, toTime);

    if (!fromUTC || !toUTC) {
      setError("Failed to convert date/time.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await getReportOverview({
        device_id: selectedDeviceId,
        from: fromUTC,
        to: toUTC,
      });

      setReport(response.data);
    } catch (error) {
      console.error("Failed to generate report:", error);

      setError(
        error instanceof Error ? error.message : "Failed to generate report.",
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
      type: "overview",
      data: report,
      vehicleName: selectedDevice?.code,
      registrationNumber: selectedDevice?.registration_number,
      device: selectedDevice,
      filename: `overview-report-${selectedDeviceId}.xlsx`,
    });
  }

  /* ====================================================================== */
  /* Select Vehicle                                                         */
  /* ====================================================================== */

  function handleDeviceChange(deviceId: string) {
    setSelectedDeviceId(deviceId);

    setReport(null);

    setError("");
  }

  /* ====================================================================== */
  /* Refresh                                                                */
  /* ====================================================================== */

  function handleRefresh() {
    loadDevices(deviceSearch.trim());
  }

  /* ====================================================================== */
  /* Auth Loading                                                           */
  /* ====================================================================== */

  if (authLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  /* ====================================================================== */
  /* Authentication                                                         */
  /* ====================================================================== */

  if (!firebaseUser) {
    return (
      <div className="rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive">
        Authentication required
      </div>
    );
  }

  /* ====================================================================== */
  /* Render                                                                 */
  /* ====================================================================== */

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

      <div>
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
          <Activity className="size-3 sm:size-3.5" />
          Fleet Reports
        </div>

        <div
          className="
            flex
            flex-col
            gap-1.5

            md:flex-row
            md:items-end
            md:justify-between
            md:gap-3
          "
        >
          <div className="min-w-0">
            <h1
              className="
                text-2xl
                font-bold
                tracking-tight
                text-foreground

                sm:text-3xl
              "
            >
              Reports Overview
            </h1>

            <p
              className="
                mt-1
                text-xs
                leading-5
                text-muted-foreground

                sm:text-sm
              "
            >
              Analyze vehicle movement, trips, stops and fleet activity.
            </p>
          </div>

          {report && (
            <div
              className="
                shrink-0
                text-[10px]
                text-muted-foreground

                sm:text-xs
              "
            >
              Report generated {formatDateTime(new Date().toISOString())}
            </div>
          )}
        </div>
      </div>

      {/* ================================================================== */}
      {/* Filters                                                            */}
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
            py-2.5
            text-xs
            text-destructive

            sm:px-4
            sm:py-3
            sm:text-sm
          "
        >
          {error}
        </div>
      )}

      {/* ================================================================== */}
      {/* Empty                                                               */}
      {/* ================================================================== */}

      {!report && !loading && (
        <div
          className="
            flex
            min-h-64
            flex-col
            items-center
            justify-center
            rounded-2xl
            border
            border-dashed
            border-border
            bg-card
            px-5
            text-center

            sm:min-h-80
            sm:px-6
          "
        >
          <div
            className="
              mb-3
              flex
              size-12
              items-center
              justify-center
              rounded-full
              bg-primary/10
              text-primary

              sm:mb-4
              sm:size-14
            "
          >
            <BarChartIcon />
          </div>

          <h2
            className="
              text-sm
              font-semibold
              text-foreground

              sm:text-base
            "
          >
            Generate a vehicle report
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
            Select a vehicle and date range to view trips, distance, stops,
            overspeed events and utilization.
          </p>
        </div>
      )}

      {/* ================================================================== */}
      {/* Loading                                                             */}
      {/* ================================================================== */}

      {loading && (
        <div
          className="
            flex
            min-h-64
            items-center
            justify-center
            rounded-2xl
            border
            border-border
            bg-card

            sm:min-h-80
          "
        >
          <div className="flex flex-col items-center gap-2.5">
            <Loader2 className="size-6 animate-spin text-primary" />

            <p className="text-xs text-muted-foreground sm:text-sm">
              Generating vehicle report...
            </p>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* Report                                                              */}
      {/* ================================================================== */}

      {report && !loading && (
        <>
          {/* ================================================================= */}
          {/* Vehicle Report Header                                             */}
          {/* ================================================================= */}

          <div
            className="
              rounded-xl
              border
              border-border
              bg-card
              px-3
              py-3
              shadow-sm

              sm:px-5
              sm:py-4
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

                  sm:size-10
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

                  {" • "}

                  {formatDateTime(report.from)}

                  {" — "}

                  {formatDateTime(report.to)}
                </p>
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* Summary Stats                                                     */}
          {/* ================================================================= */}

          <div
            className="
              grid
              grid-cols-2
              gap-2.5

              sm:gap-4
              xl:grid-cols-4
            "
          >
            <ReportStatCard
              title="Distance"
              value={`${report.summary.distance_km.toFixed(2)} km`}
              description="GPS calculated distance"
              icon={Route}
              iconClassName="bg-primary/10 text-primary"
            />

            <ReportStatCard
              title="Driving Time"
              value={formatDuration(report.utilization.moving_seconds)}
              description={`${report.utilization.percentages.moving.toFixed(
                1,
              )}% of selected period`}
              icon={Clock3}
              iconClassName="bg-blue-500/10 text-blue-500"
            />

            <ReportStatCard
              title="Trips"
              value={String(report.trips.length)}
              description={`${report.summary.stops} stops detected`}
              icon={CarFront}
              iconClassName="bg-success/10 text-success"
            />

            <ReportStatCard
              title="Max Speed"
              value={`${report.summary.max_speed.toFixed(0)} km/h`}
              description={`Average ${report.summary.average_speed.toFixed(
                0,
              )} km/h`}
              icon={Gauge}
              iconClassName="bg-violet-500/10 text-violet-500"
            />
          </div>

          {/* ================================================================= */}
          {/* Secondary Stats                                                   */}
          {/* ================================================================= */}

          <div
            className="
              grid
              grid-cols-2
              gap-2.5

              sm:gap-4
              xl:grid-cols-4
            "
          >
            <MiniStat
              title="ACC Events"
              value={report.summary.acc_events}
              icon={Zap}
            />

            <MiniStat
              title="Overspeed Events"
              value={report.summary.overspeed_events}
              icon={AlertTriangle}
            />

            <MiniStat
              title="Idle Time"
              value={formatDuration(report.utilization.idle_seconds)}
              icon={Clock3}
            />

            <MiniStat
              title="Parking Time"
              value={formatDuration(report.utilization.parking_seconds)}
              icon={MapPin}
            />
          </div>

          {/* ================================================================= */}
          {/* Utilization                                                       */}
          {/* ================================================================= */}

          <UtilizationCard utilization={report.utilization} />

          {/* ================================================================= */}
          {/* Trips + Stops                                                     */}
          {/* ================================================================= */}

          <div
            className="
              grid
              gap-4

              lg:grid-cols-2
              lg:gap-6
            "
          >
            <TripsCard trips={report.trips} />

            <StopsCard stops={report.stops} />
          </div>

          {/* ================================================================= */}
          {/* Overspeed                                                         */}
          {/* ================================================================= */}

          <OverspeedCard events={report.overspeed} />
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Report Stat Card                                                           */
/* ========================================================================== */

function ReportStatCard({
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
              text-[10px]
              font-medium
              text-muted-foreground

              sm:text-xs
            "
          >
            {title}
          </p>

          <p
            className="
              mt-1.5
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
              line-clamp-2
              text-[9px]
              leading-4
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

/* ========================================================================== */
/* Mini Stat                                                                  */
/* ========================================================================== */

function MiniStat({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: number | string;
  icon: React.ComponentType<{
    className?: string;
  }>;
}) {
  return (
    <div
      className="
        flex
        min-w-0
        items-center
        gap-2.5
        rounded-xl
        border
        border-border/80
        bg-card
        px-3
        py-2.5
        shadow-sm

        sm:gap-3
        sm:px-4
        sm:py-3
      "
    >
      <div
        className="
          flex
          size-8
          shrink-0
          items-center
          justify-center
          rounded-lg
          bg-muted/50
          text-muted-foreground

          sm:size-9
        "
      >
        <Icon className="size-3.5 sm:size-4" />
      </div>

      <div className="min-w-0">
        <p
          className="
            truncate
            text-[9px]
            text-muted-foreground

            sm:text-[11px]
          "
        >
          {title}
        </p>

        <p
          className="
            mt-0.5
            truncate
            text-xs
            font-bold
            text-foreground

            sm:text-sm
          "
        >
          {value}
        </p>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Utilization                                                                */
/* ========================================================================== */

function UtilizationCard({
  utilization,
}: {
  utilization: ReportOverviewData["utilization"];
}) {
  const items = [
    {
      label: "Moving",
      value: utilization.percentages.moving,
      duration: utilization.moving_seconds,
      className: "bg-primary",
    },
    {
      label: "Idle",
      value: utilization.percentages.idle,
      duration: utilization.idle_seconds,
      className: "bg-blue-500",
    },
    {
      label: "Parking",
      value: utilization.percentages.parking,
      duration: utilization.parking_seconds,
      className: "bg-muted-foreground/40",
    },
    {
      label: "Offline",
      value: utilization.percentages.offline,
      duration: utilization.offline_seconds,
      className: "bg-muted",
    },
  ];

  return (
    <div
      className="
        rounded-xl
        border
        border-border/80
        bg-card
        p-3
        shadow-sm

        sm:p-5
      "
    >
      <div>
        <h2
          className="
            text-sm
            font-semibold
            text-foreground

            sm:text-base
          "
        >
          Vehicle utilization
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
          Distribution during the selected reporting period.
        </p>
      </div>

      {/* Progress */}
      <div className="mt-4 sm:mt-6">
        <div
          className="
            flex
            h-2
            overflow-hidden
            rounded-full
            bg-muted

            sm:h-3
          "
        >
          {items.map((item) => (
            <div
              key={item.label}
              style={{
                width: `${item.value}%`,
              }}
              className={["h-full transition-all", item.className].join(" ")}
            />
          ))}
        </div>
      </div>

      {/* Legend */}
      <div
        className="
          mt-4
          grid
          grid-cols-2
          gap-x-4
          gap-y-3

          sm:mt-5
          sm:gap-4
          lg:grid-cols-4
        "
      >
        {items.map((item) => (
          <div key={item.label} className="flex min-w-0 items-center gap-2">
            <span
              className={["size-2 shrink-0 rounded-full", item.className].join(
                " ",
              )}
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="
                    truncate
                    text-[10px]
                    font-medium
                    text-foreground/80

                    sm:text-xs
                  "
                >
                  {item.label}
                </span>

                <span
                  className="
                    shrink-0
                    text-[10px]
                    font-semibold
                    text-foreground

                    sm:text-xs
                  "
                >
                  {item.value.toFixed(1)}%
                </span>
              </div>

              <p
                className="
                  mt-0.5
                  text-[9px]
                  text-muted-foreground

                  sm:text-[11px]
                "
              >
                {formatDuration(item.duration)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Trips Card                                                                 */
/* ========================================================================== */

function TripsCard({ trips }: { trips: ReportOverviewData["trips"] }) {
  return (
    <div
      className="
        overflow-hidden
        rounded-xl
        border
        border-border/80
        bg-card
        shadow-sm
      "
    >
      <div
        className="
          border-b
          border-border
          px-3
          py-3

          sm:px-5
          sm:py-4
        "
      >
        <h2
          className="
            text-sm
            font-semibold
            text-foreground

            sm:text-base
          "
        >
          Recent trips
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
          Detected journeys during the selected period.
        </p>
      </div>

      {trips.length === 0 ? (
        <EmptyTable text="No trips detected." />
      ) : (
        <>
          {/* ================================================================ */}
          {/* Desktop Table                                                     */}
          {/* ================================================================ */}

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Trip
                  </th>

                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Duration
                  </th>

                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Distance
                  </th>

                  <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Max Speed
                  </th>
                </tr>
              </thead>

              <tbody>
                {trips.slice(0, 10).map((trip, index) => (
                  <tr
                    key={`${trip.start_time}-${index}`}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-3">
                      <p className="text-sm font-medium text-foreground">
                        Trip #{index + 1}
                      </p>

                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {formatTime(trip.start_time)}
                        {" → "}
                        {formatTime(trip.end_time)}
                      </p>
                    </td>

                    <td className="px-5 py-3 text-sm text-foreground/80">
                      {formatDuration(trip.duration_seconds)}
                    </td>

                    <td className="px-5 py-3 text-sm font-medium text-foreground">
                      {trip.distance_km.toFixed(2)} km
                    </td>

                    <td className="px-5 py-3 text-right text-sm font-semibold text-foreground">
                      {trip.max_speed.toFixed(0)} km/h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ================================================================ */}
          {/* Mobile Cards                                                      */}
          {/* ================================================================ */}

          <div className="divide-y divide-border sm:hidden">
            {trips.slice(0, 10).map((trip, index) => (
              <div key={`${trip.start_time}-${index}`} className="px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">
                      Trip #{index + 1}
                    </p>

                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {formatTime(trip.start_time)}
                      {" → "}
                      {formatTime(trip.end_time)}
                    </p>
                  </div>

                  <div className="shrink-0 rounded-full bg-primary/10 px-2 py-1">
                    <span className="text-[9px] font-semibold text-primary">
                      {trip.max_speed.toFixed(0)} km/h
                    </span>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <MobileMetric
                    label="Duration"
                    value={formatDuration(trip.duration_seconds)}
                  />

                  <MobileMetric
                    label="Distance"
                    value={`${trip.distance_km.toFixed(2)} km`}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Stops Card                                                                 */
/* ========================================================================== */

function StopsCard({ stops }: { stops: ReportOverviewData["stops"] }) {
  return (
    <div
      className="
        overflow-hidden
        rounded-xl
        border
        border-border/80
        bg-card
        shadow-sm
      "
    >
      <div
        className="
          border-b
          border-border
          px-3
          py-3

          sm:px-5
          sm:py-4
        "
      >
        <h2
          className="
            text-sm
            font-semibold
            text-foreground

            sm:text-base
          "
        >
          Stops & parking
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
          Vehicle stationary periods.
        </p>
      </div>

      {stops.length === 0 ? (
        <EmptyTable text="No stops detected." />
      ) : (
        <>
          {/* ================================================================ */}
          {/* Desktop Table                                                     */}
          {/* ================================================================ */}

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Type
                  </th>

                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Time
                  </th>

                  <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Duration
                  </th>
                </tr>
              </thead>

              <tbody>
                {stops.slice(0, 10).map((stop, index) => (
                  <tr
                    key={`${stop.start_time}-${index}`}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-3">
                      <span
                        className={[
                          "inline-flex rounded-full px-2 py-1 text-[10px] font-semibold",
                          stop.type === "idle"
                            ? "bg-blue-500/10 text-blue-500"
                            : "bg-muted text-foreground/80",
                        ].join(" ")}
                      >
                        {stop.type === "idle" ? "Idle" : "Parking"}
                      </span>
                    </td>

                    <td className="px-5 py-3">
                      <p className="text-sm text-foreground/80">
                        {formatTime(stop.start_time)}
                        {" → "}
                        {formatTime(stop.end_time)}
                      </p>
                    </td>

                    <td className="px-5 py-3 text-right text-sm font-semibold text-foreground">
                      {formatDuration(stop.duration_seconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ================================================================ */}
          {/* Mobile Cards                                                      */}
          {/* ================================================================ */}

          <div className="divide-y divide-border sm:hidden">
            {stops.slice(0, 10).map((stop, index) => (
              <div key={`${stop.start_time}-${index}`} className="px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={[
                      "inline-flex rounded-full px-2 py-1 text-[9px] font-semibold",
                      stop.type === "idle"
                        ? "bg-blue-500/10 text-blue-500"
                        : "bg-muted text-foreground/80",
                    ].join(" ")}
                  >
                    {stop.type === "idle" ? "Idle" : "Parking"}
                  </span>

                  <span className="text-xs font-semibold text-foreground">
                    {formatDuration(stop.duration_seconds)}
                  </span>
                </div>

                <p className="mt-2 text-[10px] text-muted-foreground">
                  {formatTime(stop.start_time)}
                  {" → "}
                  {formatTime(stop.end_time)}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Overspeed Card                                                             */
/* ========================================================================== */

function OverspeedCard({
  events,
}: {
  events: ReportOverviewData["overspeed"];
}) {
  return (
    <div
      className="
        overflow-hidden
        rounded-xl
        border
        border-border/80
        bg-card
        shadow-sm
      "
    >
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
          <h2
            className="
              text-sm
              font-semibold
              text-foreground

              sm:text-base
            "
          >
            Overspeed events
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
            Speed violations detected during the selected period.
          </p>
        </div>

        {events.length > 0 && (
          <span
            className="
              inline-flex
              w-fit
              rounded-full
              bg-destructive/10
              px-2
              py-1
              text-[9px]
              font-semibold
              text-destructive

              sm:px-2.5
              sm:text-xs
            "
          >
            {events.length} event
            {events.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {events.length === 0 ? (
        <div className="flex items-center gap-3 px-3 py-6 sm:px-5 sm:py-8">
          <div
            className="
              flex
              size-8
              shrink-0
              items-center
              justify-center
              rounded-lg
              bg-success/10
              text-success

              sm:size-9
            "
          >
            <Activity className="size-3.5 sm:size-4" />
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground sm:text-sm">
              No overspeed events
            </p>

            <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground sm:text-xs">
              The vehicle stayed within the configured speed limit.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* ================================================================ */}
          {/* Desktop Table                                                     */}
          {/* ================================================================ */}

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Time
                  </th>

                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Limit
                  </th>

                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Maximum
                  </th>

                  <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Duration
                  </th>
                </tr>
              </thead>

              <tbody>
                {events.slice(0, 10).map((event, index) => (
                  <tr
                    key={`${event.start_time}-${index}`}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-3 text-sm text-foreground/80">
                      {formatTime(event.start_time)}
                      {" → "}
                      {formatTime(event.end_time)}
                    </td>

                    <td className="px-5 py-3 text-sm text-muted-foreground">
                      {event.speed_limit} km/h
                    </td>

                    <td className="px-5 py-3 text-sm font-bold text-destructive">
                      {event.max_speed.toFixed(0)} km/h
                    </td>

                    <td className="px-5 py-3 text-right text-sm font-medium text-foreground/80">
                      {formatDuration(event.duration_seconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ================================================================ */}
          {/* Mobile Cards                                                      */}
          {/* ================================================================ */}

          <div className="divide-y divide-border sm:hidden">
            {events.slice(0, 10).map((event, index) => (
              <div key={`${event.start_time}-${index}`} className="px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-muted-foreground">
                    {formatTime(event.start_time)}
                    {" → "}
                    {formatTime(event.end_time)}
                  </p>

                  <span className="rounded-full bg-destructive/10 px-2 py-1 text-[9px] font-semibold text-destructive">
                    Overspeed
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-2">
                  <MobileMetric
                    label="Limit"
                    value={`${event.speed_limit} km/h`}
                  />

                  <MobileMetric
                    label="Maximum"
                    value={`${event.max_speed.toFixed(0)} km/h`}
                    danger
                  />

                  <MobileMetric
                    label="Duration"
                    value={formatDuration(event.duration_seconds)}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ========================================================================== */
/* Mobile Metric                                                              */
/* ========================================================================== */

function MobileMetric({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div
      className="
        min-w-0
        rounded-lg
        bg-muted/50
        px-2
        py-2
      "
    >
      <p
        className="
          truncate
          text-[8px]
          font-medium
          uppercase
          tracking-wide
          text-muted-foreground
        "
      >
        {label}
      </p>

      <p
        className={[
          "mt-0.5 truncate text-[10px] font-semibold",
          danger ? "text-destructive" : "text-foreground/80",
        ].join(" ")}
      >
        {value}
      </p>
    </div>
  );
}

/* ========================================================================== */
/* Empty                                                                      */
/* ========================================================================== */

function EmptyTable({ text }: { text: string }) {
  return (
    <div
      className="
        flex
        min-h-28
        items-center
        justify-center
        px-4

        sm:min-h-36
        sm:px-5
      "
    >
      <p className="text-xs text-muted-foreground sm:text-sm">{text}</p>
    </div>
  );
}

/* ========================================================================== */
/* Empty Icon                                                                 */
/* ========================================================================== */

function BarChartIcon() {
  return (
    <div className="flex items-end gap-1">
      <span className="h-3 w-1.5 rounded-sm bg-primary/70" />

      <span className="h-5 w-1.5 rounded-sm bg-primary/70" />

      <span className="h-7 w-1.5 rounded-sm bg-primary" />

      <span className="h-4 w-1.5 rounded-sm bg-primary/70" />
    </div>
  );
}
