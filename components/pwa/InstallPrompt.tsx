"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/common/BrandLogo";
import { isIOS, isMobileDevice, isStandalone } from "@/lib/device";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const KEY = "tiktiki-install-dismissed-at";
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

export const OPEN_IOS_INSTALL_HINT = "tiktiki:open-ios-install";

/** Mobile-only "install app" sheet: native prompt on Android, Share-sheet hint on iOS. */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [ios, setIos] = useState(false);
  const pathname = usePathname();
  // never interrupt login / splash
  const blocked = pathname === "/login" || pathname === "/";

  useEffect(() => {
    if (!isMobileDevice() || isStandalone()) return;
    const snoozed = Number(localStorage.getItem(KEY) || 0) + SNOOZE_MS > Date.now();

    const iosDevice = isIOS();
    setIos(iosDevice);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      if (!snoozed) setTimeout(() => setOpen(true), 4000);
    };
    const onForceOpen = () => setOpen(true);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener(OPEN_IOS_INSTALL_HINT, onForceOpen);

    let t: ReturnType<typeof setTimeout> | undefined;
    if (iosDevice && !snoozed) t = setTimeout(() => setOpen(true), 2500);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener(OPEN_IOS_INSTALL_HINT, onForceOpen);
      if (t) clearTimeout(t);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setOpen(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && !blocked && (ios || deferred) && (
        <>
          <motion.button
            type="button"
            aria-label="Close"
            onClick={dismiss}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-black/40"
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-[100] rounded-t-3xl border-t bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted-foreground/30" />
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss"
              className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
            >
              <X className="size-4" />
            </button>

            <div className="flex items-center gap-3">
              <BrandLogo size={52} className="rounded-2xl" />
              <div>
                <p className="font-semibold">Install Tiktiki</p>
                <p className="text-xs text-muted-foreground">
                  Full-screen app with instant vehicle alerts
                </p>
              </div>
            </div>

            {ios ? (
              <ol className="mt-5 space-y-3 text-sm">
                <li className="flex items-center gap-3">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-muted">
                    <Share className="size-4 text-primary" />
                  </span>
                  Tap <b>Share</b> in Safari&apos;s toolbar
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-muted">
                    <SquarePlus className="size-4 text-primary" />
                  </span>
                  Choose <b>Add to Home Screen</b>
                </li>
                <li className="text-xs text-muted-foreground">
                  Notifications on iPhone work only from the installed app.
                </li>
              </ol>
            ) : (
              <Button onClick={install} className="mt-5 h-11 w-full rounded-xl font-semibold">
                <Download className="size-4" /> Install app
              </Button>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
