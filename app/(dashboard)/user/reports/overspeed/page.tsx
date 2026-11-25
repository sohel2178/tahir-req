import { Suspense } from "react";
import OverspeedReport from "@/components/reports/overspeed/OverspeedReport";

export default function Page() {
  return (
    <Suspense>
      <OverspeedReport />
    </Suspense>
  );
}
