import { Suspense } from "react";
import UtilizationReport from "@/components/reports/utilization/UtilizationReport";

export default function Page() {
  return (
    <Suspense>
      <UtilizationReport />
    </Suspense>
  );
}
