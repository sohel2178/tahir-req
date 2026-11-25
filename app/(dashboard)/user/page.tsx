"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpDown, CarFront, CircleOff, PauseCircle, PlayCircle, RefreshCw, Search, Timer, Truck, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/common/EmptyState";
import { Pagination } from "@/components/common/Pagination";
import { StatCard } from "@/components/common/StatCard";
import { useClientPagination } from "@/components/common/useClientPagination";
import {
  STATUS,
  STATUS_ORDER,
  formatLastSeen,
  getVehicleStatus,
  type VehicleStatus,
} from "@/components/live/vehicleStatus";
import type { ApiDevice } from "@/components/live/types";
import { VehicleList } from "@/components/vehicles/VehicleList";
import { VehicleTable } from "@/components/vehicles/VehicleTable";
import { vehicleName } from "@/components/vehicles/VehicleBits";
import { LiveAPI } from "@/lib/api";
import { cn } from "@/lib/utils";

type Filter = "all" | VehicleStatus;
type Sort = "status" | "name" | "speed" | "updated";

const REFRESH_MS = 60_000;

const FILTER_META: Record<Filter, { label: string; icon: typeof Truck; tone: "primary" | "success" | "warning" | "muted" | "destructive" }> = {
  all: { label: "All vehicles", icon: Truck, tone: "primary" },
  moving: { label: "Moving", icon: PlayCircle, tone: "success" },
  idle: { label: "Idle", icon: Timer, tone: "warning" },
  stopped: { label: "Stopped", icon: PauseCircle, tone: "muted" },
  offline: { label: "Offline", icon: CircleOff, tone: "destructive" },
};

export default function UserDashboardPage() {
  const [devices, setDevices] = useState<ApiDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("status");
  const [, setTick] = useState(0);

  const fetchDevices = useCallback(async () => {
    try {
      setDevices(await LiveAPI.list("", 500));
      setUpdatedAt(Date.now());
      setError("");
    } catch (err) {
      console.error("Failed to fetch vehicles", err);
      setError("Couldn't load your vehicles. Pull to refresh or try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  // auto-refresh while visible + 30s ticker for status / "x ago" labels
  useEffect(() => {
    const refresh = setInterval(() => {
      if (document.visibilityState === "visible") fetchDevices();
    }, REFRESH_MS);
    const tick = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => {
      clearInterval(refresh);
      clearInterval(tick);
    };
  }, [fetchDevices]);

  const statusOf = useMemo(() => {
    const m = new Map<string, VehicleStatus>();
    devices.forEach((d) => m.set(d.id, getVehicleStatus(d)));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devices, updatedAt, Math.floor(Date.now() / 30_000)]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: devices.length, moving: 0, idle: 0, stopped: 0, offline: 0 };
    statusOf.forEach((s) => c[s]++);
    return c;
  }, [devices.length, statusOf]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = devices.filter((d) => {
      if (filter !== "all" && statusOf.get(d.id) !== filter) return false;
      if (!q) return true;
      return [d.registration_number, d.id, d.driver_name, d.driver_phone, d.code]
        .some((v) => v && String(v).toLowerCase().includes(q));
    });
    const order = (s?: VehicleStatus) => STATUS_ORDER.indexOf(s ?? "offline");
    const time = (d: ApiDevice) => new Date(d.geo?.update_time ?? 0).getTime() || 0;
    return rows.sort((a, b) => {
      switch (sort) {
        case "name":
          return vehicleName(a).localeCompare(vehicleName(b));
        case "speed":
          return (b.geo?.speed ?? 0) - (a.geo?.speed ?? 0);
        case "updated":
          return time(b) - time(a);
        default:
          return order(statusOf.get(a.id)) - order(statusOf.get(b.id)) ||
            vehicleName(a).localeCompare(vehicleName(b));
      }
    });
  }, [devices, filter, search, sort, statusOf]);

  const pager = useClientPagination(visible, 25);
  const filters: Filter[] = ["all", ...STATUS_ORDER];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight md:text-3xl">My Vehicles</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {updatedAt ? `Updated ${formatLastSeen(new Date(updatedAt).toISOString()).toLowerCase()}` : "Live status of all your tracked vehicles"}
          </p>
        </div>
        <Button
          variant="outline"
          className="h-10 shrink-0 rounded-xl"
          onClick={() => {
            setRefreshing(true);
            fetchDevices();
          }}
          aria-label="Refresh"
        >
          <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {/* Status filter — cards on md+, chips on mobile */}
      <div className="hidden grid-cols-5 gap-4 md:grid">
        {filters.map((f) => (
          <StatCard
            key={f}
            title={FILTER_META[f].label}
            value={loading ? "–" : counts[f]}
            icon={FILTER_META[f].icon}
            tone={FILTER_META[f].tone}
            active={filter === f}
            onClick={() => setFilter(f)}
          />
        ))}
      </div>
      <div className="scrollbar-none -mx-3 flex snap-x gap-2 overflow-x-auto px-3 md:hidden">
        {filters.map((f) => {
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                "inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition",
                active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
              )}
            >
              {f !== "all" && <span className={cn("size-2 rounded-full", STATUS[f].dot)} />}
              {f === "all" ? "All" : STATUS[f].label}
              <span className={cn("tabular-nums", active ? "opacity-80" : "text-foreground")}>
                {loading ? "–" : counts[f]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex gap-2">
        <div className="relative flex h-10 flex-1 items-center rounded-xl border bg-card shadow-sm focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/15">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              pager.setPage(1);
            }}
            placeholder="Search reg. no, IMEI, driver or phone"
            className="h-full w-full rounded-xl bg-transparent pr-9 pl-9 text-sm outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 rounded-md p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
          <SelectTrigger className="!h-10 w-[150px] shrink-0 rounded-xl bg-card max-sm:w-[112px]" aria-label="Sort vehicles">
            <ArrowUpDown className="size-4 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="status">Status</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="speed">Speed</SelectItem>
            <SelectItem value="updated">Updated</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Results */}
      {loading ? (
        <VehiclesSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CarFront}
          title="No vehicles found"
          description={search || filter !== "all" ? "Try a different search or filter." : "No vehicles are assigned to your account yet."}
        />
      ) : (
        <>
          <VehicleTable devices={pager.pageRows} />
          <VehicleList devices={pager.pageRows} />
          {pager.totalPages > 1 && (
            <Pagination
              page={pager.page}
              totalPages={pager.totalPages}
              limit={pager.limit}
              total={pager.total}
              onPageChange={pager.setPage}
              onLimitChange={pager.setLimit}
              limits={[25, 50, 100]}
            />
          )}
        </>
      )}
    </div>
  );
}

function VehiclesSkeleton() {
  return (
    <>
      <div className="hidden space-y-px overflow-hidden rounded-xl border bg-card md:block">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-5 py-3.5 last:border-0">
            <div className="size-10 animate-pulse rounded-xl bg-muted" />
            <div className="h-4 w-48 animate-pulse rounded bg-muted" />
            <div className="ml-auto h-4 w-24 animate-pulse rounded bg-muted" />
            <div className="h-8 w-20 animate-pulse rounded-lg bg-muted" />
          </div>
        ))}
      </div>
      <div className="divide-y overflow-hidden rounded-2xl border bg-card md:hidden">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-3.5 py-3">
            <div className="size-10 animate-pulse rounded-xl bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-40 animate-pulse rounded bg-muted" />
              <div className="h-3 w-28 animate-pulse rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
