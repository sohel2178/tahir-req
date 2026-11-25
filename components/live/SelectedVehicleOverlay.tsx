"use client";

import { useEffect, useRef, useState } from "react";

import { ChevronUp, Eye, Loader2, Power } from "lucide-react";

import { AnimatePresence, motion } from "framer-motion";

import type { ApiDevice } from "./types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { reverseGeocode } from "@/lib/reverseGeocode";

import LiveStatusBadge, { getVehicleStatus } from "./LiveStatusBadge";
import { useLiveHeading, useLiveSpeed } from "./liveSpeed";
import { ADDRESS_LOADING, renderVehicleInfoHtml } from "./vehicleInfoHtml";
import { useIsMobileViewport } from "./viewport";
import { ADDRESS_REFRESH_DISTANCE_M, distanceMeters, type LatLng } from "./geo";

interface SelectedVehicleOverlayProps {
  device: ApiDevice;

  onPowerCommand: (
    device: ApiDevice,
    power: "RELAY,1#" | "RELAY,0#",
  ) => void | Promise<void>;

  powerLoading?: boolean;

  /*
   * Mobile sheet: details expanded or collapsed.
   */
  expanded?: boolean;

  onExpandedChange?: (expanded: boolean) => void;

  /*
   * Admin pages also show the SIM number.
   */
  showSimNumber?: boolean;

  /*
   * false for vehicles shared with the viewer (view-only):
   * hides the power Cut/Restore control.
   */
  canControl?: boolean;
}

export default function SelectedVehicleOverlay({
  device,
  onPowerCommand,
  powerLoading = false,
  expanded = false,
  onExpandedChange,
  showSimNumber = false,
  canControl = true,
}: SelectedVehicleOverlayProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const speed = getSpeed(device.geo?.speed);

  /*
   * Firebase live mileage.
   */
  const mileage = getMileage(device.geo?.milage);

  /*
   * Power state is controlled ONLY by fuel_line.
   */
  const fuelLineOn =
    String(device.geo?.fuel_line ?? "OFF").toUpperCase() === "ON";

  /*
   * Animated speed published by the map marker (liveSpeed.ts).
   * The info window shows the same value, so both always match.
   * Falls back to the raw packet speed until the marker is ready.
   */
  const animatedSpeed = useLiveSpeed(device.id) ?? speed;

  /*
   * ------------------------------------------------------------------------
   * POWER COMMAND
   * ------------------------------------------------------------------------
   *
   * fuel_line ON  -> RELAY,1#
   * fuel_line OFF -> RELAY,0#
   */

  const powerCommand: "RELAY,1#" | "RELAY,0#" = fuelLineOn
    ? "RELAY,1#"
    : "RELAY,0#";

  const handlePower = async () => {
    if (powerLoading) {
      return;
    }

    await onPowerCommand(device, powerCommand);
    setConfirmOpen(false);
  };

  const vehicleName =
    device.code ||
    device.registration_number ||
    device.chasis_number ||
    device.id;

  const moving = animatedSpeed > 0;

  const heading = useLiveHeading(device.id);

  const isMobile = useIsMobileViewport();

  /*
   * The sheet looks the address up itself; desktop uses the
   * info window, which does its own lookup.
   */
  const address = useAddressByDistance(
    device.id,
    device.geo?.lat,
    device.geo?.lng,
    isMobile,
  );

  const status = getVehicleStatus(device);

  const toggleExpanded = () => onExpandedChange?.(!expanded);

  const openPowerConfirm = () => {
    if (!powerLoading) {
      setConfirmOpen(true);
    }
  };

  return (
    <>
      {/* ================================================================== */}
      {/* Instrument plate                                                   */}
      {/* ================================================================== */}

      <motion.section
        key={device.id}
        aria-label={`${vehicleName} live readings`}
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="
          absolute right-4 top-4 z-1000 flex w-32 flex-col items-stretch
          rounded-[14px] border border-asphalt/10 bg-card text-asphalt shadow-float
          max-md:hidden
        "
      >
        {/* Speedometer */}

        <SpeedDial speed={animatedSpeed} moving={moving} />

        {/* Odometer */}

        <Odometer km={mileage / 1000} />

        <div aria-hidden className="lane-dash mx-3 mt-3 text-asphalt/12" />

        {/* Power */}

        <div className="p-2.5 pt-2">
          <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] text-asphalt-soft">
            <span
              className={[
                "size-1.5 rounded-full",
                fuelLineOn ? "bg-go" : "bg-halt",
              ].join(" ")}
            />
            {fuelLineOn ? "Power on" : "Power cut"}
          </p>

          {canControl ? (
            <button
              type="button"
              onClick={openPowerConfirm}
              disabled={powerLoading}
              aria-label={
                fuelLineOn
                  ? `Cut power to ${vehicleName}`
                  : `Restore power to ${vehicleName}`
              }
              className={[
                "flex h-9 w-full items-center justify-center gap-1.5 rounded-[9px]",
                "text-xs font-semibold transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beacon",
                "disabled:cursor-not-allowed disabled:opacity-60",
                fuelLineOn
                  ? "border border-halt/40 text-halt-ink hover:border-halt hover:bg-halt hover:text-white"
                  : "bg-go text-white hover:bg-go-ink",
              ].join(" ")}
            >
              {powerLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Power className="size-4" strokeWidth={2.2} />
              )}

              {powerLoading ? "Sending" : fuelLineOn ? "Cut" : "Restore"}
            </button>
          ) : (
            <p className="flex h-9 items-center justify-center gap-1.5 rounded-[9px] bg-fog text-[11px] font-medium text-asphalt-soft">
              <Eye className="size-3.5" />
              View only
            </p>
          )}
        </div>
      </motion.section>

      {/* ================================================================== */}
      {/* Mobile sheet                                                       */}
      {/* ================================================================== */}

      <motion.section
        key={`sheet-${device.id}`}
        aria-label={`${vehicleName} details`}
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="
          relative z-900 shrink-0 rounded-t-[16px] border-t border-asphalt/10
          bg-card pb-[max(12px,env(safe-area-inset-bottom))]
          shadow-[0_-10px_28px_-14px_rgb(58_61_66/0.45)]
          md:hidden
        "
      >
        {/* Handle (the summary button below is the accessible toggle) */}

        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={toggleExpanded}
          className="flex h-6 w-full items-end justify-center"
        >
          <span className="h-1 w-10 rounded-full bg-asphalt/20" />
        </button>

        <div className="flex items-start gap-3 px-4 pt-2">
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            aria-controls="vehicle-sheet-details"
            className="
              min-w-0 flex-1 rounded-[8px] text-left
              focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-beacon
            "
          >
            <span className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate font-signage text-[17px] font-semibold leading-snug tracking-wide text-asphalt">
                {vehicleName}
              </span>

              <LiveStatusBadge status={status} />
            </span>

            <span className="mt-2 flex items-baseline gap-4">
              <span
                className={[
                  "font-signage text-[32px] font-bold leading-none tabular-nums transition-colors duration-500",
                  moving ? "text-go-ink" : "text-asphalt",
                ].join(" ")}
              >
                {animatedSpeed}
                <span className="ml-1 font-sans text-xs font-medium text-asphalt-soft">
                  km/h
                </span>
              </span>

              <span className="font-signage text-[17px] font-semibold tabular-nums text-asphalt">
                {formatMileage(mileage)}
                <span className="ml-1 font-sans text-xs font-medium text-asphalt-soft">
                  km total
                </span>
              </span>

              <ChevronUp
                aria-hidden
                className={[
                  "ml-auto size-4 shrink-0 self-center text-asphalt-soft transition-transform",
                  expanded ? "rotate-180" : "",
                ].join(" ")}
              />
            </span>
          </button>

          {canControl && (
            <button
              type="button"
              onClick={openPowerConfirm}
              disabled={powerLoading}
              aria-label={
                fuelLineOn
                  ? `Cut power to ${vehicleName}`
                  : `Restore power to ${vehicleName}`
              }
              className={[
                "flex h-14 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-[12px]",
                "text-[11px] font-medium transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beacon",
                "disabled:cursor-not-allowed disabled:opacity-60",
                fuelLineOn
                  ? "border border-halt/40 bg-card text-halt-ink active:bg-halt active:text-white"
                  : "bg-go text-white active:bg-go-ink",
              ].join(" ")}
            >
              {powerLoading ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Power className="size-5" strokeWidth={2.2} />
              )}

              {powerLoading ? "Sending" : fuelLineOn ? "Cut" : "Restore"}
            </button>
          )}
        </div>

        {/* Collapsed: one-line address */}

        {!expanded && (
          <p className="mt-2 truncate px-4 text-[13px] text-asphalt-soft">
            {address ?? "Finding address…"}
          </p>
        )}

        {/* Expanded: the same card body the desktop info window uses */}

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              id="vehicle-sheet-details"
              key="details"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div
                className="max-h-[48dvh] overflow-y-auto overscroll-contain px-4 pt-3"
                dangerouslySetInnerHTML={{
                  __html: renderVehicleInfoHtml(
                    device,
                    device.geo ?? {},
                    address ?? ADDRESS_LOADING,
                    {
                      speed: animatedSpeed,
                      heading,
                      showSimNumber,
                      summary: false,
                    },
                  ),
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* ================================================================== */}
      {/* Confirm                                                            */}
      {/* ================================================================== */}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {fuelLineOn
                ? `Cut power to ${vehicleName}?`
                : `Restore power to ${vehicleName}?`}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {fuelLineOn
                ? "This sends a relay command that switches off the vehicle's fuel line. Only do this when the vehicle is safe to stop."
                : "This sends a relay command that switches the vehicle's fuel line back on so it can be started."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={powerLoading}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={powerLoading}
              onClick={(event) => {
                event.preventDefault();
                void handlePower();
              }}
              className={
                fuelLineOn
                  ? "bg-halt text-white hover:bg-halt-ink"
                  : "bg-go text-white hover:bg-go-ink"
              }
            >
              {powerLoading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Sending command
                </>
              ) : fuelLineOn ? (
                "Cut power"
              ) : (
                "Restore power"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/* ========================================================================== */
/* Helpers                                                                    */
/* ========================================================================== */

function getSpeed(value: unknown): number {
  const speed = Number(value);

  if (!Number.isFinite(speed) || speed < 0) {
    return 0;
  }

  return Math.round(speed);
}

function getMileage(value: unknown): number {
  const mileage = Number(value);

  if (!Number.isFinite(mileage) || mileage < 0) {
    return 0;
  }

  return mileage;
}

function formatMileage(value: number): string {
  if (!Number.isFinite(value)) {
    return "0";
  }

  const km = value / 1000;

  if (km >= 1000) {
    return `${Math.round(km).toLocaleString()}`;
  }

  if (Number.isInteger(km)) {
    return `${km.toLocaleString()}`;
  }

  return km.toFixed(1);
}

/* ========================================================================== */
/* Address (mobile sheet)                                                     */
/* ========================================================================== */

/*
 * Look the address up when the sheet first shows a vehicle, then again
 * only once it is 200 m+ from where the last lookup was made. The
 * previous address stays on screen while the next one loads.
 */
function useAddressByDistance(
  deviceId: string,
  rawLat: unknown,
  rawLng: unknown,
  enabled: boolean,
): string | null {
  /*
   * Firebase geo is not validated, so lat/lng can arrive as strings.
   * Convert like the map marker does (getCoordinate).
   */
  const lat = rawLat == null || rawLat === "" ? NaN : Number(rawLat);

  const lng = rawLng == null || rawLng === "" ? NaN : Number(rawLng);

  const [result, setResult] = useState<{
    deviceId: string;
    text: string;
  } | null>(null);

  const lastLookupRef = useRef<{ deviceId: string; point: LatLng } | null>(
    null,
  );

  useEffect(() => {
    if (!enabled || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    const point = { lat, lng };

    const last =
      lastLookupRef.current?.deviceId === deviceId
        ? lastLookupRef.current.point
        : null;

    if (last && distanceMeters(last, point) < ADDRESS_REFRESH_DISTANCE_M) {
      return;
    }

    lastLookupRef.current = { deviceId, point };

    reverseGeocode(lat, lng)
      .then((text) => {
        /*
         * Ignore results for a vehicle that is no longer selected.
         */
        if (lastLookupRef.current?.deviceId === deviceId) {
          setResult({ deviceId, text: text || "Address unavailable" });
        }
      })
      .catch(() => {
        if (lastLookupRef.current?.deviceId === deviceId) {
          setResult({ deviceId, text: "Address unavailable" });
        }
      });
  }, [deviceId, lat, lng, enabled]);

  return result?.deviceId === deviceId ? result.text : null;
}

/* ========================================================================== */
/* Speedometer                                                                */
/* ========================================================================== */

/*
 * 240° dial, 0–120 km/h. The sweep follows the animated speed the
 * marker publishes, so it moves in step with the car.
 */
const DIAL_MAX_SPEED = 120;

const DIAL_SWEEP = 240;

const DIAL_RADIUS = 40;

const DIAL_LENGTH = (2 * Math.PI * DIAL_RADIUS * DIAL_SWEEP) / 360;

function SpeedDial({ speed, moving }: { speed: number; moving: boolean }) {
  const fraction =
    Math.min(Math.max(speed, 0), DIAL_MAX_SPEED) / DIAL_MAX_SPEED;

  return (
    <div className="relative mx-auto mt-3 size-26">
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full rotate-150"
      >
        {/* Track */}
        <circle
          cx="50"
          cy="50"
          r={DIAL_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${DIAL_LENGTH} 999`}
          className="text-asphalt/10"
        />

        {/* Value */}
        <circle
          cx="50"
          cy="50"
          r={DIAL_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${DIAL_LENGTH * fraction} 999`}
          className={[
            "transition-colors duration-500",
            moving ? "text-go" : "text-asphalt-soft/40",
            fraction === 0 ? "opacity-0" : "",
          ].join(" ")}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
        <span
          className={[
            "font-signage text-[30px] font-bold leading-none tabular-nums transition-colors duration-500",
            moving ? "text-go-ink" : "text-asphalt",
          ].join(" ")}
        >
          {speed}
        </span>

        <span className="mt-0.5 text-[11px] text-asphalt-soft">km/h</span>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Odometer                                                                   */
/* ========================================================================== */

/*
 * Mechanical-style odometer: integer km on drums, tenths on an
 * inverted drum, as on a car's dashboard.
 */
function Odometer({ km }: { km: number }) {
  const { whole, tenth } = odometerDigits(km);

  return (
    <div className="mt-1 flex flex-col items-center px-2">
      <div
        role="img"
        aria-label={`${km.toLocaleString(undefined, { maximumFractionDigits: 1 })} km total`}
        className="flex gap-px overflow-hidden rounded-[5px] border border-asphalt/12"
      >
        {whole.map((digit, index) => (
          <span
            key={index}
            className="flex h-6 w-3.25 items-center justify-center bg-fog font-signage text-[15px] font-semibold tabular-nums text-asphalt"
          >
            {digit}
          </span>
        ))}

        <span className="flex h-6 w-3.25 items-center justify-center bg-foreground font-signage text-[15px] font-semibold tabular-nums text-background">
          {tenth}
        </span>
      </div>

      <span className="mt-1 text-[11px] text-asphalt-soft">km total</span>
    </div>
  );
}

function odometerDigits(km: number) {
  const safe = Number.isFinite(km) && km > 0 ? km : 0;

  const tenths = Math.floor(safe * 10);

  const whole = String(Math.floor(tenths / 10))
    .padStart(6, "0")
    .split("");

  return { whole, tenth: String(tenths % 10) };
}
