"use client";

import dynamic from "next/dynamic";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Loader2, X } from "lucide-react";
import toast from "react-hot-toast";

import { MotionConfig } from "framer-motion";
import { useSearchParams } from "next/navigation";

import { subscribeToDeviceGeo, type LiveGeo } from "@/lib/firebase-live";

import type { ApiDevice } from "./types";
import { CommandAPI, LiveAPI } from "@/lib/api";

import { useAuthStore } from "@/store/auth";
import type { Role } from "@/lib/nav";

import LiveVehicleList from "./LiveVehicleList";
import LiveEmpty from "./LiveEmpty";
import SelectedVehicleOverlay from "./SelectedVehicleOverlay";
import {
  LIST_REFRESH_INTERVAL,
  mergeDevices,
} from "./mergeDevices";
import { signageFont } from "./signageFont";
import { isMobileViewport } from "./viewport";

const LiveMap = dynamic(() => import("./LiveMap"), {
  ssr: false,

  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-fog">
      <Loader2 className="size-6 animate-spin text-beacon" />
    </div>
  ),
});

export default function LiveTracking({ role }: { role: Role }) {
  /* ---------------------------------------------------------------------- */
  /* State                                                                  */
  /* ---------------------------------------------------------------------- */

  const [devices, setDevices] = useState<ApiDevice[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [search, setSearch] = useState("");

  const [vehiclePanelOpen, setVehiclePanelOpen] = useState(true);

  /*
   * Mobile: selected-vehicle sheet shows details (true) or just
   * the summary (false).
   */
  const [sheetExpanded, setSheetExpanded] = useState(false);

  const [powerLoading, setPowerLoading] = useState(false);

  /* Re-render every 30s so online/offline status (5 min rule) stays fresh. */
  const [, setStatusTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStatusTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  /*
   * IMPORTANT:
   *
   * This is the GPS device ID.
   *
   * Example:
   * MongoDB _id:
   * 6a64bcf6ed2e4e2e70f4d94b
   *
   * Device ID:
   * 359015625xxxxxxx
   */
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);

  /* ---------------------------------------------------------------------- */
  /* URL                                                                    */
  /* ---------------------------------------------------------------------- */

  const searchParams = useSearchParams();

  /*
   * This is MongoDB _id.
   *
   * /admin/live?vehicleId=6a64bcf6ed2e4e2e70f4d94b
   */
  const vehicleId = searchParams.get("vehicleId");

  // Deep link on a phone: show the selected vehicle's sheet, not the list.
  useEffect(() => {
    if (vehicleId && isMobileViewport()) setVehiclePanelOpen(false);
  }, [vehicleId]);

  /* ---------------------------------------------------------------------- */
  /* Auth                                                                   */
  /* ---------------------------------------------------------------------- */

  // tiktiki: JWT token from the persisted auth store
  const firebaseUser = useAuthStore((state) => state.token);

  const authLoading = !useAuthStore((state) => state.hydrated);

  /* ---------------------------------------------------------------------- */
  /* Request Guards                                                         */
  /* ---------------------------------------------------------------------- */

  /*
   * Prevent duplicate automatic requests.
   *
   * Especially useful during development where
   * effects may be invoked more than once.
   */
  const loadedKeyRef = useRef<string | null>(null);

  /*
   * Used to ignore an older request if a newer
   * request has already started.
   */
  const requestIdRef = useRef(0);

  /* ---------------------------------------------------------------------- */
  /* Selected Device                                                        */
  /* ---------------------------------------------------------------------- */

  const selectedDevice = useMemo(() => {
    if (!selectedDeviceId) {
      return null;
    }

    return devices.find((device) => device.id === selectedDeviceId) ?? null;
  }, [devices, selectedDeviceId]);

  const handlePowerCommand = useCallback(
    async (device: ApiDevice, power: "RELAY,1#" | "RELAY,0#") => {
      if (powerLoading) {
        return;
      }

      try {
        setPowerLoading(true);
        setError("");

        // console.log("⚡ Sending power command:", device.id, power);

        // tiktiki protocol: S20 relay command. RELAY,1# = cut fuel, RELAY,0# = restore.
        await CommandAPI.saveCommand({
          device_id: device.id,
          command_type: "S20",
          power: power === "RELAY,1#" ? "OFF" : "ON",
          center_number: device.center_number,
        } as never);
        toast.success(
          power === "RELAY,1#" ? "Power cut command sent" : "Power restore command sent",
        );

        // console.log("✅ Power command sent:", device.id, power);
      } catch (error) {
        console.error("❌ Power command failed:", error);

        setError(
          error instanceof Error
            ? error.message
            : "Failed to send power command.",
        );
      } finally {
        setPowerLoading(false);
      }
    },
    [powerLoading],
  );

  /* ---------------------------------------------------------------------- */
  /* Load Devices                                                           */
  /* ---------------------------------------------------------------------- */

  const loadDevices = useCallback(
    async (force = false) => {
      if (authLoading || !firebaseUser) {
        return;
      }

      /*
       * Search is part of the request identity.
       *
       * vehicleId is also part of it because the
       * selected vehicle must be included.
       */
      const requestKey = [search.trim(), vehicleId ?? ""].join("|");

      /*
       * Prevent duplicate automatic requests.
       *
       * Manual refresh can use force=true.
       */
      if (!force && loadedKeyRef.current === requestKey) {
        return;
      }

      loadedKeyRef.current = requestKey;

      const requestId = ++requestIdRef.current;

      try {
        setLoading(true);
        setError("");

        /* -------------------------------------------------------------- */
        /* Load normal vehicle list                                       */
        /* -------------------------------------------------------------- */

        const list = await LiveAPI.list(search.trim(), 200);

        /*
         * Ignore stale request.
         */
        if (requestId !== requestIdRef.current) {
          return;
        }

        let nextDevices = list;

        /* -------------------------------------------------------------- */
        /* Selected vehicle                                                */
        /* -------------------------------------------------------------- */

        let selectedVehicle: ApiDevice | null = null;

        if (vehicleId) {
          /*
           * First check whether selected vehicle
           * already exists in the first 50.
           */
          selectedVehicle =
            nextDevices.find(
              (device) => device._id === vehicleId || device.id === vehicleId,
            ) ?? null;

          /*
           * Not inside first 50.
           *
           * Fetch it directly.
           */
          if (!selectedVehicle) {
            try {
              const result = await LiveAPI.get(vehicleId);

              /*
               * Your getDevice() helper should return
               * ApiDevice directly.
               *
               * If it returns:
               *
               * {
               *   success: true,
               *   device: ApiDevice
               * }
               *
               * change this to:
               *
               * const device = result.device;
               */
              const device = result;

              if (device && device._id) {
                selectedVehicle = device;
              }
            } catch (error) {
              console.error("Failed to load selected vehicle:", error);

              /*
               * Do not destroy the normal
               * vehicle list if the selected
               * vehicle could not be loaded.
               */
            }
          }

          /*
           * Add selected vehicle to the
           * normal list if necessary.
           */
          if (
            selectedVehicle &&
            !nextDevices.some((device) => device._id === selectedVehicle?._id)
          ) {
            nextDevices = [selectedVehicle, ...nextDevices];
          }
        }

        /* -------------------------------------------------------------- */
        /* Save devices                                                     */
        /* -------------------------------------------------------------- */

        setDevices((currentDevices) =>
          mergeDevices(nextDevices, currentDevices),
        );

        /* -------------------------------------------------------------- */
        /* Select vehicle                                                   */
        /* -------------------------------------------------------------- */

        if (selectedVehicle) {
          /*
           * IMPORTANT:
           *
           * URL:
           * vehicleId = MongoDB _id
           *
           * Firebase:
           * selectedDeviceId = GPS device id
           */
          setSelectedDeviceId(selectedVehicle.id);
        } else if (vehicleId) {
          /*
           * Requested vehicle was not found.
           */
          setSelectedDeviceId(null);
        } else {
          /*
           * No vehicle supplied in URL.
           *
           * Preserve current selection
           * if it still exists.
           */
          setSelectedDeviceId((current) => {
            if (!current) {
              return null;
            }

            const exists = nextDevices.some((device) => device.id === current);

            return exists ? current : null;
          });
        }
      } catch (error) {
        /*
         * Ignore stale request errors.
         */
        if (requestId !== requestIdRef.current) {
          return;
        }

        console.error("Failed to load live devices:", error);

        setError(
          error instanceof Error
            ? error.message
            : "Failed to load live vehicles.",
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [authLoading, firebaseUser, search, vehicleId],
  );

  /* ---------------------------------------------------------------------- */
  /* Initial Load / Search                                                  */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (authLoading || !firebaseUser) {
      return;
    }

    const timer = window.setTimeout(() => {
      loadDevices();
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [authLoading, firebaseUser, loadDevices]);

  /* ---------------------------------------------------------------------- */
  /* Auto Refresh                                                           */
  /* ---------------------------------------------------------------------- */

  /*
   * Re-fetch the vehicle list from the backend every 60 seconds
   * while the list panel is open (and the tab is visible).
   */
  useEffect(() => {
    if (!vehiclePanelOpen || authLoading || !firebaseUser) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadDevices(true);
      }
    }, LIST_REFRESH_INTERVAL);

    return () => {
      window.clearInterval(timer);
    };
  }, [vehiclePanelOpen, authLoading, firebaseUser, loadDevices]);

  /* ---------------------------------------------------------------------- */
  /* Firebase Live Tracking                                                 */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!selectedDeviceId) {
      return;
    }

    // console.log("🔥 Starting Firebase live tracking:", selectedDeviceId);

    const unsubscribe = subscribeToDeviceGeo(
      selectedDeviceId,
      (geo: LiveGeo | null) => {
        if (!geo) {
          console.warn("⚠️ No Firebase geo:", selectedDeviceId);

          return;
        }

        // console.log("📍 Firebase geo update:", selectedDeviceId, geo);

        setDevices((currentDevices) =>
          currentDevices.map((device) =>
            device.id === selectedDeviceId
              ? {
                  ...device,
                  geo,
                }
              : device,
          ),
        );
      },
    );

    return () => {
      // console.log("🛑 Stopping Firebase live tracking:", selectedDeviceId);

      unsubscribe();
    };
  }, [selectedDeviceId]);

  /* ---------------------------------------------------------------------- */
  /* Select Vehicle                                                         */
  /* ---------------------------------------------------------------------- */

  const handleSelectDevice = useCallback((device: ApiDevice) => {
    setSelectedDeviceId(device.id);

    setSheetExpanded(false);

    if (isMobileViewport()) {
      setVehiclePanelOpen(false);
    }
  }, []);

  /*
   * Tapping a car on the map (mobile) opens its details sheet.
   */
  const handleVehicleTap = useCallback(() => {
    if (isMobileViewport()) {
      setSheetExpanded(true);
    }
  }, []);
  /* ---------------------------------------------------------------------- */
  /* Visible Devices                                                        */
  /* ---------------------------------------------------------------------- */

  const visibleDevices = useMemo(() => {
    return devices.filter(
      (device) =>
        typeof device.geo?.lat === "number" &&
        typeof device.geo?.lng === "number",
    );
  }, [devices]);

  /* ---------------------------------------------------------------------- */
  /* Auth Loading                                                           */
  /* ---------------------------------------------------------------------- */

  if (authLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-beacon" />
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Authentication                                                         */
  /* ---------------------------------------------------------------------- */

  if (!firebaseUser) {
    return (
      <div
        role="alert"
        className="rounded-[10px] border border-halt/30 bg-halt/5 p-4 text-sm text-halt-ink"
      >
        Sign in to see live vehicles.
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={[
          "relative isolate h-full w-full overflow-hidden bg-fog",
          signageFont.variable,
        ].join(" ")}
      >
        {/* ---------------------------------------------------------------- */}
        {/* Error                                                            */}
        {/* ---------------------------------------------------------------- */}

        {error && (
          <div
            role="alert"
            className="absolute left-1/2 top-4 z-2000 flex w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 items-start gap-3 rounded-[10px] border border-halt/30 bg-card px-4 py-3 text-[13px] text-halt-ink shadow-float"
          >
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-halt" />

            <p className="min-w-0 flex-1">{error}</p>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="-m-1 rounded-[6px] p-1 text-asphalt-soft hover:bg-fog hover:text-asphalt"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Initial Loading                                                  */}
        {/* ---------------------------------------------------------------- */}

        {loading && devices.length === 0 && !search.trim() ? (
          <div className="flex h-full w-full items-center justify-center bg-fog">
            <Loader2 className="size-7 animate-spin text-beacon" />
          </div>
        ) : devices.length === 0 && !search.trim() ? (
          <LiveEmpty />
        ) : (
          <div className="relative flex h-full w-full flex-col overflow-hidden">
            {/* ------------------------------------------------------------ */}
            {/* MAP                                                          */}
            {/* ------------------------------------------------------------ */}

            <div className="relative z-0 min-h-0 flex-1">
              <LiveMap
                devices={visibleDevices}
                selectedDevice={selectedDevice}
                onSelect={handleSelectDevice}
                onVehicleTap={handleVehicleTap}
                showSimNumber={role !== "user"}
              />
            </div>

            {selectedDevice && (
              <SelectedVehicleOverlay
                device={selectedDevice}
                onPowerCommand={handlePowerCommand}
                canControl={role !== "user" || selectedDevice.access !== "shared"}
                showSimNumber={role !== "user"}
                powerLoading={powerLoading}
                expanded={sheetExpanded}
                onExpandedChange={setSheetExpanded}
              />
            )}

            {/* ------------------------------------------------------------ */}
            {/* VEHICLE LIST                                                 */}
            {/* ------------------------------------------------------------ */}

            <LiveVehicleList
              open={vehiclePanelOpen}
              onOpenChange={setVehiclePanelOpen}
              devices={visibleDevices}
              selectedDevice={selectedDevice}
              onSelect={handleSelectDevice}
              search={search}
              onSearchChange={setSearch}
              onRefresh={() => loadDevices(true)}
              loading={loading}
            />
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
