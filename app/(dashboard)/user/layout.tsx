"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/layout/RoleGuard";
import UserNotificationProvider from "@/components/providers/UserNotificationProvider";
import { NotificationPrompt } from "@/components/pwa/NotificationPrompt";

export default function UserLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Per-device screens (live map, reports) are full-screen with their own app bar
  const isDeviceScreen = pathname.includes("/devices/");
  const isLive = pathname === "/user/live";

  return (
    <RoleGuard role="user">
      <UserNotificationProvider>
        {isDeviceScreen ? (
          <div className="min-h-dvh bg-background pt-safe">
            {/* status-bar strip under iOS notch, matches the device app bars */}
            <div className="fixed inset-x-0 top-0 z-[60] h-[env(safe-area-inset-top)] bg-brand" />
            {children}
          </div>
        ) : (
          <AppShell role="user" showBottomNav fullBleed={isLive}>
            {!isLive && <NotificationPrompt />}
            {children}
          </AppShell>
        )}
      </UserNotificationProvider>
    </RoleGuard>
  );
}
