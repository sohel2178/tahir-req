"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CarFront, PauseCircle, PlayCircle, RefreshCw, Truck } from "lucide-react";

import { UserDeviceCard } from "@/components/cards/UserDeviceCard";
import ClientSearch from "@/components/motion/ClientSearch";
import { EmptyState } from "@/components/common/EmptyState";
import { StatCard } from "@/components/common/StatCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DeviceAPI } from "@/lib/api";
import { Device } from "@/types/device";
import { cn } from "@/lib/utils";

type Filter = "all" | "running" | "stopped";

export default function UserDashboardPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [devices, setDevices] = useState<Device[]>([]);
  const [searched, setSearched] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDevices = useCallback(async () => {
    try {
      const data = await DeviceAPI.list();
      setDevices(data);
      setSearched(data);
    } catch (err) {
      console.error("Failed to fetch devices", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const running = devices.filter((d) => d.geo?.acc === "ON").length;
  const stopped = devices.length - running;

  const visible = useMemo(
    () =>
      searched.filter((d) =>
        filter === "all" ? true : filter === "running" ? d.geo?.acc === "ON" : d.geo?.acc !== "ON",
      ),
    [searched, filter],
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight md:text-3xl">My Vehicles</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Live status of all your tracked vehicles
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="size-10 shrink-0 rounded-xl"
          aria-label="Refresh"
          onClick={() => {
            setRefreshing(true);
            fetchDevices();
          }}
        >
          <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <StatCard
          title="All"
          value={devices.length}
          icon={Truck}
          active={filter === "all"}
          onClick={() => setFilter("all")}
        />
        <StatCard
          title="Running"
          value={running}
          icon={PlayCircle}
          tone="success"
          active={filter === "running"}
          onClick={() => setFilter("running")}
        />
        <StatCard
          title="Stopped"
          value={stopped}
          icon={PauseCircle}
          tone="destructive"
          active={filter === "stopped"}
          onClick={() => setFilter("stopped")}
        />
      </div>

      <ClientSearch
        callback={setSearched}
        data={devices}
        fields={["driver_name", "registration_number", "driver_phone"]}
        placeholder="Search by reg. no, driver or phone"
        otherClasses="w-full"
      />

      {loading ? (
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-2xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CarFront}
          title="No vehicles found"
          description="Try a different search or filter."
        />
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {visible.map((d) => (
            <UserDeviceCard key={d.id} device={d} />
          ))}
        </div>
      )}
    </div>
  );
}
