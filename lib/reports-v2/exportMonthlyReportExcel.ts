"use client";

import type { ApiDevice } from "@/lib/reports-v2/devices";
import type { MonthlyReportItem } from "@/lib/reports-v2/api";

import {
  COLORS,
  FONT,
  THIN,
  addReportHeader,
  addSectionTitle,
  addTable,
  addVehicleInfo,
  createReportWorkbook,
  downloadWorkbook,
  formatGeneratedAt,
  mergeRow,
  solidFill,
  styleRange,
} from "./excelTheme";

/* ========================================================================== */
/* Types                                                                      */
/* ========================================================================== */

export interface ExportMonthlyReportOptions {
  items: MonthlyReportItem[];
  device: ApiDevice | null;
  year: number;
  /** 0-based month (January = 0), same as the page state. */
  month: number;
}

/* Table columns: same as the on-screen table */
const COLUMNS = [
  { header: "Date", width: 14 },
  { header: "Running", width: 12 },
  { header: "Congestion", width: 13 },
  { header: "Idle", width: 12 },
  { header: "Duration", width: 14 },
  { header: "Distance (km)", width: 15 },
  { header: "GPS Records", width: 14 },
  { header: "Start", width: 12 },
  { header: "End", width: 12 },
] as const;

const LAST_COL = COLUMNS.length; // I

/* Date, Start, End left; durations and numbers right */
const ALIGN = [
  "left",
  "right",
  "right",
  "right",
  "right",
  "right",
  "right",
  "left",
  "left",
] as const;

const NUM_FMT = [
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  "0.00_)",
  "#,##0_)",
  undefined,
  undefined,
];

/* ========================================================================== */
/* Formatting                                                                 */
/* ========================================================================== */

function formatDuration(seconds: number | null | undefined) {
  const total = Math.max(0, Math.floor(Number(seconds ?? 0)));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  if (hours === 0 && minutes === 0) return "0m";
  if (hours === 0) return `${minutes}m`;

  return `${hours}h ${minutes}m`;
}

function formatDurationLong(seconds: number | null | undefined) {
  const total = Math.max(0, Math.floor(Number(seconds ?? 0)));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  const parts: string[] = [];

  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);

  return parts.length > 0 ? parts.join(" ") : "0m";
}

function formatTime(value: string | null | undefined) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleTimeString("en-BD", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Meters → kilometres, rounded to 2 decimals. */
function toKm(meters: number | null | undefined) {
  return Math.round((Number(meters ?? 0) / 1000) * 100) / 100;
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function getVehicleLabel(device: ApiDevice | null) {
  if (!device) return "vehicle";

  return (
    device.registration_number ||
    device.chasis_number ||
    device.vehicle_model ||
    device.id ||
    "vehicle"
  );
}

/* ========================================================================== */
/* Export                                                                     */
/* ========================================================================== */

export async function exportMonthlyReportExcel({
  items,
  device,
  year,
  month,
}: ExportMonthlyReportOptions): Promise<void> {
  const { workbook, sheet } = await createReportWorkbook("Monthly Report");

  sheet.columns = COLUMNS.map((column) => ({ width: column.width }));

  const periodLabel = new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  /* ------------------------------------------------------------------------ */
  /* 1. Header                                                                */
  /* ------------------------------------------------------------------------ */

  let row = await addReportHeader(workbook, sheet, {
    title: "Vehicle Wise Monthly Report",
    subtitle: `Report period: ${periodLabel}    •    Generated: ${formatGeneratedAt()}`,
    lastCol: LAST_COL,
  });

  /* ------------------------------------------------------------------------ */
  /* 2. Vehicle information                                                   */
  /* ------------------------------------------------------------------------ */

  if (device) {
    row = addVehicleInfo(sheet, row, device, LAST_COL) + 1;
  }

  /* ------------------------------------------------------------------------ */
  /* 3. Monthly summary                                                       */
  /* ------------------------------------------------------------------------ */

  const totals = items.reduce(
    (acc, item) => {
      acc.running += Number(item.running_time ?? 0);
      acc.congestion += Number(item.congestion_time ?? 0);
      acc.idle += Number(item.idle_time ?? 0);
      acc.distance += Number(item.distance ?? 0);
      acc.records += Number(item.count ?? 0);
      acc.totalTime += Number(item.total_time ?? 0);

      return acc;
    },
    {
      running: 0,
      congestion: 0,
      idle: 0,
      distance: 0,
      records: 0,
      totalTime: 0,
    },
  );

  row = addSectionTitle(sheet, row, "Monthly Summary", LAST_COL);

  /* Six metrics across nine columns */
  const summary = [
    {
      label: "Total Distance",
      value: `${toKm(totals.distance).toFixed(2)} km`,
      from: 1,
      to: 2,
    },
    { label: "Running", value: formatDuration(totals.running), from: 3, to: 3 },
    {
      label: "Congestion",
      value: formatDuration(totals.congestion),
      from: 4,
      to: 4,
    },
    { label: "Idle", value: formatDuration(totals.idle), from: 5, to: 5 },
    {
      label: "Duration",
      value: formatDurationLong(totals.totalTime),
      from: 6,
      to: 7,
    },
    {
      label: "GPS Records",
      value: totals.records.toLocaleString("en-US"),
      from: 8,
      to: 9,
    },
  ];

  const labelRow = row;
  const valueRow = row + 1;

  sheet.getRow(labelRow).height = 18;
  sheet.getRow(valueRow).height = 26;

  for (const metric of summary) {
    mergeRow(sheet, labelRow, metric.from, metric.to).value = metric.label;
    mergeRow(sheet, valueRow, metric.from, metric.to).value = metric.value;

    styleRange(sheet, labelRow, metric.from, metric.to, {
      border: { top: THIN, left: THIN, right: THIN },
      fill: solidFill(COLORS.brandLight),
      font: { ...FONT, size: 9, color: { argb: COLORS.muted } },
      alignment: { horizontal: "center", vertical: "bottom" },
    });

    styleRange(sheet, valueRow, metric.from, metric.to, {
      border: { bottom: THIN, left: THIN, right: THIN },
      fill: solidFill(COLORS.brandLight),
      font: { ...FONT, size: 13, bold: true, color: { argb: COLORS.title } },
      alignment: { horizontal: "center", vertical: "middle" },
    });
  }

  row = valueRow + 2;

  /* ------------------------------------------------------------------------ */
  /* 4. Daily table                                                           */
  /* ------------------------------------------------------------------------ */

  row = addSectionTitle(sheet, row, "Daily Activity", LAST_COL);

  const headerRow = row;

  row = addTable(sheet, row, {
    headers: COLUMNS.map((column) => column.header),
    rows: items.map((item) => {
      const { day, month: itemMonth, year: itemYear } = item._id;

      return [
        // _id.month is 0-based
        `${pad2(day)}/${pad2(itemMonth + 1)}/${itemYear}`,
        formatDuration(item.running_time),
        formatDuration(item.congestion_time),
        formatDuration(item.idle_time),
        formatDurationLong(item.total_time),
        toKm(item.distance),
        Number(item.count ?? 0),
        formatTime(item.start_time),
        formatTime(item.end_time),
      ];
    }),
    totalRow: [
      "Total",
      formatDuration(totals.running),
      formatDuration(totals.congestion),
      formatDuration(totals.idle),
      formatDurationLong(totals.totalTime),
      toKm(totals.distance),
      totals.records,
      "",
      "",
    ],
    emptyMessage: "No data for this month.",
    align: [...ALIGN],
    numFmt: NUM_FMT,
  });

  /* Keep the table header visible while scrolling; repeat it when printing */
  sheet.views = [{ state: "frozen", ySplit: headerRow, showGridLines: false }];
  sheet.pageSetup.printTitlesRow = `${headerRow}:${headerRow}`;

  /* ------------------------------------------------------------------------ */
  /* 5. Download                                                              */
  /* ------------------------------------------------------------------------ */

  const vehicleName =
    getVehicleLabel(device)
      .trim()
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "vehicle";

  await downloadWorkbook(
    workbook,
    `${vehicleName}-${year}-${pad2(month + 1)}-monthly-report.xlsx`,
  );
}
