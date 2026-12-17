"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  FileBarChart,
  MapPin,
  Plus,
  Smartphone,
  UserPlus,
  UserX,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { Pagination } from "@/components/common/Pagination";
import { CardField, DataView, type Column } from "@/components/common/DataView";
import { RowActions } from "@/components/users/UserBits";
import CreateDeviceDialog from "@/components/devices/CreateDeviceDialog";
import EditDeviceDialog from "@/components/devices/EditDeviceDialog";
import DeleteDeviceDialog from "@/components/devices/DeleteDeviceDialog";
import AssignDeviceDialog from "@/components/devices/AssignDeviceDialog";
import UnassignDeviceDialog from "@/components/devices/UnAssignDeviceDialog";
import DeviceStatus from "@/components/devices/DeviceStatus";
import { DeviceAPI } from "@/lib/api";
import { getUserEmail } from "@/lib/utils";
import { isLowTier } from "@/lib/tier";
import { Device } from "@/types/device";

const REPORTS = [
  { label: "Report Overview", slug: "overview" },
  { label: "Trip Report", slug: "trips" },
  { label: "Playback", slug: "playback" },
  { label: "Daily Trip", slug: "daily" },
  { label: "Monthly Report", slug: "monthly" },
  { label: "Speed Analysis", slug: "speed" },
];

export function DevicesView({ role }: { role: "admin" | "manager" }) {
  const router = useRouter();
  const base = `/${role}/devices`;

  const [devices, setDevices] = useState<Device[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [unassignOpen, setUnassignOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);

  const totalPages = Math.ceil(total / limit);

  const fetchDevices = useCallback(async () => {
    try {
      setLoading(true);
      const res =
        role === "admin"
          ? await DeviceAPI.adminDevices(page, limit, search)
          : await DeviceAPI.managerDevices(page, limit, search);
      setDevices(res.data);
      setTotal(res.pagination.total);
    } catch (err) {
      console.error("Failed to load devices", err);
    } finally {
      setLoading(false);
    }
  }, [role, page, limit, search]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  useEffect(() => {
    const delay = setTimeout(() => {
      setPage(1);
      setSearch(searchInput);
    }, 400);
    return () => clearTimeout(delay);
  }, [searchInput]);

  const open = (d: Device, setter: (v: boolean) => void) => {
    setSelectedDevice(d);
    setter(true);
  };

  const actions = (d: Device) => (
    <RowActions onEdit={() => open(d, setEditOpen)} onDelete={() => open(d, setDeleteOpen)}>
      {d.uid ? (
        <DropdownMenuItem onClick={() => open(d, setUnassignOpen)}>
          <UserX className="size-4" /> Unassign
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem onClick={() => open(d, setAssignOpen)}>
          <UserPlus className="size-4" /> Assign
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={() => router.push(`/${role}/live?vehicleId=${d.id}`)}>
        <MapPin className="size-4" /> Live tracking
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {REPORTS.filter((r) => r.slug !== "monthly" || !isLowTier(d)).map((r) => (
        <DropdownMenuItem
          key={r.slug}
          onClick={() => router.push(`/${role}/${r.slug === "playback" ? "playback" : `reports/${r.slug}`}?vehicle=${encodeURIComponent(d.id)}`)}
        >
          <FileBarChart className="size-4" /> {r.label}
        </DropdownMenuItem>
      ))}
    </RowActions>
  );

  const assigned = (d: Device) =>
    d.uid ? (
      <Badge variant="success" className="max-w-56 truncate">
        {getUserEmail(d.uid)}
      </Badge>
    ) : (
      <Badge variant="muted">Unassigned</Badge>
    );

  const columns: Column<Device>[] = [
    {
      header: "Device",
      cell: (d) => (
        <div className="min-w-0">
          <p className="font-mono text-sm font-semibold">{d.id}</p>
          <p className="text-xs text-muted-foreground">{d.device_model}</p>
        </div>
      ),
    },
    {
      header: "Reg. number",
      cell: (d) => <span className="font-medium">{d.registration_number || "—"}</span>,
    },
    {
      header: "SIM",
      cell: (d) => (
        <div className="min-w-0">
          <p className="text-sm">{d.device_sim_number || "—"}</p>
          {d.center_number && (
            <p className="text-xs text-muted-foreground">Center: {d.center_number}</p>
          )}
        </div>
      ),
    },
    { header: "Assigned to", cell: assigned },
    { header: "Status", cell: (d) => <DeviceStatus geo={d.geo} /> },
    {
      header: "",
      headClassName: "text-right",
      className: "text-right",
      cell: (d) => (
        <div className="flex items-center justify-end gap-1">
          {d.geo && (
            <Button variant="ghost" size="icon" className="size-8 rounded-lg" asChild>
              <Link prefetch={false} href={`/${role}/live?vehicleId=${d.id}`} aria-label="Live tracking">
                <MapPin className="size-4 text-primary" />
              </Link>
            </Button>
          )}
          {actions(d)}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Fleet"
        icon={Smartphone}
        title="Devices"
        description={`${total} devices`}
        actions={
          <>
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search IMEI, reg. no, SIM…"
            />
            <Button onClick={() => setCreateOpen(true)} className="h-10 rounded-xl">
              <Plus className="size-4" /> Add device
            </Button>
          </>
        }
      />

      <DataView
        rows={devices}
        columns={columns}
        rowKey={(d) => d._id ?? d.id}
        loading={loading}
        emptyIcon={Smartphone}
        emptyTitle="No devices found"
        mobileCard={(d) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">{d.registration_number || "No reg. number"}</p>
                <p className="font-mono text-xs text-muted-foreground">{d.id}</p>
              </div>
              <div className="flex items-center">
                {d.geo && (
                  <Button variant="ghost" size="icon" className="size-8 rounded-lg" asChild>
                    <Link prefetch={false} href={`/${role}/live?vehicleId=${d.id}`} aria-label="Live tracking">
                      <MapPin className="size-4 text-primary" />
                    </Link>
                  </Button>
                )}
                {actions(d)}
              </div>
            </div>
            <div className="mt-3 space-y-1.5 border-t pt-3">
              <CardField label="Model">{d.device_model || "—"}</CardField>
              <CardField label="SIM">{d.device_sim_number || "—"}</CardField>
              <CardField label="Center">{d.center_number || "—"}</CardField>
              <CardField label="Assigned">{assigned(d)}</CardField>
              <CardField label="Status">
                <DeviceStatus geo={d.geo} />
              </CardField>
            </div>
          </>
        )}
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        limit={limit}
        total={total}
        onPageChange={setPage}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
      />

      <CreateDeviceDialog open={createOpen} setOpen={setCreateOpen} onCreated={fetchDevices} />
      <EditDeviceDialog
        open={editOpen}
        setOpen={setEditOpen}
        device={selectedDevice}
        onUpdated={fetchDevices}
      />
      <DeleteDeviceDialog
        open={deleteOpen}
        setOpen={setDeleteOpen}
        device={selectedDevice}
        onDeleted={fetchDevices}
      />
      <AssignDeviceDialog
        open={assignOpen}
        setOpen={setAssignOpen}
        device={selectedDevice}
        onUpdated={fetchDevices}
      />
      <UnassignDeviceDialog
        open={unassignOpen}
        setOpen={setUnassignOpen}
        device={selectedDevice}
        onUpdated={fetchDevices}
      />
    </div>
  );
}
