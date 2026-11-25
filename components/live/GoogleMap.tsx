"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useJsApiLoader } from "@react-google-maps/api";
import { LOADER_OPTIONS } from "@/lib/googleMaps";

/* ================================================================ */
/* Types                                                            */
/* ================================================================ */

export interface GoogleMapStyle {
  mapTypeId: string;

  /*
   * Vector Map ID. Cloud-based styles are attached to it
   * in the Google Cloud Console.
   */
  mapId: string;

  colorScheme?: "LIGHT" | "DARK";
}

interface GoogleMapProps {
  children?: ReactNode;

  center?: google.maps.LatLngLiteral;

  zoom?: number;

  style?: GoogleMapStyle;

  onReady?: (map: google.maps.Map) => void;

  onUserInteraction?: () => void;
}

interface GoogleMapContextValue {
  map: google.maps.Map | null;
}

/* ================================================================ */
/* Context                                                          */
/* ================================================================ */

const GoogleMapContext = createContext<GoogleMapContextValue>({
  map: null,
});

export function useGoogleMap() {
  return useContext(GoogleMapContext);
}

/* ================================================================ */
/* Component                                                        */
/* ================================================================ */

export default function GoogleMap({
  children,

  center = { lat: 23.8103, lng: 90.4125 },

  zoom = 12,

  style = { mapTypeId: "roadmap", mapId: "DEMO_MAP_ID" },

  onReady,

  onUserInteraction,
}: GoogleMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { mapId, colorScheme } = style;

  const mapRef = useRef<google.maps.Map | null>(null);

  const [map, setMap] = useState<google.maps.Map | null>(null);

  const { isLoaded, loadError } = useJsApiLoader(LOADER_OPTIONS);

  /*
   * Camera of the previous instance, kept when the map has to be
   * recreated (mapId and colorScheme can only be set at creation).
   */
  const cameraRef = useRef<{
    center: google.maps.LatLngLiteral;
    zoom: number;
  } | null>(null);

  /*
   * Latest props for the create effect, without making them
   * dependencies (changing them must not recreate the map).
   */
  const initialRef = useRef({ center, zoom, mapTypeId: style.mapTypeId });

  useEffect(() => {
    initialRef.current = { center, zoom, mapTypeId: style.mapTypeId };
  }, [center, zoom, style.mapTypeId]);

  /*
   * Keep the latest callbacks without recreating the map.
   */
  const onReadyRef = useRef(onReady);
  const onUserInteractionRef = useRef(onUserInteraction);

  useEffect(() => {
    onReadyRef.current = onReady;
    onUserInteractionRef.current = onUserInteraction;
  }, [onReady, onUserInteraction]);

  /* ============================================================ */
  /* Create Map                                                    */
  /* ============================================================ */

  useEffect(() => {
    const container = containerRef.current;

    if (!container || !isLoaded) {
      return;
    }

    let cancelled = false;

    let idleListener: google.maps.MapsEventListener | null = null;

    let dragListener: google.maps.MapsEventListener | null = null;

    /* ---------------------------------------------------------- */
    /* User Interaction                                           */
    /* ---------------------------------------------------------- */

    /*
     * Google's zoom_changed also fires for programmatic zoom,
     * so real user input is detected from DOM events instead.
     */
    const handleUserInteraction = () => {
      onUserInteractionRef.current?.();
    };

    container.addEventListener("wheel", handleUserInteraction, {
      passive: true,
    });

    container.addEventListener("dblclick", handleUserInteraction);

    container.addEventListener("touchstart", handleUserInteraction, {
      passive: true,
    });


    /*
     * Each instance gets its own element so a recreated map
     * never shares DOM with the one being torn down.
     */
    const mapElement = document.createElement("div");

    mapElement.style.position = "absolute";
    mapElement.style.inset = "0";

    container.appendChild(mapElement);

    Promise.all([
      google.maps.importLibrary("maps") as Promise<google.maps.MapsLibrary>,
      google.maps.importLibrary("marker"),
    ])
      .then(([{ Map }]) => {
        if (cancelled) {
          return;
        }

        const initial = initialRef.current;

        const camera = cameraRef.current;

        const mapInstance = new Map(mapElement, {
          center: camera?.center ?? initial.center,

          zoom: camera?.zoom ?? initial.zoom,

          /*
           * roadmap is the default. Setting it explicitly on a map
           * with a mapId triggers a Google console warning.
           */
          ...(initial.mapTypeId !== "roadmap" && {
            mapTypeId: initial.mapTypeId,
          }),

          mapId,

          /*
           * Vector (WebGL) rendering supports sub-pixel camera
           * positions, so following a vehicle every frame is smooth.
           */
          renderingType: "VECTOR",

          colorScheme: colorScheme ?? "LIGHT",

          disableDefaultUI: true,

          gestureHandling: "greedy",

          clickableIcons: false,
        });

        mapRef.current = mapInstance;

        /* ------------------------------------------------------ */
        /* Map Loaded                                              */
        /* ------------------------------------------------------ */

        idleListener = google.maps.event.addListenerOnce(
          mapInstance,
          "idle",
          () => {
            if (cancelled) {
              return;
            }

            console.log("[GoogleMap] Map loaded.");

            setMap(mapInstance);

            onReadyRef.current?.(mapInstance);
          },
        );

        /*
         * dragstart only fires for real user drags.
         */
        dragListener = mapInstance.addListener(
          "dragstart",
          handleUserInteraction,
        );
      })
      .catch((error) => {
        console.error("[GoogleMap] Failed to load Google Maps:", error);
      });

    /* ---------------------------------------------------------- */
    /* Cleanup                                                     */
    /* ---------------------------------------------------------- */

    return () => {
      cancelled = true;

      idleListener?.remove();

      dragListener?.remove();

      container.removeEventListener("wheel", handleUserInteraction);

      container.removeEventListener("dblclick", handleUserInteraction);

      container.removeEventListener("touchstart", handleUserInteraction);

      const oldMap = mapRef.current;

      if (oldMap) {
        const oldCenter = oldMap.getCenter();

        cameraRef.current = {
          center: oldCenter
            ? { lat: oldCenter.lat(), lng: oldCenter.lng() }
            : initialRef.current.center,
          zoom: oldMap.getZoom() ?? initialRef.current.zoom,
        };

        google.maps.event.clearInstanceListeners(oldMap);
      }

      mapElement.remove();

      mapRef.current = null;

      setMap(null);
    };
  }, [mapId, colorScheme, isLoaded]);

  /* ============================================================ */
  /* Change Map Style                                             */
  /* ============================================================ */

  useEffect(() => {
    if (!map) {
      return;
    }

    /*
     * Only set the type when it actually changes, to avoid
     * Google's "preregistered map type … mapId" warning.
     */
    if (map.getMapTypeId() !== style.mapTypeId) {
      map.setMapTypeId(style.mapTypeId);
    }
  }, [map, style.mapTypeId]);

  /* ============================================================ */
  /* Render                                                        */
  /* ============================================================ */

  return (
    <GoogleMapContext.Provider value={{ map }}>
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted p-6 text-center text-sm text-muted-foreground">
          Google Maps failed to load. Check NEXT_PUBLIC_GOOGLE_MAPS_API_KEY.
        </div>
      )}

      {map && children}
    </GoogleMapContext.Provider>
  );
}
