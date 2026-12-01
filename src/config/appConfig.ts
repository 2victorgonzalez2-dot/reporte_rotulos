import { AppConfig, StopReason } from '../types';

const CONFIG_STORAGE_KEY = 'cv_signs_app_config_v2';
const REPORTS_STORAGE_KEY = 'cv_signs_completed_reports_v1';

/**
 * Configuración precargada y editable en código y desde el Panel de Administración.
 */
export const DEFAULT_APP_CONFIG: AppConfig = {
  installers: [
    { id: 'inst-1', name: 'Julio Patzan KIA 878BQK' },
    { id: 'inst-2', name: 'Carlos Amperez KIA 045BNC' },
    { id: 'inst-3', name: 'Mike Alvarado KIA 292BNT' },
  ],
  salesReps: [
    { id: 'rep-1', name: 'Reina Gonzalez', email: 'ventas5@cvisualgt.com' },
    { id: 'rep-2', name: 'Jonathan Perez', email: 'ventas2@cvisualgt.com' },
    { id: 'rep-3', name: 'Mauricio Gomez', email: 'Mauricio@cvisualgt.com' },
    { id: 'rep-4', name: 'Dorian Aguilar', email: 'dorian@cvisualgt.com' },
    { id: 'rep-5', name: 'Moises Aguilar', email: 'Moises@cvisualgt.com' },
    { id: 'rep-6', name: 'Dana Aguilar', email: 'Dana@cvisualgt.com' },
  ],
  productionCcEmail: 'Proyectos@cvisualgt.com',
  whatsappGroupName: 'Sinergia SCV',
};

export const STOP_REASONS: StopReason[] = [
  'Tráfico pesado',
  'Compra de material',
  'Alimentación',
  'Combustible',
  'Espera de acceso / cliente',
  'Falla mecánica',
  'Otro',
];

export const QUICK_OBSERVATIONS: string[] = [
  'Instalación completada sin novedades.',
  'Demora en garita por autorización de ingreso.',
  'Se requirió escalera / andamio para montaje en altura.',
  'Cliente solicitó ajuste menor de ubicación en sitio.',
  'Condiciones climáticas adversas (lluvia/viento) durante el montaje.',
  'Sin fluido eléctrico en punto de instalación; se probó con planta.',
  'Se utilizó tornillería o material de fijación adicional.',
];

// Guatemala City central reference fallback when device GPS is unavailable in desktop preview
export const GUATEMALA_DEFAULT_CENTER = {
  lat: 14.634915,
  lng: -90.506882,
};

export function loadAppConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_APP_CONFIG);
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      installers: Array.isArray(parsed.installers) && parsed.installers.length > 0
        ? parsed.installers
        : structuredClone(DEFAULT_APP_CONFIG.installers),
      salesReps: Array.isArray(parsed.salesReps) && parsed.salesReps.length > 0
        ? parsed.salesReps
        : structuredClone(DEFAULT_APP_CONFIG.salesReps),
      productionCcEmail: typeof parsed.productionCcEmail === 'string' && parsed.productionCcEmail.trim()
        ? parsed.productionCcEmail.trim()
        : DEFAULT_APP_CONFIG.productionCcEmail,
      whatsappGroupName: typeof parsed.whatsappGroupName === 'string' && parsed.whatsappGroupName.trim()
        ? parsed.whatsappGroupName.trim()
        : DEFAULT_APP_CONFIG.whatsappGroupName,
    };
  } catch {
    return structuredClone(DEFAULT_APP_CONFIG);
  }
}

export function saveAppConfig(config: AppConfig): void {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function getReportsStorageKey(): string {
  return REPORTS_STORAGE_KEY;
}

interface CompactShareConfig {
  i: string[];
  s: [string, string][];
  c: string;
  w: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let idx = 0; idx < bytes.length; idx++) {
    binary += String.fromCharCode(bytes[idx]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let idx = 0; idx < binary.length; idx++) {
    bytes[idx] = binary.charCodeAt(idx);
  }
  return bytes;
}

export function encodeConfigForShareUrl(config: AppConfig): string {
  const payload: CompactShareConfig = {
    i: config.installers.map((inst) => inst.name.trim()).filter(Boolean).slice(0, 50),
    s: config.salesReps
      .map((rep): [string, string] => [rep.name.trim(), rep.email.trim()])
      .filter(([name, email]) => Boolean(name) && email.includes('@'))
      .slice(0, 50),
    c: config.productionCcEmail.trim(),
    w: config.whatsappGroupName.trim(),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeConfigFromShareParam(encoded: string): AppConfig | null {
  try {
    if (!encoded || encoded.length > 8000) return null;
    const bytes = base64UrlToBytes(encoded.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<CompactShareConfig>;

    if (
      !Array.isArray(parsed.i) ||
      !Array.isArray(parsed.s) ||
      typeof parsed.c !== 'string' ||
      typeof parsed.w !== 'string'
    ) {
      return null;
    }

    const installers = parsed.i
      .filter((name): name is string => typeof name === 'string' && name.trim().length > 0)
      .slice(0, 50)
      .map((name, idx) => ({ id: `inst-${idx + 1}`, name: name.trim() }));

    const salesReps = parsed.s
      .filter(
        (pair): pair is [string, string] =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          typeof pair[0] === 'string' &&
          typeof pair[1] === 'string' &&
          pair[0].trim().length > 0 &&
          pair[1].includes('@'),
      )
      .slice(0, 50)
      .map(([name, email], idx) => ({
        id: `rep-${idx + 1}`,
        name: name.trim(),
        email: email.trim(),
      }));

    const productionCcEmail = parsed.c.trim();
    const whatsappGroupName = parsed.w.trim();

    if (
      installers.length === 0 ||
      salesReps.length === 0 ||
      !productionCcEmail.includes('@') ||
      whatsappGroupName.length === 0
    ) {
      return null;
    }

    return {
      installers,
      salesReps,
      productionCcEmail,
      whatsappGroupName,
    };
  } catch {
    return null;
  }
}

