import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  ClipboardPlus,
  Download,
  FileCheck2,
  MapPin,
  Settings,
} from 'lucide-react';
import { AppConfig, CompletedReportSummary } from '../types';
import { formatDurationHuman } from '../utils/geo';
import { formatGuatemalaDateTime } from '../utils/guatemalaTime';
import { calculateStreakStats } from '../utils/streak';
import { CVLogo } from './CVLogo';
import { ComplianceStreakCard } from './ComplianceStreakCard';

interface DashboardHomeProps {
  config: AppConfig;
  completedReports: CompletedReportSummary[];
  hasActiveDraft: boolean;
  draftOtNumber: string;
  onStartNewReport: () => void;
  onResumeDraft: () => void;
  onOpenSettings: () => void;
  onDownloadHistoricalPdf: (summary: CompletedReportSummary) => Promise<void>;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  config,
  completedReports,
  hasActiveDraft,
  draftOtNumber,
  onStartNewReport,
  onResumeDraft,
  onOpenSettings,
  onDownloadHistoricalPdf,
}) => {
  const [clockText, setClockText] = useState(() => formatGuatemalaDateTime());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockText(formatGuatemalaDateTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const streakStats = calculateStreakStats(completedReports);

  const handleDownload = async (summary: CompletedReportSummary) => {
    setDownloadingId(summary.id);
    try {
      await onDownloadHistoricalPdf(summary);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Hero Corporate Start Banner */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3">
            <CVLogo variant="hero" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
                Registro de instalación en campo
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-2xl">
                Control logístico GPS, evidencia fotográfica y envío inmediato de reporte PDF a{' '}
                <strong className="text-slate-900">{config.whatsappGroupName}</strong> y ventas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-600 pt-1">
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-800">
                <CalendarClock className="w-4 h-4 text-[#C8102E]" />
                {clockText}
              </span>
              <span aria-hidden="true">·</span>
              <span>CC Producción: {config.productionCcEmail}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:w-72">
            {hasActiveDraft ? (
              <>
                <button
                  type="button"
                  onClick={onResumeDraft}
                  className="w-full min-h-[56px] px-6 rounded-xl bg-[#C8102E] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md hover:bg-[#9E0B22] active:scale-[0.99] transition"
                >
                  <ClipboardPlus className="w-5 h-5 shrink-0" />
                  <span>Continuar OT {draftOtNumber ? `#${draftOtNumber}` : 'en curso'}</span>
                </button>
                <button
                  type="button"
                  onClick={onStartNewReport}
                  className="w-full min-h-[48px] px-5 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-200 transition"
                >
                  <span>Iniciar Nueva Orden</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onStartNewReport}
                className="w-full min-h-[56px] px-6 rounded-xl bg-[#C8102E] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md hover:bg-[#9E0B22] active:scale-[0.99] transition"
              >
                <ClipboardPlus className="w-5 h-5 shrink-0" />
                <span>Nuevo Reporte</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full min-h-[48px] px-5 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-50 transition"
            >
              <Settings className="w-4 h-4 text-[#C8102E]" />
              <span>Configurar Equipo y Correos</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Grid: Streak + Recent Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6">
          <ComplianceStreakCard stats={streakStats} />
        </div>

        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Reportes Recientes
              </h2>
              <p className="text-xs text-slate-500">
                Historial local de instalaciones finalizadas
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 tabular-nums">
              {completedReports.length} registrados
            </span>
          </div>

          {completedReports.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center">
              <FileCheck2 className="w-9 h-9 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">
                Aún no hay reportes finalizados
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Al finalizar y enviar tu primer reporte, sumarás +1 día en tu Racha de Cumplimiento.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {completedReports.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-[#C8102E] tabular-nums">
                        OT #{item.otNumber}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {item.installerName}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {item.guatemalaDateTime} · {item.salesRepName}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-2 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {item.distanceKm.toFixed(1)} km
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDurationHuman(item.drivingSeconds)} cond.</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.photoCount} fotos</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={downloadingId === item.id}
                    onClick={() => handleDownload(item)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200 transition shrink-0"
                  >
                    <Download className="w-4 h-4 text-[#C8102E]" />
                    <span>{downloadingId === item.id ? 'Generando...' : 'PDF'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
