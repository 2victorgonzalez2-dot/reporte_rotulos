import { RouteTrackingData } from '../types';
import { buildStaticMapDirectUrl, buildStaticMapProxyUrl } from './geo';

/**
 * Compresses an uploaded/captured image File into a crisp JPEG DataURL
 * suitable for jsPDF, localStorage, and Gmail attachments.
 */
export function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Renders the CV Signs · Comunicación Visual S.A. corporate logo SVG onto a high-res PNG DataURL
 * for crisp embedding inside jsPDF headers.
 */
export function renderCorporateLogoPngDataUrl(): Promise<string> {
  return new Promise((resolve) => {
    const width = 920;
    const height = 220;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" fill="none"/>
      <rect x="8" y="20" width="180" height="180" rx="34" fill="#FFFFFF"/>
      <path d="M90 66H58C43 66 34 75 34 90V130C34 145 43 154 58 154H90V136H62C56 136 52 132 52 126V94C52 88 56 84 62 84H90V66Z" fill="#C8102E"/>
      <path d="M102 66H122L138 124L154 66H174L147 154H129L102 66Z" fill="#C8102E"/>
      <rect x="34" y="166" width="140" height="10" rx="5" fill="#C8102E"/>
      <text x="216" y="106" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="68" fill="#FFFFFF" letter-spacing="2">CV SIGNS</text>
      <text x="218" y="156" font-family="Arial, Helvetica, sans-serif" font-weight="600" font-size="30" fill="#FEE2E2" letter-spacing="1">Comunicación Visual S.A.</text>
    </svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        const png = canvas.toDataURL('image/png');
        URL.revokeObjectURL(url);
        resolve(png);
      } else {
        URL.revokeObjectURL(url);
        resolve('');
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('');
    };
    img.src = url;
  });
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Error leyendo imagen'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Generates a fallback vector route schematic on canvas if Static Maps API is unreachable or offline.
 */
function renderFallbackRouteSchematic(route: RouteTrackingData): string {
  const w = 880;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  // Subtle grid
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y < h; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  const pts = [
    ...(route.origin ? [route.origin] : []),
    ...route.waypoints,
    ...(route.destination ? [route.destination] : []),
  ];

  if (pts.length >= 2) {
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(0.002, maxLat - minLat);
    const spanLng = Math.max(0.002, maxLng - minLng);

    const project = (lat: number, lng: number) => ({
      x: 90 + ((lng - minLng) / spanLng) * (w - 180),
      y: h - 90 - ((lat - minLat) / spanLat) * (h - 180),
    });

    ctx.strokeStyle = '#C8102E';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const { x, y } = project(p.lat, p.lng);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    const drawPin = (x: number, y: number, color: string, label: string) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 1);
    };

    if (route.origin) {
      const p = project(route.origin.lat, route.origin.lng);
      drawPin(p.x, p.y, '#16A34A', 'A');
    }
    route.stops.forEach((s, idx) => {
      const p = project(s.location.lat, s.location.lng);
      drawPin(p.x, p.y, '#D97706', String(idx + 1));
    });
    if (route.destination) {
      const p = project(route.destination.lat, route.destination.lng);
      drawPin(p.x, p.y, '#C8102E', 'B');
    }
  } else {
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Trazado GPS de ruta (sin conexión a mapa estático)', w / 2, h / 2);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Fetches Google Maps Static API image as a DataURL for jsPDF embedding.
 * Tries same-origin /api/static-map first, then direct URL, then schematic canvas fallback.
 */
export async function fetchStaticMapDataUrl(
  route: RouteTrackingData,
  apiKey: string,
): Promise<string> {
  const mapOptions = {
    origin: route.origin,
    destination: route.destination,
    waypoints: route.waypoints,
    stops: route.stops,
    encodedPolyline: route.encodedPolyline,
    size: '640x340',
  };

  // 1. Try same-origin proxy (avoids CORS issues cleanly)
  try {
    const proxyUrl = buildStaticMapProxyUrl(mapOptions);
    const res = await fetch(proxyUrl);
    if (res.ok && res.headers.get('content-type')?.startsWith('image/')) {
      const blob = await res.blob();
      return await blobToDataUrl(blob);
    }
  } catch {
    // Continue to direct fallback
  }

  // 2. Try direct Google Maps Static API fetch if API key is present
  if (apiKey) {
    try {
      const directUrl = buildStaticMapDirectUrl(apiKey, mapOptions);
      const res = await fetch(directUrl);
      if (res.ok) {
        const blob = await res.blob();
        return await blobToDataUrl(blob);
      }
    } catch {
      // Fall back to schematic
    }
  }

  return renderFallbackRouteSchematic(route);
}
