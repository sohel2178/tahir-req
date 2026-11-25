"use client";

import { useCallback, useEffect, useState } from "react";
import { AlarmClock, BellRing, Search, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { DataView, type Column } from "@/components/common/DataView";
import { AlertAPI } from "@/lib/api";

type Alert = {
  _id: string;
  title: string;
  message: string;
  device_id: string;
  date: string;
};

const formatDate = (d: string) =>
  new Date(d).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export function AlertsView({ role }: { role: "admin" | "manager" }) {
  const [imei, setImei] = useState("");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(false);

  const valid = role === "admin" ? /^\d{10,20}$/.test(imei) : /^\d{15}$/.test(imei);

  const fetchAlerts = useCallback(async () => {
    if (!valid) return;
    try {
      const data =
        role === "admin"
          ? await AlertAPI.fetchLastAlertsByIMEI(imei, 50)
          : await AlertAPI.fetchLastAlertsByIMEIForManager(imei, 50);
      setAlerts(data);
    } catch (err) {
      console.error("Failed to fetch alerts", err);
    } finally {
      setLoading(false);
    }
  }, [imei, valid, role]);

  useEffect(() => {
    if (!valid) {
      setAlerts([]);
      return;
    }
    setLoading(true);
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, [valid, fetchAlerts]);

  const deleteAlert = async (id: string) => {
    try {
      await AlertAPI.remove(id);
      setAlerts((prev) => prev.filter((a) => a._id !== id));
    } catch {
      toast.error("Failed to delete alert");
    }
  };

  const del = (a: Alert) => (
    <Button
      variant="ghost"
      size="icon"
      className="size-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      onClick={() => deleteAlert(a._id)}
      aria-label="Delete alert"
    >
      <Trash2 className="size-4" />
    </Button>
  );

  const columns: Column<Alert>[] = [
    { header: "Title", cell: (a) => <span className="font-semibold">{a.title}</span> },
    { header: "Message", cell: (a) => <span className="text-muted-foreground">{a.message}</span> },
    {
      header: "Time",
      cell: (a) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(a.date)}</span>,
    },
    { header: "", className: "text-right", cell: del },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Monitoring"
        icon={AlarmClock}
        title="Device Alerts"
        description="Latest 50 alerts for a device · auto-refreshes every 10s"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              inputMode="numeric"
              placeholder="Enter device IMEI"
              value={imei}
              onChange={(e) => setImei(e.target.value.trim())}
              className="h-10 w-full rounded-xl border bg-card pr-3 pl-9 font-mono text-sm shadow-sm outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
            />
          </div>
        }
      />

      {!valid ? (
        <EmptyState
          icon={BellRing}
          title="Search a device"
          description="Enter a valid IMEI to see its recent alerts."
        />
      ) : (
        <DataView
          rows={alerts}
          columns={columns}
          rowKey={(a) => a._id}
          loading={loading}
          emptyIcon={BellRing}
          emptyTitle="No alerts for this device"
          mobileCard={(a) => (
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <AlarmClock className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{a.title}</p>
                <p className="text-sm text-muted-foreground">{a.message}</p>
                <p className="mt-1 text-xs text-muted-foreground/80">{formatDate(a.date)}</p>
              </div>
              {del(a)}
            </div>
          )}
        />
      )}
    </div>
  );
}
