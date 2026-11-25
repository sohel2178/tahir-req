"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import toast from "react-hot-toast";

import {
  getFCMToken,
  subscribeForegroundMessages,
} from "@/lib/firebase-messaging";
import { UserAPI } from "@/lib/api";
import { getPushSupport, type PushSupport } from "@/lib/device";
import { useAuthStore } from "@/store/auth";

type PermissionState = NotificationPermission | "unknown";

type Ctx = {
  /** "supported" only on Android (browser/PWA) and installed iOS PWA */
  support: PushSupport;
  permission: PermissionState;
  enabled: boolean;
  busy: boolean;
  enable: () => Promise<boolean>;
};

const NotificationContext = createContext<Ctx>({
  support: "unsupported",
  permission: "unknown",
  enabled: false,
  busy: false,
  enable: async () => false,
});

export const useNotifications = () => useContext(NotificationContext);

const TOKEN_KEY = "fcm-token";

async function getRegistration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing ?? navigator.serviceWorker.register("/sw.js");
}

/**
 * Mobile-only push notifications (FCM).
 * - Desktop / web: never prompts, nothing registered.
 * - Permission is only requested from a user gesture via `enable()`.
 */
export default function UserNotificationProvider({
  children,
}: {
  children?: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const [support, setSupport] = useState<PushSupport>("unsupported");
  const [permission, setPermission] = useState<PermissionState>("unknown");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const s = getPushSupport();
    setSupport(s);
    if (s === "supported") setPermission(Notification.permission);
  }, []);

  const syncToken = useCallback(async () => {
    const registration = await getRegistration();
    await navigator.serviceWorker.ready;
    const token = await getFCMToken(registration);
    if (token && token !== localStorage.getItem(TOKEN_KEY)) {
      await UserAPI.registerFCMToken(token);
      localStorage.setItem(TOKEN_KEY, token);
    }
  }, []);

  // Already granted earlier → silently refresh token + listen in foreground
  useEffect(() => {
    if (support !== "supported" || user?.role !== "user") return;
    if (permission !== "granted") return;

    let unsub: (() => void) | undefined;
    syncToken().catch((e) => console.error("FCM token sync failed", e));
    subscribeForegroundMessages((payload) => {
      const title =
        payload?.notification?.title ?? payload?.data?.title ?? "Tiktiki";
      const body = payload?.notification?.body ?? payload?.data?.message ?? "";
      toast(body ? `${title}\n${body}` : title, { icon: "🔔", duration: 6000 });
      navigator.vibrate?.([200, 100, 200]);
    }).then((u) => {
      unsub = u ?? undefined;
    });
    return () => unsub?.();
  }, [support, permission, user?.role, syncToken]);

  const enable = useCallback(async () => {
    if (support !== "supported") return false;
    setBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        toast.error("Notifications are blocked. Enable them in system settings.");
        return false;
      }
      await syncToken();
      toast.success("Notifications enabled");
      return true;
    } catch (e) {
      console.error(e);
      toast.error("Could not enable notifications");
      return false;
    } finally {
      setBusy(false);
    }
  }, [support, syncToken]);

  return (
    <NotificationContext.Provider
      value={{
        support,
        permission,
        enabled: support === "supported" && permission === "granted",
        busy,
        enable,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
