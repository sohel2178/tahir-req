import { Suspense } from "react";
import VehicleHistory from "@/components/reports/history/VehicleHistory";

export default function Page() {
  return (
    <Suspense>
      <VehicleHistory />
    </Suspense>
  );
}
