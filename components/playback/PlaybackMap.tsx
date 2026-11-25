"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { useTheme } from "next-themes";
import { Crosshair, Maximize2 } from "lucide-react";

import GoogleMap from "@/components/live/GoogleMap";
import MapStyleControl, { type MapStyle } from "@/components/live/MapStyleControl";
import { MAP_STYLES } from "@/components/live/LiveMap";
import { createHtmlMarker, type HtmlMarker } from "@/components/live/HtmlMarker";
import { createVehicleElement, setVehicleAcc } from "@/components/live/createVehicleIcon";

import type { PlaybackPoint } from "./normalize";

/**
 * Draws the playhead at a fractional position along the route.
 * cursor 12.37 = 37 % of the way from point 12 to point 13.
 * dt (ms) > 0 means "animating": the heading eases toward its target;
 * dt = 0 means a jump (seek / step): everything snaps.
 */
export type PlaybackRenderer = (cursor: number, dt: number) => void;

interface PlaybackMapProps {
  points: PlaybackPoint[];
  /** filled by the map; the page's animation loop calls it every frame */
  rendererRef: MutableRefObject<PlaybackRenderer | null>;
  /** where to draw when the map (re)initialises */
  initialCursor: number;
  followVehicle: boolean;
  /** user dragged / zoomed the map — caller turns follow off */
  onUserInteraction?: () => void;
  onFollowChange?: (value: boolean) => void;
}

/* Maps polylines need hex/rgb (no oklch) */
function completedColor(dark: boolean) {
  return dark ? "#6fb3dc" : "#16364d";
}

function endpointElement(kind: "start" | "end") {
  const el = document.createElement("div");
  el.className = `playback-endpoint playback-endpoint-${kind}`;
  el.textContent = kind === "start" ? "A" : "B";
  el.title = kind === "start" ? "Start" : "End";
  return el;
}

const toLatLng = (p: PlaybackPoint) => ({ lat: p.latitude, lng: p.longitude });

/** Heading easing time constant (ms) — similar feel to Live's turns. */
const TURN_TAU_MS = 150;

/** Shortest signed angle from a to b, in (-180, 180]. */
function angleDelta(a: number, b: number) {
  return ((((b - a) % 360) + 540) % 360) - 180;
}

export default function PlaybackMap({
  points,
  rendererRef,
  initialCursor,
  followVehicle,
  onUserInteraction,
  onFollowChange,
}: PlaybackMapProps) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyle>("street");

  // Follow the app theme (street ⇄ dark) unless the user picked imagery.
  useEffect(() => {
    setMapStyle((cur) => (cur === "street" || cur === "dark" ? (dark ? "dark" : "street") : cur));
  }, [dark]);

  const completedRef = useRef<google.maps.Polyline | null>(null);
  const vehicleRef = useRef<HtmlMarker | null>(null);
  const vehicleElRef = useRef<HTMLElement | null>(null);
  const rotationElRef = useRef<HTMLElement | null>(null);

  /** heading currently drawn (degrees, unwrapped) */
  const headingRef = useRef(0);
  /** last ACC state written, to avoid touching the DOM every frame */
  const accRef = useRef<boolean | null>(null);
  /** false until playback first moves: keeps the fitted overview on load */
  const followArmedRef = useRef(false);

  const followRef = useRef(followVehicle);
  useEffect(() => {
    followRef.current = followVehicle;
    // re-centre right away when follow is switched on while paused
    if (followVehicle && map && vehicleRef.current) {
      followArmedRef.current = true;
      map.panTo(vehicleRef.current.getPosition());
    }
  }, [followVehicle, map]);

  const initialCursorRef = useRef(initialCursor);
  initialCursorRef.current = initialCursor;

  const fitRoute = useCallback(() => {
    if (!map || points.length === 0) return;
    if (points.length === 1) {
      map.setCenter(toLatLng(points[0]));
      map.setZoom(16);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const p of points) bounds.extend(toLatLng(p));
    map.fitBounds(bounds, 48);
  }, [map, points]);

  /* ------------------------------------------------------------------ */
  /* Route, endpoints, vehicle and renderer: rebuilt per loaded route     */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (!map || points.length === 0) return;

    const path = points.map(toLatLng);
    const last = points.length - 1;

    const full = new google.maps.Polyline({
      map,
      path,
      strokeColor: "#8a8f98",
      strokeOpacity: 0.75,
      strokeWeight: 5,
      clickable: false,
      zIndex: 1,
    });

    /*
     * Completed trail = points[0..i] + one moving tail vertex at the car.
     * Starts as [p0, p0] so the tail vertex always exists.
     */
    const completed = new google.maps.Polyline({
      map,
      path: [path[0], path[0]],
      strokeColor: completedColor(document.documentElement.classList.contains("dark")),
      strokeOpacity: 0.95,
      strokeWeight: 6,
      clickable: false,
      zIndex: 2,
    });
    completedRef.current = completed;

    const start = createHtmlMarker({ map, element: endpointElement("start"), position: path[0] });
    const end =
      last > 0
        ? createHtmlMarker({ map, element: endpointElement("end"), position: path[last] })
        : null;

    const vehicleEl = createVehicleElement(0, points[0].acc.toUpperCase() === "ON", true);
    vehicleElRef.current = vehicleEl;
    rotationElRef.current = vehicleEl.querySelector<HTMLElement>(".sultan-vehicle-rotation");
    vehicleRef.current = createHtmlMarker({ map, element: vehicleEl, position: path[0] });

    headingRef.current = points[0].bearing ?? 0;
    accRef.current = null;
    followArmedRef.current = false;

    /** number of whole route points currently in the completed path (excl. tail) */
    let committed = 1;

    const render: PlaybackRenderer = (rawCursor, dt) => {
      const cursor = Math.min(Math.max(rawCursor, 0), last);
      const i = Math.floor(cursor);
      const f = cursor - i;
      const a = points[i];
      const b = points[Math.min(i + 1, last)];

      const pos = {
        lat: a.latitude + (b.latitude - a.latitude) * f,
        lng: a.longitude + (b.longitude - a.longitude) * f,
      };

      /* trail: keep points[0..i] committed, then the tail at the car */
      const trail = completed.getPath();
      const want = i + 1;
      if (Math.abs(committed - want) > 500) {
        completed.setPath([...path.slice(0, want), pos]);
        committed = want;
      } else {
        // drop the tail, adjust committed points, re-add the tail
        trail.pop();
        while (committed < want) trail.push(new google.maps.LatLng(path[committed++]));
        while (committed > want) {
          trail.pop();
          committed--;
        }
        trail.push(new google.maps.LatLng(pos));
      }

      vehicleRef.current?.setPosition(pos);

      /* heading: toward the leg we're driving (b carries the a→b bearing) */
      const target = (f > 0 || i === last ? b.bearing : a.bearing) ?? headingRef.current;
      const diff = angleDelta(headingRef.current, target);
      headingRef.current += dt > 0 ? diff * (1 - Math.exp(-dt / TURN_TAU_MS)) : diff;
      if (rotationElRef.current) {
        rotationElRef.current.style.transform = `rotate(${headingRef.current - (map.getHeading() ?? 0)}deg)`;
      }

      /* ACC colour (CSS transitions the paint) */
      const accOn = a.acc.toUpperCase() === "ON";
      if (accRef.current !== accOn && vehicleElRef.current) {
        setVehicleAcc(vehicleElRef.current, accOn);
        accRef.current = accOn;
      }

      /* camera: lock on the car like Live; keep the overview until playback moves */
      if (cursor > 0) followArmedRef.current = true;
      if (followRef.current && followArmedRef.current) {
        if (dt > 0) map.moveCamera({ center: pos });
        else map.panTo(pos);
      }
    };

    rendererRef.current = render;
    fitRoute();
    render(initialCursorRef.current, 0);

    return () => {
      if (rendererRef.current === render) rendererRef.current = null;
      full.setMap(null);
      completed.setMap(null);
      start.setMap(null);
      end?.setMap(null);
      vehicleRef.current?.setMap(null);
      vehicleRef.current = null;
      vehicleElRef.current = null;
      rotationElRef.current = null;
      completedRef.current = null;
    };
    // fitRoute only matters on load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, points, rendererRef]);

  // completed line colour follows the theme
  useEffect(() => {
    completedRef.current?.setOptions({ strokeColor: completedColor(dark) });
  }, [dark]);

  return (
    <div className="relative isolate h-full w-full overflow-hidden bg-fog">
      <GoogleMap
        style={MAP_STYLES[mapStyle]}
        zoom={13}
        onReady={setMap}
        onUserInteraction={onUserInteraction}
      />

      <div className="pointer-events-none absolute bottom-4 right-4 z-100 flex flex-col items-end gap-2 max-md:bottom-3 max-md:right-3">
        <MapStyleControl value={mapStyle} onChange={setMapStyle} />

        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-[10px] border border-asphalt/10 bg-card shadow-float">
          <button
            type="button"
            aria-pressed={followVehicle}
            title={followVehicle ? "Stop following vehicle" : "Follow vehicle"}
            onClick={() => onFollowChange?.(!followVehicle)}
            className={[
              "flex size-11 items-center justify-center border-b border-asphalt/10 transition",
              followVehicle ? "bg-primary text-primary-foreground" : "text-asphalt hover:bg-muted",
            ].join(" ")}
          >
            <Crosshair className="size-5" />
          </button>
          <button
            type="button"
            title="Show whole route"
            onClick={() => {
              onFollowChange?.(false);
              fitRoute();
            }}
            className="flex size-11 items-center justify-center text-asphalt transition hover:bg-muted"
          >
            <Maximize2 className="size-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
}
