"use client";

import { BellRing, X } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { useNotifications } from "@/components/providers/UserNotificationProvider";

const KEY = "tiktiki-notif-prompt-dismissed";

/** One-time mobile banner asking the user to turn on alerts. Never shown on desktop. */
export function NotificationPrompt() {
  const { support, permission, busy, enable } = useNotifications();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(localStorage.getItem(KEY) === "1");
  }, []);

  const pathname = usePathname();
  const show =
    support === "supported" &&
    permission === "default" &&
    !dismissed &&
    !pathname.startsWith("/user/settings");

  const dismiss = () => {
    localStorage.setItem(KEY, "1");
    setDismissed(true);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="mb-4 flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary/5 p-3.5"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <BellRing className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Get instant vehicle alerts</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Ignition, overspeed and geofence alerts on this phone.
            </p>
            <Button
              size="sm"
              className="mt-2.5 h-8 rounded-lg"
              disabled={busy}
              onClick={async () => {
                await enable();
                dismiss();
              }}
            >
              Turn on notifications
            </Button>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss"
            className="rounded-lg p-1 text-muted-foreground hover:bg-accent"
          >
            <X className="size-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
