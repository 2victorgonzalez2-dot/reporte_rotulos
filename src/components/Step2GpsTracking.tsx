import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Flag,
  ImagePlus,
  MapPin,
  Navigation,
  PauseCircle,
  PlayCircle,
  Trash2,
  X,
} from 'lucide-react';
import { GUATEMALA_DEFAULT_CENTER, STOP_REASONS } from '../config/appConfig';
import {
  GeoPoint,
  InstallationReport,
  RouteStop,
  RouteTrackingData,
  StopReason,
} from '../types';
import {
  calculatePathDistanceKm,
  formatDurationClock,
  formatDurationHuman,
} from '../utils/geo';
import { formatGuatemalaDateTime, formatGuatemalaTimeOnly } from '../utils/guatemalaTime';
import { compressImageFile } from '../utils/imageUtils';

interface Step2GpsTrackingProps {
  report: InstallationReport;
  onChange: (patch: Partial<InstallationReport>) => void;
  onBack: () => void;
  onNext: () => void;
}

interface StopMarkerWithInfoProps {
  stop: RouteStop;
  index: number;
}

const StopMarkerWithInfo: React.FC<StopMarkerWithInfoProps> = ({ stop, index }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: stop.location.lat, lng: stop.location.lng }}
        onClick={() => setOpen(true)}
        title={`Parada ${index + 1}: ${stop.reason}`}
      >
        <Pin
          background="#D97706"
          borderColor="#92400E"
          glyphColor="#FFFFFF"
          glyphText={`P${index + 1}`}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={220}>
          <div className="p-1 text-xs text-slate-800">
            <p className="font-bold text-slate-900">
              Parada #{index + 1}: {stop.reason}
            </p>
            <p className="text-slate-600 mt-0.5">
              Inicio: {formatGuatemalaTimeOnly(stop.startTime)} · {stop.durationMinutes} min
            </p>
            {stop.note && <p className="text-slate-600 mt-0.5">{stop.note}</p>}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface RouteOverlayProps {
  route: RouteTrackingData;
  livePoint: GeoPoint | null;
  onEncodedPolylineResolved: (encoded: string, roadDistanceKm?: number) => void;
}

const RouteMapOverlay: React.FC<RouteOverlayProps> = ({
  route,
  livePoint,
  onEncodedPolylineResolved,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as {
    Route?: {
      computeRoutes?: (req: unknown) => Promise<{
        routes?: Array<{
          distanceMeters?: number;
          polyline?: { encodedPolyline?: string };
          path?: google.maps.LatLng[];
        }>;
      }>;
      decode?: (encoded: string) => google.maps.LatLngLiteral[];
    };
  } | null;

  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const lastComputedKeyRef = useRef<string>('');

  // Draw GPS breadcrumb polyline & keep camera centered/fitted
  useEffect(() => {
    if (!map) return;

    const pathPoints: google.maps.LatLngLiteral[] = [];
    if (route.origin) pathPoints.push({ lat: route.origin.lat, lng: route.origin.lng });
    route.waypoints.forEach((pt) => pathPoints.push({ lat: pt.lat, lng: pt.lng }));
    if (route.destination) {
      pathPoints.push({ lat: route.destination.lat, lng: route.destination.lng });
    } else if (livePoint) {
      pathPoints.push({ lat: livePoint.lat, lng: livePoint.lng });
    }

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (pathPoints.length >= 2) {
      polylineRef.current = new google.maps.Polyline({
        path: pathPoints,
        geodesic: true,
        strokeColor: '#C8102E',
        strokeOpacity: 0.95,
        strokeWeight: 5,
        map,
      });

      const bounds = new google.maps.LatLngBounds();
      pathPoints.forEach((p) => bounds.extend(p));
      map.fitBounds(bounds, 48);
    } else if (pathPoints.length === 1) {
      map.setCenter(pathPoints[0]);
      map.setZoom(15);
    }

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, route.origin, route.destination, route.waypoints, livePoint]);

  // Compute Routes API road polyline upon arrival when origin and destination differ
  useEffect(() => {
    if (
      route.status !== 'llegado' ||
      !route.origin ||
      !route.destination ||
      !routesLib?.Route?.computeRoutes
    ) {
      return;
    }

    const key = `${route.origin.lat.toFixed(5)},${route.origin.lng.toFixed(5)}->${route.destination.lat.toFixed(5)},${route.destination.lng.toFixed(5)}`;
    if (lastComputedKeyRef.current === key) return;
    lastComputedKeyRef.current = key;

    const distApprox = calculatePathDistanceKm([route.origin, route.destination]);
    if (distApprox < 0.05) return;

    routesLib.Route.computeRoutes({
      origin: { lat: route.origin.lat, lng: route.origin.lng },
      destination: { lat: route.destination.lat, lng: route.destination.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'polyline'],
    })
      .then((res) => {
        const first = res?.routes?.[0];
        if (!first) return;
        const encoded = first.polyline?.encodedPolyline;
        const roadKm =
          typeof first.distanceMeters === 'number' && first.distanceMeters > 0
            ? Number((first.distanceMeters / 1000).toFixed(2))
            : undefined;
        if (encoded) {
          onEncodedPolylineResolved(encoded, roadKm);
        }
      })
      .catch((err: unknown) => {
        const msg = String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });
  }, [route.status, route.origin, route.destination, routesLib, onEncodedPolylineResolved]);

  return null;
};

export const Step2GpsTracking: React.FC<Step2GpsTrackingProps> = ({
  report,
  onChange,
  onBack,
  onNext,
}) => {
  const orderCameraRef = useRef<HTMLInputElement>(null);
  const orderGalleryRef = useRef<HTMLInputElement>(null);
  const watchIdRef = useRef<number | null>(null);

  const [livePoint, setLivePoint] = useState<GeoPoint | null>(null);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string>('');
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [tickNow, setTickNow] = useState<number>(() => Date.now());

  // Stop modal state
  const [showStopModal, setShowStopModal] = useState(false);
  const [stopReason, setStopReason] = useState<StopReason>('Tráfico pesado');
  const [stopNote, setStopNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const apiLoadingStatus = useApiLoadingStatus();
  const hasMapsKey = Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '');
  const mapUnavailable =
    !hasMapsKey ||
    apiLoadingStatus === APILoadingStatus.FAILED ||
    apiLoadingStatus === APILoadingStatus.AUTH_FAILURE;

  const route = report.route;
  const routeRef = useRef<RouteTrackingData>(route);
  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  const updateRoute = useCallback(
    (updater: (prev: RouteTrackingData) => RouteTrackingData) => {
      const next = updater(routeRef.current);
      routeRef.current = next;
      onChange({ route: next });
    },
    [onChange],
  );

  // Live 1-second timer while route is active
  useEffect(() => {
    if (route.status !== 'en_ruta' && route.status !== 'detenido') return;
    const interval = window.setInterval(() => {
      setTickNow(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [route.status]);

  // Cleanup geolocation watch on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const acquirePosition = (): Promise<{ point: GeoPoint; isFallback: boolean }> => {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) {
        setGpsStatusMsg(
          'GPS no soportado en este navegador. Usando coordenadas de referencia en Ciudad de Guatemala.',
        );
        resolve({
          point: { ...GUATEMALA_DEFAULT_CENTER, timestamp: Date.now() },
          isFallback: true,
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsStatusMsg('');
          resolve({
            point: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              timestamp: Date.now(),
            },
            isFallback: false,
          });
        },
        (err) => {
          setGpsStatusMsg(
            `No se pudo obtener GPS preciso (${err.message}). Usando punto de referencia en Ciudad de Guatemala.`,
          );
          resolve({
            point: { ...GUATEMALA_DEFAULT_CENTER, timestamp: Date.now() },
            isFallback: true,
          });
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 },
      );
    });
  };

  const startWatchGps = () => {
    if (!('geolocation' in navigator)) return;
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const pt: GeoPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: Date.now(),
        };
        setLivePoint(pt);
        updateRoute((prev) => {
          if (prev.status === 'llegado') return prev;
          const nextWaypoints = [...prev.waypoints, pt];
          return {
            ...prev,
            waypoints: nextWaypoints,
            distanceKm: calculatePathDistanceKm([
              ...(prev.origin ? [prev.origin] : []),
              ...nextWaypoints,
            ]),
          };
        });
      },
      () => {
        // Ignore transient watch errors
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
    );
  };

  const handlePhysicalOrderFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const dataUrl = await compressImageFile(files[0], 1280, 0.8);
      onChange({
        physicalOrderPhoto: {
          id: `ord-${Date.now()}`,
          phase: 'orden_fisica',
          dataUrl,
          capturedAt: formatGuatemalaDateTime(),
          fileName: files[0].name,
        },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando foto de orden.');
    }
  };

  const handleStartRoute = async () => {
    setIsLocating(true);
    setErrorMsg('');
    const { point, isFallback } = await acquirePosition();
    setLivePoint(point);
    setIsLocating(false);

    onChange({
      route: {
        status: 'en_ruta',
        startTime: point.timestamp,
        endTime: null,
        origin: point,
        destination: null,
        waypoints: [point],
        stops: [],
        distanceKm: 0,
        totalElapsedSeconds: 0,
        totalStoppedSeconds: 0,
        drivingSeconds: 0,
        usedFallbackLocation: isFallback,
      },
    });
    startWatchGps();
  };

  const handleConfirmStop = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowStopModal(false);
    setIsLocating(true);
    const { point } = await acquirePosition();
    setLivePoint(point);
    setIsLocating(false);

    const newStop: RouteStop = {
      id: `stop-${Date.now()}`,
      reason: stopReason,
      note: stopNote.trim(),
      startTime: point.timestamp,
      endTime: null,
      durationMinutes: 0,
      location: point,
    };

    updateRoute((prev) => ({
      ...prev,
      status: 'detenido',
      waypoints: [...prev.waypoints, point],
      stops: [...prev.stops, newStop],
    }));
    setStopNote('');
  };

  const handleResumeRoute = async () => {
    setIsLocating(true);
    const { point } = await acquirePosition();
    setLivePoint(point);
    setIsLocating(false);

    const now = point.timestamp;
    const updatedStops = route.stops.map((s) => {
      if (s.endTime === null) {
        const diffSec = Math.max(1, Math.round((now - s.startTime) / 1000));
        return {
          ...s,
          endTime: now,
          durationMinutes: Math.max(1, Math.round(diffSec / 60)),
        };
      }
      return s;
    });

    const totalStoppedSeconds = updatedStops.reduce((acc, s) => {
      if (s.endTime) return acc + Math.max(1, Math.round((s.endTime - s.startTime) / 1000));
      return acc;
    }, 0);

    updateRoute((prev) => ({
      ...prev,
      status: 'en_ruta',
      stops: updatedStops,
      waypoints: [...prev.waypoints, point],
      totalStoppedSeconds,
    }));
  };

  const handleArriveAtDestination = async () => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setIsLocating(true);
    const { point } = await acquirePosition();
    setLivePoint(point);
    setIsLocating(false);

    const endMs = point.timestamp;
    const closedStops = route.stops.map((s) => {
      if (s.endTime === null) {
        const diffSec = Math.max(1, Math.round((endMs - s.startTime) / 1000));
        return {
          ...s,
          endTime: endMs,
          durationMinutes: Math.max(1, Math.round(diffSec / 60)),
        };
      }
      return s;
    });

    const totalStoppedSeconds = closedStops.reduce((acc, s) => {
      if (s.endTime) return acc + Math.max(1, Math.round((s.endTime - s.startTime) / 1000));
      return acc;
    }, 0);

    const startMs = route.startTime ?? endMs;
    const totalElapsedSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));
    const drivingSeconds = Math.max(0, totalElapsedSeconds - totalStoppedSeconds);
    const allPoints = [
      ...(route.origin ? [route.origin] : []),
      ...route.waypoints,
      point,
    ];
    const distanceKm = calculatePathDistanceKm(allPoints);

    onChange({
      route: {
        ...route,
        status: 'llegado',
        endTime: endMs,
        destination: point,
        waypoints: [...route.waypoints, point],
        stops: closedStops,
        distanceKm,
        totalElapsedSeconds,
        totalStoppedSeconds,
        drivingSeconds,
      },
    });
    setErrorMsg('');
  };

  const handleEncodedPolylineResolved = useCallback(
    (encoded: string, roadDistanceKm?: number) => {
      updateRoute((prev) => ({
        ...prev,
        encodedPolyline: encoded,
        distanceKm:
          typeof roadDistanceKm === 'number' && roadDistanceKm > prev.distanceKm
            ? roadDistanceKm
            : prev.distanceKm,
      }));
    },
    [updateRoute],
  );

  // Live computed counters for UI
  const liveTotalSeconds =
    route.status === 'llegado'
      ? route.totalElapsedSeconds
      : route.startTime
        ? Math.max(0, Math.round((tickNow - route.startTime) / 1000))
        : 0;

  const liveStoppedSeconds =
    route.status === 'llegado'
      ? route.totalStoppedSeconds
      : route.stops.reduce((acc, s) => {
          const stopEnd = s.endTime ?? tickNow;
          return acc + Math.max(0, Math.round((stopEnd - s.startTime) / 1000));
        }, 0);

  const liveDrivingSeconds = Math.max(0, liveTotalSeconds - liveStoppedSeconds);
  const activeStop = route.stops.find((s) => s.endTime === null);

  const handleContinue = () => {
    if (route.status !== 'llegado') {
      setErrorMsg(
        'Debes iniciar la ruta y marcar "Llegada a Punto de Instalación" antes de avanzar a fotografías.',
      );
      return;
    }
    setErrorMsg('');
    onNext();
  };

  const mapCenter =
    livePoint
      ? { lat: livePoint.lat, lng: livePoint.lng }
      : route.destination
        ? { lat: route.destination.lat, lng: route.destination.lng }
        : route.origin
          ? { lat: route.origin.lat, lng: route.origin.lng }
          : GUATEMALA_DEFAULT_CENTER;

  return (
    <div className="space-y-5 pb-28 sm:pb-10">
      {/* Optional Physical Work Order Photo (before starting route) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-[#C8102E] uppercase tracking-wide">
              Antes de iniciar ruta
            </p>
            <h2 className="font-display text-lg font-extrabold text-slate-900 mt-0.5">
              Orden de Trabajo Física
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Adjunta 1 foto de la hoja física si la tienes a mano, o inicia la ruta directamente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              ref={orderCameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handlePhysicalOrderFile(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={orderGalleryRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handlePhysicalOrderFile(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => orderGalleryRef.current?.click()}
              className="flex-1 sm:flex-initial min-h-[52px] px-4 rounded-xl bg-slate-900 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-slate-800 active:scale-[0.98] transition"
            >
              <ImagePlus className="w-5 h-5 shrink-0" />
              <span>{report.physicalOrderPhoto ? 'Cambiar foto' : 'Subir foto de orden'}</span>
            </button>

            <button
              type="button"
              onClick={() => orderCameraRef.current?.click()}
              className="flex-1 sm:flex-initial min-h-[52px] px-4 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-slate-200 active:scale-[0.98] transition"
            >
              <Camera className="w-5 h-5 shrink-0 text-[#C8102E]" />
              <span>Tomar foto</span>
            </button>
          </div>
        </div>

        {report.physicalOrderPhoto && (
          <div className="mt-4 flex items-center gap-3 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <img
              src={report.physicalOrderPhoto.dataUrl}
              alt="Orden de trabajo física"
              className="w-20 h-16 object-cover rounded-lg border border-emerald-200 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-emerald-950 truncate flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                Orden física adjunta (1/1)
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Capturada: {report.physicalOrderPhoto.capturedAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChange({ physicalOrderPhoto: null })}
              className="min-h-[44px] min-w-[44px] rounded-xl text-red-600 hover:bg-red-50 flex items-center justify-center"
              aria-label="Quitar foto de orden física"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        )}
      </section>

      {/* Main GPS Route Control & Interactive Google Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900">
                  2. Rastreo GPS de Ruta
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Estado:{' '}
                  <strong className="text-[#C8102E]">
                    {route.status === 'idle' && 'Listo para salir'}
                    {route.status === 'en_ruta' && 'En ruta hacia instalación'}
                    {route.status === 'detenido' && 'Detenido en parada'}
                    {route.status === 'llegado' && 'Llegada registrada'}
                  </strong>
                </p>
              </div>
              {route.status === 'llegado' && (
                <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
              )}
            </div>

            {/* Live KPI Metrics */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] font-bold text-slate-500 uppercase">Distancia</p>
                <p className="font-mono text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {route.distanceKm.toFixed(2)} <span className="text-xs font-semibold">km</span>
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] font-bold text-slate-500 uppercase">Conducción</p>
                <p className="font-mono text-base sm:text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {formatDurationClock(liveDrivingSeconds)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] font-bold text-slate-500 uppercase">Detenido</p>
                <p className="font-mono text-base sm:text-lg font-extrabold text-amber-700 tabular-nums mt-0.5">
                  {formatDurationClock(liveStoppedSeconds)}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-1">
              {route.status === 'idle' && (
                <button
                  type="button"
                  disabled={isLocating}
                  onClick={handleStartRoute}
                  className="w-full min-h-[56px] px-5 rounded-xl bg-[#C8102E] text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-md hover:bg-[#9E0B22] active:scale-[0.98] transition disabled:opacity-60"
                >
                  <Navigation className="w-5 h-5" />
                  <span>{isLocating ? 'Capturando GPS...' : 'Iniciar Ruta'}</span>
                </button>
              )}

              {route.status === 'en_ruta' && (
                <>
                  <button
                    type="button"
                    disabled={isLocating}
                    onClick={() => setShowStopModal(true)}
                    className="w-full min-h-[54px] px-5 rounded-xl bg-amber-500 text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-sm hover:bg-amber-600 active:scale-[0.98] transition"
                  >
                    <PauseCircle className="w-5 h-5" />
                    <span>Registrar Parada / Detención</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLocating}
                    onClick={handleArriveAtDestination}
                    className="w-full min-h-[56px] px-5 rounded-xl bg-emerald-600 text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-md hover:bg-emerald-700 active:scale-[0.98] transition"
                  >
                    <Flag className="w-5 h-5" />
                    <span>
                      {isLocating ? 'Guardando llegada...' : 'Llegada a Punto de Instalación'}
                    </span>
                  </button>
                </>
              )}

              {route.status === 'detenido' && (
                <>
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-sm text-amber-950">
                    <p className="font-bold flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-amber-700" />
                      Parada en curso: {activeStop?.reason}
                    </p>
                    {activeStop?.note && (
                      <p className="text-xs text-amber-800 mt-0.5">{activeStop.note}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isLocating}
                    onClick={handleResumeRoute}
                    className="w-full min-h-[56px] px-5 rounded-xl bg-[#C8102E] text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-md hover:bg-[#9E0B22] active:scale-[0.98] transition"
                  >
                    <PlayCircle className="w-5 h-5" />
                    <span>{isLocating ? 'Reanudando...' : 'Reanudar Ruta'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLocating}
                    onClick={handleArriveAtDestination}
                    className="w-full min-h-[52px] px-5 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-emerald-700 transition"
                  >
                    <Flag className="w-4 h-4" />
                    <span>Llegada a Punto de Instalación</span>
                  </button>
                </>
              )}

              {route.status === 'llegado' && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-sm text-emerald-950">
                  <p className="font-extrabold flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    Ruta finalizada en punto de instalación
                  </p>
                  <p className="text-xs text-emerald-800 tabular-nums">
                    Tiempo total: <strong>{formatDurationHuman(route.totalElapsedSeconds)}</strong> ·
                    Conducción: <strong>{formatDurationHuman(route.drivingSeconds)}</strong> ·
                    Detenido: <strong>{formatDurationHuman(route.totalStoppedSeconds)}</strong>
                  </p>
                </div>
              )}
            </div>

            {gpsStatusMsg && (
              <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {gpsStatusMsg}
              </p>
            )}
          </section>

          {/* Stops Breakdown List */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900 mb-2">
              Desglose de Paradas ({route.stops.length})
            </h3>
            {route.stops.length === 0 ? (
              <p className="text-xs text-slate-500">
                No se han registrado detenciones en esta ruta.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {route.stops.map((stop, idx) => (
                  <div key={stop.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">
                        P{idx + 1} · {stop.reason}
                      </p>
                      <p className="text-slate-500 truncate">
                        {formatGuatemalaTimeOnly(stop.startTime)}
                        {stop.endTime ? ` – ${formatGuatemalaTimeOnly(stop.endTime)}` : ' (En curso)'}
                        {stop.note ? ` · ${stop.note}` : ''}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[#C8102E] shrink-0 tabular-nums">
                      {stop.endTime ? `${stop.durationMinutes} min` : 'Activa'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Interactive Google Map */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
            <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#C8102E]" />
              Mapa Interactivo de Ruta (Google Maps)
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {route.origin ? 'A: Salida' : 'Sin salida'} · {route.stops.length} paradas ·{' '}
              {route.destination ? 'B: Llegada' : 'En trayecto'}
            </span>
          </div>

          <div className="w-full h-72 sm:h-80 lg:h-[430px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            {mapUnavailable ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-slate-50 space-y-3">
                <MapPin className="w-9 h-9 text-[#C8102E]" />
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    Rastreo GPS Activo (Modo Coordenadas)
                  </p>
                  <p className="text-xs text-slate-600 mt-1 max-w-sm">
                    Las coordenadas, distancia en kilómetros, paradas y tiempos se están registrando correctamente para el reporte PDF.
                  </p>
                </div>
                <div className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-3 text-left text-xs font-mono text-slate-700 space-y-1.5">
                  <p>
                    <strong className="text-emerald-700">A (Salida):</strong>{' '}
                    {route.origin
                      ? `${route.origin.lat.toFixed(5)}, ${route.origin.lng.toFixed(5)}`
                      : 'Pendiente de iniciar ruta'}
                  </p>
                  <p>
                    <strong className="text-amber-700">Paradas:</strong> {route.stops.length} registradas
                  </p>
                  <p>
                    <strong className="text-[#C8102E]">B (Llegada):</strong>{' '}
                    {route.destination
                      ? `${route.destination.lat.toFixed(5)}, ${route.destination.lng.toFixed(5)}`
                      : livePoint
                        ? `En ruta (${livePoint.lat.toFixed(5)}, ${livePoint.lng.toFixed(5)})`
                        : 'Pendiente'}
                  </p>
                </div>
              </div>
            ) : (
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={mapCenter}
                defaultZoom={13}
                gestureHandling="greedy"
                disableDefaultUI={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                <RouteMapOverlay
                  route={route}
                  livePoint={livePoint}
                  onEncodedPolylineResolved={handleEncodedPolylineResolved}
                />

                {route.origin && (
                  <AdvancedMarker
                    position={{ lat: route.origin.lat, lng: route.origin.lng }}
                    title="Punto A: Salida"
                  >
                    <Pin
                      background="#16A34A"
                      borderColor="#14532D"
                      glyphColor="#FFFFFF"
                      glyphText="A"
                    />
                  </AdvancedMarker>
                )}

                {route.stops.map((stop, idx) => (
                  <StopMarkerWithInfo key={stop.id} stop={stop} index={idx} />
                ))}

                {route.destination && (
                  <AdvancedMarker
                    position={{ lat: route.destination.lat, lng: route.destination.lng }}
                    title="Punto B: Instalación"
                  >
                    <Pin
                      background="#C8102E"
                      borderColor="#7F1D1D"
                      glyphColor="#FFFFFF"
                      glyphText="B"
                    />
                  </AdvancedMarker>
                )}

                {!route.destination && livePoint && (
                  <AdvancedMarker
                    position={{ lat: livePoint.lat, lng: livePoint.lng }}
                    title="Posición actual"
                  >
                    <Pin
                      background="#0F172A"
                      borderColor="#FFFFFF"
                      glyphColor="#FFFFFF"
                      scale={0.9}
                    />
                  </AdvancedMarker>
                )}
              </GoogleMap>
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-[#C8102E]"
        >
          {errorMsg}
        </div>
      )}

      {/* Bottom Sticky Navigation */}
      <div className="fixed sm:static bottom-0 left-0 right-0 z-30 bg-white/95 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none border-t sm:border-t-0 border-slate-200 p-3 sm:p-0 pb-safe">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[54px] px-5 rounded-xl bg-white border-2 border-slate-300 text-slate-800 font-bold text-sm sm:text-base flex items-center justify-center gap-2 hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Anterior</span>
          </button>

          <button
            type="button"
            onClick={handleContinue}
            className="flex-1 sm:flex-initial min-h-[54px] px-7 rounded-xl bg-[#C8102E] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md hover:bg-[#9E0B22] active:scale-[0.99] transition"
          >
            <span>Continuar a Fotos</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Stop Registration Modal */}
      {showStopModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stop-modal-title"
        >
          <form
            onSubmit={handleConfirmStop}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 id="stop-modal-title" className="font-display text-lg font-extrabold text-slate-900">
                Registrar Parada / Detención
              </h3>
              <button
                type="button"
                onClick={() => setShowStopModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
                Motivo de la detención
              </label>
              <div className="grid grid-cols-2 gap-2">
                {STOP_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setStopReason(reason)}
                    className={`min-h-[48px] px-3 py-2 rounded-xl text-xs font-bold text-left border transition ${
                      stopReason === reason
                        ? 'bg-[#C8102E] text-white border-[#9E0B22]'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="stop-note" className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Detalle o comentario breve
              </label>
              <input
                id="stop-note"
                type="text"
                placeholder="Ej. Compra de taquetes / tráfico en Aguilar Batres"
                value={stopNote}
                onChange={(e) => setStopNote(e.target.value)}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm focus:border-[#C8102E] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[54px] rounded-xl bg-amber-500 text-white font-extrabold text-base hover:bg-amber-600 transition shadow-sm"
            >
              Confirmar Inicio de Parada
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
