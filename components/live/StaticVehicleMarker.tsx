"use client";

import { useEffect, useRef } from "react";

import { createVehicleElement, setVehicleAcc, setVehicleLabel } from "./createVehicleIcon";
import { createHtmlMarker } from "./HtmlMarker";

import type { ApiDevice } from "./types";

interface StaticVehicleMarkerProps {
  map: google.maps.Map;
  device: ApiDevice;
  selected?: boolean;
  onSelect?: (device: ApiDevice) => void;
}

type HtmlMarker = ReturnType<typeof createHtmlMarker>;

/**
 * Non-selected vehicle. Created once per device; position, heading and ACC
 * colour follow later list refreshes (sultan's version never moved).
 */
export default function StaticVehicleMarker({
  map,
  device,
  selected = false,
  onSelect,
}: StaticVehicleMarkerProps) {
  const markerRef = useRef<HtmlMarker | null>(null);
  const elementRef = useRef<HTMLElement | null>(null);
  const onSelectRef = useRef(onSelect);
  const deviceRef = useRef(device);

  useEffect(() => {
    onSelectRef.current = onSelect;
    deviceRef.current = device;
  });

  const lat = Number(device.geo?.lat);
  const lng = Number(device.geo?.lng);
  const bearing = Number(device.geo?.bearing ?? 0);
  const accOn = device.geo?.acc === "ON";
  const valid = Number.isFinite(lat) && Number.isFinite(lng);
  const label = device.registration_number || device.id || "";

  /* create / destroy */
  useEffect(() => {
    if (!valid) return;

    const element = createVehicleElement(bearing, accOn, selected, label);
    elementRef.current = element;

    const marker = createHtmlMarker({
      map,
      element,
      position: { lat, lng },
      onClick: () => onSelectRef.current?.(deviceRef.current),
    });
    markerRef.current = marker;

    return () => {
      marker.setMap(null);
      markerRef.current = null;
      elementRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, device.id, valid]);

  /* follow refreshed geo */
  useEffect(() => {
    if (!valid || !markerRef.current) return;
    markerRef.current.setPosition({ lat, lng });

    const el = elementRef.current;
    if (el) {
      setVehicleAcc(el, accOn);
      if (label) setVehicleLabel(el, label);
      const rot = el.querySelector<HTMLElement>(".sultan-vehicle-rotation");
      if (rot) rot.style.transform = `rotate(${bearing - (map.getHeading() ?? 0)}deg)`;
    }
  }, [lat, lng, bearing, accOn, label, valid, map]);

  return null;
}
