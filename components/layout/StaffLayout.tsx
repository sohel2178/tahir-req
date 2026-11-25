"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { AppShell } from "./AppShell";
import { RoleGuard } from "./RoleGuard";
import type { Role } from "@/lib/nav";

/** Shared layout for admin & manager panels. */
export function StaffLayout({ role, children }: { role: Role; children: ReactNode }) {
  const pathname = usePathname();
  const fullBleed = pathname === `/${role}/live`;

  return (
    <RoleGuard role={role}>
      <AppShell role={role} fullBleed={fullBleed}>
        {children}
      </AppShell>
    </RoleGuard>
  );
}
