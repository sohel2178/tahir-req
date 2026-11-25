import { Suspense } from "react";
import PlaybackPage from "@/components/playback/PlaybackPage";

export default function Page() {
  return (
    <Suspense>
      <PlaybackPage />
    </Suspense>
  );
}
