"use client";

import { Toaster } from "react-hot-toast";

export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      containerStyle={{ top: "calc(env(safe-area-inset-top) + 12px)" }}
      toastOptions={{
        className:
          "!rounded-xl !border !border-border !bg-popover !text-popover-foreground !shadow-lg !text-sm",
        success: {
          iconTheme: { primary: "var(--success)", secondary: "var(--card)" },
        },
        error: {
          iconTheme: { primary: "var(--destructive)", secondary: "var(--card)" },
        },
      }}
    />
  );
}
