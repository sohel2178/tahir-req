"use client";

import { useCallback, useEffect, useRef } from "react";

import type { ApiDevice } from "./types";

import { createVehicleElement, setVehicleAcc } from "./createVehicleIcon";
import { createHtmlMarker, type HtmlMarker } from "./HtmlMarker";
import { reverseGeocode } from "@/lib/reverseGeocode";
import {
  renderVehicleInfoHtml,
  type VehicleInfoOptions,
} from "./vehicleInfoHtml";
import { setLiveHeading, setLiveSpeed } from "./liveSpeed";
import { isMobileViewport } from "./viewport";
import { ADDRESS_REFRESH_DISTANCE_M, distanceMeters, type LatLng } from "./geo";


const MAX_TRAIL_POINTS = 1500;

/** Trail uses the theme primary colour (navy / light navy in dark). */
function trailColor() {
  if (typeof document === "undefined") return "#16364d";
  // Maps polylines need hex/rgb (no oklch)
  return document.documentElement.classList.contains("dark") ? "#6fb3dc" : "#16364d";
}

/* ========================================================================== */
/* Types                                                                      */
/* ========================================================================== */

type Map = google.maps.Map;

type Popup = google.maps.InfoWindow;

interface GeoData {
  lat?: number;
  lng?: number;
  speed?: number;
  bearing?: number | null;
  acc?: string;
  servertime?: string;
  devicetime?: string;
  milage?: number;
}

interface AnimatedVehicleMarkerProps {
  map: Map;

  device: ApiDevice;

  geo: GeoData;

  selected?: boolean;

  followVehicle?: boolean;

  animationDuration?: number;

  onSelect?: (device: ApiDevice) => void;

  onAnimationDurationChange?: (duration: number) => void;

  /*
   * Open the info window as soon as this marker exists.
   * Set when the car was clicked on the map.
   */
  showPopup?: boolean;

  onPopupClose?: () => void;

  /*
   * Show the SIM number in the info window (admin only).
   */
  showSimNumber?: boolean;
}

interface Coordinate {
  lat: number;
  lng: number;
}

/* ========================================================================== */
/* Constants                                                                  */
/* ========================================================================== */

/*
 * Same base duration as Android:
 *
 * ANIMATION_DURATION = 10000
 */
const DEFAULT_ANIMATION_DURATION = 10_000;

/*
 * Never allow an animation to become ridiculously fast.
 */
const MIN_ANIMATION_DURATION = 250;

/*
 * Never allow a normal animation to exceed the configured
 * base duration.
 */
const MAX_ANIMATION_DURATION = 10_000;

/*
 * Position comparison tolerance.
 */
const POSITION_EPSILON = 0.0000001;

/*
 * Minimum time between trail updates during animation.
 *
 * Redrawing the polyline every frame makes it shimmer.
 * The trail end stays hidden under the vehicle icon.
 */
const PATH_UPDATE_INTERVAL = 100;

/*
 * Segments shorter than this (meters) are treated as GPS jitter:
 * their direction is meaningless and would spin the icon.
 */
const MIN_BEARING_DISTANCE = 3;

/* ========================================================================== */
/* Helpers                                                                    */
/* ========================================================================== */

/**
 * Calculate geographic bearing from A → B.
 */
function calculateBearing(from: Coordinate, to: Coordinate): number {
  const lat1 = (from.lat * Math.PI) / 180;

  const lat2 = (to.lat * Math.PI) / 180;

  const deltaLng = ((to.lng - from.lng) * Math.PI) / 180;

  const y = Math.sin(deltaLng) * Math.cos(lat2);

  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);

  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * TRUE LINEAR INTERPOLATION.
 *
 * 0   = start
 * 0.5 = halfway
 * 1   = destination
 */
function interpolate(
  from: Coordinate,
  to: Coordinate,
  progress: number,
): Coordinate {
  return {
    lat: from.lat + (to.lat - from.lat) * progress,

    lng: from.lng + (to.lng - from.lng) * progress,
  };
}

/**
 * Get GPS timestamp.
 *
 * Device time is preferred.
 */
function getGeoTime(geo: GeoData | null): number {
  if (!geo) {
    return 0;
  }

  const deviceTime = geo.devicetime ? Date.parse(geo.devicetime) : 0;

  if (Number.isFinite(deviceTime) && deviceTime > 0) {
    return deviceTime;
  }

  const serverTime = geo.servertime ? Date.parse(geo.servertime) : 0;

  if (Number.isFinite(serverTime) && serverTime > 0) {
    return serverTime;
  }

  return 0;
}

/**
 * Convert GeoData → Coordinate.
 */
function getCoordinate(geo: GeoData | null): Coordinate | null {
  if (!geo) {
    return null;
  }

  const lat = Number(geo.lat);

  const lng = Number(geo.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return {
    lat,
    lng,
  };
}

/**
 * Check whether two positions are effectively identical.
 */
function isSamePosition(a: Coordinate, b: Coordinate): boolean {
  return (
    Math.abs(a.lat - b.lat) < POSITION_EPSILON &&
    Math.abs(a.lng - b.lng) < POSITION_EPSILON
  );
}

/**
 * Insert GPS packet into queue in chronological order.
 *
 * This mirrors the Android implementation:
 *
 * insertGeoSortedByTime()
 */
function insertGeoSorted(queue: GeoData[], geo: GeoData) {
  const newTime = getGeoTime(geo);

  /*
   * If timestamp is unavailable,
   * append to the end.
   */
  if (!newTime) {
    queue.push(geo);
    return;
  }

  /*
   * Ignore exact duplicate timestamp.
   */
  const duplicate = queue.some((item) => getGeoTime(item) === newTime);

  if (duplicate) {
    return;
  }

  let index = 0;

  while (index < queue.length) {
    const existingTime = getGeoTime(queue[index]);

    if (existingTime && newTime < existingTime) {
      break;
    }

    index++;
  }

  queue.splice(index, 0, geo);
}

/* ========================================================================== */
/* Component                                                                  */
/* ========================================================================== */

export default function AnimatedVehicleMarker({
  map,
  device,
  geo,
  selected = false,
  followVehicle = false,
  animationDuration = DEFAULT_ANIMATION_DURATION,
  onSelect,
  onAnimationDurationChange,
  showPopup = false,
  onPopupClose,
  showSimNumber = false,
}: AnimatedVehicleMarkerProps) {
  /* ---------------------------------------------------------------------- */
  /* Marker                                                                  */
  /* ---------------------------------------------------------------------- */

  const markerRef = useRef<HtmlMarker | null>(null);

  const elementRef = useRef<HTMLDivElement | null>(null);

  /* ---------------------------------------------------------------------- */
  /* Popup                                                                   */
  /* ---------------------------------------------------------------------- */

  const popupRef = useRef<Popup | null>(null);

  const popupOpenRef = useRef(false);

  const showSimNumberRef = useRef(showSimNumber);

  useEffect(() => {
    showSimNumberRef.current = showSimNumber;
  }, [showSimNumber]);

  /* ---------------------------------------------------------------------- */
  /* Speed / Heading shown to the user                                      */
  /* ---------------------------------------------------------------------- */

  /*
   * Animated speed. Shared with the selected-vehicle overlay
   * through liveSpeed.ts so both show the same number.
   */
  const displayedSpeedRef = useRef(0);

  const speedFrameRef = useRef<number | null>(null);

  /*
   * Direction of travel worked out from consecutive GPS points.
   * Never taken from the device's bearing field. Null until the
   * vehicle has moved far enough to measure.
   */
  const headingRef = useRef<number | null>(null);

  /*
   * Values for the info window that come from the marker,
   * not from the GPS packet.
   */
  const getPopupOptions = useCallback(
    (): VehicleInfoOptions => ({
      speed: displayedSpeedRef.current,
      heading: headingRef.current,
      showSimNumber: showSimNumberRef.current,
    }),
    [],
  );

  /* ---------------------------------------------------------------------- */
  /* Popup Address                                                          */
  /* ---------------------------------------------------------------------- */

  const popupAddressRef = useRef("Loading address...");

  const popupAddressRequestRef = useRef(0);

  /*
   * Where the shown address was fetched, and where an in-flight
   * lookup was started. A new lookup only happens 200 m+ from both.
   */
  const addressPointRef = useRef<LatLng | null>(null);

  const pendingAddressPointRef = useRef<LatLng | null>(null);

  /* ====================================================================== */
  /* Popup Address                                                          */
  /* ====================================================================== */

  const loadPopupAddress = useCallback(
    async (popup: Popup, popupGeo: GeoData) => {
      const latitude = Number(popupGeo.lat);

      const longitude = Number(popupGeo.lng);

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        popupAddressRef.current = "Location unavailable";

        updatePopupContent(
          popup,
          device,
          popupGeo,
          popupAddressRef.current,
          getPopupOptions(),
        );

        return;
      }

      const point = { lat: latitude, lng: longitude };

      /*
       * Only look up again once the vehicle is 200 m+ from where the
       * current (or in-flight) address was fetched.
       */
      const reference =
        pendingAddressPointRef.current ?? addressPointRef.current;

      if (
        reference &&
        distanceMeters(reference, point) < ADDRESS_REFRESH_DISTANCE_M
      ) {
        return;
      }

      pendingAddressPointRef.current = point;

      /*
       * Unique request ID.
       *
       * Prevents an old reverse-geocoding request
       * from overwriting a newer one.
       */
      const requestId = ++popupAddressRequestRef.current;

      /*
       * Keep showing the previous address while the new one loads.
       */
      if (!addressPointRef.current) {
        popupAddressRef.current = "Loading address...";

        updatePopupContent(
          popup,
          device,
          popupGeo,
          popupAddressRef.current,
          getPopupOptions(),
        );
      }

      try {
        const address = await reverseGeocode(latitude, longitude);

        /*
         * Ignore old request.
         */
        if (requestId !== popupAddressRequestRef.current) {
          return;
        }

        /*
         * Popup was closed while
         * reverse geocoding was running.
         */
        if (!popupOpenRef.current) {
          return;
        }

        popupAddressRef.current = address || "Address unavailable";

        addressPointRef.current = point;

        pendingAddressPointRef.current = null;

        /*
         * Keep the latest popup GPS data.
         */
        const currentGeo = currentGeoRef.current ?? popupGeo;

        updatePopupContent(
          popup,
          device,
          currentGeo,
          popupAddressRef.current,
          getPopupOptions(),
        );
      } catch (error) {
        console.error("[ADDRESS] Reverse geocoding failed:", error);

        if (requestId !== popupAddressRequestRef.current) {
          return;
        }

        if (!popupOpenRef.current) {
          return;
        }

        /*
         * Don't retry on every packet; wait for the next 200 m.
         */
        addressPointRef.current = point;

        pendingAddressPointRef.current = null;

        popupAddressRef.current = "Address unavailable";

        updatePopupContent(
          popup,
          device,
          currentGeoRef.current ?? popupGeo,
          popupAddressRef.current,
          getPopupOptions(),
        );
      }
    },
    [device, getPopupOptions],
  );

  /* ---------------------------------------------------------------------- */
  /* Lifecycle                                                               */
  /* ---------------------------------------------------------------------- */

  const mountedRef = useRef(false);

  const initializedDeviceRef = useRef<string | null>(null);

  /* ---------------------------------------------------------------------- */
  /* Follow Vehicle                                                          */
  /* ---------------------------------------------------------------------- */

  /*
   * Keep follow mode in a ref so an already-running animation
   * immediately respects ON/OFF changes.
   */
  const followVehicleRef = useRef(followVehicle);

  useEffect(() => {
    followVehicleRef.current = followVehicle;
  }, [followVehicle]);

  /* ---------------------------------------------------------------------- */
  /* Popup Requests                                                          */
  /* ---------------------------------------------------------------------- */

  /*
   * Set by the init effect; lets showPopup open the info window
   * that effect created.
   */
  const openPopupRef = useRef<(() => void) | null>(null);

  const onPopupCloseRef = useRef(onPopupClose);

  useEffect(() => {
    onPopupCloseRef.current = onPopupClose;
  }, [onPopupClose]);

  /* ---------------------------------------------------------------------- */
  /* GPS                                                                      */
  /* ---------------------------------------------------------------------- */

  /**
   * Last GPS packet whose animation has completed.
   *
   * Equivalent to Android's lastLatLng/committed state.
   */
  const lastGeoRef = useRef<GeoData | null>(null);

  /**
   * GPS packet currently being animated.
   */
  const targetGeoRef = useRef<GeoData | null>(null);

  /**
   * GPS packets received while animation is running.
   *
   * IMPORTANT:
   *
   * This is a QUEUE, just like Android:
   *
   * List<Geo> pendingGeos
   */
  const pendingGeosRef = useRef<GeoData[]>([]);

  /**
   * Latest GPS packet accepted from Firebase.
   *
   * Used only for rejecting old packets.
   */
  const latestReceivedGeoRef = useRef<GeoData | null>(null);

  /**
   * Current visual marker position.
   */
  const positionRef = useRef<Coordinate | null>(null);

  /**
   * Current popup GPS data.
   */
  const currentGeoRef = useRef<GeoData | null>(null);

  /**
   * Current marker bearing.
   */
  const bearingRef = useRef(0);

  /* ---------------------------------------------------------------------- */
  /* Animation                                                               */
  /* ---------------------------------------------------------------------- */

  const animationFrameRef = useRef<number | null>(null);

  const isAnimatingRef = useRef(false);

  const animationStartPositionRef = useRef<Coordinate | null>(null);

  const animationTargetPositionRef = useRef<Coordinate | null>(null);

  const animationStartedAtRef = useRef(0);

  const animationDurationRef = useRef(DEFAULT_ANIMATION_DURATION);

  /* ---------------------------------------------------------------------- */
  /* Path                                                                    */
  /* ---------------------------------------------------------------------- */

  /**
   * Permanent travelled path.
   */
  const pathRef = useRef<google.maps.Polyline | null>(null);

  /* ====================================================================== */
  /* Marker Position                                                        */
  /* ====================================================================== */

  const setMarkerPosition = useCallback((position: Coordinate) => {
    const marker = markerRef.current;

    if (!marker) {
      return;
    }

    marker.setPosition({ lat: position.lat, lng: position.lng });
  }, []);

  /* ====================================================================== */
  /* Update Path                                                             */
  /* ====================================================================== */

  const lastPathUpdateRef = useRef(0);

  const updatePath = useCallback((position: Coordinate, force = false) => {
    const polyline = pathRef.current;

    if (!polyline) {
      return;
    }

    const now = performance.now();

    /*
     * Throttle trail redraws during animation.
     */
    if (!force && now - lastPathUpdateRef.current < PATH_UPDATE_INTERVAL) {
      return;
    }

    lastPathUpdateRef.current = now;

    const coordinates = polyline.getPath();

    const length = coordinates.getLength();

    const last = length > 0 ? coordinates.getAt(length - 1) : null;

    /*
     * Avoid duplicate coordinates.
     */
    if (
      last &&
      Math.abs(last.lng() - position.lng) < POSITION_EPSILON &&
      Math.abs(last.lat() - position.lat) < POSITION_EPSILON
    ) {
      return;
    }

    /*
     * Add current interpolated position.
     */
    coordinates.push(new google.maps.LatLng(position.lat, position.lng));

    // keep the trail bounded while a vehicle stays selected for hours
    while (coordinates.getLength() > MAX_TRAIL_POINTS) {
      coordinates.removeAt(0);
    }
  }, []);

  /* ====================================================================== */
  /* Initialize Path                                                        */
  /* ====================================================================== */

  const initializePath = useCallback(
    (position: Coordinate) => {
      /*
       * Remove stale path.
       */
      pathRef.current?.setMap(null);

      lastPathUpdateRef.current = 0;

      pathRef.current = new google.maps.Polyline({
        map,

        path: [{ lat: position.lat, lng: position.lng }],

        strokeColor: trailColor(),

        strokeWeight: 10,

        strokeOpacity: 0.85,

        clickable: false,
      });
    },
    [map],
  );

  /* ====================================================================== */
  /* Remove Path                                                            */
  /* ====================================================================== */

  const removePath = useCallback(() => {
    pathRef.current?.setMap(null);

    pathRef.current = null;
  }, []);

  /* ====================================================================== */
  /* Marker Appearance                                                      */
  /* ====================================================================== */

  const updateMarkerAppearance = useCallback(
    (bearing: number, accOn: boolean) => {
      const element = elementRef.current;

      if (!element) {
        return;
      }

      const rotationElement = element.querySelector(".sultan-vehicle-rotation");

      if (rotationElement instanceof HTMLElement) {
        /*
         * Bearing is relative to north; compensate for a rotated map.
         */
        const heading = map.getHeading() ?? 0;

        const rotation = Number.isFinite(bearing) ? bearing - heading : 0;

        rotationElement.style.transform = `rotate(${rotation}deg)`;

        rotationElement.style.transformOrigin = "center center";
      }

      setVehicleAcc(element, accOn);
    },
    [map],
  );

  /* ====================================================================== */
  /* Popup                                                                   */
  /* ====================================================================== */

  // const updatePopup = useCallback(
  //   (popup: Popup) => {
  //     const currentGeo = currentGeoRef.current ?? geo;

  //     updatePopupContent(popup, device, currentGeo);
  //   },
  //   [device, geo],
  // );

  const updatePopup = useCallback(
    (popup: Popup) => {
      const currentGeo = currentGeoRef.current ?? geo;

      updatePopupContent(
        popup,
        device,
        currentGeo,
        popupAddressRef.current,
        getPopupOptions(),
      );

      /*
       * Keep the info window attached to the moving vehicle.
       */
      const position = positionRef.current;

      if (position) {
        popup.setPosition({ lat: position.lat, lng: position.lng });
      }
    },
    [device, geo, getPopupOptions],
  );

  /* ====================================================================== */
  /* Stop Animation                                                         */
  /* ====================================================================== */

  const stopAnimation = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);

      animationFrameRef.current = null;
    }

    isAnimatingRef.current = false;

    animationStartPositionRef.current = null;

    animationTargetPositionRef.current = null;

    targetGeoRef.current = null;

    pendingGeosRef.current = [];
  }, []);

  /* ====================================================================== */
  /* Animation                                                               */
  /* ====================================================================== */

  /* ====================================================================== */
  /* Speed Animation                                                        */
  /* ====================================================================== */

  /*
   * Ease speed toward the new packet's value over the same time the
   * car takes to drive that leg (ease-out cubic, as the overlay used).
   */
  const startSpeedAnimation = useCallback(
    (targetSpeed: unknown, duration: number) => {
      const target = Math.max(0, Number(targetSpeed) || 0);

      const from = displayedSpeedRef.current;

      if (speedFrameRef.current !== null) {
        cancelAnimationFrame(speedFrameRef.current);

        speedFrameRef.current = null;
      }

      const publish = (value: number) => {
        displayedSpeedRef.current = value;

        setLiveSpeed(device.id, value);

        if (popupOpenRef.current && popupRef.current) {
          updatePopup(popupRef.current);
        }
      };

      if (Math.round(from) === Math.round(target)) {
        publish(target);

        return;
      }

      const startedAt = performance.now();

      const total = Math.max(1, duration);

      const step = (time: number) => {
        const progress = Math.min(Math.max(time - startedAt, 0) / total, 1);

        const eased = 1 - Math.pow(1 - progress, 3);

        publish(from + (target - from) * eased);

        speedFrameRef.current =
          progress < 1 ? requestAnimationFrame(step) : null;
      };

      speedFrameRef.current = requestAnimationFrame(step);
    },
    [device.id, updatePopup],
  );

  const animateToGeoRef = useRef<((nextGeo: GeoData) => void) | null>(null);

  const animateToGeo = useCallback(
    (nextGeo: GeoData) => {
      const marker = markerRef.current;

      if (!marker || !mountedRef.current) {
        return;
      }

      const target = getCoordinate(nextGeo);

      if (!target) {
        return;
      }

      const current = positionRef.current;

      /* ================================================================ */
      /* First Position                                                    */
      /* ================================================================ */

      if (!current) {
        positionRef.current = target;

        lastGeoRef.current = nextGeo;

        currentGeoRef.current = nextGeo;

        setMarkerPosition(target);

        updatePath(target, true);

        startSpeedAnimation(nextGeo.speed, animationDurationRef.current);

        return;
      }

      /* ================================================================ */
      /* Same Position                                                     */
      /* ================================================================ */

      if (isSamePosition(current, target)) {
        positionRef.current = target;

        lastGeoRef.current = nextGeo;

        currentGeoRef.current = nextGeo;

        setMarkerPosition(target);

        startSpeedAnimation(nextGeo.speed, animationDurationRef.current);

        return;
      }

      /* ================================================================ */
      /* Bearing                                                           */
      /* ================================================================ */

      /*
       * Face the direction of travel. For tiny (jitter) moves
       * fall back to the device bearing, else keep the previous one.
       */
      if (distanceMeters(current, target) >= MIN_BEARING_DISTANCE) {
        const movementBearing = calculateBearing(current, target);

        if (Number.isFinite(movementBearing)) {
          bearingRef.current = movementBearing;

          headingRef.current = movementBearing;

          setLiveHeading(device.id, movementBearing);
        }
      } else {
        const deviceBearing = Number(nextGeo.bearing);

        if (nextGeo.bearing != null && Number.isFinite(deviceBearing)) {
          bearingRef.current = deviceBearing;
        }
      }

      updateMarkerAppearance(bearingRef.current, nextGeo.acc === "ON");

      /* ================================================================ */
      /* ANDROID-STYLE ANIMATION DURATION                                 */
      /* ================================================================ */

      const pendingCount = pendingGeosRef.current.length;

      const baseDuration = Math.max(
        MIN_ANIMATION_DURATION,
        Math.min(
          animationDuration || DEFAULT_ANIMATION_DURATION,
          MAX_ANIMATION_DURATION,
        ),
      );

      /*
       * EXACT ANDROID LOGIC:
       *
       * if (pendingGeos.size() > 1) {
       *     duration =
       *         ANIMATION_DURATION /
       *         pendingGeos.size();
       * } else {
       *     duration =
       *         ANIMATION_DURATION;
       * }
       */
      let duration = baseDuration;

      if (pendingCount > 1) {
        duration = Math.floor(baseDuration / pendingCount);
      }

      /*
       * Never go below minimum duration.
       */
      duration = Math.max(MIN_ANIMATION_DURATION, duration);

      animationDurationRef.current = duration;

      startSpeedAnimation(nextGeo.speed, duration);

      onAnimationDurationChange?.(duration);

      /* ================================================================ */
      /* Animation State                                                   */
      /* ================================================================ */

      animationStartPositionRef.current = current;

      animationTargetPositionRef.current = target;

      animationStartedAtRef.current = performance.now();

      targetGeoRef.current = nextGeo;

      isAnimatingRef.current = true;

      /* ================================================================ */
      /* Animation Frame                                                  */
      /* ================================================================ */

      const animate = (timestamp: number) => {
        if (!mountedRef.current || !markerRef.current) {
          animationFrameRef.current = null;
          isAnimatingRef.current = false;
          return;
        }

        const start = animationStartPositionRef.current;
        const destination = animationTargetPositionRef.current;

        if (!start || !destination) {
          animationFrameRef.current = null;
          isAnimatingRef.current = false;
          return;
        }

        const elapsed = timestamp - animationStartedAtRef.current;

        const currentDuration = Math.max(1, animationDurationRef.current);

        /*
         * TRUE LINEAR PROGRESS
         *
         * Same behavior as Android:
         * ValueAnimator + LinearInterpolator
         */
        const progress = Math.min(elapsed / currentDuration, 1);

        /*
         * Linear interpolation.
         * NO easing.
         */
        const current = interpolate(start, destination, progress);

        /* ------------------------------------------------------------ */
        /* Marker                                                       */
        /* ------------------------------------------------------------ */

        markerRef.current.setPosition({ lat: current.lat, lng: current.lng });

        positionRef.current = current;

        /* ------------------------------------------------------------ */
        /* Path                                                         */
        /* ------------------------------------------------------------ */

        updatePath(current);

        /* ------------------------------------------------------------ */
        /* Follow Vehicle                                               */
        /* ------------------------------------------------------------ */

        /*
         * Read from ref so the follow toggle
         * can change while animation is running.
         */
        if (followVehicleRef.current) {
          /*
           * Vector map: fractional centers render smoothly,
           * keeping the vehicle locked at the center.
           */
          map.moveCamera({
            center: { lat: current.lat, lng: current.lng },
          });
        }

        /* ------------------------------------------------------------ */
        /* Popup                                                        */
        /* ------------------------------------------------------------ */

        if (popupOpenRef.current && popupRef.current) {
          /*
           * nextGeo is the GeoData currently being animated.
           * It is NOT the result of Array.shift().
           */
          currentGeoRef.current = nextGeo;

          updatePopup(popupRef.current);
        }

        /* ------------------------------------------------------------ */
        /* Continue Animation                                           */
        /* ------------------------------------------------------------ */

        if (progress < 1 && mountedRef.current) {
          animationFrameRef.current = requestAnimationFrame(animate);

          return;
        }

        /* ============================================================ */
        /* Animation Finished                                           */
        /* ============================================================ */

        /*
         * Commit exact destination position.
         */
        positionRef.current = destination;

        /*
         * nextGeo is guaranteed to be GeoData
         * because it is the argument of animateToGeo().
         */
        lastGeoRef.current = nextGeo;
        currentGeoRef.current = nextGeo;

        targetGeoRef.current = null;

        animationStartPositionRef.current = null;
        animationTargetPositionRef.current = null;

        /*
         * Ensure exact final marker position.
         */
        markerRef.current.setPosition({
          lat: destination.lat,
          lng: destination.lng,
        });

        /*
         * Ensure exact final path point.
         */
        updatePath(destination, true);

        animationFrameRef.current = null;
        isAnimatingRef.current = false;

        /* ============================================================ */
        /* Play Next Queued GPS                                         */
        /* ============================================================ */

        if (pendingGeosRef.current.length === 0) {
          return;
        }

        /*
         * IMPORTANT:
         *
         * Array.shift() returns:
         *
         * GeoData | undefined
         *
         * Therefore use a different variable name
         * and check it before using it.
         */
        const queuedGeo = pendingGeosRef.current.shift();

        if (!queuedGeo) {
          return;
        }

        /* ------------------------------------------------------------ */
        /* Check Timestamp                                              */
        /* ------------------------------------------------------------ */

        const queuedTime = getGeoTime(queuedGeo);

        const completedTime = getGeoTime(lastGeoRef.current);

        /*
         * Only animate packets newer than
         * the last completed GPS packet.
         */
        if (
          queuedTime === 0 ||
          completedTime === 0 ||
          queuedTime > completedTime
        ) {
          animateToGeoRef.current?.(queuedGeo);

          return;
        }

        /* ------------------------------------------------------------ */
        /* Skip Stale Packet                                            */
        /* ------------------------------------------------------------ */

        /*
         * The queued packet is older than
         * the last completed packet.
         *
         * Keep removing stale packets until
         * we find a valid newer packet.
         */
        while (pendingGeosRef.current.length > 0) {
          const followingGeo = pendingGeosRef.current.shift();

          if (!followingGeo) {
            break;
          }

          const followingTime = getGeoTime(followingGeo);

          if (
            followingTime === 0 ||
            completedTime === 0 ||
            followingTime > completedTime
          ) {
            animateToGeoRef.current?.(followingGeo);

            return;
          }
        }
      };

      animationFrameRef.current = requestAnimationFrame(animate);
    },
    [
      animationDuration,
      device.id,
      map,
      onAnimationDurationChange,
      setMarkerPosition,
      startSpeedAnimation,
      updateMarkerAppearance,
      updatePath,
      updatePopup,
    ],
  );

  animateToGeoRef.current = animateToGeo;

  /* ====================================================================== */
  /* Initialize Marker                                                       */
  /* ====================================================================== */

  useEffect(() => {
    if (!map) {
      return;
    }

    /*
     * Initialize only once per vehicle.
     */
    if (initializedDeviceRef.current === device.id) {
      return;
    }

    const initial = getCoordinate(geo);

    if (!initial) {
      return;
    }

    initializedDeviceRef.current = device.id;

    stopAnimation();

    /* -------------------------------------------------------------------- */
    /* Initial GPS State                                                    */
    /* -------------------------------------------------------------------- */

    positionRef.current = initial;

    lastGeoRef.current = geo;

    latestReceivedGeoRef.current = geo;

    currentGeoRef.current = geo;

    pendingGeosRef.current = [];

    const initialBearing = Number(geo.bearing ?? 0);

    bearingRef.current = Number.isFinite(initialBearing) ? initialBearing : 0;

    headingRef.current = null;

    setLiveHeading(device.id, null);

    displayedSpeedRef.current = Math.max(0, Number(geo.speed) || 0);

    setLiveSpeed(device.id, displayedSpeedRef.current);

    /* -------------------------------------------------------------------- */
    /* Vehicle Element                                                      */
    /* -------------------------------------------------------------------- */

    const element = createVehicleElement(
      bearingRef.current,
      geo.acc === "ON",
      selected,
    );

    elementRef.current = element;

    /* -------------------------------------------------------------------- */
    /* Popup                                                                 */
    /* -------------------------------------------------------------------- */

    const popup = new google.maps.InfoWindow({
      maxWidth: 400,
      pixelOffset: new google.maps.Size(0, -(selected ? 56 : 48) / 2 - 8),
    });

    popupRef.current = popup;

    /* -------------------------------------------------------------------- */
    /* Popup Open                                                           */
    /* -------------------------------------------------------------------- */

    const openPopup = () => {
      popupOpenRef.current = true;

      const popupGeo = currentGeoRef.current ?? geo;

      /*
       * First render popup immediately.
       */
      updatePopup(popup);

      popup.open({ map });

      /*
       * Then fetch the address.
       */
      void loadPopupAddress(popup, popupGeo);
    };

    openPopupRef.current = openPopup;

    /* -------------------------------------------------------------------- */
    /* Popup Close                                                          */
    /* -------------------------------------------------------------------- */

    const popupCloseListener = popup.addListener("close", () => {
      popupOpenRef.current = false;

      popupHtmlCache.delete(popup);

      /*
       * Invalidate any running address request.
       */
      popupAddressRequestRef.current++;

      /*
       * The cancelled lookup never landed. Keep the last real address
       * and its point, so reopening nearby reuses it.
       */
      pendingAddressPointRef.current = null;

      onPopupCloseRef.current?.();
    });

    /*
     * Close the popup when the map itself is clicked.
     */
    /*
     * Keep the icon aligned with the road when the map rotates.
     */
    const headingListener = map.addListener("heading_changed", () => {
      updateMarkerAppearance(
        bearingRef.current,
        (currentGeoRef.current ?? geo).acc === "ON",
      );
    });

    const mapClickListener = map.addListener("click", () => {
      popup.close();
    });

    /* -------------------------------------------------------------------- */
    /* Google Maps Marker                                                   */
    /* -------------------------------------------------------------------- */

    const marker = createHtmlMarker({
      map,

      element,

      position: { lat: initial.lat, lng: initial.lng },

      onClick: () => {
        onSelect?.(device);

        /*
         * Phones show the vehicle in the bottom sheet instead.
         */
        if (!isMobileViewport()) {
          openPopup();
        }
      },
    });

    markerRef.current = marker;

    /* -------------------------------------------------------------------- */
    /* Path                                                                  */
    /* -------------------------------------------------------------------- */

    initializePath(initial);

    /* -------------------------------------------------------------------- */
    /* Mounted                                                              */
    /* -------------------------------------------------------------------- */

    mountedRef.current = true;

    /* -------------------------------------------------------------------- */
    /* Initial Follow                                                       */
    /* -------------------------------------------------------------------- */

    if (followVehicleRef.current) {
      map.panTo({ lat: initial.lat, lng: initial.lng });

      map.setZoom(Math.max(map.getZoom() ?? 0, 16));
    }

    /* -------------------------------------------------------------------- */
    /* Cleanup                                                              */
    /* -------------------------------------------------------------------- */

    return () => {
      mountedRef.current = false;

      stopAnimation();

      if (speedFrameRef.current !== null) {
        cancelAnimationFrame(speedFrameRef.current);

        speedFrameRef.current = null;
      }

      popupCloseListener.remove();

      addressPointRef.current = null;

      pendingAddressPointRef.current = null;

      openPopupRef.current = null;

      mapClickListener.remove();

      headingListener.remove();

      popup.close();

      marker.setMap(null);

      removePath();

      popupRef.current = null;

      markerRef.current = null;

      elementRef.current = null;

      initializedDeviceRef.current = null;

      lastGeoRef.current = null;

      latestReceivedGeoRef.current = null;

      currentGeoRef.current = null;

      positionRef.current = null;

      pendingGeosRef.current = [];

      targetGeoRef.current = null;

      bearingRef.current = 0;
    };
  }, [map, device.id, stopAnimation]);

  /* ====================================================================== */
  /* Open Popup On Request                                                  */
  /* ====================================================================== */

  /*
   * Clicking an unselected car swaps its static marker for this one,
   * so the click itself never reaches this marker. LiveMap passes
   * showPopup instead, and the info window opens here.
   */
  useEffect(() => {
    if (!showPopup || popupOpenRef.current) {
      return;
    }

    openPopupRef.current?.();
  }, [showPopup, device.id]);

  /* ====================================================================== */
  /* Receive Firebase GPS                                                   */
  /* ====================================================================== */

  useEffect(() => {
    if (!mountedRef.current) {
      return;
    }

    const incomingGeo = geo;

    const incomingPosition = getCoordinate(incomingGeo);

    if (!incomingPosition) {
      return;
    }

    /* -------------------------------------------------------------------- */
    /* Timestamp                                                             */
    /* -------------------------------------------------------------------- */

    /*
     * Use the latest RECEIVED packet for rejecting
     * genuinely old Firebase packets.
     *
     * This is important because lastGeoRef represents
     * the last COMPLETED animation, not necessarily
     * the latest Firebase packet.
     */
    const latestReceived = latestReceivedGeoRef.current;

    const latestReceivedTime = getGeoTime(latestReceived);

    const incomingTime = getGeoTime(incomingGeo);

    if (
      incomingTime > 0 &&
      latestReceivedTime > 0 &&
      incomingTime <= latestReceivedTime
    ) {
      return;
    }

    /*
     * Remember latest received packet.
     */
    latestReceivedGeoRef.current = incomingGeo;

    /* -------------------------------------------------------------------- */
    /* Popup Data                                                            */
    /* -------------------------------------------------------------------- */

    currentGeoRef.current = incomingGeo;

    if (popupOpenRef.current && popupRef.current) {
      updatePopup(popupRef.current);

      /*
       * Refresh the address once the vehicle is 200 m+ from where
       * it was last fetched (checked inside loadPopupAddress).
       */
      void loadPopupAddress(popupRef.current, incomingGeo);
    }

    /* -------------------------------------------------------------------- */
    /* Last Completed GPS                                                   */
    /* -------------------------------------------------------------------- */

    const lastGeo = lastGeoRef.current;

    if (!lastGeo) {
      positionRef.current = incomingPosition;

      lastGeoRef.current = incomingGeo;

      currentGeoRef.current = incomingGeo;

      setMarkerPosition(incomingPosition);

      updatePath(incomingPosition, true);

      startSpeedAnimation(incomingGeo.speed, animationDurationRef.current);

      return;
    }

    /* -------------------------------------------------------------------- */
    /* Same Position                                                         */
    /* -------------------------------------------------------------------- */

    const current = positionRef.current;

    if (current && isSamePosition(current, incomingPosition)) {
      /*
       * Position hasn't changed.
       *
       * Still update committed GPS data.
       */
      lastGeoRef.current = incomingGeo;

      /*
       * Speed can change without the position changing.
       * While a leg is animating, the queued packet carries it.
       */
      if (!isAnimatingRef.current) {
        startSpeedAnimation(incomingGeo.speed, animationDurationRef.current);
      }

      return;
    }

    /* -------------------------------------------------------------------- */
    /* Already Animating                                                     */
    /* -------------------------------------------------------------------- */

    if (isAnimatingRef.current) {
      /*
       * IMPORTANT:
       *
       * Android keeps ALL pending GPS packets.
       *
       * We do the same here.
       */
      insertGeoSorted(pendingGeosRef.current, incomingGeo);

      return;
    }

    /* -------------------------------------------------------------------- */
    /* Start Animation                                                       */
    /* -------------------------------------------------------------------- */

    animateToGeoRef.current?.(incomingGeo);
  }, [
    geo,
    loadPopupAddress,
    setMarkerPosition,
    startSpeedAnimation,
    updatePath,
    updatePopup,
  ]);

  /* ====================================================================== */
  /* Bearing / ACC                                                          */
  /* ====================================================================== */

  useEffect(() => {
    if (!markerRef.current) {
      return;
    }

    const incomingBearing = Number(geo.bearing);

    /*
     * While animating, the icon follows the direction of travel
     * (set in animateToGeo). The device bearing is often stale or
     * belongs to a queued point, so only use it when not moving.
     */
    if (
      !isAnimatingRef.current &&
      geo.bearing != null &&
      Number.isFinite(incomingBearing)
    ) {
      bearingRef.current = incomingBearing;
    }

    updateMarkerAppearance(bearingRef.current, geo.acc === "ON");
  }, [geo.bearing, geo.acc, updateMarkerAppearance]);

  /* ====================================================================== */
  /* Popup Data                                                              */
  /* ====================================================================== */

  useEffect(() => {
    const popup = popupRef.current;

    if (!popup || !popupOpenRef.current) {
      return;
    }

    currentGeoRef.current = geo;

    updatePopup(popup);
  }, [geo, updatePopup]);

  /* ====================================================================== */
  /* Render                                                                  */
  /* ====================================================================== */

  /*
   * Google Maps marker and info window are imperative.
   *
   * React does not render anything here.
   */
  return null;
}

/* ========================================================================== */
/* Popup Content                                                              */
/* ========================================================================== */

/*
 * Last HTML written to each popup.
 *
 * The animation loop refreshes the popup every frame,
 * but the content only changes when new GPS data or the
 * address arrives. Skipping identical HTML avoids
 * rebuilding the info window DOM 60 times per second.
 */
const popupHtmlCache = new WeakMap<Popup, string>();

function updatePopupContent(
  popup: Popup,
  device: ApiDevice,
  geo: GeoData,
  address: string | null | undefined,
  options: VehicleInfoOptions,
) {
  const html = renderVehicleInfoHtml(device, geo, address, options);

  if (popupHtmlCache.get(popup) === html) {
    return;
  }

  popupHtmlCache.set(popup, html);

  popup.setContent(html);
}
