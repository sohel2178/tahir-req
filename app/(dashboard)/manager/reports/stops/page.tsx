import { Suspense } from "react";
import StopReport from "@/components/reports/stops/StopReport";

export default function Page() {
  return (
    <Suspense>
      <StopReport />
    </Suspense>
  );
}
