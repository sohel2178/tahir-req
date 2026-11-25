import { useEffect } from "react";

/** Seed a report's vehicle selection from ?vehicle=<IMEI> (deep links from device menus). */
export function useInitialVehicle(set: (id: string) => void) {
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("vehicle");
    if (v) set(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
