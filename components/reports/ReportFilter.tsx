"use client";

import {
  Activity,
  CarFront,
  Download,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

interface ReportFilterDevice {
  id: string;
  _id?: string;
  registration_number?: string | null;
  code?: string | null;
  vehicle_model?: string | null;
}

interface ReportFilterProps {
  /* ====================================================================== */
  /* Vehicle                                                                */
  /* ====================================================================== */

  devices: ReportFilterDevice[];

  selectedDeviceId: string;

  onDeviceChange: (deviceId: string) => void;

  devicesLoading?: boolean;

  /* ====================================================================== */
  /* Date / Time                                                            */
  /* ====================================================================== */

  fromDate: string;
  fromTime: string;

  toDate: string;
  toTime: string;

  onFromDateChange: (value: string) => void;
  onFromTimeChange: (value: string) => void;

  onToDateChange: (value: string) => void;
  onToTimeChange: (value: string) => void;

  /* ====================================================================== */
  /* Report                                                                 */
  /* ====================================================================== */

  onGenerate: () => void;

  loading?: boolean;

  /* ====================================================================== */
  /* Search                                                                 */
  /* ====================================================================== */

  deviceSearch?: string;

  onDeviceSearchChange?: (value: string) => void;

  searchLoading?: boolean;

  onRefresh?: () => void;

  showSearch?: boolean;

  /* ====================================================================== */
  /* Customization                                                          */
  /* ====================================================================== */

  generateLabel?: string;

  /* ====================================================================== */
  /* Download                                                               */
  /* ====================================================================== */

  onDownload?: () => void;

  downloadLoading?: boolean;

  downloadDisabled?: boolean;

  downloadLabel?: string;
}

export default function ReportFilter({
  /* Vehicle */
  devices,
  selectedDeviceId,
  onDeviceChange,
  devicesLoading = false,

  /* Date / Time */
  fromDate,
  fromTime,
  toDate,
  toTime,
  onFromDateChange,
  onFromTimeChange,
  onToDateChange,
  onToTimeChange,

  /* Report */
  onGenerate,
  loading = false,

  /* Search */
  deviceSearch = "",
  onDeviceSearchChange,
  searchLoading = false,
  onRefresh,
  showSearch = true,

  /* Customization */
  generateLabel = "Generate Report",

  /* Download */
  onDownload,
  downloadLoading = false,
  downloadDisabled = false,
  downloadLabel = "Download",
}: ReportFilterProps) {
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
                pr-3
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
              <option value="">Select vehicle</option>

              {devices.map((device) => (
                <option key={device._id || device.id} value={device.id}>
                  {device.registration_number || device.id}
                  {device.vehicle_model ? ` — ${device.vehicle_model}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ================================================================= */}
        {/* Start                                                              */}
        {/* ================================================================= */}

        <div>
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
            Start
          </label>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={fromDate}
              max={toDate}
              onChange={(event) => onFromDateChange(event.target.value)}
              className="
                h-10
                w-full
                rounded-lg
                border
                border-border
                bg-card
                px-3
                text-sm
                text-foreground
                outline-none
                transition

                focus:border-primary/50
                focus:ring-2
                focus:ring-primary/25
              "
            />

            <input
              type="time"
              value={fromTime}
              onChange={(event) => onFromTimeChange(event.target.value)}
              className="
                h-10
                w-full
                rounded-lg
                border
                border-border
                bg-card
                px-3
                text-sm
                text-foreground
                outline-none
                transition

                focus:border-primary/50
                focus:ring-2
                focus:ring-primary/25
              "
            />
          </div>
        </div>

        {/* ================================================================= */}
        {/* End                                                                */}
        {/* ================================================================= */}

        <div>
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
            End
          </label>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={toDate}
              min={fromDate}
              onChange={(event) => onToDateChange(event.target.value)}
              className="
                h-10
                w-full
                rounded-lg
                border
                border-border
                bg-card
                px-3
                text-sm
                text-foreground
                outline-none
                transition

                focus:border-primary/50
                focus:ring-2
                focus:ring-primary/25
              "
            />

            <input
              type="time"
              value={toTime}
              onChange={(event) => onToTimeChange(event.target.value)}
              className="
                h-10
                w-full
                rounded-lg
                border
                border-border
                bg-card
                px-3
                text-sm
                text-foreground
                outline-none
                transition

                focus:border-primary/50
                focus:ring-2
                focus:ring-primary/25
              "
            />
          </div>
        </div>

        {/* ================================================================= */}
        {/* Generate                                                           */}
        {/* ================================================================= */}

        <div className="flex w-full gap-2 lg:w-auto">
          {/* ================================================================ */}
          {/* Generate Report                                                  */}
          {/* ================================================================ */}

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

          {/* ================================================================ */}
          {/* Download                                                         */}
          {/* ================================================================ */}

          {onDownload && (
            <button
              type="button"
              disabled={
                downloadLoading ||
                downloadDisabled ||
                loading ||
                !selectedDeviceId
              }
              onClick={onDownload}
              className="
        inline-flex
        h-10
        flex-1
        items-center
        justify-center
        gap-2
        rounded-lg
        border
        border-border
        bg-card
        px-4
        text-sm
        font-semibold
        text-foreground/80
        shadow-sm
        transition

        hover:bg-muted/50
        hover:border-border

        disabled:cursor-not-allowed
        disabled:opacity-50

        lg:flex-none
      "
            >
              {downloadLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Preparing...</span>
                </>
              ) : (
                <>
                  <Download className="size-4" />
                  <span>{downloadLabel}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* ================================================================== */}
      {/* VEHICLE SEARCH                                                     */}
      {/* ================================================================== */}

      {canSearch && (
        <div className="mt-4">
          {/* ================================================================= */}
          {/* Search Row                                                        */}
          {/* ================================================================= */}

          <div
            className="
              flex
              w-full
              items-center
              gap-2
            "
          >
            {/* ================================================================= */}
            {/* Search Input                                                     */}
            {/* ================================================================= */}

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

              {/* ============================================================= */}
              {/* Loading / Clear                                                */}
              {/* ============================================================= */}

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

            {/* ================================================================= */}
            {/* Refresh                                                           */}
            {/* ================================================================= */}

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

            {/* ================================================================= */}
            {/* Desktop Clear                                                     */}
            {/* ================================================================= */}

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

          {/* ================================================================= */}
          {/* Search Status                                                      */}
          {/* ================================================================= */}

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
    </div>
  );
}
