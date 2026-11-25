import { Suspense } from "react";
import MonthlyReport from "@/components/reports/MonthlyReport";

export default function Page() {
  return (
    <Suspense>
      <MonthlyReport />
    </Suspense>
  );
}
