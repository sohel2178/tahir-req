import { Suspense } from "react";
import DailyTripReport from "@/components/reports/legacy/DailyTripReport";

export default function Page() {
  return (
    <Suspense>
      <DailyTripReport />
    </Suspense>
  );
}
