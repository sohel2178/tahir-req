import { Suspense } from "react";
import AccReport from "@/components/reports/acc/AccReport";

export default function Page() {
  return (
    <Suspense>
      <AccReport />
    </Suspense>
  );
}
