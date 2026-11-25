import { database, off, onValue, ref } from "./firebase";
import type { DeviceGeo } from "@/components/live/types";

export type LiveGeo = DeviceGeo;

/** Subscribe to devices/<IMEI>/geo. Returns an unsubscribe function. */
export function subscribeToDeviceGeo(
  deviceId: string,
  callback: (geo: LiveGeo | null) => void,
): () => void {
  const geoRef = ref(database, `devices/${deviceId}/geo`);
  const handler = onValue(
    geoRef,
    (snap) => callback((snap.val() as LiveGeo | null) ?? null),
    (err) => console.error("[firebase-live]", err),
  );
  return () => {
    handler();
    off(geoRef);
  };
}
