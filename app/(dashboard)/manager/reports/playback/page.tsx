import { Suspense } from "react";
import PlaybackReport from "@/components/reports/legacy/PlaybackReport";

export default function Page() {
  return (
    <Suspense>
      <PlaybackReport />
    </Suspense>
  );
}
