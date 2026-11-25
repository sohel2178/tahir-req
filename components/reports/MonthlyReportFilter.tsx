"use client";

import {
  Activity,
  CalendarDays,
  CarFront,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

interface MonthlyReportFilterDevice {
  id: string;
  _id?: string;
  registration_number?: string | null;
  code?: string | null;
  vehicle_model?: string | null;
}

interface MonthlyReportFilterProps {
  /* ====================================================================== */
  /* Vehicle                                                                */
  /* ====================================================================== */

  devices: MonthlyReportFilterDevice[];

  selectedDeviceId: string;

  onDeviceChange: (deviceId: string) => void;

  devicesLoading?: boolean;

  /* ====================================================================== */
  /* Month / Year                                                           */
  /* ====================================================================== */

  selectedYear: number;

  selectedMonth: number;

  onYearChange: (year: number) => void;

  onMonthChange: (month: number) => void;

  /* ====================================================================== */
  /* Report                                                                 */
  /* ====================================================================== */

  onGenerate: () => void;

  loading?: boolean;

  generateLabel?: string;

  /* ====================================================================== */
  /* Search                                                                 */
  /* ====================================================================== */

  deviceSearch?: string;

  onDeviceSearchChange?: (value: string) => void;

  searchLoading?: boolean;

  showSearch?: boolean;

  /* ====================================================================== */
  /* Refresh                                                                */
  /* ====================================================================== */

  onRefresh?: () => void;
}

const MONTHS = [
  { value: 0, label: "January" },
  { value: 1, label: "February" },
  { value: 2, label: "March" },
  { value: 3, label: "April" },
  { value: 4, label: "May" },
  { value: 5, label: "June" },
  { value: 6, label: "July" },
  { value: 7, label: "August" },
  { value: 8, label: "September" },
  { value: 9, label: "October" },
  { value: 10, label: "November" },
  { value: 11, label: "December" },
];

function getVehicleOptionLabel(device: MonthlyReportFilterDevice) {
  const primary = device.registration_number || device.id;

  if (device.vehicle_model) {
    return `${primary} — ${device.vehicle_model}`;
  }

  if (device.registration_number && device.registration_number !== primary) {
    return `${primary} — ${device.registration_number}`;
  }

  return primary;
}

export default function MonthlyReportFilter({
  devices,
  selectedDeviceId,
  onDeviceChange,
  devicesLoading = false,

  selectedYear,
  selectedMonth,
  onYearChange,
  onMonthChange,

  onGenerate,
  loading = false,

  generateLabel = "Generate Report",

  deviceSearch = "",
  onDeviceSearchChange,
  searchLoading = false,
  showSearch = true,

  onRefresh,
}: MonthlyReportFilterProps) {
  const currentYear = new Date().getFullYear();

  const years = Array.from({ length: 6 }, (_, index) => currentYear - index);

  const canSearch = showSearch && Boolean(onDeviceSearchChange);

  const handleClearSearch = () => {
    onDeviceSearchChange?.("");
  };

  return (
    <div
      className="
        rounded-2xl
        border
        border-border
        bg-card
        p-3
        shadow-sm

        sm:p-5
      "
    >
      {/* ================================================================== */}
      {/* MAIN FILTERS                                                       */}
      {/* ================================================================== */}

      <div
        className="
          grid
          grid-cols-1
          gap-3

          lg:grid-cols-[1.5fr_1fr_1fr_auto]
          lg:items-end
          lg:gap-4
        "
      >
        {/* ================================================================= */}
        {/* Vehicle                                                            */}
        {/* ================================================================= */}

        <div className="min-w-0">
          <label
            className="
              mb-1.5
              block
              text-xs
              font-semibold
              uppercase
              tracking-wide
              text-muted-foreground
            "
          >
            Vehicle
          </label>

          <div className="relative">
            <CarFront
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                size-4
                -translate-y-1/2
                text-muted-foreground
              "
            />

            <select
              value={selectedDeviceId}
              onChange={(event) => onDeviceChange(event.target.value)}
              disabled={devicesLoading && devices.length === 0}
              className="
                h-10
                w-full
                appearance-none
                rounded-lg
                border
                border-border
                bg-card
                pl-9
                pr-8
                text-sm
                text-foreground
                outline-none
                transition

                focus:border-primary/50
                focus:ring-2
                focus:ring-primary/25

                disabled:bg-muted/50
                disabled:text-muted-foreground
              "
            >
              <option value="">
                {devicesLoading
                  ? "Loading vehicles..."
                  : devices.length === 0
                    ? "No vehicles found"
                    : "Select vehicle"}
              </option>

              {devices.map((device) => (
                <option key={device._id || device.id} value={device.id}>
                  {getVehicleOptionLabel(device)}
                </option>
              ))}
            </select>

            <span
              className="
                pointer-events-none
                absolute
                right-3
                top-1/2
                -translate-y-1/2
                text-xs
                text-muted-foreground
              "
            >
              ▾
            </span>
          </div>
        </div>

        {/* ================================================================= */}
        {/* Year                                                               */}
        {/* ================================================================= */}

        <div className="min-w-0">
          <label
            className="
              mb-1.5
              block
              text-xs
              font-semibold
              uppercase
              tracking-wide
              text-muted-foreground
            "
          >
            Year
          </label>

          <div className="relative">
            <CalendarDays
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                size-4
                -translate-y-1/2
                text-muted-foreground
              "
            />

            <select
              value={selectedYear}
              onChange={(event) => onYearChange(Number(event.target.value))}
              disabled={loading}
              className="
                h-10
                w-full
                appearance-none
                rounded-lg
                border
                border-border
                bg-card
                pl-9
                pr-8
                text-sm
                text-foreground
                outline-none
                transition

                focus:border-primary/50
                focus:ring-2
                focus:ring-primary/25

                disabled:bg-muted/50
                disabled:text-muted-foreground
              "
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>

            <span
              className="
                pointer-events-none
                absolute
                right-3
                top-1/2
                -translate-y-1/2
                text-xs
                text-muted-foreground
              "
            >
              ▾
            </span>
          </div>
        </div>

        {/* ================================================================= */}
        {/* Month                                                              */}
        {/* ================================================================= */}

        <div className="min-w-0">
          <label
            className="
              mb-1.5
              block
              text-xs
              font-semibold
              uppercase
              tracking-wide
              text-muted-foreground
            "
          >
            Month
          </label>

          <div className="relative">
            <CalendarDays
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                size-4
                -translate-y-1/2
                text-muted-foreground
              "
            />

            <select
              value={selectedMonth}
              onChange={(event) => onMonthChange(Number(event.target.value))}
              disabled={loading}
              className="
                h-10
                w-full
                appearance-none
                rounded-lg
                border
                border-border
                bg-card
                pl-9
                pr-8
                text-sm
                text-foreground
                outline-none
                transition

                focus:border-primary/50
                focus:ring-2
                focus:ring-primary/25

                disabled:bg-muted/50
                disabled:text-muted-foreground
              "
            >
              {MONTHS.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>

            <span
              className="
                pointer-events-none
                absolute
                right-3
                top-1/2
                -translate-y-1/2
                text-xs
                text-muted-foreground
              "
            >
              ▾
            </span>
          </div>
        </div>

        {/* ================================================================= */}
        {/* Actions                                                            */}
        {/* ================================================================= */}

        <div className="flex h-10 w-full gap-2 lg:w-auto">
          {/* Generate */}
          <button
            type="button"
            disabled={loading || devicesLoading || !selectedDeviceId}
            onClick={onGenerate}
            className="
              inline-flex
              h-10
              flex-1
              items-center
              justify-center
              gap-2
              rounded-lg
              bg-primary
              px-5
              text-sm
              font-semibold
              text-primary-foreground
              shadow-sm
              transition

              hover:bg-primary

              disabled:cursor-not-allowed
              disabled:opacity-50

              lg:flex-none
            "
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Activity className="size-4" />
                <span>{generateLabel}</span>
              </>
            )}
          </button>

          {/* Refresh */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={devicesLoading || searchLoading}
              className="
                inline-flex
                h-10
                w-10
                shrink-0
                items-center
                justify-center
                rounded-lg
                border
                border-border
                bg-card
                text-muted-foreground
                shadow-sm
                transition

                hover:border-border
                hover:bg-muted/50
                hover:text-foreground/80

                active:scale-95

                disabled:cursor-not-allowed
                disabled:opacity-50
              "
              title="Refresh vehicles"
            >
              <RefreshCw
                className={[
                  "size-4",
                  devicesLoading || searchLoading ? "animate-spin" : "",
                ].join(" ")}
              />
            </button>
          )}
        </div>
      </div>

      {/* ================================================================== */}
      {/* VEHICLE SEARCH                                                     */}
      {/* ================================================================== */}

      {canSearch && (
        <div className="mt-4">
          <div
            className="
              flex
              w-full
              items-center
              gap-2
            "
          >
            {/* Search input */}
            <div
              className="
                relative
                min-w-0
                flex-1

                sm:max-w-sm
              "
            >
              <Search
                className="
                  pointer-events-none
                  absolute
                  left-3
                  top-1/2
                  size-4
                  -translate-y-1/2
                  text-muted-foreground
                "
              />

              <input
                value={deviceSearch}
                onChange={(event) => onDeviceSearchChange?.(event.target.value)}
                placeholder="Search registration, IMEI or model..."
                className="
                  h-9
                  w-full
                  rounded-lg
                  border
                  border-border
                  bg-muted/50
                  pl-9
                  pr-9
                  text-xs
                  text-foreground/80
                  outline-none
                  transition

                  placeholder:text-muted-foreground

                  focus:border-primary/50
                  focus:bg-card
                  focus:ring-2
                  focus:ring-primary/25
                "
              />

              {/* Search loading */}
              {searchLoading ? (
                <Loader2
                  className="
                    pointer-events-none
                    absolute
                    right-3
                    top-1/2
                    size-3.5
                    -translate-y-1/2
                    animate-spin
                    text-primary
                  "
                />
              ) : deviceSearch ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="
                    absolute
                    right-1.5
                    top-1/2
                    flex
                    size-6
                    -translate-y-1/2
                    items-center
                    justify-center
                    rounded-md
                    text-muted-foreground
                    transition

                    hover:bg-muted
                    hover:text-foreground/80
                  "
                  title="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            {/* Refresh */}
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={devicesLoading || searchLoading}
                className="
                  inline-flex
                  size-9
                  shrink-0
                  items-center
                  justify-center
                  rounded-lg
                  border
                  border-border
                  bg-card
                  text-muted-foreground
                  shadow-sm
                  transition

                  hover:bg-muted/50
                  hover:text-foreground/80

                  active:scale-95

                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
                title="Refresh vehicles"
              >
                <RefreshCw
                  className={[
                    "size-4",
                    devicesLoading || searchLoading ? "animate-spin" : "",
                  ].join(" ")}
                />
              </button>
            )}

            {/* Desktop clear */}
            {deviceSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="
                  hidden
                  shrink-0
                  text-xs
                  font-medium
                  text-muted-foreground
                  transition

                  hover:text-foreground/80

                  sm:block
                "
              >
                Clear
              </button>
            )}
          </div>

          {deviceSearch && (
            <div
              className="
                mt-2
                flex
                items-center
                gap-1.5
                text-[10px]
                text-muted-foreground

                sm:text-[11px]
              "
            >
              <Search className="size-3 shrink-0" />

              <span>Searching all vehicles from the server</span>
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* FOOTER                                                             */}
      {/* ================================================================== */}

      <div
        className="
          mt-4
          flex
          flex-wrap
          items-center
          gap-x-4
          gap-y-1
          border-t
          border-border
          pt-3
          text-[11px]
          text-muted-foreground
        "
      >
        <span>Report period:</span>

        <span className="font-medium text-foreground/80">
          {MONTHS.find((month) => month.value === selectedMonth)?.label}{" "}
          {selectedYear}
        </span>

        <span className="text-muted-foreground/60">•</span>

        <span>{devices.length} vehicles loaded</span>
      </div>
    </div>
  );
}
