import React from 'react';
import { Check } from 'lucide-react';
import { WizardStep } from '../types';

interface StepIndicatorProps {
  currentStep: WizardStep;
  maxReachedStep: WizardStep;
  onSelectStep: (step: WizardStep) => void;
}

const STEPS: { step: WizardStep; shortTitle: string }[] = [
  { step: 1, shortTitle: 'Datos' },
  { step: 2, shortTitle: 'Ruta GPS' },
  { step: 3, shortTitle: 'Fotos' },
  { step: 4, shortTitle: 'Envío' },
];

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  currentStep,
  maxReachedStep,
  onSelectStep,
}) => {
  return (
    <nav aria-label="Progreso del registro" className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5">
      <div className="max-w-5xl mx-auto grid grid-cols-4 gap-1.5 sm:gap-3">
        {STEPS.map(({ step, shortTitle }) => {
          const isCurrent = step === currentStep;
          const isDone = step < currentStep;
          const canClick = step <= maxReachedStep;

          return (
            <button
              key={step}
              type="button"
              disabled={!canClick}
              onClick={() => canClick && onSelectStep(step)}
              className={`min-h-[44px] rounded-xl px-2 py-1.5 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition whitespace-nowrap ${
                isCurrent
                  ? 'bg-[#C8102E] text-white shadow-sm'
                  : isDone
                    ? 'bg-red-50 text-[#C8102E] border border-red-200 hover:bg-red-100'
                    : canClick
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      : 'bg-slate-50 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                  isCurrent
                    ? 'bg-white text-[#C8102E]'
                    : isDone
                      ? 'bg-[#C8102E] text-white'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : step}
              </span>
              <span className="truncate">{shortTitle}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
