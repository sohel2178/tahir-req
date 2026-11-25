"use client";

import { useTheme } from "next-themes";

/** Night palette for Google Maps, tuned to the Tiktiki dark theme. */
const DARK_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#13212d" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0b1620" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8a9bab" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#b6c4d1" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#7f8f9e" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#16302a" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#24394b" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1a2c3a" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9aabba" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#2f4b62" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#1d3243" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#1d2f3d" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0a2a3f" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4d6a80" }] },
];

export function useMapStyles(): google.maps.MapTypeStyle[] | undefined {
  const { resolvedTheme } = useTheme();
  return resolvedTheme === "dark" ? DARK_STYLES : undefined;
}
