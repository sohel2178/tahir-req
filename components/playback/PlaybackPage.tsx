"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CirclePlay, Loader2, Route } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import ReportFilter from "@/components/reports/ReportFilter";
import { getVehicleHistory } from "@/lib/reports-v2/api";
import { getDevices, type ApiDevice } from "@/lib/reports-v2/devices";
import { useInitialVehicle } from "@/lib/reports-v2/useInitialVehicle";

import PlaybackControls from "./PlaybackControls";
import PlaybackStats from "./PlaybackStats";
import PlaybackVehicleCard from "./PlaybackVehicleCard";
import { formatClock, haversineKm, normalizePlaybackPoints, type PlaybackPoint } from "./normalize";
import type { PlaybackRenderer } from "./PlaybackMap";

const PlaybackMap = dynamic(() => import("./PlaybackMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-muted/40">
      <Loader2 className="size-7 animate-spin text-primary" />
    </div>
  ),
});

/** One GPS leg every 500 ms at 1× (linear, like Live tracking). */
const LEG_MS = 500;
/** Legs shorter than this are the car standing still: play them 8× faster. */
const STILL_LEG_M = 3;
const STILL_LEG_MS = LEG_MS / 8;
/** How often the slider / time readout re-render while playing. */
const UI_TICK_MS = 80;

function dateInput(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function localToUTC(date: string, time: string) {
  if (!date || !time) return "";
  const d = new Date(`${date}T${time}:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

function displayDate(value: string) {
  const [y, m, d] = value.split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
}

export default function PlaybackPage() {
  /* ---------------------------------------------------------------- */
  /* Vehicles                                                          */
  /* ---------------------------------------------------------------- */

  const [devices, setDevices] = useState<ApiDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);

  useInitialVehicle(setSelectedDeviceId);

  const selectedRef = useRef(selectedDeviceId);
  useEffect(() => {
    selectedRef.current = selectedDeviceId;
  }, [selectedDeviceId]);

  const loadVehicles = useCallback(async (search = "") => {
    const q = search.trim();
    try {
      if (q) setSearchLoading(true);
      else setDevicesLoading(true);
      const res = await getDevices({ search: q, page: 1, limit: q ? 20 : 500 });
      const list = res.data ?? [];
      setDevices(list);
      if (!selectedRef.current && list.length > 0) setSelectedDeviceId(list[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load vehicles.");
    } finally {
      setDevicesLoading(false);
      setSearchLoading(false);
    }
  }, []);

  // initial load + debounced search
  useEffect(() => {
    const t = window.setTimeout(() => loadVehicles(vehicleSearch), vehicleSearch ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [vehicleSearch, loadVehicles]);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId || d._id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  /* ---------------------------------------------------------------- */
  /* Range                                                             */
  /* ---------------------------------------------------------------- */

  const today = useMemo(() => dateInput(new Date()), []);
  const [fromDate, setFromDate] = useState(today);
  const [fromTime, setFromTime] = useState("00:00");
  const [toDate, setToDate] = useState(today);
  const [toTime, setToTime] = useState("23:59");

  /* ---------------------------------------------------------------- */
  /* Playback state                                                    */
  /* ---------------------------------------------------------------- */

  const [points, setPoints] = useState<PlaybackPoint[]>([]);
  const [loadedFor, setLoadedFor] = useState<{ device: ApiDevice | null; label: string } | null>(null);
  /** whole GPS point under the playhead (card, stats, counter) */
  const [currentIndex, setCurrentIndex] = useState(0);
  /** fractional playhead for the slider, throttled to UI_TICK_MS */
  const [displayCursor, setDisplayCursor] = useState(0);
  /** the real playhead; advanced every animation frame without re-rendering */
  const cursorRef = useRef(0);
  const rendererRef = useRef<PlaybackRenderer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [followVehicle, setFollowVehicle] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const resultRef = useRef<HTMLDivElement | null>(null);

  const resetCursor = useCallback(() => {
    cursorRef.current = 0;
    setCurrentIndex(0);
    setDisplayCursor(0);
  }, []);

  const generatePlayback = useCallback(async () => {
    if (!selectedDeviceId) return setError("Please select a vehicle.");
    if (!fromDate || !toDate) return setError("Please select a date range.");
    if (fromDate > toDate || (fromDate === toDate && fromTime > toTime)) {
      return setError("Start date/time cannot be after end date/time.");
    }
    const from = localToUTC(fromDate, fromTime);
    const to = localToUTC(toDate, toTime);
    if (!from || !to) return setError("Invalid date or time.");

    try {
      setLoading(true);
      setPlaying(false);
      resetCursor();
      setPoints([]);
      setError("");

      const res = await getVehicleHistory({ device_id: selectedDeviceId, from, to });
      const normalized = normalizePlaybackPoints(res.data?.points ?? []);

      setPoints(normalized);
      setFollowVehicle(true);
      setLoadedFor({
        device: selectedDevice,
        label: `${displayDate(fromDate)} ${fromTime} — ${displayDate(toDate)} ${toTime}`,
      });
      if (normalized.length === 0) {
        setError("No GPS history found for this vehicle and time range.");
      } else if (window.matchMedia("(max-width: 1023px)").matches) {
        // stacked layout: bring the map into view
        requestAnimationFrame(() =>
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
      }
    } catch (err) {
      setPoints([]);
      setError(err instanceof Error ? err.message : "Failed to load playback.");
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, selectedDevice, fromDate, fromTime, toDate, toTime, resetCursor]);

  const handleVehicleChange = useCallback((value: string) => {
    setSelectedDeviceId(value);
    setPoints([]);
    setLoadedFor(null);
    resetCursor();
    setPlaying(false);
    setError("");
  }, [resetCursor]);

  /* ---------------------------------------------------------------- */
  /* Controls                                                          */
  /* ---------------------------------------------------------------- */

  const last = Math.max(points.length - 1, 0);

  /** duration (ms at 1×) of each leg i → i+1 */
  const legMs = useMemo(() => {
    const out = new Float64Array(Math.max(points.length - 1, 0));
    for (let i = 0; i < out.length; i++) {
      const a = points[i];
      const b = points[i + 1];
      const m = haversineKm(a.latitude, a.longitude, b.latitude, b.longitude) * 1000;
      out[i] = m < STILL_LEG_M ? STILL_LEG_MS : LEG_MS;
    }
    return out;
  }, [points]);

  /** Jump the playhead (seek / step): draw immediately, sync the UI. */
  const jumpTo = useCallback(
    (cursor: number) => {
      const c = Math.min(Math.max(cursor, 0), last);
      cursorRef.current = c;
      rendererRef.current?.(c, 0);
      setCurrentIndex(Math.floor(c));
      setDisplayCursor(c);
    },
    [last],
  );

  const togglePlay = useCallback(() => {
    if (points.length < 2) return;
    if (cursorRef.current >= last) {
      jumpTo(0);
      setPlaying(true);
      return;
    }
    setPlaying((v) => !v);
  }, [points.length, last, jumpTo]);

  const previousPoint = useCallback(() => {
    setPlaying(false);
    const c = cursorRef.current;
    // mid-leg → back to the leg's start; on a point → previous point
    jumpTo(c % 1 > 1e-6 ? Math.floor(c) : Math.floor(c) - 1);
  }, [jumpTo]);

  const nextPoint = useCallback(() => {
    setPlaying(false);
    jumpTo(Math.floor(cursorRef.current) + 1);
  }, [jumpTo]);

  const restartPlayback = useCallback(() => {
    setPlaying(false);
    jumpTo(0);
  }, [jumpTo]);

  const seekPlayback = useCallback(
    (value: number) => {
      const safe = Math.min(Math.max(Math.round(value), 0), last);
      jumpTo(safe);
      if (safe >= last) setPlaying(false);
    },
    [last, jumpTo],
  );

  /* speed changes apply mid-leg without restarting the loop */
  const speedRef = useRef(playbackSpeed);
  useEffect(() => {
    speedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  /*
   * Animation loop: advance the fractional playhead every frame and let
   * the map draw it (linear per leg, like Live tracking). React state is
   * only touched when the whole point changes or every UI_TICK_MS.
   */
  useEffect(() => {
    if (!playing || points.length < 2) return;

    let frame = 0;
    let prev = performance.now();
    let lastUi = prev;
    let lastIndex = Math.floor(cursorRef.current);

    const step = (now: number) => {
      // clamp dt so a backgrounded tab doesn't fast-forward on return
      const dt = Math.min(now - prev, 100);
      prev = now;

      let c = cursorRef.current;
      let budget = dt * speedRef.current;
      // consume the time budget across as many legs as it covers
      while (budget > 0 && c < last) {
        const i = Math.floor(c);
        const legLeft = (1 - (c - i)) * legMs[i];
        if (budget >= legLeft) {
          budget -= legLeft;
          c = i + 1;
        } else {
          c += budget / legMs[i];
          budget = 0;
        }
      }
      cursorRef.current = c;
      rendererRef.current?.(c, dt);

      const index = Math.floor(c);
      if (index !== lastIndex) {
        lastIndex = index;
        setCurrentIndex(index);
      }
      if (now - lastUi >= UI_TICK_MS || c >= last) {
        lastUi = now;
        setDisplayCursor(c);
      }

      if (c >= last) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, points.length, last, legMs]);

  // keyboard: space = play/pause, ←/→ = step (not while typing)
  useEffect(() => {
    if (points.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft") previousPoint();
      else if (e.key === "ArrowRight") nextPoint();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [points.length, togglePlay, previousPoint, nextPoint]);

  const currentPoint = points[currentIndex] ?? null;
  const shownDevice = loadedFor?.device ?? selectedDevice;

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */

  return (
    <div className="space-y-5">
      <PageHeader
        section="Playback"
        icon={CirclePlay}
        title="Playback History"
        description="Replay a vehicle's journey and inspect its movement point by point."
      />

      <ReportFilter
        devices={devices}
        selectedDeviceId={selectedDeviceId}
        onDeviceChange={handleVehicleChange}
        devicesLoading={devicesLoading}
        fromDate={fromDate}
        fromTime={fromTime}
        toDate={toDate}
        toTime={toTime}
        onFromDateChange={setFromDate}
        onFromTimeChange={setFromTime}
        onToDateChange={setToDate}
        onToTimeChange={setToTime}
        onGenerate={generatePlayback}
        loading={loading}
        deviceSearch={vehicleSearch}
        onDeviceSearchChange={setVehicleSearch}
        searchLoading={searchLoading}
        onRefresh={() => loadVehicles(vehicleSearch)}
        generateLabel="Load Playback"
      />

      {error && (
        <div className="rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex min-h-96 items-center justify-center rounded-xl border bg-card shadow-sm">
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 className="size-7 animate-spin text-primary" />
            <p className="text-sm font-medium">Loading GPS playback…</p>
            <p className="text-xs text-muted-foreground">Preparing the route</p>
          </div>
        </div>
      )}

      {!loading && points.length === 0 && (
        <EmptyState
          icon={CirclePlay}
          title="Start vehicle playback"
          description="Choose a vehicle and a date/time range, then tap Load Playback to replay its route."
          className="min-h-96"
        />
      )}

      {!loading && points.length > 0 && (
        <>
          <div
            ref={resultRef}
            className="flex scroll-mt-3 flex-col justify-between gap-3 rounded-xl border bg-card px-4 py-3.5 shadow-sm sm:px-5 md:flex-row md:items-center"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Route className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-signage text-base font-semibold tracking-wide">
                  {shownDevice?.registration_number || selectedDeviceId}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {shownDevice?.vehicle_model || "GPS vehicle"}
                </p>
              </div>
            </div>
            <div className="md:text-right">
              <p className="text-[11px] font-medium text-muted-foreground">Playback period</p>
              <p className="text-sm font-semibold tabular-nums">{loadedFor?.label}</p>
            </div>
          </div>

          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="relative h-[46dvh] min-h-72 overflow-hidden rounded-xl border bg-card shadow-sm lg:h-[680px]">
              <PlaybackMap
                points={points}
                rendererRef={rendererRef}
                initialCursor={cursorRef.current}
                followVehicle={followVehicle}
                onFollowChange={setFollowVehicle}
                onUserInteraction={() => setFollowVehicle(false)}
              />
            </div>

            <div className="min-w-0 space-y-4">
              <div className="rounded-xl border bg-card shadow-sm">
                <PlaybackControls
                  currentIndex={currentIndex}
                  cursor={displayCursor}
                  totalPoints={points.length}
                  playing={playing}
                  playbackSpeed={playbackSpeed}
                  currentTime={currentPoint ? formatClock(currentPoint.deviceTime) : undefined}
                  startTime={formatClock(points[0]?.deviceTime)}
                  endTime={formatClock(points[last]?.deviceTime)}
                  onTogglePlay={togglePlay}
                  onPrevious={previousPoint}
                  onNext={nextPoint}
                  onRestart={restartPlayback}
                  onSeek={seekPlayback}
                  onSpeedChange={setPlaybackSpeed}
                />
              </div>
              <PlaybackVehicleCard
                point={currentPoint}
                registrationNumber={shownDevice?.registration_number}
                vehicleModel={shownDevice?.vehicle_model}
                playing={playing}
                followVehicle={followVehicle}
                onFollowChange={setFollowVehicle}
              />
            </div>
          </div>

          <PlaybackStats points={points} currentIndex={currentIndex} />
        </>
      )}
    </div>
  );
}
