"use client";

import { CalendarDays } from "lucide-react";
import DaillyReport from "@/components/report/DaillyReport";
import { LegacyReportHost } from "./LegacyReportHost";

export default function DailyTripReport() {
  return (
    <LegacyReportHost
      title="Daily Trip Report"
      description="Trips, hourly distance and running time for one day"
      icon={CalendarDays}
    >
      {(device) => <DaillyReport key={device.id} device={device} />}
    </LegacyReportHost>
  );
}
