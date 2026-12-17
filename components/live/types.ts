/** Shapes returned by GET /v2/devices/live (tiktiki backend). */

export const VEHICLE_TYPE_LABELS: Record<number, string> = {
  1: "Car",
  2: "Bike",
  3: "Micro Bus",
  4: "Bus",
  5: "Truck",
  6: "CNG",
  7: "Ship",
  8: "Excavator",
  99: "Others",
};

export interface DeviceGeo {
  fuel_line?: string;
  acc?: string;
  charging?: string;
  voltage_level?: string | number;
  update_time?: string;
  gsm_signal_strength?: number;
  external_voltage?: number;
  devicetime?: string;
  bearing?: number;
  lat?: number;
  lng?: number;
  speed?: number;
  number_of_satellite?: number;
  latest_time?: string;
  active_time?: string;
  milage?: number;
}

export interface DeviceUser {
  _id: string;
  email: string;
  name?: string;
  contact?: string;
}

export interface ApiDevice {
  _id: string;
  id: string;
  device_model?: string;
  vehicle_model?: string;
  chasis_number?: string;
  reference?: string;
  uid?: DeviceUser | null;
  driver_name?: string;
  driver_phone?: string;
  driver_photo?: string;
  registration_number?: string;
  code?: string;
  vehicle_type: number;
  mileage?: number;
  device_sim_number?: string;
  center_number?: string;
  is_inactive?: boolean;
  access?: "owner" | "shared";
  speed_limit?: number;
  service_charge?: number;
  update_time?: string | null;
  geo?: DeviceGeo | null;
}
