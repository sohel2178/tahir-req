"use client";

import type { Worksheet } from "exceljs";

import type { ApiDevice } from "@/lib/reports-v2/devices";

import {
  addKeyValueGrid,
  addReportHeader,
  addSectionTitle,
  addTable,
  addVehicleInfo,
  createReportWorkbook,
  downloadWorkbook,
  formatGeneratedAt,
  type TableValue,
} from "./excelTheme";

/* ========================================================================== */
/* Types                                                                      */
/* ========================================================================== */

export type ReportType =
  | "vehicle-history"
  | "trip"
  | "mileage"
  | "stop"
  | "acc"
  | "overspeed"
  | "utilization"
  | "voltage"
  | "alert"
  | "overview";

export interface ExportReportOptions {
  type: ReportType;
  data: unknown;

  vehicleName?: string;
  registrationNumber?: string;

  /** Selected vehicle, shown in the "Vehicle Information" box. */
  device?: ApiDevice | null;

  filename?: string;
}

/* ========================================================================== */
/* Excel Types                                                                */
/* ========================================================================== */

type ExcelPrimitive = string | number | boolean | Date | null | undefined;

type ExcelRow = ExcelPrimitive[];

type ReportData = Record<string, unknown>;

/* ========================================================================== */
/* Helpers                                                                    */
/* ========================================================================== */

function asObject(value: unknown): ReportData {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as ReportData;
  }

  return {};
}

function asArray(value: unknown): ReportData[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => asObject(item));
}

function getValue(object: ReportData, key: string): unknown {
  return object[key];
}

/* ========================================================================== */
/* Formatting                                                                 */
/* ========================================================================== */

function formatDate(value: unknown): string {
  if (!value) {
    return "-";
  }

  const date = new Date(String(value));

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatTime(value: unknown): string {
  if (!value) {
    return "-";
  }

  const date = new Date(String(value));

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function formatDuration(seconds: unknown): string {
  const value = Number(seconds);

  if (!Number.isFinite(value) || value < 1) {
    return "0m";
  }

  const hours = Math.floor(value / 3600);

  const minutes = Math.floor((value % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}

function formatNumber(value: unknown, decimals = 2): string {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "0";
  }

  return number.toFixed(decimals);
}

function formatPercentage(value: unknown): string {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "0.0%";
  }

  return `${number.toFixed(1)}%`;
}

function formatAcc(value: unknown): string {
  if (value === true) {
    return "ON";
  }

  if (value === false) {
    return "OFF";
  }

  if (value === null || value === undefined) {
    return "-";
  }

  return String(value);
}

/* ========================================================================== */
/* Filename                                                                   */
/* ========================================================================== */

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getFilename(
  type: ReportType,
  vehicleName?: string,
  registrationNumber?: string,
  filename?: string,
): string {
  if (filename) {
    return filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  }

  const vehicle = registrationNumber || vehicleName || "vehicle";

  const date = new Date().toISOString().slice(0, 10);

  return `${slugify(type)}-${slugify(vehicle)}-${date}.xlsx`;
}

/* ========================================================================== */
/* Row Helpers                                                                */
/* ========================================================================== */

/*
 * Section titles and table header rows are tagged explicitly so the
 * renderer never has to guess what a row is.
 */
const SECTION_ROWS = new WeakSet<ExcelRow>();

const TABLE_HEADER_ROWS = new WeakSet<ExcelRow>();

function addSection(rows: ExcelRow[], title: string): void {
  const row: ExcelRow = [title];

  SECTION_ROWS.add(row);
  rows.push(row);
}

function addTableHeader(rows: ExcelRow[], headers: string[]): void {
  const row: ExcelRow = [...headers];

  TABLE_HEADER_ROWS.add(row);
  rows.push(row);
}

function addKeyValue(rows: ExcelRow[], key: string, value: unknown): void {
  rows.push([key, value === null || value === undefined ? "-" : String(value)]);
}

function addBlank(rows: ExcelRow[]): void {
  rows.push([]);
}

/* ========================================================================== */
/* Overview Report                                                            */
/* ========================================================================== */

function buildOverviewRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const summary = asObject(getValue(data, "summary"));

  const utilization = asObject(getValue(data, "utilization"));

  const percentages = asObject(getValue(utilization, "percentages"));

  const trips = asArray(getValue(data, "trips"));

  const stops = asArray(getValue(data, "stops"));

  const overspeed = asArray(getValue(data, "overspeed"));

  const rows: ExcelRow[] = [];

  /* ---------------------------------------------------------------------- */
  /* Report Header                                                          */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "REPORT OVERVIEW");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id") || "-");

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  /* ---------------------------------------------------------------------- */
  /* Summary                                                                */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "SUMMARY");

  rows.push([
    "Distance",
    `${formatNumber(getValue(summary, "distance_km"))} km`,
    "GPS calculated distance",
  ]);

  rows.push([
    "Driving Time",
    formatDuration(getValue(utilization, "moving_seconds")),
    `${formatPercentage(getValue(percentages, "moving"))} of selected period`,
  ]);

  rows.push([
    "Trips",
    trips.length,
    `${Number(getValue(summary, "stops") ?? 0)} stops detected`,
  ]);

  rows.push([
    "Max Speed",
    `${formatNumber(getValue(summary, "max_speed"), 0)} km/h`,
    `Average ${formatNumber(getValue(summary, "average_speed"), 0)} km/h`,
  ]);

  addBlank(rows);

  rows.push(["ACC Events", Number(getValue(summary, "acc_events") ?? 0)]);

  rows.push([
    "Overspeed Events",
    Number(getValue(summary, "overspeed_events") ?? 0),
  ]);

  rows.push([
    "Idle Time",
    formatDuration(getValue(utilization, "idle_seconds")),
  ]);

  rows.push([
    "Parking Time",
    formatDuration(getValue(utilization, "parking_seconds")),
  ]);

  addBlank(rows);

  /* ---------------------------------------------------------------------- */
  /* Utilization                                                            */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "VEHICLE UTILIZATION");

  addTableHeader(rows, ["Status", "Percentage", "Duration"]);

  rows.push([
    "Moving",
    formatPercentage(getValue(percentages, "moving")),
    formatDuration(getValue(utilization, "moving_seconds")),
  ]);

  rows.push([
    "Idle",
    formatPercentage(getValue(percentages, "idle")),
    formatDuration(getValue(utilization, "idle_seconds")),
  ]);

  rows.push([
    "Parking",
    formatPercentage(getValue(percentages, "parking")),
    formatDuration(getValue(utilization, "parking_seconds")),
  ]);

  rows.push([
    "Offline",
    formatPercentage(getValue(percentages, "offline")),
    formatDuration(getValue(utilization, "offline_seconds")),
  ]);

  addBlank(rows);

  /* ---------------------------------------------------------------------- */
  /* Trips                                                                  */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "TRIPS");

  addTableHeader(rows, [
    "Trip",
    "Start Time",
    "End Time",
    "Duration",
    "Distance",
    "Max Speed",
  ]);

  if (trips.length === 0) {
    rows.push(["No trips detected."]);
  } else {
    trips.forEach((trip, index) => {
      rows.push([
        `Trip #${index + 1}`,

        formatDate(getValue(trip, "start_time")),

        formatDate(getValue(trip, "end_time")),

        formatDuration(getValue(trip, "duration_seconds")),

        `${formatNumber(getValue(trip, "distance_km"))} km`,

        `${formatNumber(getValue(trip, "max_speed"), 0)} km/h`,
      ]);
    });
  }

  addBlank(rows);

  /* ---------------------------------------------------------------------- */
  /* Stops                                                                  */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "STOPS & PARKING");

  addTableHeader(rows, ["Type", "Start Time", "End Time", "Duration", "ACC"]);

  if (stops.length === 0) {
    rows.push(["No stops detected."]);
  } else {
    stops.forEach((stop) => {
      rows.push([
        getValue(stop, "type") === "idle" ? "Idle" : "Parking",

        formatDate(getValue(stop, "start_time")),

        formatDate(getValue(stop, "end_time")),

        formatDuration(getValue(stop, "duration_seconds")),

        formatAcc(getValue(stop, "acc")),
      ]);
    });
  }

  addBlank(rows);

  /* ---------------------------------------------------------------------- */
  /* Overspeed                                                              */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "OVERSPEED EVENTS");

  addTableHeader(rows, [
    "Start Time",
    "End Time",
    "Speed Limit",
    "Maximum Speed",
    "Duration",
  ]);

  if (overspeed.length === 0) {
    rows.push(["No overspeed events."]);
  } else {
    overspeed.forEach((event) => {
      rows.push([
        formatDate(getValue(event, "start_time")),

        formatDate(getValue(event, "end_time")),

        `${formatNumber(getValue(event, "speed_limit"), 0)} km/h`,

        `${formatNumber(getValue(event, "max_speed"), 0)} km/h`,

        formatDuration(getValue(event, "duration_seconds")),
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* Trip Report                                                               */
/* ========================================================================== */

function buildTripRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const summary = asObject(getValue(data, "summary"));

  const trips = asArray(getValue(data, "trips"));

  const rows: ExcelRow[] = [];

  addSection(rows, "TRIP REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "SUMMARY");

  addKeyValue(rows, "Total Trips", getValue(summary, "total_trips"));

  addKeyValue(
    rows,
    "Distance",
    `${formatNumber(getValue(summary, "distance_km"))} km`,
  );

  addKeyValue(
    rows,
    "Driving Time",
    formatDuration(getValue(summary, "driving_seconds")),
  );

  addKeyValue(
    rows,
    "Average Speed",
    `${formatNumber(getValue(summary, "average_speed"), 0)} km/h`,
  );

  addKeyValue(
    rows,
    "Maximum Speed",
    `${formatNumber(getValue(summary, "max_speed"), 0)} km/h`,
  );

  addBlank(rows);

  addSection(rows, "TRIPS");

  addTableHeader(rows, [
    "Trip",
    "Start Time",
    "End Time",
    "Duration",
    "Distance",
    "Max Speed",
  ]);

  if (trips.length === 0) {
    rows.push(["No trips detected."]);
  } else {
    trips.forEach((trip, index) => {
      rows.push([
        `Trip #${index + 1}`,
        formatDate(getValue(trip, "start_time")),
        formatDate(getValue(trip, "end_time")),
        formatDuration(getValue(trip, "duration_seconds")),
        `${formatNumber(getValue(trip, "distance_km"))} km`,
        `${formatNumber(getValue(trip, "max_speed"), 0)} km/h`,
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* Stop Report                                                               */
/* ========================================================================== */

function buildStopRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const stops = asArray(getValue(data, "stops"));

  const rows: ExcelRow[] = [];

  addSection(rows, "STOP REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "SUMMARY");

  addKeyValue(rows, "Total Stops", getValue(data, "total_stops"));

  addBlank(rows);

  addSection(rows, "STOPS & PARKING");

  addTableHeader(rows, ["Type", "Start Time", "End Time", "Duration", "ACC"]);

  if (stops.length === 0) {
    rows.push(["No stops detected."]);
  } else {
    stops.forEach((stop) => {
      rows.push([
        getValue(stop, "type") === "idle" ? "Idle" : "Parking",

        formatDate(getValue(stop, "start_time")),

        formatDate(getValue(stop, "end_time")),

        formatDuration(getValue(stop, "duration_seconds")),

        formatAcc(getValue(stop, "acc")),
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* ACC Report                                                                */
/* ========================================================================== */

function buildAccRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const events = asArray(getValue(data, "events"));

  const rows: ExcelRow[] = [];

  addSection(rows, "ACC REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "SUMMARY");

  addKeyValue(rows, "Total ACC Events", getValue(data, "total_events"));

  addBlank(rows);

  addSection(rows, "ACC EVENTS");

  addTableHeader(rows, ["Event", "Type", "Time", "Latitude", "Longitude"]);

  if (events.length === 0) {
    rows.push(["No ACC events."]);
  } else {
    events.forEach((event, index) => {
      rows.push([
        `Event #${index + 1}`,

        String(getValue(event, "type") ?? "-"),

        formatDate(getValue(event, "time")),

        Number.isFinite(Number(getValue(event, "lat")))
          ? Number(getValue(event, "lat"))
          : "-",

        Number.isFinite(Number(getValue(event, "lng")))
          ? Number(getValue(event, "lng"))
          : "-",
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* Overspeed Report                                                          */
/* ========================================================================== */

function buildOverspeedRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const events = asArray(getValue(data, "events"));

  const rows: ExcelRow[] = [];

  addSection(rows, "OVERSPEED REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "SUMMARY");

  addKeyValue(rows, "Total Events", getValue(data, "total_events"));

  addKeyValue(
    rows,
    "Speed Limit",
    `${formatNumber(getValue(data, "speed_limit"), 0)} km/h`,
  );

  addBlank(rows);

  addSection(rows, "OVERSPEED EVENTS");

  addTableHeader(rows, [
    "Event",
    "Start Time",
    "End Time",
    "Speed Limit",
    "Maximum Speed",
    "Duration",
  ]);

  if (events.length === 0) {
    rows.push(["No overspeed events."]);
  } else {
    events.forEach((event, index) => {
      rows.push([
        `Event #${index + 1}`,

        formatDate(getValue(event, "start_time")),

        formatDate(getValue(event, "end_time")),

        `${formatNumber(getValue(event, "speed_limit"), 0)} km/h`,

        `${formatNumber(getValue(event, "max_speed"), 0)} km/h`,

        formatDuration(getValue(event, "duration_seconds")),
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* Utilization Report                                                        */
/* ========================================================================== */

function buildUtilizationRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const percentages = asObject(getValue(data, "percentages"));

  const rows: ExcelRow[] = [];

  addSection(rows, "UTILIZATION REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "VEHICLE UTILIZATION");

  addTableHeader(rows, ["Status", "Percentage", "Duration"]);

  rows.push([
    "Moving",
    formatPercentage(getValue(percentages, "moving")),
    formatDuration(getValue(data, "moving_seconds")),
  ]);

  rows.push([
    "Idle",
    formatPercentage(getValue(percentages, "idle")),
    formatDuration(getValue(data, "idle_seconds")),
  ]);

  rows.push([
    "Parking",
    formatPercentage(getValue(percentages, "parking")),
    formatDuration(getValue(data, "parking_seconds")),
  ]);

  rows.push([
    "Offline",
    formatPercentage(getValue(percentages, "offline")),
    formatDuration(getValue(data, "offline_seconds")),
  ]);

  return rows;
}

/* ========================================================================== */
/* Mileage Report                                                            */
/* ========================================================================== */

function buildMileageRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const rows: ExcelRow[] = [];

  addSection(rows, "MILEAGE REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "MILEAGE");

  addKeyValue(
    rows,
    "Distance",
    `${formatNumber(getValue(data, "distance_km"))} km`,
  );

  addKeyValue(rows, "GPS Points", getValue(data, "total_points"));

  addKeyValue(rows, "Source", getValue(data, "source") || "GPS calculated");

  return rows;
}

/* ========================================================================== */
/* Vehicle History                                                            */
/* ========================================================================== */

function buildVehicleHistoryRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const points = asArray(getValue(data, "points"));

  const rows: ExcelRow[] = [];

  addSection(rows, "VEHICLE HISTORY");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "SUMMARY");

  addKeyValue(rows, "Total Points", getValue(data, "total_points"));

  addKeyValue(
    rows,
    "Distance",
    `${formatNumber(getValue(data, "distance_km"))} km`,
  );

  addKeyValue(
    rows,
    "Maximum Speed",
    `${formatNumber(getValue(data, "max_speed"), 0)} km/h`,
  );

  addKeyValue(
    rows,
    "Average Speed",
    `${formatNumber(getValue(data, "average_speed"), 0)} km/h`,
  );

  addBlank(rows);

  addSection(rows, "GPS POINTS");

  addTableHeader(rows, [
    "Point",
    "Latitude",
    "Longitude",
    "Speed",
    "ACC",
    "Device Time",
    "Server Time",
  ]);

  if (points.length === 0) {
    rows.push(["No GPS points."]);
  } else {
    points.forEach((point, index) => {
      rows.push([
        index + 1,

        Number.isFinite(Number(getValue(point, "lat")))
          ? Number(getValue(point, "lat"))
          : "-",

        Number.isFinite(Number(getValue(point, "lng")))
          ? Number(getValue(point, "lng"))
          : "-",

        `${formatNumber(getValue(point, "speed"), 0)} km/h`,

        formatAcc(getValue(point, "acc")),

        formatDate(getValue(point, "devicetime")),

        formatDate(getValue(point, "servertime")),
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* Voltage Report                                                            */
/* ========================================================================== */

function buildVoltageRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const readings = asArray(getValue(data, "readings"));

  const lowEvents = asArray(getValue(data, "low_events"));

  const rows: ExcelRow[] = [];

  addSection(rows, "VOLTAGE REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "SUMMARY");

  addKeyValue(
    rows,
    "Minimum Voltage",
    `${formatNumber(getValue(data, "min_voltage"))} V`,
  );

  addKeyValue(
    rows,
    "Maximum Voltage",
    `${formatNumber(getValue(data, "max_voltage"))} V`,
  );

  addKeyValue(
    rows,
    "Average Voltage",
    `${formatNumber(getValue(data, "avg_voltage"))} V`,
  );

  addKeyValue(
    rows,
    "Low Voltage Limit",
    `${formatNumber(getValue(data, "low_voltage_limit"))} V`,
  );

  addKeyValue(rows, "Low Voltage Events", lowEvents.length);

  addBlank(rows);

  addSection(rows, "VOLTAGE READINGS");

  addTableHeader(rows, ["Time", "Voltage"]);

  if (readings.length === 0) {
    rows.push(["No voltage readings."]);
  } else {
    readings.forEach((reading) => {
      const time =
        getValue(reading, "time") ||
        getValue(reading, "devicetime") ||
        getValue(reading, "timestamp");

      rows.push([
        formatDate(time),

        `${formatNumber(getValue(reading, "voltage"))} V`,
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* Alert Report                                                              */
/* ========================================================================== */

function buildAlertRows(
  rawData: unknown,
  options: ExportReportOptions,
): ExcelRow[] {
  const data = asObject(rawData);

  const alerts = asArray(getValue(data, "alerts"));

  const typeSummary = getValue(data, "type_summary");

  const rows: ExcelRow[] = [];

  addSection(rows, "ALERT REPORT");

  addKeyValue(
    rows,
    "Vehicle",
    options.registrationNumber ||
      options.vehicleName ||
      getValue(data, "device_id") ||
      "-",
  );

  addKeyValue(rows, "Device ID", getValue(data, "device_id"));

  addKeyValue(rows, "Report From", formatDate(getValue(data, "from")));

  addKeyValue(rows, "Report To", formatDate(getValue(data, "to")));

  addBlank(rows);

  addSection(rows, "SUMMARY");

  addKeyValue(rows, "Total Alerts", getValue(data, "total_alerts"));

  addBlank(rows);

  /* ---------------------------------------------------------------------- */
  /* Alert Summary                                                          */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "ALERT SUMMARY");

  addTableHeader(rows, ["Alert Type", "Count"]);

  if (
    typeof typeSummary === "object" &&
    typeSummary !== null &&
    !Array.isArray(typeSummary)
  ) {
    Object.entries(typeSummary as Record<string, unknown>).forEach(
      ([type, count]) => {
        rows.push([
          type,
          Number.isFinite(Number(count)) ? Number(count) : String(count),
        ]);
      },
    );
  } else {
    rows.push(["No alert summary."]);
  }

  addBlank(rows);

  /* ---------------------------------------------------------------------- */
  /* Alerts                                                                 */
  /* ---------------------------------------------------------------------- */

  addSection(rows, "ALERTS");

  addTableHeader(rows, [
    "Alert",
    "Type",
    "Time",
    "Message",
    "Latitude",
    "Longitude",
  ]);

  if (alerts.length === 0) {
    rows.push(["No alerts."]);
  } else {
    alerts.forEach((alert, index) => {
      const alertTime =
        getValue(alert, "time") ||
        getValue(alert, "devicetime") ||
        getValue(alert, "createdAt");

      rows.push([
        `Alert #${index + 1}`,

        String(getValue(alert, "type") ?? "-"),

        formatDate(alertTime),

        String(getValue(alert, "message") ?? "-"),

        Number.isFinite(Number(getValue(alert, "lat")))
          ? Number(getValue(alert, "lat"))
          : "-",

        Number.isFinite(Number(getValue(alert, "lng")))
          ? Number(getValue(alert, "lng"))
          : "-",
      ]);
    });
  }

  return rows;
}

/* ========================================================================== */
/* Build Rows                                                                */
/* ========================================================================== */

function buildRows(options: ExportReportOptions): ExcelRow[] {
  switch (options.type) {
    case "overview":
      return buildOverviewRows(options.data, options);

    case "vehicle-history":
      return buildVehicleHistoryRows(options.data, options);

    case "trip":
      return buildTripRows(options.data, options);

    case "stop":
      return buildStopRows(options.data, options);

    case "acc":
      return buildAccRows(options.data, options);

    case "overspeed":
      return buildOverspeedRows(options.data, options);

    case "utilization":
      return buildUtilizationRows(options.data, options);

    case "mileage":
      return buildMileageRows(options.data, options);

    case "voltage":
      return buildVoltageRows(options.data, options);

    case "alert":
      return buildAlertRows(options.data, options);

    default:
      return [];
  }
}

/* ========================================================================== */
/* Blocks                                                                     */
/* ========================================================================== */

interface ReportTable {
  headers: string[];
  rows: TableValue[][];
}

interface ReportSection {
  title: string;
  pairs: [string, unknown][];
  table: ReportTable | null;
}

function toTableValue(value: ExcelPrimitive): TableValue {
  if (value instanceof Date) {
    return formatDate(value);
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return value;
}

/**
 * Group the tagged row stream into sections:
 * a title, its key/value pairs and an optional table.
 */
function toSections(rows: ExcelRow[]): ReportSection[] {
  const sections: ReportSection[] = [];

  let current: ReportSection | null = null;

  for (const row of rows) {
    if (SECTION_ROWS.has(row)) {
      current = { title: String(row[0] ?? ""), pairs: [], table: null };
      sections.push(current);
      continue;
    }

    if (!current || row.length === 0) {
      continue;
    }

    if (TABLE_HEADER_ROWS.has(row)) {
      current.table = {
        headers: row.map((cell) => String(cell ?? "")),
        rows: [],
      };
      continue;
    }

    if (current.table) {
      current.table.rows.push(row.map(toTableValue));
      continue;
    }

    current.pairs.push([String(row[0] ?? ""), row.length > 1 ? row[1] : ""]);
  }

  return sections;
}

/**
 * "TRIP REPORT" → "Trip Report", keeping acronyms ("ACC", "GPS").
 */
function toTitle(text: string): string {
  const acronyms = new Set(["ACC", "GPS", "ID"]);

  return text
    .split(/\s+/)
    .map((word) =>
      acronyms.has(word.toUpperCase())
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join(" ");
}

/**
 * Size columns to the widest header / body text of the tables.
 */
function applyColumnWidths(
  sheet: Worksheet,
  sections: ReportSection[],
  lastCol: number,
) {
  for (let col = 1; col <= lastCol; col++) {
    let longest = 0;

    for (const section of sections) {
      const table = section.table;

      if (!table || col > table.headers.length) continue;

      longest = Math.max(longest, table.headers[col - 1]?.length ?? 0);

      for (const row of table.rows) {
        if (row.length === 1) continue; // merged "No … detected." message

        longest = Math.max(longest, String(row[col - 1] ?? "").length);
      }
    }

    sheet.getColumn(col).width =
      longest === 0 ? 16 : Math.min(45, Math.max(12, longest + 3));
  }

  /*
   * Narrow tables (e.g. Time / Voltage) would leave the header and the
   * vehicle box too cramped: widen every column evenly up to a minimum
   * sheet width (similar to the monthly report).
   */
  const MIN_SHEET_WIDTH = 120;

  let total = 0;

  for (let col = 1; col <= lastCol; col++) {
    total += sheet.getColumn(col).width ?? 0;
  }

  if (total < MIN_SHEET_WIDTH) {
    const extra = (MIN_SHEET_WIDTH - total) / lastCol;

    for (let col = 1; col <= lastCol; col++) {
      sheet.getColumn(col).width = (sheet.getColumn(col).width ?? 0) + extra;
    }
  }
}

/* ========================================================================== */
/* Export                                                                     */
/* ========================================================================== */

/**
 * Build and download a designed Excel report: logo header, vehicle
 * information, summary grids and bordered tables.
 */
export async function exportReportToExcel(
  options: ExportReportOptions,
): Promise<void> {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const sections = toSections(buildRows(options));

    if (sections.length === 0) {
      console.warn("No report data available for Excel export.");

      return;
    }

    const [intro, ...rest] = sections;

    const device = options.device ?? null;

    const lastCol = Math.max(
      4,
      ...sections.map((section) => section.table?.headers.length ?? 0),
    );

    const title = toTitle(intro.title);

    const { workbook, sheet } = await createReportWorkbook(title);

    applyColumnWidths(sheet, sections, lastCol);

    /* -------------------------------------------------------------------- */
    /* Header: period from the intro section                                */
    /* -------------------------------------------------------------------- */

    const introValue = (key: string) =>
      intro.pairs.find(([label]) => label === key)?.[1];

    const from = introValue("Report From");
    const to = introValue("Report To");

    const period =
      from || to
        ? `Report period: ${String(from ?? "-")} – ${String(to ?? "-")}    •    `
        : "";

    let row = await addReportHeader(workbook, sheet, {
      title,
      subtitle: `${period}Generated: ${formatGeneratedAt()}`,
      lastCol,
    });

    /* -------------------------------------------------------------------- */
    /* Vehicle information                                                  */
    /* -------------------------------------------------------------------- */

    if (device) {
      row = addVehicleInfo(sheet, row, device, lastCol) + 1;
    }

    /* Remaining intro details (vehicle/device rows duplicate the box) */
    const hidden = new Set(["Report From", "Report To"]);

    if (device) {
      hidden.add("Vehicle");
      hidden.add("Device ID");
    }

    const details = intro.pairs.filter(([label]) => !hidden.has(label));

    if (details.length > 0) {
      row = addSectionTitle(sheet, row, "Report Details", lastCol);
      row = addKeyValueGrid(sheet, row, details, lastCol) + 1;
    }

    /* -------------------------------------------------------------------- */
    /* Sections                                                             */
    /* -------------------------------------------------------------------- */

    for (const section of rest) {
      /* Underline only as wide as a table-only section's table */
      const titleWidth =
        section.table && section.pairs.length === 0
          ? section.table.headers.length
          : lastCol;

      row = addSectionTitle(sheet, row, toTitle(section.title), titleWidth);

      if (section.pairs.length > 0) {
        row = addKeyValueGrid(sheet, row, section.pairs, lastCol);
      }

      if (section.table) {
        if (section.pairs.length > 0) row += 1;

        row = addTable(sheet, row, {
          headers: section.table.headers,
          rows: section.table.rows,
          emptyMessage: "No data.",
        });
      }

      row += 1;
    }

    /* -------------------------------------------------------------------- */
    /* Download                                                             */
    /* -------------------------------------------------------------------- */

    await downloadWorkbook(
      workbook,
      getFilename(
        options.type,
        options.vehicleName,
        options.registrationNumber,
        options.filename,
      ),
    );
  } catch (error) {
    console.error("Excel export failed:", error);
  }
}
