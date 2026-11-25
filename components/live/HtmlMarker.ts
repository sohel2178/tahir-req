/*
 * Custom HTML marker for Google Maps.
 *
 * Built on AdvancedMarkerElement so it renders in sync with the
 * vector (WebGL) map. An OverlayView can lag the camera by a frame,
 * which shows up as jitter while following a moving vehicle.
 *
 * Markers are only created after GoogleMap has loaded the "marker"
 * library, therefore the API is always available here.
 */

export interface HtmlMarker {
  setPosition(position: google.maps.LatLngLiteral): void;

  getPosition(): google.maps.LatLngLiteral;

  getElement(): HTMLElement;

  setMap(map: google.maps.Map | null): void;
}

interface HtmlMarkerOptions {
  map: google.maps.Map;

  element: HTMLElement;

  position: google.maps.LatLngLiteral;

  onClick?: () => void;
}

export function createHtmlMarker({
  map,
  element,
  position,
  onClick,
}: HtmlMarkerOptions): HtmlMarker {
  let currentPosition = position;

  element.style.cursor = "pointer";

  const marker = new google.maps.marker.AdvancedMarkerElement({
    map,

    position,

    content: element,

    /*
     * Center the vehicle on its coordinate
     * (the default anchor is bottom-center).
     */
    anchorLeft: "-50%",

    anchorTop: "-50%",

    gmpClickable: true,
  });

  const handleClick = (event: MouseEvent) => {
    /*
     * Prevent the map click from closing the info window
     * that this click is about to open.
     */
    event.stopPropagation();

    onClick?.();
  };

  element.addEventListener("click", handleClick);

  return {
    setPosition(next) {
      currentPosition = next;

      marker.position = next;
    },

    getPosition() {
      return currentPosition;
    },

    getElement() {
      return element;
    },

    setMap(nextMap) {
      if (!nextMap) {
        element.removeEventListener("click", handleClick);
      }

      marker.map = nextMap;
    },
  };
}
