"use client";

import { useEffect, useState } from "react";
import { Plus, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import CreateUserDialog from "@/components/users/CreateUserDialog";
import EditUserDialog from "@/components/users/EditUserDialog";
import DeleteUserDialog from "@/components/users/DeleteUserDialog";
import ClientSearch from "@/components/motion/ClientSearch";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { CardField, DataView, type Column } from "@/components/common/DataView";
import { useClientPagination } from "@/components/common/useClientPagination";
import { RoleBadge, RowActions, UserCell } from "@/components/users/UserBits";
import { UserAPI } from "@/lib/api";
import { User } from "@/types/user";

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [tableUsers, setTableUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const pager = useClientPagination(tableUsers);

  const fetchUsers = async () => {
    try {
      const data = await UserAPI.list();
      setUsers(data);
    } catch (err) {
      console.error("Failed to fetch users", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    setTableUsers(users);
  }, [users]);

  const handleUserCreated = (newUser: User) => setUsers((prev) => [...prev, newUser]);
  const handleUserUpdated = (updated: User) =>
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
  const handleUserDeleted = (id: string) => setUsers((prev) => prev.filter((u) => u.id !== id));

  const actions = (u: User) => (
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
  );

  const columns: Column<User>[] = [
    { header: "User", cell: (u) => <UserCell user={u} /> },
    { header: "Role", cell: (u) => <RoleBadge role={u.role} /> },
    {
      header: "Phone",
      cell: (u) => <span className="text-muted-foreground">{u.contact || "—"}</span>,
    },
    { header: "Actions", headClassName: "text-right", className: "text-right", cell: actions },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Workspace"
        icon={Users}
        title="Users"
        description={`${tableUsers.length} users`}
        actions={
          <>
            <ClientSearch
              callback={setTableUsers}
              data={users}
              fields={["name", "email", "contact"]}
              placeholder="Search users…"
              otherClasses="!h-10 w-full sm:w-72 grow-0"
            />
            <Button onClick={() => setOpen(true)} className="h-10 rounded-xl">
              <Plus className="size-4" /> Create user
            </Button>
          </>
        }
      />

      <DataView
        rows={pager.pageRows}
        columns={columns}
        rowKey={(u) => u.id}
        loading={loading}
        emptyIcon={Users}
        emptyTitle="No users found"
        mobileCard={(u) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <UserCell user={u} />
              {actions(u)}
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
        page={pager.page}
        totalPages={pager.totalPages}
        limit={pager.limit}
        total={pager.total}
        onPageChange={pager.setPage}
        onLimitChange={pager.setLimit}
      />

      <CreateUserDialog open={open} setOpen={setOpen} onUserCreated={handleUserCreated} />
      <EditUserDialog
        open={editOpen}
        setOpen={setEditOpen}
        user={selectedUser}
        onUserUpdated={handleUserUpdated}
      />
      <DeleteUserDialog
        open={deleteOpen}
        setOpen={setDeleteOpen}
        user={selectedUser}
        onUserDeleted={handleUserDeleted}
      />
    </div>
  );
}
