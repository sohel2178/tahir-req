import { Suspense } from "react";
import ReportsOverview from "@/components/reports/ReportsOverview";

export default function Page() {
  return (
    <Suspense>
      <ReportsOverview />
    </Suspense>
  );
}
