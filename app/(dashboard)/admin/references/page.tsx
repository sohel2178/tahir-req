"use client";

import { useEffect, useState } from "react";
import { BookOpen, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { CardField, DataView, type Column } from "@/components/common/DataView";
import { useClientPagination } from "@/components/common/useClientPagination";
import { RowActions, UserCell } from "@/components/users/UserBits";
import { Reference } from "@/types/reference";
import { ReferenceAPI } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import CreateReferenceDialog from "@/components/references/CreateReferenceDialog";
import EditReferenceDialog from "@/components/references/EditReferenceDialog";
import DeleteReferenceDialog from "@/components/references/DeleteReferenceDialog";

export default function ReferencesPage() {
  const { user } = useAuthStore();
  const [refs, setRefs] = useState<Reference[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedRef, setSelectedRef] = useState<Reference | null>(null);
  const pager = useClientPagination(refs);

  useEffect(() => {
    ReferenceAPI.list()
      .then(setRefs)
      .catch((err) => console.error("Failed to fetch references", err))
      .finally(() => setLoading(false));
  }, []);

  const handleCreated = (r: Reference) => setRefs((prev) => [...prev, r]);
  const handleUpdated = (u: Reference) =>
    setRefs((prev) => prev.map((r) => (r.id === u.id ? u : r)));
  const handleDeleted = (id: string) => setRefs((prev) => prev.filter((r) => r.id !== id));

  const canEdit = (r: Reference) => user?.role === "admin" || r.createdBy === user?.id;

  const actions = (r: Reference) =>
    canEdit(r) ? (
      <RowActions
        onEdit={() => {
          setSelectedRef(r);
          setEditOpen(true);
        }}
        onDelete={() => {
          setSelectedRef(r);
          setDeleteOpen(true);
        }}
      />
    ) : null;

  const columns: Column<Reference>[] = [
    {
      header: "Reference",
      cell: (r) => <UserCell user={{ name: r.name, email: `@${r.username}` }} />,
    },
    { header: "Contact", cell: (r) => r.contact || "—" },
    {
      header: "Address",
      cell: (r) => (
        <span className="line-clamp-2 max-w-72 text-muted-foreground">{r.address || "—"}</span>
      ),
    },
    { header: "", className: "text-right", cell: actions },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Management"
        icon={BookOpen}
        title="References"
        description={`${refs.length} references`}
        actions={
          <Button onClick={() => setOpen(true)} className="h-10 rounded-xl">
            <Plus className="size-4" /> Add reference
          </Button>
        }
      />

      <DataView
        rows={pager.pageRows}
        columns={columns}
        rowKey={(r) => r.id}
        loading={loading}
        emptyIcon={BookOpen}
        emptyTitle="No references yet"
        mobileCard={(r) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <UserCell user={{ name: r.name, email: `@${r.username}` }} />
              {actions(r)}
            </div>
            <div className="mt-3 space-y-1.5 border-t pt-3">
              <CardField label="Contact">{r.contact || "—"}</CardField>
              <CardField label="Address">{r.address || "—"}</CardField>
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

      <CreateReferenceDialog open={open} setOpen={setOpen} onCreated={handleCreated} />
      <EditReferenceDialog
        open={editOpen}
        setOpen={setEditOpen}
        reference={selectedRef}
        onUpdated={handleUpdated}
      />
      <DeleteReferenceDialog
        open={deleteOpen}
        setOpen={setDeleteOpen}
        reference={selectedRef}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
