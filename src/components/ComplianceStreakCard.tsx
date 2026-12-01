import React from 'react';
import { Award, Check, Flame, X } from 'lucide-react';
import { StreakStats } from '../utils/streak';

interface ComplianceStreakCardProps {
  stats: StreakStats;
}

export const ComplianceStreakCard: React.FC<ComplianceStreakCardProps> = ({ stats }) => {
  const isActive = stats.currentStreak > 0;

  return (
    <section
      aria-label="Racha de Cumplimiento"
      className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
              isActive
                ? 'bg-[#C8102E] text-white border-[#9E0B22]'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            {stats.currentStreak >= 5 ? (
              <Award className="w-8 h-8" strokeWidth={2.2} />
            ) : (
              <Flame className="w-8 h-8" strokeWidth={2.2} />
            )}
          </div>
          <div>
            <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
              Racha de Cumplimiento
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums">
                {stats.currentStreak}
              </span>
              <span className="text-sm font-semibold text-slate-600">
                {stats.currentStreak === 1 ? 'día consecutivo' : 'días consecutivos'}
              </span>
            </div>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-sm font-bold text-slate-900">
            {stats.todayCompleted
              ? 'Jornada de hoy cumplida'
              : 'Pendiente reporte de hoy'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Total histórico: {stats.totalReportsCount}{' '}
            {stats.totalReportsCount === 1 ? 'reporte enviado' : 'reportes enviados'}
          </p>
        </div>
      </div>

      {/* 7-day compliance strip */}
      <div className="mt-5 pt-5 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
          <span className="font-semibold text-slate-700">Últimos 7 días (Horario Guatemala)</span>
          <span>Lunes a viernes obligatorio</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {stats.last7Days.map((day) => {
            let boxClasses = 'bg-slate-50 border-slate-200 text-slate-500';
            let icon = (
              <span className="text-xs font-bold tabular-nums">{day.dayNumber}</span>
            );
            let statusLabel = 'Libre';

            if (day.completed) {
              boxClasses = 'bg-[#C8102E] border-[#9E0B22] text-white';
              icon = <Check className="w-4 h-4 stroke-[3]" />;
              statusLabel = `${day.reportCount} ok`;
            } else if (day.isToday) {
              boxClasses = 'bg-red-50 border-[#C8102E] text-[#C8102E] border-2';
              statusLabel = 'Hoy';
            } else if (day.missedWorkday) {
              boxClasses = 'bg-slate-100 border-slate-300 text-slate-400';
              icon = <X className="w-4 h-4 stroke-[2.5]" />;
              statusLabel = 'Sin reg.';
            }

            return (
              <div
                key={day.dateKey}
                className="flex flex-col items-center gap-1.5"
                title={`${day.dateKey} · ${day.completed ? 'Completado' : day.missedWorkday ? 'Día hábil sin reporte' : day.isToday ? 'Hoy' : 'Fin de semana'}`}
              >
                <span className="text-[11px] font-bold text-slate-600">
                  {day.weekdayLetter}
                </span>
                <div
                  className={`w-full max-w-[48px] aspect-square rounded-xl border flex flex-col items-center justify-center transition ${boxClasses}`}
                >
                  {icon}
                </div>
                <span className="text-[11px] font-medium text-slate-500 tabular-nums truncate max-w-full">
                  {day.completed ? `${day.dayNumber}` : statusLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
