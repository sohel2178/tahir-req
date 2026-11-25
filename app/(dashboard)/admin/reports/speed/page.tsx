import { Suspense } from "react";
import SpeedAnalysisReport from "@/components/reports/legacy/SpeedAnalysisReport";

export default function Page() {
  return (
    <Suspense>
      <SpeedAnalysisReport />
    </Suspense>
  );
}
