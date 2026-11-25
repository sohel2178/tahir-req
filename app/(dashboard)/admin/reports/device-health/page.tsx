import { Suspense } from "react";
import DeviceHealth from "@/components/reports/device-health/DeviceHealth";

export default function Page() {
  return (
    <Suspense>
      <DeviceHealth />
    </Suspense>
  );
}
