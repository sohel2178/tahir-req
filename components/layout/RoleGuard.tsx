"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/auth";
import type { Role } from "@/lib/nav";

/** Blocks rendering until the persisted auth store is hydrated and the role matches. */
export function RoleGuard({ role, children }: { role: Role; children: ReactNode }) {
  useAuth(role);
  const { hydrated, token, user } = useAuthStore();

  if (!hydrated || !token || user?.role !== role) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }
  return <>{children}</>;
}
