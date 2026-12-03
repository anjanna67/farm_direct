const EARTH_RADIUS_KM = 6371;
const toRad = (d) => (d * Math.PI) / 180;

const hasCoords = (p) => p && p.lat != null && p.lng != null;

// Straight-line distance between two {lat, lng} points, in km (null if either is missing).
export function haversineKm(a, b) {
  if (!hasCoords(a) || !hasCoords(b)) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// Delivery quote between a farmer and a customer.
// Env values are read at call time so dotenv ordering never matters.
export function deliveryQuote(from, to) {
  const base = Number(process.env.DELIVERY_BASE_FEE ?? 25);
  const perKm = Number(process.env.DELIVERY_PER_KM ?? 6);
  const roadFactor = Number(process.env.ROAD_FACTOR ?? 1.3);

  const straight = haversineKm(from, to);
  if (straight == null) return { distanceKm: null, deliveryFee: base };

  const distanceKm = Math.round(straight * roadFactor * 10) / 10;
  return { distanceKm, deliveryFee: Math.round(base + perKm * distanceKm) };
}

export const round2 = (n) => Math.round(n * 100) / 100;
