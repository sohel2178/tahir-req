/**
 * Single Google Maps loader config. Every useJsApiLoader call MUST use this
 * object — the loader throws if called again with different options.
 * Extra libraries (marker, geometry…) are pulled lazily via google.maps.importLibrary.
 */
export const LOADER_OPTIONS = {
  id: "google-map-script",
  googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "",
};

export const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
