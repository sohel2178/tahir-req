/*
 * HTML for the live map vehicle info window.
 *
 * Google's InfoWindow takes an HTML string, so the card is built
 * here instead of in React. Styles live under `.vehicle-info` in
 * globals.css. Order follows what a dispatcher asks after a click:
 * which vehicle, what it's doing, where, how fresh, then health.
 */

import type { ApiDevice } from "./types";

import { STATUS, getVehicleStatus } from "./vehicleStatus";

export interface VehicleInfoGeo {
  lat?: number;
  lng?: number;
  speed?: number;
  bearing?: number | null;
  acc?: string;
  servertime?: string;
  devicetime?: string;
  gsm_signal_strength?: number | string | null;
  number_of_satellite?: number | string | null;
  charging?: string | null;
  fuel_line?: string | null;
  update_time?: string | null;
  latest_time?: string | null;
}

/*
 * Values the marker owns rather than the GPS packet.
 */
export interface VehicleInfoOptions {
  /* Animated speed, shared with the selected-vehicle overlay */
  speed: number;

  /* Direction of travel from consecutive GPS points; null until measured */
  heading: number | null;

  /* Admin pages also show the SIM number */
  showSimNumber?: boolean;

  /*
   * Include plate, speed and status at the top (default). The mobile
   * sheet shows those in its own header and passes false.
   */
  summary?: boolean;
}

export const ADDRESS_LOADING = "Loading address...";

type Tone = "go" | "wait" | "halt" | "off";

export function renderVehicleInfoHtml(
  device: ApiDevice,
  geo: VehicleInfoGeo,
  address: string | null | undefined,
  options: VehicleInfoOptions,
): string {
  const status = getVehicleStatus({
    ...device,
    geo: geo as ApiDevice["geo"],
  });

  const speed = clampInt(options.speed);

  const heading =
    options.heading === null || !Number.isFinite(options.heading)
      ? null
      : Math.round(options.heading) % 360;

  const gsm = Math.min(100, clampInt(geo.gsm_signal_strength));

  const satellites = clampInt(geo.number_of_satellite);

  const ignitionOn = isOn(geo.acc);

  const fuelLineOn = isOn(geo.fuel_line);

  const chargingOn = isOn(geo.charging);

  const plate = device.registration_number || device.chasis_number || device.id;

  const owner = device.uid?.name || device.uid?.email || "";

  const updatedAt =
    geo.update_time || geo.latest_time || geo.devicetime || geo.servertime;

  const loadingAddress = !address || address === ADDRESS_LOADING;

  const summary = options.summary !== false;

  const summaryHtml = `
      <header class="vi-head">
        <span class="vi-plate">${escapeHtml(plate)}</span>

        <p class="vi-meta">
          <span>${escapeHtml(getVehicleTypeLabel(device.vehicle_type))}</span>
          ${owner ? `<span>${escapeHtml(owner)}</span>` : ""}
        </p>
      </header>

      <div class="vi-now">
        <p class="vi-speed ${status === "moving" ? "is-moving" : ""}">
          ${speed}<span>km/h</span>
        </p>

        <p class="vi-status vi-status--${status}">
          <i></i>${STATUS[status].label}
        </p>
      </div>

      <div class="vi-rule" aria-hidden="true"></div>
  `;

  return `
    <div class="vehicle-info ${summary ? "" : "is-sheet"}">
      ${summary ? summaryHtml : ""}

      <div class="vi-where">
        <p class="vi-address ${loadingAddress ? "is-loading" : ""}">
          ${loadingAddress ? "Finding address…" : escapeHtml(address)}
        </p>

        <p class="vi-updated ${status === "offline" ? "is-stale" : ""}">
          ${formatUpdated(updatedAt)}
        </p>
      </div>

      <dl class="vi-ids">
        ${idRow("Device ID", device.id)}
        ${idRow("Chassis", device.chasis_number)}
        ${options.showSimNumber ? idRow("SIM", device.device_sim_number) : ""}
      </dl>

      <dl class="vi-readout">
        ${readout("Ignition", ignitionOn ? "On" : "Off", ignitionOn ? "go" : "off")}
        ${readout("Fuel line", fuelLineOn ? "On" : "Cut", fuelLineOn ? "go" : "halt")}
        ${readout("Charging", chargingOn ? "On" : "Off", chargingOn ? "go" : "off")}
        ${readout("Satellites", String(satellites), satellites >= 4 ? "go" : "wait")}
        ${readout("Signal", `${gsm}%`, gsm < 30 ? "wait" : null)}
        ${readout("Heading", heading === null ? "—" : `${heading}° ${compassPoint(heading)}`, null)}
      </dl>
    </div>
  `;
}

/* -------------------------------------------------------------------------- */
/* Pieces                                                                     */
/* -------------------------------------------------------------------------- */

function readout(label: string, value: string, tone: Tone | null) {
  return `
    <div class="vi-cell">
      <dt>${label}</dt>
      <dd>${tone ? `<i class="vi-dot vi-dot--${tone}"></i>` : ""}${escapeHtml(value)}</dd>
    </div>
  `;
}

function idRow(label: string, value?: string | null) {
  if (!value) {
    return "";
  }

  return `
    <div class="vi-id">
      <dt>${label}</dt>
      <dd>${escapeHtml(value)}</dd>
    </div>
  `;
}

function formatUpdated(value?: string | null) {
  if (!value) {
    return "No update received yet";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Update time unknown";
  }

  const clock = new Intl.DateTimeFormat("en-BD", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);

  let age: string;

  if (minutes < 1) {
    age = "just now";
  } else if (minutes < 60) {
    age = `${minutes} min ago`;
  } else if (minutes < 24 * 60) {
    age = `${Math.floor(minutes / 60)} h ago`;
  } else {
    age = new Intl.DateTimeFormat("en-BD", {
      day: "numeric",
      month: "short",
    }).format(date);
  }

  return `Updated ${clock}, ${age}`;
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

function compassPoint(bearing: number) {
  return COMPASS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];
}

function clampInt(value: unknown) {
  const number = Number(value ?? 0);

  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : 0;
}

function isOn(value: unknown) {
  return String(value ?? "").toUpperCase() === "ON";
}

function getVehicleTypeLabel(type?: number | string): string {
  const labels: Record<number, string> = {
    0: "Car",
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

  return labels[Number(type ?? 0)] || "Vehicle";
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
