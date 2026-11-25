import { Suspense } from "react";
import MileageReport from "@/components/reports/mileage/MileageReport";

export default function Page() {
  return (
    <Suspense>
      <MileageReport />
    </Suspense>
  );
}
