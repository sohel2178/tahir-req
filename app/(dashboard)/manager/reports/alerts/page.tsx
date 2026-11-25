import { Suspense } from "react";
import AlertReport from "@/components/reports/alerts/AlertReport";

export default function Page() {
  return (
    <Suspense>
      <AlertReport />
    </Suspense>
  );
}
