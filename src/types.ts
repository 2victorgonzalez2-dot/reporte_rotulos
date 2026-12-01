export interface Installer {
  id: string;
  name: string;
  phone?: string;
}

export interface SalesRep {
  id: string;
  name: string;
  email: string;
}

export interface AppConfig {
  installers: Installer[];
  salesReps: SalesRep[];
  productionCcEmail: string;
  whatsappGroupName: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  timestamp: number;
  accuracy?: number;
}

export type StopReason =
  | 'Tráfico pesado'
  | 'Compra de material'
  | 'Alimentación'
  | 'Combustible'
  | 'Espera de acceso / cliente'
  | 'Falla mecánica'
  | 'Otro';

export interface RouteStop {
  id: string;
  reason: StopReason;
  note: string;
  startTime: number;
  endTime: number | null;
  durationMinutes: number;
  location: GeoPoint;
}

export type PhotoPhase = 'antes' | 'durante' | 'despues' | 'orden_fisica';

export interface PhotoItem {
  id: string;
  phase: PhotoPhase;
  dataUrl: string;
  capturedAt: string; // Guatemala formatted timestamp
  fileName: string;
}

export interface RouteTrackingData {
  status: 'idle' | 'en_ruta' | 'detenido' | 'llegado';
  startTime: number | null;
  endTime: number | null;
  origin: GeoPoint | null;
  destination: GeoPoint | null;
  waypoints: GeoPoint[];
  stops: RouteStop[];
  distanceKm: number;
  totalElapsedSeconds: number;
  totalStoppedSeconds: number;
  drivingSeconds: number;
  encodedPolyline?: string;
  usedFallbackLocation?: boolean;
}

export interface InstallationReport {
  id: string;
  otNumber: string;
  guatemalaDateTime: string;
  guatemalaDateKey: string; // YYYY-MM-DD in GMT-6
  installerId: string;
  installerName: string;
  salesRepId: string;
  salesRepName: string;
  salesRepEmail: string;
  physicalOrderPhoto: PhotoItem | null;
  route: RouteTrackingData;
  photosAntes: PhotoItem[];
  photosDurante: PhotoItem[];
  photosDespues: PhotoItem[];
  observations: string;
  finalizedAt: string | null;
  finalizedTimestamp: number | null;
  sentViaWhatsApp: boolean;
  sentViaEmail: boolean;
}

export interface CompletedReportSummary {
  id: string;
  otNumber: string;
  guatemalaDateTime: string;
  guatemalaDateKey: string;
  installerName: string;
  salesRepName: string;
  salesRepEmail: string;
  distanceKm: number;
  drivingSeconds: number;
  totalStoppedSeconds: number;
  photoCount: number;
  finalizedTimestamp: number;
  sentViaWhatsApp: boolean;
  sentViaEmail: boolean;
  reportSnapshot: InstallationReport;
}

export type WizardStep = 1 | 2 | 3 | 4;
