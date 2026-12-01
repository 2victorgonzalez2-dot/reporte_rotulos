import React, { useEffect, useState } from 'react';
import { ArrowRight, Briefcase, Clock, FileText, Lock, UserCheck } from 'lucide-react';
import { AppConfig, InstallationReport } from '../types';
import { formatGuatemalaDateTime, getGuatemalaDateKey } from '../utils/guatemalaTime';

interface Step1GeneralDataProps {
  config: AppConfig;
  report: InstallationReport;
  onChange: (patch: Partial<InstallationReport>) => void;
  onNext: () => void;
}

export const Step1GeneralData: React.FC<Step1GeneralDataProps> = ({
  config,
  report,
  onChange,
  onNext,
}) => {
  const [liveTime, setLiveTime] = useState<string>(() => formatGuatemalaDateTime());
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    // Sync strictly to Guatemala (GMT-6) every second while on Step 1
    const timer = window.setInterval(() => {
      const now = Date.now();
      const formatted = formatGuatemalaDateTime(now);
      const dateKey = getGuatemalaDateKey(now);
      setLiveTime(formatted);
      onChange({
        guatemalaDateTime: formatted,
        guatemalaDateKey: dateKey,
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onChange]);

  const handleInstallerSelect = (installerId: string) => {
    const found = config.installers.find((i) => i.id === installerId);
    onChange({
      installerId,
      installerName: found ? found.name : '',
    });
    setErrorMsg('');
  };

  const handleSalesRepSelect = (salesRepId: string) => {
    const found = config.salesReps.find((s) => s.id === salesRepId);
    onChange({
      salesRepId,
      salesRepName: found ? found.name : '',
      salesRepEmail: found ? found.email : '',
    });
    setErrorMsg('');
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!report.otNumber.trim()) {
      setErrorMsg('Ingresa el número de Orden de Trabajo (OT) para continuar.');
      return;
    }
    if (!report.installerId) {
      setErrorMsg('Selecciona el Responsable de Instalación.');
      return;
    }
    if (!report.salesRepId) {
      setErrorMsg('Selecciona el Ejecutivo de Ventas asignado.');
      return;
    }
    setErrorMsg('');
    onNext();
  };

  return (
    <form onSubmit={handleContinue} className="space-y-5 pb-28 sm:pb-10">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
            1. Datos Generales de la Orden
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Completa los datos iniciales de la instalación. La hora está sincronizada con Guatemala.
          </p>
        </div>

        {/* Locked Guatemala GMT-6 Date & Time */}
        <div>
          <label
            htmlFor="gt-datetime"
            className="flex items-center justify-between text-sm font-bold text-slate-800 mb-2"
          >
            <span className="inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C8102E]" />
              Fecha y Hora Guatemala (GMT-6)
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              <Lock className="w-3.5 h-3.5" />
              Bloqueada
            </span>
          </label>
          <input
            id="gt-datetime"
            type="text"
            readOnly
            aria-readonly="true"
            value={report.guatemalaDateTime || liveTime}
            className="w-full min-h-[52px] px-4 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 font-mono font-bold text-sm sm:text-base tabular-nums cursor-not-allowed select-none focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Mandatory OT Number */}
          <div className="lg:col-span-2">
            <label
              htmlFor="ot-number"
              className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2"
            >
              <FileText className="w-4 h-4 text-[#C8102E]" />
              Número de Orden de Trabajo (OT) <span className="text-[#C8102E]">*</span>
            </label>
            <input
              id="ot-number"
              type="text"
              inputMode="text"
              required
              placeholder="Ej. 4582 o OT-2026-0458"
              value={report.otNumber}
              onChange={(e) => {
                onChange({ otNumber: e.target.value });
                setErrorMsg('');
              }}
              className="w-full min-h-[54px] px-4 rounded-xl bg-white border-2 border-slate-300 text-slate-900 font-mono font-bold text-lg placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#C8102E] focus:outline-none transition"
            />
          </div>

          {/* Installer Dropdown */}
          <div>
            <label
              htmlFor="installer-select"
              className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2"
            >
              <UserCheck className="w-4 h-4 text-[#C8102E]" />
              Responsable de Instalación <span className="text-[#C8102E]">*</span>
            </label>
            <select
              id="installer-select"
              required
              value={report.installerId}
              onChange={(e) => handleInstallerSelect(e.target.value)}
              className="w-full min-h-[54px] px-4 rounded-xl bg-white border-2 border-slate-300 text-slate-900 font-semibold text-base focus:border-[#C8102E] focus:outline-none transition"
            >
              <option value="">— Seleccionar técnico —</option>
              {config.installers.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sales Rep Dropdown */}
          <div>
            <label
              htmlFor="salesrep-select"
              className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2"
            >
              <Briefcase className="w-4 h-4 text-[#C8102E]" />
              Ejecutivo de Ventas <span className="text-[#C8102E]">*</span>
            </label>
            <select
              id="salesrep-select"
              required
              value={report.salesRepId}
              onChange={(e) => handleSalesRepSelect(e.target.value)}
              className="w-full min-h-[54px] px-4 rounded-xl bg-white border-2 border-slate-300 text-slate-900 font-semibold text-base focus:border-[#C8102E] focus:outline-none transition"
            >
              <option value="">— Seleccionar ejecutivo —</option>
              {config.salesReps.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.name}
                </option>
              ))}
            </select>
            {report.salesRepEmail && (
              <p className="mt-1.5 text-xs font-medium text-slate-600">
                Correo vinculado: <span className="font-mono text-slate-800">{report.salesRepEmail}</span>
                {' · '}CC Producción: <span className="font-mono text-slate-800">{config.productionCcEmail}</span>
              </p>
            )}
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
      </div>

      {/* Bottom Sticky Action on Mobile / Inline on Desktop */}
      <div className="fixed sm:static bottom-0 left-0 right-0 z-30 bg-white/95 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none border-t sm:border-t-0 border-slate-200 p-3 sm:p-0 pb-safe">
        <div className="max-w-5xl mx-auto flex justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[54px] px-7 rounded-xl bg-[#C8102E] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md hover:bg-[#9E0B22] active:scale-[0.99] transition"
          >
            <span>Continuar a Ruta GPS</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </form>
  );
};
