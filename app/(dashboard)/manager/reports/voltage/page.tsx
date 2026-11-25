import { Suspense } from "react";
import VoltageReport from "@/components/reports/voltage/VoltageReport";

export default function Page() {
  return (
    <Suspense>
      <VoltageReport />
    </Suspense>
  );
}
