import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import LiveTracking from "@/components/live/LiveTracking";

export default function LivePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      }
    >
      <LiveTracking role="manager" />
    </Suspense>
  );
}
