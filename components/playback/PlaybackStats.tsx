"use client";

import { useMemo } from "react";
import { Gauge, MapPin, Navigation, Timer } from "lucide-react";

import { StatCard } from "@/components/common/StatCard";

import { cumulativeDistances, type PlaybackPoint } from "./normalize";

interface PlaybackStatsProps {
  points: PlaybackPoint[];
  currentIndex: number;
}

function formatDuration(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) return "0m";
  const mins = Math.round(ms / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** Stats for the part of the route played so far (prefix sums → O(1) per tick). */
export default function PlaybackStats({ points, currentIndex }: PlaybackStatsProps) {
  const prefix = useMemo(() => {
    const dist = cumulativeDistances(points);
    const speedSum: number[] = [];
    const moving: number[] = [];
    const maxSpeed: number[] = [];
    let s = 0;
    let m = 0;
    let mx = 0;
    for (const p of points) {
      if (p.speed > 0) {
        s += p.speed;
        m += 1;
      }
      mx = Math.max(mx, p.speed);
      speedSum.push(s);
      moving.push(m);
      maxSpeed.push(mx);
    }
    return { dist, speedSum, moving, maxSpeed };
  }, [points]);

  if (points.length === 0) return null;

  const i = Math.min(Math.max(currentIndex, 0), points.length - 1);
  const distance = prefix.dist[i] ?? 0;
  const movingCount = prefix.moving[i] ?? 0;
  const avg = movingCount ? prefix.speedSum[i] / movingCount : 0;
  const max = prefix.maxSpeed[i] ?? 0;
  const elapsed =
    new Date(points[i].deviceTime).getTime() - new Date(points[0].deviceTime).getTime();

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatCard
        title="Distance"
        value={`${distance.toFixed(2)} km`}
        subtitle={`of ${(prefix.dist[points.length - 1] ?? 0).toFixed(2)} km total`}
        icon={Navigation}
        tone="primary"
      />
      <StatCard
        title="Elapsed"
        value={formatDuration(elapsed)}
        subtitle={`${(i + 1).toLocaleString()} of ${points.length.toLocaleString()} points`}
        icon={Timer}
        tone="muted"
      />
      <StatCard
        title="Average speed"
        value={`${avg.toFixed(0)} km/h`}
        subtitle={`${movingCount.toLocaleString()} moving points`}
        icon={Gauge}
        tone="success"
      />
      <StatCard title="Max speed" value={`${max.toFixed(0)} km/h`} subtitle="Highest so far" icon={MapPin} tone="warning" />
    </div>
  );
}
