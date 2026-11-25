import { Suspense } from "react";
import TripReport from "@/components/reports/trips/TripReport";

export default function Page() {
  return (
    <Suspense>
      <TripReport />
    </Suspense>
  );
}
