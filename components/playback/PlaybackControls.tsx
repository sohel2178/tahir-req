"use client";

import type { ReactNode } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";

import { cn } from "@/lib/utils";

export const PLAYBACK_SPEEDS = [1, 2, 4, 8, 16] as const;

interface PlaybackControlsProps {
  currentIndex: number;
  /** fractional playhead (smooth slider while playing) */
  cursor: number;
  totalPoints: number;
  playing: boolean;
  playbackSpeed: number;
  currentTime?: string;
  startTime?: string;
  endTime?: string;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onRestart: () => void;
  onSeek: (index: number) => void;
  onSpeedChange: (speed: number) => void;
}

export default function PlaybackControls({
  currentIndex,
  cursor,
  totalPoints,
  playing,
  playbackSpeed,
  currentTime,
  startTime,
  endTime,
  onTogglePlay,
  onPrevious,
  onNext,
  onRestart,
  onSeek,
  onSpeedChange,
}: PlaybackControlsProps) {
  const maxIndex = Math.max(totalPoints - 1, 0);
  const progress = totalPoints > 1 ? (Math.min(cursor, maxIndex) / maxIndex) * 100 : 0;

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Playback
          </p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
            {currentTime || "--:--:--"}
          </p>
        </div>
        <div className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-primary">
          {(currentIndex + 1).toLocaleString()} / {totalPoints.toLocaleString()}
        </div>
      </div>

      {/* Timeline */}
      <div>
        <input
          type="range"
          min={0}
          max={maxIndex}
          step="any"
          value={Math.min(cursor, maxIndex)}
          disabled={totalPoints < 2}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Playback position"
          className="playback-range w-full"
          style={{ "--progress": `${progress}%` } as React.CSSProperties}
        />
        <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
          <span>{startTime || "--:--"}</span>
          <span className="font-medium">{Math.round(progress)}%</span>
          <span>{endTime || "--:--"}</span>
        </div>
      </div>

      {/* Transport */}
      <div className="flex items-center justify-center gap-3">
        <ControlButton label="Restart" onClick={onRestart}>
          <RotateCcw className="size-4" />
        </ControlButton>
        <ControlButton label="Previous point" onClick={onPrevious}>
          <SkipBack className="size-5" />
        </ControlButton>
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={totalPoints < 2}
          title={playing ? "Pause playback" : "Start playback"}
          aria-label={playing ? "Pause playback" : "Start playback"}
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md shadow-primary/25 transition hover:bg-primary/90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {playing ? (
            <Pause className="size-6 fill-current" />
          ) : (
            <Play className="ml-0.5 size-6 fill-current" />
          )}
        </button>
        <ControlButton label="Next point" onClick={onNext}>
          <SkipForward className="size-5" />
        </ControlButton>
        <span className="size-10" aria-hidden />
      </div>

      {/* Speed */}
      <div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Playback speed
        </p>
        <div className="grid grid-cols-5 gap-1.5">
          {PLAYBACK_SPEEDS.map((speed) => {
            const active = playbackSpeed === speed;
            return (
              <button
                key={speed}
                type="button"
                onClick={() => onSpeedChange(speed)}
                aria-pressed={active}
                className={cn(
                  "h-9 rounded-lg border text-xs font-semibold tabular-nums transition",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "bg-card text-muted-foreground hover:border-primary/30 hover:bg-primary/5 hover:text-primary",
                )}
              >
                {speed}×
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ControlButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex size-10 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm transition hover:border-primary/30 hover:bg-primary/5 hover:text-primary active:scale-95"
    >
      {children}
    </button>
  );
}
