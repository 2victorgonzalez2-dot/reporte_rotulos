import { GeoPoint, RouteStop } from '../types';

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
}

export function calculatePathDistanceKm(points: GeoPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = haversineDistanceKm(points[i - 1], points[i]);
    // Filter out tiny GPS jitter under 8 meters unless it's the final hop
    if (seg >= 0.008 || i === points.length - 1) {
      total += seg;
    }
  }
  return Number(total.toFixed(2));
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs} h ${mins} min`;
  if (mins > 0) return `${mins} min ${secs} s`;
  return `${secs} s`;
}

/**
 * Builds a compliant Google Maps Static API query string (for direct or /api/static-map use).
 * Uses solution_id=gmp_mcp_codeassist_v1_aistudio per Google Maps Platform guidelines.
 */
export function buildStaticMapParams(options: {
  origin: GeoPoint | null;
  destination: GeoPoint | null;
  waypoints: GeoPoint[];
  stops: RouteStop[];
  encodedPolyline?: string;
  size?: string;
}): URLSearchParams {
  const {
    origin,
    destination,
    waypoints,
    stops,
    encodedPolyline,
    size = '640x340',
  } = options;

  const params = new URLSearchParams({
    size,
    scale: '2',
    maptype: 'roadmap',
    language: 'es',
    solution_id: 'gmp_mcp_codeassist_v1_aistudio',
  });

  if (origin) {
    params.append(
      'markers',
      `color:green|label:A|${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`,
    );
  }

  stops.forEach((stop, index) => {
    const label = String((index + 1) % 10);
    params.append(
      'markers',
      `color:orange|label:${label}|${stop.location.lat.toFixed(6)},${stop.location.lng.toFixed(6)}`,
    );
  });

  if (destination) {
    params.append(
      'markers',
      `color:red|label:B|${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`,
    );
  }

  if (encodedPolyline) {
    params.append('path', `color:0xC8102EFF|weight:5|enc:${encodedPolyline}`);
  } else {
    const pts: GeoPoint[] = [];
    if (origin) pts.push(origin);
    // Sample waypoints up to 25 points to keep URL concise
    if (waypoints.length > 0) {
      const step = Math.max(1, Math.floor(waypoints.length / 20));
      for (let i = 0; i < waypoints.length; i += step) {
        pts.push(waypoints[i]);
      }
    }
    if (destination) pts.push(destination);

    if (pts.length >= 2) {
      const coords = pts.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`);
      params.append('path', `color:0xC8102EFF|weight:5|${coords.join('|')}`);
    } else if (origin) {
      params.set('center', `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`);
      params.set('zoom', '15');
    }
  }

  if (!origin && !destination) {
    params.set('center', '14.634915,-90.506882');
    params.set('zoom', '13');
  }

  return params;
}

export function buildStaticMapDirectUrl(
  apiKey: string,
  options: Parameters<typeof buildStaticMapParams>[0],
): string {
  const params = buildStaticMapParams(options);
  params.set('key', apiKey);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

export function buildStaticMapProxyUrl(
  options: Parameters<typeof buildStaticMapParams>[0],
): string {
  const params = buildStaticMapParams(options);
  return `/api/static-map?${params.toString()}`;
}
