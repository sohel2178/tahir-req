"use client";

import { useCallback, useState, type ReactNode } from "react";

import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";
import type { Role } from "@/lib/nav";
import { cn } from "@/lib/utils";

type Props = {
  role: Role;
  children: ReactNode;
  /** render children edge-to-edge (maps, full-screen pages) */
  fullBleed?: boolean;
};

export function AppShell({ role, children, fullBleed }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const close = useCallback(() => setMobileOpen(false), []);

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <AppSidebar role={role} mobileOpen={mobileOpen} onMobileClose={close} />

      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        <AppHeader role={role} onMenuClick={() => setMobileOpen(true)} />

        <main
          className={cn(
            "relative min-h-0 flex-1 overflow-x-hidden",
            fullBleed ? "overflow-hidden" : "scrollbar-thin overflow-y-auto",
          )}
        >
          {fullBleed ? (
            children
          ) : (
            <div className="mx-auto w-full max-w-[1600px] px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-5 md:p-6 lg:p-8">
              {children}
            </div>
          )}
        </main>
      </div>

    </div>
  );
}
