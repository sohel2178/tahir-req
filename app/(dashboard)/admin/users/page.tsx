"use client";

import { useEffect, useState, useCallback } from "react";

import { Button } from "@/components/ui/button";
import { Plus, Users } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { Pagination } from "@/components/common/Pagination";
import { CardField, DataView, type Column } from "@/components/common/DataView";
import { RoleBadge, RowActions, UserCell } from "@/components/users/UserBits";

import { User } from "@/types/user";
import { UserAPI } from "@/lib/api";

import CreateUserDialog from "@/components/users/CreateUserDialog";
import EditUserDialog from "@/components/users/EditUserDialog";
import DeleteUserDialog from "@/components/users/DeleteUserDialog";

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const totalPages = Math.ceil(total / limit);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);

      const res = await UserAPI.adminUsers(
        page,
        limit,
        search
      );

      setUsers(res.data);
      setTotal(res.pagination.total);
    } catch (err) {
      console.error("Failed to load users", err);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Debounced Search
  useEffect(() => {
    const delay = setTimeout(() => {
      setPage(1);
      setSearch(searchInput);
    }, 400);

    return () => clearTimeout(delay);
  }, [searchInput]);

  const handleCreated = () => fetchUsers();
  const handleUpdated = () => fetchUsers();
  const handleDeleted = () => fetchUsers();

  const columns: Column<User>[] = [
    {
      header: "User",
      cell: (u) => <UserCell user={u} />,
    },
    { header: "Role", cell: (u) => <RoleBadge role={u.role} /> },
    {
      header: "Phone",
      cell: (u) => <span className="text-muted-foreground">{u.contact || "—"}</span>,
    },
    {
      header: "Actions",
      headClassName: "text-right",
      className: "text-right",
      cell: (u) => (
        <RowActions
          onEdit={() => {
            setSelectedUser(u);
            setEditOpen(true);
          }}
          onDelete={() => {
            setSelectedUser(u);
            setDeleteOpen(true);
          }}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Workspace"
        icon={Users}
        title="Users"
        description={`${total} registered users`}
        actions={
          <>
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search users…"
            />
            <Button onClick={() => setCreateOpen(true)} className="h-10 rounded-xl">
              <Plus className="size-4" /> Create user
            </Button>
          </>
        }
      />

      <DataView
        rows={users}
        columns={columns}
        rowKey={(u) => u.id}
        loading={loading}
        emptyIcon={Users}
        emptyTitle="No users found"
        mobileCard={(u) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <UserCell user={u} />
              <RowActions
                onEdit={() => {
                  setSelectedUser(u);
                  setEditOpen(true);
                }}
                onDelete={() => {
                  setSelectedUser(u);
                  setDeleteOpen(true);
                }}
              />
            </div>
            <div className="mt-3 space-y-1.5 border-t pt-3">
              <CardField label="Role">
                <RoleBadge role={u.role} />
              </CardField>
              <CardField label="Phone">{u.contact || "—"}</CardField>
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

      {/* Dialogs */}
      <CreateUserDialog
        open={createOpen}
        setOpen={setCreateOpen}
        onUserCreated={handleCreated}
      />

      <EditUserDialog
        open={editOpen}
        setOpen={setEditOpen}
        user={selectedUser}
        onUserUpdated={handleUpdated}
      />

      <DeleteUserDialog
        open={deleteOpen}
        setOpen={setDeleteOpen}
        user={selectedUser}
        onUserDeleted={handleDeleted}
      />
    </div>
  );
}