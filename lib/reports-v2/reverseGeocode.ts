const CACHE = new Map<string, string>();

export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<string> {
  const key = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;

  const cached = CACHE.get(key);

  console.log("Reverse geocoding cache hit:", key);

  if (cached) {
    console.log("Reverse geocoding cache hit:", key, cached);
    return cached;
  }

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(
        latitude,
      )}&lon=${encodeURIComponent(longitude)}&format=json&zoom=18`,
      {
        headers: {
          Accept: "application/json",
        },
      },
    );

    if (!response.ok) {
      throw new Error(`Reverse geocoding failed: ${response.status}`);
    }

    const data = await response.json();

    const address = data.display_name || "Unknown location";

    CACHE.set(key, address);

    return address;
  } catch (error) {
    console.error("Reverse geocoding error:", error);

    return "Unknown location";
  }
}
