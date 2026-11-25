"use client";

/*
 * Shared Excel report design (exceljs).
 *
 * Every report download uses these blocks so all exports look the
 * same: logo header, vehicle information, key/value grids and
 * orange-header bordered tables.
 */

import type {
  Alignment,
  Borders,
  Cell,
  Fill,
  Font,
  Workbook,
  Worksheet,
} from "exceljs";

import { VEHICLE_TYPE_LABELS, type ApiDevice } from "@/lib/reports-v2/devices";

/* ========================================================================== */
/* Theme                                                                      */
/* ========================================================================== */

const LOGO_URL = "/icons/icon-192.png";

const LOGO_SIZE_PX = 124;

export const COLORS = {
  brand: "FF16364D",
  brandDark: "FF0F2636",
  brandLight: "FFE8EEF3",
  title: "FF1E293B",
  text: "FF334155",
  muted: "FF64748B",
  border: "FFCBD5E1",
  labelFill: "FFF1F5F9",
  stripe: "FFF8FAFC",
  white: "FFFFFFFF",
};

export const THIN = { style: "thin" as const, color: { argb: COLORS.border } };

export const BORDER_ALL: Partial<Borders> = {
  top: THIN,
  left: THIN,
  bottom: THIN,
  right: THIN,
};

export const FONT: Partial<Font> = {
  name: "Calibri",
  size: 11,
  color: { argb: COLORS.text },
};

export function solidFill(argb: string): Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

/* ========================================================================== */
/* Cell helpers                                                               */
/* ========================================================================== */

/**
 * Merge a horizontal range on one row and return its first cell.
 */
export function mergeRow(
  sheet: Worksheet,
  row: number,
  fromCol: number,
  toCol: number,
): Cell {
  if (toCol > fromCol) {
    sheet.mergeCells(row, fromCol, row, toCol);
  }

  return sheet.getCell(row, fromCol);
}

/**
 * Style every cell of a range (merged cells need the border on each
 * underlying cell to render correctly).
 */
export function styleRange(
  sheet: Worksheet,
  row: number,
  fromCol: number,
  toCol: number,
  style: {
    border?: Partial<Borders>;
    fill?: Fill;
    font?: Partial<Font>;
    alignment?: Partial<Alignment>;
  },
) {
  for (let col = fromCol; col <= toCol; col++) {
    const cell = sheet.getCell(row, col);

    if (style.border) cell.border = style.border;
    if (style.fill) cell.fill = style.fill;
    if (style.font) cell.font = style.font;
    if (style.alignment) cell.alignment = style.alignment;
  }
}

function orDash(value: unknown) {
  const text = String(value ?? "").trim();

  return text || "—";
}

/* ========================================================================== */
/* Workbook                                                                   */
/* ========================================================================== */

/**
 * exceljs is loaded on demand so it is not part of any page bundle.
 */
async function loadExcelJS() {
  const excelModule = await import("exceljs");

  return (
    "default" in excelModule ? excelModule.default : excelModule
  ) as typeof import("exceljs");
}

export async function createReportWorkbook(sheetName: string) {
  const ExcelJS = await loadExcelJS();

  const workbook = new ExcelJS.Workbook();

  workbook.creator = "Tiktiki";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName.slice(0, 31), {
    properties: { defaultRowHeight: 18 },
    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.5,
        bottom: 0.5,
        header: 0.3,
        footer: 0.3,
      },
    },
    views: [{ showGridLines: false }],
  });

  return { workbook, sheet };
}

export function formatGeneratedAt(date = new Date()) {
  return date.toLocaleString("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ========================================================================== */
/* Header                                                                     */
/* ========================================================================== */

async function fetchLogo(): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(LOGO_URL);

    if (!response.ok) return null;

    return await response.arrayBuffer();
  } catch {
    return null;
  }
}

/**
 * First column to the right of the logo, based on column widths
 * (one width unit ≈ 7 px).
 */
function getTitleStartColumn(sheet: Worksheet, lastCol: number) {
  let widthPx = 0;

  for (let col = 1; col <= lastCol; col++) {
    if (widthPx >= LOGO_SIZE_PX + 16) {
      return col;
    }

    widthPx += (sheet.getColumn(col).width ?? 10) * 7;
  }

  return Math.min(3, lastCol);
}

/**
 * Logo, title, subtitle, brand line and orange accent bar.
 * Set the column widths before calling. Returns the next free row.
 */
export async function addReportHeader(
  workbook: Workbook,
  sheet: Worksheet,
  options: { title: string; subtitle: string; lastCol: number },
): Promise<number> {
  const { title, subtitle, lastCol } = options;

  for (let row = 1; row <= 4; row++) {
    sheet.getRow(row).height = 25;
  }

  const logo = await fetchLogo();

  if (logo) {
    const imageId = workbook.addImage({ buffer: logo, extension: "png" });

    sheet.addImage(imageId, {
      tl: { col: 0.2, row: 0.15 },
      ext: { width: LOGO_SIZE_PX, height: LOGO_SIZE_PX },
      editAs: "oneCell",
    });
  }

  const startCol = getTitleStartColumn(sheet, lastCol);

  sheet.mergeCells(1, startCol, 2, lastCol);

  const titleCell = sheet.getCell(1, startCol);

  titleCell.value = title;
  titleCell.font = {
    ...FONT,
    size: 20,
    bold: true,
    color: { argb: COLORS.title },
  };
  titleCell.alignment = { vertical: "bottom", horizontal: "left" };

  const subtitleCell = mergeRow(sheet, 3, startCol, lastCol);

  subtitleCell.value = subtitle;
  subtitleCell.font = { ...FONT, size: 10, color: { argb: COLORS.muted } };
  subtitleCell.alignment = { vertical: "top", horizontal: "left" };

  const brandCell = mergeRow(sheet, 4, startCol, lastCol);

  brandCell.value = "Tiktiki — Vehicle Tracking";
  brandCell.font = {
    ...FONT,
    size: 10,
    bold: true,
    color: { argb: COLORS.brandDark },
  };
  brandCell.alignment = { vertical: "top", horizontal: "left" };

  /* Orange accent bar */
  sheet.getRow(5).height = 6;
  styleRange(sheet, 5, 1, lastCol, { fill: solidFill(COLORS.brand) });

  return 7;
}

/* ========================================================================== */
/* Sections                                                                   */
/* ========================================================================== */

/**
 * Bold section title with an orange underline. Returns the next row.
 */
export function addSectionTitle(
  sheet: Worksheet,
  row: number,
  text: string,
  lastCol: number,
): number {
  const cell = mergeRow(sheet, row, 1, lastCol);

  cell.value = text;
  cell.font = {
    ...FONT,
    size: 12,
    bold: true,
    color: { argb: COLORS.title },
  };
  cell.alignment = { vertical: "middle" };

  styleRange(sheet, row, 1, lastCol, {
    border: { bottom: { style: "medium", color: { argb: COLORS.brand } } },
  });

  sheet.getRow(row).height = 22;

  return row + 1;
}

/**
 * Two label/value pairs per row, bordered, labels on grey.
 * Works for any sheet width of 4+ columns. Returns the next row.
 */
export function addKeyValueGrid(
  sheet: Worksheet,
  row: number,
  pairs: [string, unknown][],
  lastCol: number,
): number {
  const half = Math.ceil(lastCol / 2);

  const layout = [
    { from: 1, to: half },
    { from: half + 1, to: lastCol },
  ].map(({ from, to }) => {
    const span = to - from + 1;
    const labelSpan = Math.max(1, Math.round(span * 0.4));

    return {
      label: [from, from + labelSpan - 1] as const,
      value: [from + labelSpan, to] as const,
    };
  });

  for (let i = 0; i < pairs.length; i += 2) {
    sheet.getRow(row).height = 20;

    layout.forEach((slot, index) => {
      const pair = pairs[i + index];

      /* Odd number of pairs: leave the last slot blank */
      if (!pair) return;

      const labelCell = mergeRow(sheet, row, slot.label[0], slot.label[1]);
      const valueCell = mergeRow(sheet, row, slot.value[0], slot.value[1]);

      labelCell.value = pair ? pair[0] : "";
      valueCell.value = pair ? orDash(pair[1]) : "";

      styleRange(sheet, row, slot.label[0], slot.label[1], {
        border: BORDER_ALL,
        fill: solidFill(COLORS.labelFill),
        font: {
          ...FONT,
          bold: true,
          size: 10,
          color: { argb: COLORS.muted },
        },
        alignment: { vertical: "middle", indent: 1 },
      });

      styleRange(sheet, row, slot.value[0], slot.value[1], {
        border: BORDER_ALL,
        font: { ...FONT, bold: true, color: { argb: COLORS.title } },
        alignment: { vertical: "middle", horizontal: "left", indent: 1 },
      });
    });

    row += 1;
  }

  return row;
}

/**
 * "Vehicle Information" section.
 *
 * Shows the center number; the device SIM number is intentionally
 * never included in reports. Returns the next row.
 */
export function addVehicleInfo(
  sheet: Worksheet,
  row: number,
  device: ApiDevice,
  lastCol: number,
): number {
  const vehicleType =
    device.vehicle_type !== undefined && device.vehicle_type !== null
      ? VEHICLE_TYPE_LABELS[device.vehicle_type]
      : undefined;

  const pairs: [string, unknown][] = [
    ["Registration No.", device.registration_number],
    ["Vehicle Type", vehicleType],
    ["Model", device.vehicle_model],
    ["Chassis No.", device.chasis_number],
    ["IMEI", device.id],
    ["Device Model", device.device_model],
    ["Driver", device.driver_name],
    ["Driver Phone", device.driver_phone],
    ["Assigned User", device.uid?.name || device.uid?.email],
    ["Center Number", device.center_number],
  ];

  row = addSectionTitle(sheet, row, "Vehicle Information", lastCol);

  return addKeyValueGrid(sheet, row, pairs, lastCol);
}

/* ========================================================================== */
/* Table                                                                      */
/* ========================================================================== */

export type TableValue = string | number | null | undefined;

export interface TableOptions {
  headers: string[];
  rows: TableValue[][];

  /** Shown merged across the table when there are no rows. */
  emptyMessage?: string;

  /** Bold total row with a light orange fill. */
  totalRow?: TableValue[];

  /** Per-column alignment. Default: numbers right, text left. */
  align?: ("left" | "right" | "center" | undefined)[];

  /** Per-column number format, e.g. "0.00_)". Default for numbers: "General_)". */
  numFmt?: (string | undefined)[];
}

function isNumber(value: TableValue): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function styleTableCell(
  cell: Cell,
  value: TableValue,
  col: number,
  options: TableOptions,
) {
  const align =
    options.align?.[col - 1] ?? (isNumber(value) ? "right" : "left");

  cell.alignment = {
    vertical: "middle",
    horizontal: align,
    indent: align === "center" ? 0 : 1,
    wrapText: false,
  };

  if (isNumber(value)) {
    cell.numFmt = options.numFmt?.[col - 1] ?? "General_)";
  }
}

/**
 * Orange header row, bordered and striped body, optional total row.
 * A body row with a single cell (e.g. "No trips detected.") is shown
 * merged across the table. Returns the next row.
 */
export function addTable(
  sheet: Worksheet,
  row: number,
  options: TableOptions,
): number {
  const { headers } = options;
  const width = headers.length;

  /* Header */
  const headerRow = sheet.getRow(row);

  headerRow.height = 24;

  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);

    cell.value = header;
    cell.font = { ...FONT, bold: true, color: { argb: COLORS.white } };
    cell.fill = solidFill(COLORS.brand);
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: COLORS.brandDark } },
      left: { style: "thin", color: { argb: COLORS.brandDark } },
      bottom: { style: "thin", color: { argb: COLORS.brandDark } },
      right: { style: "thin", color: { argb: COLORS.brandDark } },
    };
  });

  row += 1;

  const messageRow = (text: string) => {
    const cell = mergeRow(sheet, row, 1, width);

    cell.value = text;

    styleRange(sheet, row, 1, width, {
      border: BORDER_ALL,
      font: { ...FONT, italic: true, color: { argb: COLORS.muted } },
      alignment: { horizontal: "center", vertical: "middle" },
    });

    sheet.getRow(row).height = 22;
    row += 1;
  };

  const bodyRows = options.rows;

  if (bodyRows.length === 0) {
    messageRow(options.emptyMessage ?? "No data.");
  }

  bodyRows.forEach((values, index) => {
    if (values.length === 1 && width > 1) {
      messageRow(String(values[0] ?? ""));
      return;
    }

    const excelRow = sheet.getRow(row);

    excelRow.height = 20;

    for (let col = 1; col <= width; col++) {
      const value = values[col - 1];
      const cell = excelRow.getCell(col);

      cell.value = value ?? "";
      cell.font = FONT;
      cell.border = BORDER_ALL;

      if (index % 2 === 1) {
        cell.fill = solidFill(COLORS.stripe);
      }

      styleTableCell(cell, value, col, options);
    }

    row += 1;
  });

  /* Total */
  if (options.totalRow) {
    const excelRow = sheet.getRow(row);

    excelRow.height = 22;

    for (let col = 1; col <= width; col++) {
      const value = options.totalRow[col - 1];
      const cell = excelRow.getCell(col);

      cell.value = value ?? "";
      cell.font = { ...FONT, bold: true, color: { argb: COLORS.title } };
      cell.fill = solidFill(COLORS.brandLight);
      cell.border = {
        ...BORDER_ALL,
        top: { style: "medium", color: { argb: COLORS.brand } },
      };

      styleTableCell(cell, value, col, options);
    }

    row += 1;
  }

  return row;
}

/* ========================================================================== */
/* Download                                                                   */
/* ========================================================================== */

export async function downloadWorkbook(workbook: Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const url = URL.createObjectURL(blob);

  try {
    const link = document.createElement("a");

    link.href = url;
    link.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(url);
  }
}
