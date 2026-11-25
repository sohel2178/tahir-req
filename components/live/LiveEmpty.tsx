"use client";

import { MapPinned } from "lucide-react";

export default function LiveEmpty() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-card text-asphalt-soft shadow-float">
        <MapPinned className="size-6" />
      </div>

      <h3 className="text-[15px] font-semibold text-asphalt">
        No vehicles to show yet
      </h3>

      <p className="mt-1 max-w-sm text-sm text-asphalt-soft">
        Vehicles appear on the map once their tracker reports a GPS position.
      </p>
    </div>
  );
}
