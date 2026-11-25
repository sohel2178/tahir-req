/*
 * Live map vehicle marker.
 *
 * A top-down sedan with dark glass. Engine state is shown by the
 * body paint (green on, red off) and the lights; selection by an
 * orange pulse ring.
 *
 * Colours live in globals.css and key off data attributes on the
 * container, so state changes never need to touch the SVG:
 *
 *   data-acc="on" | "off"
 *   data-selected="true" | "false"
 *
 * The car's nose points up, so CSS rotation equals GPS bearing.
 */

/*
 * SVG ids must be unique per marker; otherwise removing one
 * marker would break the gradient for every other marker.
 */
let markerSequence = 0;

export function createVehicleElement(
  bearing: number,
  accOn: boolean,
  selected = false,
  label?: string,
): HTMLDivElement {
  const container = document.createElement("div");

  container.className = "sultan-tracker-vehicle-marker";

  container.dataset.acc = accOn ? "on" : "off";
  container.dataset.selected = String(selected);

  const size = selected ? 56 : 48;

  container.style.width = `${size}px`;
  container.style.height = `${size}px`;

  container.style.display = "flex";
  container.style.alignItems = "center";
  container.style.justifyContent = "center";
  container.style.pointerEvents = "auto";

  const rotation = Number.isFinite(bearing) ? bearing : 0;

  /*
   * The SVG is taller than the container: the extra space above
   * the car holds the headlight beams. viewBox is centred on the
   * car so rotation pivots around the car's middle.
   */
  const svgHeight = selected ? 66 : 58;
  const svgWidth = Math.round((svgHeight * 40) / 80);

  const beamId = `sultan-beam-${++markerSequence}`;

  container.innerHTML = `
    <div
      class="${selected ? "sultan-selected-vehicle" : ""}"
      style="
        position: relative;
        width: ${size}px;
        height: ${size}px;
        display: flex;
        align-items: center;
        justify-content: center;
      "
    >
      <div
        class="sultan-vehicle-rotation"
        style="
          width: ${size}px;
          height: ${size}px;
          display: flex;
          align-items: center;
          justify-content: center;
          transform: rotate(${rotation}deg);
          transform-origin: center center;
        "
      >
        <svg
          class="sultan-vehicle-svg"
          width="${svgWidth}"
          height="${svgHeight}"
          viewBox="0 -8 40 80"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          style="overflow: visible;"
        >
          <defs>
            <radialGradient id="${beamId}" cx="0.5" cy="0.85" r="0.6">
              <stop offset="0" stop-color="#ffe7a8" stop-opacity="0.75" />
              <stop offset="1" stop-color="#ffe7a8" stop-opacity="0" />
            </radialGradient>
          </defs>

          <!-- Headlight glow on the road (visible with engine on) -->
          <ellipse
            class="vehicle-beam"
            cx="20"
            cy="1"
            rx="15"
            ry="8"
            fill="url(#${beamId})"
          />

          <!-- Mirrors -->
          <g class="vehicle-paint" stroke="#3a3d42" stroke-opacity="0.5" stroke-width="0.6">
            <ellipse cx="6.4" cy="21.6" rx="1.8" ry="1.15" />
            <ellipse cx="33.6" cy="21.6" rx="1.8" ry="1.15" />
          </g>

          <!-- Body paint: darker sides, lighter top surface -->
          <path
            class="vehicle-paint-side"
            d="${BODY_PATH}"
            stroke="#3a3d42"
            stroke-opacity="0.55"
            stroke-width="0.6"
          />

          <path
            d="
              M20 6.1
              C25 6.1 28.9 7.1 29.4 11
              L30.3 22
              V50
              C30.3 55 28 57.8 20 57.8
              C12 57.8 9.7 55 9.7 50
              V22
              L10.6 11
              C11.1 7.1 15 6.1 20 6.1
              Z
            "
            class="vehicle-paint"
          />

          <!-- Hood and trunk creases -->
          <g fill="none" stroke="#000000" stroke-opacity="0.18" stroke-width="0.8" stroke-linecap="round">
            <path d="M15 8.6 L15.6 17.6" />
            <path d="M25 8.6 L24.4 17.6" />
            <path d="M13 53.6 C17.5 54.4 22.5 54.4 27 53.6" />
          </g>

          <!-- Glass -->
          <g fill="#2b3036">
            <!-- Windshield -->
            <path
              d="
                M11.3 26.6
                C11.1 22.6 11.6 20.6 12.6 19.6
                C17.6 17.9 22.4 17.9 27.4 19.6
                C28.4 20.6 28.9 22.6 28.7 26.6
                C23 25.4 17 25.4 11.3 26.6
                Z
              "
            />

            <!-- Side windows -->
            <path d="M10.1 28.2 L11.7 27.5 V43.2 L10.1 42.4 Z" />
            <path d="M29.9 28.2 L28.3 27.5 V43.2 L29.9 42.4 Z" />

            <!-- Rear window -->
            <path
              d="
                M12.1 44.2
                C17 45.1 23 45.1 27.9 44.2
                C28.3 46.1 27.9 48.1 26.9 49.4
                C22.5 50.3 17.5 50.3 13.1 49.4
                C12.1 48.1 11.7 46.1 12.1 44.2
                Z
              "
            />
          </g>

          <!-- Windshield shine -->
          <path
            d="M14.2 24.6 L18.6 19.2 L20.4 19 L16 24.9 Z"
            fill="#ffffff"
            opacity="0.28"
          />

          <!-- Roof -->
          <rect
            x="12.6"
            y="27.6"
            width="14.8"
            height="15.4"
            rx="2.6"
            class="vehicle-paint-roof"
            stroke="#000000"
            stroke-opacity="0.12"
            stroke-width="0.6"
          />

          <!-- Headlights -->
          <g class="vehicle-headlight">
            <path d="M9.7 9.4 C10.1 7.4 11.7 6.5 13.9 6.2 L14.3 7.7 C12.4 8.1 11.1 8.9 10.5 10.3 Z" />
            <path d="M30.3 9.4 C29.9 7.4 28.3 6.5 26.1 6.2 L25.7 7.7 C27.6 8.1 28.9 8.9 29.5 10.3 Z" />
          </g>

          <!-- Taillights -->
          <g class="vehicle-taillight">
            <path d="M9.5 53 C9.7 55.4 10.7 57 12.7 57.8 L13.3 56.6 C11.8 55.9 11 54.6 10.7 53 Z" />
            <path d="M30.5 53 C30.3 55.4 29.3 57 27.3 57.8 L26.7 56.6 C28.2 55.9 29 54.6 29.3 53 Z" />
          </g>
        </svg>
      </div>
    </div>
  `;

  if (label) {
    const inner = container.firstElementChild;
    const tag = document.createElement("span");
    tag.className = "sultan-vehicle-label";
    tag.textContent = label; // textContent: plate strings are user data
    tag.title = label;
    inner?.appendChild(tag);
  }

  return container;
}

/** Update the registration label on an existing marker element. */
export function setVehicleLabel(element: HTMLElement, label: string) {
  const tag = element.querySelector<HTMLElement>(".sultan-vehicle-label");
  if (tag && tag.textContent !== label) {
    tag.textContent = label;
    tag.title = label;
  }
}

/**
 * Update engine state on an existing marker element.
 * Colours change through CSS transitions in globals.css.
 */
export function setVehicleAcc(element: HTMLElement, accOn: boolean) {
  element.dataset.acc = accOn ? "on" : "off";
}

/*
 * Sedan outline: rounded bumpers, widest at the mirrors.
 */
const BODY_PATH = `
  M20 4.5
  C26 4.5 31 5.5 31.5 10
  L32.5 22
  V50
  C32.5 56 30 59.5 20 59.5
  C10 59.5 7.5 56 7.5 50
  V22
  L8.5 10
  C9 5.5 14 4.5 20 4.5
  Z
`;
