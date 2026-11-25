import { useAuthStore } from "@/store/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5555";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type ReportLocation = {
  lat: number | null;
  lng: number | null;
};

export type ReportTrip = {
  start_time: string;

  end_time: string;

  duration_seconds: number;

  start_location: ReportLocation;

  end_location: ReportLocation;

  distance_km: number;

  max_speed: number;
};

export type ReportStop = {
  start_time: string;

  end_time: string;

  duration_seconds: number;

  acc: string;

  location: ReportLocation;

  type: "idle" | "parking";
};

export type ReportOverspeed = {
  start_time: string;

  end_time: string;

  duration_seconds: number;

  speed_limit: number;

  max_speed: number;

  location: ReportLocation;
};

export type ReportUtilization = {
  moving_seconds: number;

  idle_seconds: number;

  parking_seconds: number;

  offline_seconds: number;

  percentages: {
    moving: number;

    idle: number;

    parking: number;

    offline: number;
  };
};

export type ReportSummary = {
  distance_km: number;

  max_speed: number;

  average_speed: number;

  trips: number;

  stops: number;

  acc_events: number;

  overspeed_events: number;
};

export type ReportOverviewData = {
  device_id: string;

  from: string;

  to: string;

  summary: ReportSummary;

  trips: ReportTrip[];

  stops: ReportStop[];

  overspeed: ReportOverspeed[];

  utilization: ReportUtilization;
};

export type ReportOverviewResponse = {
  success: boolean;

  data: ReportOverviewData;
};

/* -------------------------------------------------------------------------- */
/* Auth                                                                       */
/* -------------------------------------------------------------------------- */

async function getAuthHeaders() {
  // tiktiki: JWT from the persisted auth store
  const token = useAuthStore.getState().token;

  if (!token) {
    throw new Error("Authentication required");
  }

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

/* -------------------------------------------------------------------------- */
/* Get Report Overview                                                        */
/* -------------------------------------------------------------------------- */

export async function getReportOverview(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/overview?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate report");
  }

  return data as ReportOverviewResponse;
}

export async function getUserReportOverview(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/overview?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate report");
  }

  return data as ReportOverviewResponse;
}

/* -------------------------------------------------------------------------- */
/* Trip Report                                                                */
/* -------------------------------------------------------------------------- */

export type TripReportData = {
  device_id: string;

  from: string;

  to: string;

  trips: ReportTrip[];

  summary: {
    total_trips: number;

    distance_km: number;

    driving_seconds: number;

    average_speed: number;

    max_speed: number;
  };
};

export type TripReportResponse = {
  success: boolean;

  data: TripReportData;
};

export async function getTripReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/trips?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate trip report");
  }

  return data as TripReportResponse;
}

export async function getUserTripReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/trips?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate trip report");
  }

  return data as TripReportResponse;
}

/* -------------------------------------------------------------------------- */
/* Vehicle History                                                            */
/* -------------------------------------------------------------------------- */

export type VehicleHistoryPoint = {
  id: string;

  lat: number;

  lng: number;

  speed: number;

  acc: string;

  devicetime: string;

  servertime: string;
};

export type VehicleHistoryData = {
  device_id: string;

  from: string;

  to: string;

  total_points: number;

  distance_km: number;

  max_speed: number;

  average_speed: number;

  points: VehicleHistoryPoint[];
};

export type VehicleHistoryResponse = {
  success: boolean;

  data: VehicleHistoryData;
};

/* -------------------------------------------------------------------------- */
/* Get Vehicle History                                                        */
/* -------------------------------------------------------------------------- */

export async function getVehicleHistory(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/history?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate vehicle history");
  }

  return data as VehicleHistoryResponse;
}

export async function getUserVehicleHistory(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/history?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate vehicle history");
  }

  return data as VehicleHistoryResponse;
}

/* -------------------------------------------------------------------------- */
/* Mileage Report                                                             */
/* -------------------------------------------------------------------------- */

export type MileageReportData = {
  device_id: string;

  from: string;

  to: string;

  distance_km: number;

  total_points: number;

  source: "gps_calculated" | string;
};

export type MileageReportResponse = {
  success: boolean;

  data: MileageReportData;
};

/* -------------------------------------------------------------------------- */
/* Get Mileage Report                                                        */
/* -------------------------------------------------------------------------- */

export async function getMileageReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/mileage?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate mileage report");
  }

  return data as MileageReportResponse;
}

export async function getUserMileageReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/mileage?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate mileage report");
  }

  return data as MileageReportResponse;
}

/* -------------------------------------------------------------------------- */
/* Stop & Parking Report                                                      */
/* -------------------------------------------------------------------------- */

export type StopReportItem = {
  start_time: string;

  end_time: string;

  duration_seconds: number;

  acc: string;

  location: {
    lat: number | null;

    lng: number | null;
  };

  type: "idle" | "parking";
};

export type StopReportData = {
  device_id: string;

  from: string;

  to: string;

  total_stops: number;

  stops: StopReportItem[];
};

export type StopReportResponse = {
  success: boolean;

  data: StopReportData;
};

/* -------------------------------------------------------------------------- */
/* Get Stop Report                                                            */
/* -------------------------------------------------------------------------- */

export async function getStopReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/stops?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate stop report");
  }

  return data as StopReportResponse;
}

export async function getUserStopReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/stops?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate stop report");
  }

  return data as StopReportResponse;
}

/* -------------------------------------------------------------------------- */
/* ACC / Ignition Report                                                      */
/* -------------------------------------------------------------------------- */

export type AccReportEvent = {
  type: "ON" | "OFF";

  time: string;

  lat: number | null;

  lng: number | null;
};

export type AccReportData = {
  device_id: string;

  from: string;

  to: string;

  total_events: number;

  events: AccReportEvent[];
};

export type AccReportResponse = {
  success: boolean;

  data: AccReportData;
};

/* -------------------------------------------------------------------------- */
/* Get ACC Report                                                             */
/* -------------------------------------------------------------------------- */

export async function getAccReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/acc?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate ACC report");
  }

  return data as AccReportResponse;
}

export async function getUserAccReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/acc?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate ACC report");
  }

  return data as AccReportResponse;
}

/* -------------------------------------------------------------------------- */
/* Overspeed Report                                                           */
/* -------------------------------------------------------------------------- */

export type OverspeedReportEvent = {
  start_time: string;

  end_time: string;

  duration_seconds: number;

  speed_limit: number;

  max_speed: number;

  location: {
    lat: number | null;

    lng: number | null;
  };
};

export type OverspeedReportData = {
  device_id: string;

  from: string;

  to: string;

  speed_limit: number;

  total_events: number;

  events: OverspeedReportEvent[];
};

export type OverspeedReportResponse = {
  success: boolean;

  data: OverspeedReportData;
};

/* -------------------------------------------------------------------------- */
/* Get Overspeed Report                                                       */
/* -------------------------------------------------------------------------- */

export async function getOverspeedReport(params: {
  device_id: string;

  from: string;

  to: string;

  speed_limit?: number;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  if (params.speed_limit !== undefined && params.speed_limit !== null) {
    query.set("speed_limit", String(params.speed_limit));
  }

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/overspeed?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate overspeed report");
  }

  return data as OverspeedReportResponse;
}

export async function getUserOverspeedReport(params: {
  device_id: string;

  from: string;

  to: string;

  speed_limit?: number;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  if (params.speed_limit !== undefined && params.speed_limit !== null) {
    query.set("speed_limit", String(params.speed_limit));
  }

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/overspeed?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate overspeed report");
  }

  return data as OverspeedReportResponse;
}

/* -------------------------------------------------------------------------- */
/* Voltage Report                                                             */
/* -------------------------------------------------------------------------- */

export type VoltageReading = {
  time: string;

  voltage: number;

  lat: number | null;

  lng: number | null;

  low: boolean;
};

export type VoltageReportData = {
  device_id: string;

  from: string;

  to: string;

  low_voltage_limit: number;

  total_readings: number;

  minimum_voltage: number;

  maximum_voltage: number;

  average_voltage: number;

  low_voltage_events: number;

  readings: VoltageReading[];
};

export type VoltageReportResponse = {
  success: boolean;

  data: VoltageReportData;
};

/* -------------------------------------------------------------------------- */
/* Get Voltage Report                                                         */
/* -------------------------------------------------------------------------- */

export async function getVoltageReport(params: {
  device_id: string;

  from: string;

  to: string;

  low_voltage?: number;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  if (params.low_voltage !== undefined && params.low_voltage !== null) {
    query.set("low_voltage", String(params.low_voltage));
  }

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/voltage?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate voltage report");
  }

  return data as VoltageReportResponse;
}

export async function getUserVoltageReport(params: {
  device_id: string;

  from: string;

  to: string;

  low_voltage?: number;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  if (params.low_voltage !== undefined && params.low_voltage !== null) {
    query.set("low_voltage", String(params.low_voltage));
  }

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/voltage?${query.toString()}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate voltage report");
  }

  return data as VoltageReportResponse;
}

/* -------------------------------------------------------------------------- */
/* Alert Report                                                               */
/* -------------------------------------------------------------------------- */

export type AlertReportItem = {
  id: string;

  title: string;

  message: string;

  type: number;

  date: string;

  lat: number | null;

  lng: number | null;

  device_id: string;

  uid: string | null;
};

export type AlertTypeSummary = {
  type: number;

  count: number;

  percentage: number;
};

export type AlertReportData = {
  device_id: string;

  from: string;

  to: string;

  type: number | null;

  total_alerts: number;

  type_summary: AlertTypeSummary[];

  alerts: AlertReportItem[];
};

export type AlertReportResponse = {
  success: boolean;

  data: AlertReportData;
};

/* -------------------------------------------------------------------------- */
/* Get Alert Report                                                           */
/* -------------------------------------------------------------------------- */

export async function getAlertReport(params: {
  device_id: string;

  from: string;

  to: string;

  type?: number | "all";
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  if (params.type !== undefined && params.type !== "all") {
    query.set("type", String(params.type));
  }

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/alerts?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate alert report");
  }

  return data as AlertReportResponse;
}

export async function getUserAlertReport(params: {
  device_id: string;

  from: string;

  to: string;

  type?: number | "all";
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  if (params.type !== undefined && params.type !== "all") {
    query.set("type", String(params.type));
  }

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/alerts?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate alert report");
  }

  return data as AlertReportResponse;
}

/* -------------------------------------------------------------------------- */
/* Utilization Report                                                         */
/* -------------------------------------------------------------------------- */

export type UtilizationPercentages = {
  moving: number;
  idle: number;
  parking: number;
  offline: number;
};

export type UtilizationReportData = {
  device_id: string;

  from: string;

  to: string;

  moving_seconds: number;

  idle_seconds: number;

  parking_seconds: number;

  offline_seconds: number;

  percentages: UtilizationPercentages;
};

export type UtilizationReportResponse = {
  success: boolean;

  data: UtilizationReportData;
};

/* -------------------------------------------------------------------------- */
/* Get Utilization Report                                                     */
/* -------------------------------------------------------------------------- */

export async function getUtilizationReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/utilization?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate utilization report");
  }

  return data as UtilizationReportResponse;
}

export async function getUserUtilizationReport(params: {
  device_id: string;

  from: string;

  to: string;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("from", params.from);

  query.set("to", params.to);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/utilization?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate utilization report");
  }

  return data as UtilizationReportResponse;
}

/* -------------------------------------------------------------------------- */
/* Device Health                                                              */
/* -------------------------------------------------------------------------- */

export type DeviceHealthLocation = {
  lat: number | null;

  lng: number | null;

  speed: number;

  acc: string;

  devicetime: string | null;

  servertime: string | null;
};

export type DeviceHealthData = {
  device_id: string;

  online: boolean;

  last_location: DeviceHealthLocation | null;

  delay_seconds: number | null;
};

export type DeviceHealthResponse = {
  success: boolean;

  data: DeviceHealthData;
};

/* -------------------------------------------------------------------------- */
/* Get Device Health                                                          */
/* -------------------------------------------------------------------------- */

export async function getDeviceHealth(params: { device_id: string }) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/device-health?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to load device health");
  }

  return data as DeviceHealthResponse;
}

export async function getUserDeviceHealth(params: { device_id: string }) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/device-health?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to load device health");
  }

  return data as DeviceHealthResponse;
}

export type MonthlyReportItem = {
  total_time: number;

  running_time: number;

  congestion_time: number;

  idle_time: number;

  start_time: string | null;

  end_time: string | null;

  duration: number;

  distance: number;

  count: number;

  _id: {
    day: number;

    month: number;

    year: number;
  };
};

export type MonthlyReportData = MonthlyReportItem[];

export type MonthlyReportResponse = {
  success: boolean;

  data: MonthlyReportData;
};

export async function getUserMonthlyReport(params: {
  device_id: string;

  year: number;

  month: number;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("year", String(params.year));

  query.set("month", String(params.month));

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/monthly?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate monthly report");
  }

  return data as MonthlyReportResponse;
}

export async function getAdminMonthlyReport(params: {
  device_id: string;

  year: number;

  month: number;
}) {
  const query = new URLSearchParams();

  query.set("device_id", params.device_id);

  query.set("year", String(params.year));

  query.set("month", String(params.month));

  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/v2/reports/monthly?${query.toString()}`,
    {
      method: "GET",

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to generate monthly report");
  }

  return data as MonthlyReportResponse;
}
