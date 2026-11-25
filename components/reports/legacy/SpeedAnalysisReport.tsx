"use client";

import { Gauge } from "lucide-react";
import SpeedReport from "@/components/report/SpeedReport";
import { LegacyReportHost } from "./LegacyReportHost";

export default function SpeedAnalysisReport() {
  return (
    <LegacyReportHost
      title="Speed Analysis"
      description="Speed distribution and per-minute speed timeline for one day"
      icon={Gauge}
    >
      {(device) => <SpeedReport key={device.id} device={device} />}
    </LegacyReportHost>
  );
}
