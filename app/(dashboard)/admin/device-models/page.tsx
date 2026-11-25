"use client";

import { useEffect, useState } from "react";
import { Cpu, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { CardField, DataView, type Column } from "@/components/common/DataView";
import { useClientPagination } from "@/components/common/useClientPagination";
import { RowActions } from "@/components/users/UserBits";
import { DeviceModel } from "@/types/deviceModel";
import { DeviceModelAPI } from "@/lib/api";
import CreateDeviceModelDialog from "@/components/device-models/CreateDeviceModelDialog";
import EditDeviceModelDialog from "@/components/device-models/EditDeviceModelDialog";
import DeleteDeviceModelDialog from "@/components/device-models/DeleteDeviceModelDialog";

export default function DeviceModelsPage() {
  const [models, setModels] = useState<DeviceModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState<DeviceModel | null>(null);
  const pager = useClientPagination(models);

  useEffect(() => {
    DeviceModelAPI.list()
      .then(setModels)
      .catch((err) => console.error("Failed to fetch device models", err))
      .finally(() => setLoading(false));
  }, []);

  const handleCreated = (m: DeviceModel) => setModels((prev) => [...prev, m]);
  const handleUpdated = (u: DeviceModel) =>
    setModels((prev) => prev.map((m) => (m.id === u.id ? u : m)));
  const handleDeleted = (id: string) => setModels((prev) => prev.filter((m) => m.id !== id));

  const actions = (m: DeviceModel) => (
    <RowActions
      onEdit={() => {
        setSelectedModel(m);
        setEditOpen(true);
      }}
      onDelete={() => {
        setSelectedModel(m);
        setDeleteOpen(true);
      }}
    />
  );

  const columns: Column<DeviceModel>[] = [
    { header: "Model", cell: (m) => <span className="font-semibold">{m.name}</span> },
    { header: "Supplier", cell: (m) => m.supplier_name || "—" },
    {
      header: "Supplier contact",
      cell: (m) => <span className="text-muted-foreground">{m.supplier_contact || "—"}</span>,
    },
    { header: "", className: "text-right", cell: actions },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Management"
        icon={Cpu}
        title="Device Models"
        description={`${models.length} hardware models`}
        actions={
          <Button onClick={() => setOpen(true)} className="h-10 rounded-xl">
            <Plus className="size-4" /> Add model
          </Button>
        }
      />

      <DataView
        rows={pager.pageRows}
        columns={columns}
        rowKey={(m) => m.id}
        loading={loading}
        emptyIcon={Cpu}
        emptyTitle="No device models yet"
        mobileCard={(m) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Cpu className="size-4" />
                </div>
                <p className="font-semibold">{m.name}</p>
              </div>
              {actions(m)}
            </div>
            <div className="mt-3 space-y-1.5 border-t pt-3">
              <CardField label="Supplier">{m.supplier_name || "—"}</CardField>
              <CardField label="Contact">{m.supplier_contact || "—"}</CardField>
            </div>
          </>
        )}
      />

      <Pagination
        page={pager.page}
        totalPages={pager.totalPages}
        limit={pager.limit}
        total={pager.total}
        onPageChange={pager.setPage}
        onLimitChange={pager.setLimit}
      />

      <CreateDeviceModelDialog open={open} setOpen={setOpen} onCreated={handleCreated} />
      <EditDeviceModelDialog
        open={editOpen}
        setOpen={setEditOpen}
        model={selectedModel}
        onUpdated={handleUpdated}
      />
      <DeleteDeviceModelDialog
        open={deleteOpen}
        setOpen={setDeleteOpen}
        model={selectedModel}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
