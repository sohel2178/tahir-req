/**
 * Shim of sultan's lib/api/devices for the ported report screens.
 * Backed by tiktiki's role-scoped GET /v2/devices/live.
 */
import { LiveAPI } from "@/lib/api";
export { VEHICLE_TYPE_LABELS } from "@/components/live/types";
export type { ApiDevice, DeviceGeo, DeviceUser } from "@/components/live/types";
import type { ApiDevice } from "@/components/live/types";

export interface DevicesResponse {
  success: boolean;
  data: ApiDevice[];
  pagination: { total: number; page: number; limit: number; pages: number; totalPages?: number };
}

type Params = { search?: string; page?: number; limit?: number; [k: string]: unknown };

async function list(params?: Params): Promise<DevicesResponse> {
  const limit = params?.limit ?? 50;
  const data = await LiveAPI.list(params?.search ?? "", limit);
  return {
    success: true,
    data,
    pagination: { total: data.length, page: 1, limit, pages: 1, totalPages: 1 },
  };
}

export const getDevices = list;
export const getUserDevices = list;
