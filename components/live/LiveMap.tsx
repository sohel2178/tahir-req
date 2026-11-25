"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";

import {
  Crosshair,
  LocateFixed,
  Maximize2,
  Minimize2,
  TrafficCone,
} from "lucide-react";

import type { ApiDevice } from "./types";

import AnimatedVehicleMarker from "./AnimatedVehicleMarker";
import GoogleMap, { type GoogleMapStyle } from "./GoogleMap";
import MapStyleControl, { type MapStyle } from "./MapStyleControl";
import StaticVehicleMarker from "./StaticVehicleMarker";
import { isMobileViewport } from "./viewport";

type Map = google.maps.Map;

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

interface LiveMapProps {
  devices: ApiDevice[];
  selectedDevice: ApiDevice | null;
  onSelect: (device: ApiDevice) => void;
  onAnimationDurationChange?: (duration: number) => void;

  /*
   * Show the SIM number in the vehicle info window (admin only).
   */
  showSimNumber?: boolean;

  /*
   * A car was tapped on the map (not picked from the list).
   */
  onVehicleTap?: (device: ApiDevice) => void;
}

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const DEFAULT_CENTER: google.maps.LatLngLiteral = {
  lat: 23.8103,
  lng: 90.4125,
};

const DEFAULT_ZOOM = 13;

const SELECTED_ZOOM = 18;

/*
 * Vector Map IDs.
 *
 * DEMO_MAP_ID works for development. For production create a
 * vector Map ID in the Google Cloud Console. Dashboard and Pastel
 * can use their own Map IDs with cloud-based styles attached.
 */
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

const MAP_ID_DASHBOARD =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_DASHBOARD || MAP_ID;

const MAP_ID_PASTEL =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_PASTEL || MAP_ID;

export const MAP_STYLES: Record<MapStyle, GoogleMapStyle> = {
  dashboard: { mapTypeId: "roadmap", mapId: MAP_ID_DASHBOARD },
  street: { mapTypeId: "roadmap", mapId: MAP_ID },
  pastel: { mapTypeId: "roadmap", mapId: MAP_ID_PASTEL },
  dark: { mapTypeId: "roadmap", mapId: MAP_ID, colorScheme: "DARK" },
  satellite: { mapTypeId: "satellite", mapId: MAP_ID },
  hybrid: { mapTypeId: "hybrid", mapId: MAP_ID },
};

/*
 * Center on a vehicle, zooming in to at least SELECTED_ZOOM.
 */
function panToWithZoom(map: Map, position: google.maps.LatLngLiteral) {
  map.panTo(position);

  map.setZoom(Math.max(map.getZoom() ?? DEFAULT_ZOOM, SELECTED_ZOOM));
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function LiveMap({
  devices,
  selectedDevice,
  onSelect,
  onAnimationDurationChange,
  showSimNumber = false,
  onVehicleTap,
}: LiveMapProps) {
  /* ---------------------------------------------------------------------- */
  /* Valid Devices                                                          */
  /* ---------------------------------------------------------------------- */

  const validDevices = useMemo(() => {
    return devices.filter(
      (device) =>
        typeof device.geo?.lat === "number" &&
        typeof device.geo?.lng === "number",
    );
  }, [devices]);

  /* ---------------------------------------------------------------------- */
  /* Map State                                                               */
  /* ---------------------------------------------------------------------- */

  const { resolvedTheme } = useTheme();
  const [mapStyle, setMapStyle] = useState<MapStyle>("street");

  // Follow the app theme (street ⇄ dark) unless the user picked imagery.
  useEffect(() => {
    setMapStyle((cur) =>
      cur === "street" || cur === "dark"
        ? resolvedTheme === "dark"
          ? "dark"
          : "street"
        : cur,
    );
  }, [resolvedTheme]);

  const [trafficEnabled, setTrafficEnabled] = useState(true);

  const [followSelected, setFollowSelected] = useState(false);

  /*
   * Vehicle whose info window should open. Set only when a car
   * is clicked on the map, not when it is picked from the list.
   */
  const [popupDeviceId, setPopupDeviceId] = useState<string | null>(null);

  const [map, setMap] = useState<Map | null>(null);

  /* ---------------------------------------------------------------------- */
  /* Fullscreen                                                              */
  /* ---------------------------------------------------------------------- */

  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.warn("[LiveMap] Unable to toggle fullscreen:", error);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Google Traffic                                                         */
  /* ---------------------------------------------------------------------- */

  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!map) return;

    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new google.maps.TrafficLayer();
    }

    /*
     * Re-attaches automatically when the map instance is
     * recreated after a Map ID / color scheme change.
     */
    trafficLayerRef.current.setMap(trafficEnabled ? map : null);
  }, [map, trafficEnabled]);

  useEffect(() => {
    return () => {
      trafficLayerRef.current?.setMap(null);
      trafficLayerRef.current = null;
    };
  }, []);
  /* ---------------------------------------------------------------------- */
  /* Selected Vehicle                                                       */
  /* ---------------------------------------------------------------------- */

  const previousSelectedIdRef = useRef<string | null>(null);

  useEffect(() => {
    /*
     * Nothing selected.
     */
    if (!selectedDevice) {
      previousSelectedIdRef.current = null;

      setPopupDeviceId(null);
      setFollowSelected(false);
      return;
    }

    const selectedId = selectedDevice.id;

    /*
     * Wait until Google Maps is ready.
     */
    if (!selectedId || !map) {
      return;
    }

    /*
     * Same vehicle is still selected.
     *
     * Do NOT change followSelected here.
     *
     * Firebase updates may replace selectedDevice,
     * but the vehicle itself is still the same.
     */
    if (previousSelectedIdRef.current === selectedId) {
      return;
    }

    const lat = Number(selectedDevice.geo?.lat);
    const lng = Number(selectedDevice.geo?.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    /*
     * Remember the newly selected vehicle.
     */
    previousSelectedIdRef.current = selectedId;

    /*
     * Keep a popup request only for the vehicle it was made for
     * (clicked on the map); a list selection opens no popup.
     */
    setPopupDeviceId((current) => (current === selectedId ? current : null));

    /*
     * IMPORTANT:
     *
     * Selecting a NEW vehicle always enables
     * follow mode.
     */
    setFollowSelected(true);

    /*
     * Move the map to the selected vehicle.
     */
    panToWithZoom(map, { lat, lng });
  }, [map, selectedDevice?.id]);

  /* ---------------------------------------------------------------------- */
  /* Initial Center                                                         */
  /* ---------------------------------------------------------------------- */

  const center = useMemo<google.maps.LatLngLiteral>(() => {
    if (!validDevices.length) {
      return DEFAULT_CENTER;
    }

    const selected = selectedDevice
      ? validDevices.find((device) => device.id === selectedDevice.id)
      : null;

    const device = selected ?? validDevices[0];

    return { lat: Number(device.geo!.lat), lng: Number(device.geo!.lng) };
  }, [validDevices, selectedDevice]);

  /* ---------------------------------------------------------------------- */
  /* Map Ready                                                              */
  /* ---------------------------------------------------------------------- */

  /*
   * Car clicked on the map: select it and open its info window.
   */
  const handleMarkerClick = useCallback(
    (device: ApiDevice) => {
      /*
       * Phones show the vehicle in the bottom sheet, not an info window.
       */
      if (!isMobileViewport()) {
        setPopupDeviceId(device.id);
      }

      onSelect(device);

      onVehicleTap?.(device);
    },
    [onSelect, onVehicleTap],
  );

  const handleClosePopup = useCallback(() => {
    setPopupDeviceId(null);
  }, []);

  const handleMapReady = useCallback((mapInstance: Map) => {
    setMap(mapInstance);
  }, []);

  /* ---------------------------------------------------------------------- */
  /* User Interaction                                                       */
  /* ---------------------------------------------------------------------- */

  const handleUserInteraction = useCallback(() => {
    /*
     * Dragging / zooming / rotating the map means the user
     * wants manual control.
     */
    setFollowSelected(false);
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Style                                                                  */
  /* ---------------------------------------------------------------------- */

  const selectedMapStyle = MAP_STYLES[mapStyle];

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <div
      ref={containerRef}
      className={[
        "relative h-full w-full overflow-hidden bg-fog",
        isFullscreen ? "sultan-map-fullscreen" : "",
      ].join(" ")}
    >
      {/* ================================================================== */}
      {/* Google Map                                                         */}
      {/* ================================================================== */}

      <GoogleMap
        center={center}
        zoom={DEFAULT_ZOOM}
        style={selectedMapStyle}
        onReady={handleMapReady}
        onUserInteraction={handleUserInteraction}
      >
        {/* ================================================================ */}
        {/* Vehicles                                                         */}
        {/* ================================================================ */}

        {validDevices.map((device) => {
          const isSelected = selectedDevice?.id === device.id;

          /*
           * Selected vehicle gets the full animated marker.
           */
          if (isSelected) {
            if (!device.geo) {
              return null;
            }

            /*
             * map is guaranteed after GoogleMap renders children.
             */
            if (!map) {
              return null;
            }

            return (
              <AnimatedVehicleMarker
                key={`animated-${device.id}`}
                map={map}
                device={device}
                geo={device.geo}
                selected
                followVehicle={followSelected}
                animationDuration={10_000}
                onSelect={handleMarkerClick}
                onAnimationDurationChange={onAnimationDurationChange}
                showPopup={popupDeviceId === device.id}
                onPopupClose={handleClosePopup}
                showSimNumber={showSimNumber}
              />
            );
          }

          /*
           * Other vehicles remain static.
           */
          if (!map) {
            return null;
          }

          return (
            <StaticVehicleMarker
              key={`static-${device.id}`}
              map={map}
              device={device}
              selected={false}
              onSelect={handleMarkerClick}
            />
          );
        })}
      </GoogleMap>

      {/* ================================================================== */}
      {/* Map actions                                                        */}
      {/* ================================================================== */}

      <div className="pointer-events-none absolute bottom-4 right-4 z-100 flex flex-col items-end gap-2 max-md:bottom-3 max-md:right-3">
        {/* Map style: just above the follow button */}
        <MapStyleControl value={mapStyle} onChange={setMapStyle} />

        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-[10px] border border-asphalt/10 bg-card shadow-float">
          {selectedDevice && (
            <button
              type="button"
              aria-pressed={followSelected}
              title={
                followSelected
                  ? "Stop following vehicle"
                  : "Follow selected vehicle"
              }
              aria-label={
                followSelected
                  ? "Stop following vehicle"
                  : "Follow selected vehicle"
              }
              onClick={() => {
                const next = !followSelected;

                setFollowSelected(next);

                /*
                 * When turning follow ON,
                 * immediately move to the selected vehicle.
                 */
                if (next && map && selectedDevice?.geo) {
                  const lat = Number(selectedDevice.geo.lat);
                  const lng = Number(selectedDevice.geo.lng);

                  if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    panToWithZoom(map, { lat, lng });
                  }
                }
              }}
              className={[
                MAP_ACTION_CLASS,
                "border-b border-asphalt/10",
                followSelected
                  ? "bg-beacon/12 text-beacon-ink"
                  : "text-asphalt-soft hover:bg-fog hover:text-asphalt",
              ].join(" ")}
            >
              {followSelected ? (
                <LocateFixed className="size-5" />
              ) : (
                <Crosshair className="size-5" />
              )}
            </button>
          )}

          <button
            type="button"
            aria-pressed={trafficEnabled}
            title={trafficEnabled ? "Hide live traffic" : "Show live traffic"}
            aria-label={
              trafficEnabled ? "Hide live traffic" : "Show live traffic"
            }
            onClick={() => setTrafficEnabled((current) => !current)}
            className={[
              MAP_ACTION_CLASS,
              "border-b border-asphalt/10",
              trafficEnabled
                ? "bg-foreground text-background"
                : "text-asphalt-soft hover:bg-fog hover:text-asphalt",
            ].join(" ")}
          >
            <TrafficCone className="size-4.5" />
          </button>

          <button
            type="button"
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            onClick={toggleFullscreen}
            className={[
              MAP_ACTION_CLASS,
              "text-asphalt-soft hover:bg-fog hover:text-asphalt",
            ].join(" ")}
          >
            {isFullscreen ? (
              <Minimize2 className="size-4.5" />
            ) : (
              <Maximize2 className="size-4.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Map action helpers                                                         */
/* -------------------------------------------------------------------------- */

const MAP_ACTION_CLASS = [
  "flex size-11 items-center justify-center transition-colors",
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-beacon",
].join(" ");
