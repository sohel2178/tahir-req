"use client";

import { CirclePlay } from "lucide-react";
import RangeTravelReport from "@/components/report/RangeTravelReport";
import { LegacyReportHost } from "./LegacyReportHost";

export default function PlaybackReport() {
  return (
    <LegacyReportHost
      title="Playback"
      description="Replay a vehicle's route for any time range (up to 10 days)"
      icon={CirclePlay}
    >
      {(device) => (
        <div className="h-[calc(100dvh-15rem)] min-h-[480px]">
          <RangeTravelReport key={device.id} device={device} />
        </div>
      )}
    </LegacyReportHost>
  );
}
