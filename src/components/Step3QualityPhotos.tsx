import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, CheckCircle2, ImagePlus, Trash2 } from 'lucide-react';
import { InstallationReport, PhotoItem, PhotoPhase } from '../types';
import { formatGuatemalaDateTime } from '../utils/guatemalaTime';
import { compressImageFile } from '../utils/imageUtils';

interface Step3QualityPhotosProps {
  report: InstallationReport;
  onChange: (patch: Partial<InstallationReport>) => void;
  onBack: () => void;
  onNext: () => void;
}

interface PhotoBlockProps {
  phase: 'antes' | 'durante' | 'despues';
  stepNumber: string;
  title: string;
  subtitle: string;
  photos: PhotoItem[];
  onAddFiles: (phase: 'antes' | 'durante' | 'despues', files: FileList | null) => void;
  onRemovePhoto: (phase: 'antes' | 'durante' | 'despues', id: string) => void;
  isProcessing: boolean;
}

const PhotoBlock: React.FC<PhotoBlockProps> = ({
  phase,
  stepNumber,
  title,
  subtitle,
  photos,
  onAddFiles,
  onRemovePhoto,
  isProcessing,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const isComplete = photos.length >= 1;

  return (
    <div
      className={`bg-white rounded-2xl border-2 p-4 sm:p-5 transition ${
        isComplete ? 'border-emerald-500/70' : 'border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-xs font-bold text-[#C8102E] tracking-wide uppercase">
            {stepNumber}
          </p>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
            {title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{subtitle}</p>
        </div>
        <div className="text-right shrink-0">
          <span
            className={`inline-flex items-center gap-1 text-xs font-bold ${
              isComplete ? 'text-emerald-700' : 'text-[#C8102E]'
            }`}
          >
            {isComplete && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
          </span>
          <p className="text-[11px] text-slate-500 mt-0.5">Mínimo 1 obligatoria</p>
        </div>
      </div>

      {/* Camera and Gallery direct action buttons */}
      <div className="grid grid-cols-2 gap-3">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            onAddFiles(phase, e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            onAddFiles(phase, e.target.files);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          disabled={isProcessing}
          onClick={() => cameraInputRef.current?.click()}
          className="min-h-[52px] px-3 rounded-xl bg-[#C8102E] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#9E0B22] active:scale-[0.98] transition disabled:opacity-60"
        >
          <Camera className="w-5 h-5 shrink-0" />
          <span>Tomar Foto</span>
        </button>

        <button
          type="button"
          disabled={isProcessing}
          onClick={() => galleryInputRef.current?.click()}
          className="min-h-[52px] px-3 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-200 active:scale-[0.98] transition disabled:opacity-60"
        >
          <ImagePlus className="w-5 h-5 shrink-0 text-slate-700" />
          <span>Galería</span>
        </button>
      </div>

      {/* Uploaded thumbnails */}
      {photos.length > 0 && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-50 aspect-[4/3]"
            >
              <img
                src={photo.dataUrl}
                alt={`${title} #${idx + 1}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2 py-1.5 flex items-end justify-between">
                <span className="text-[10px] font-mono font-semibold text-white truncate">
                  #{idx + 1} · {photo.capturedAt.split(' ')[1] || ''}
                </span>
                <button
                  type="button"
                  onClick={() => onRemovePhoto(phase, photo.id)}
                  className="p-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 min-w-[32px] min-h-[32px] flex items-center justify-center"
                  aria-label={`Eliminar foto ${idx + 1} de ${title}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const Step3QualityPhotos: React.FC<Step3QualityPhotosProps> = ({
  report,
  onChange,
  onBack,
  onNext,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAddFiles = async (
    phase: 'antes' | 'durante' | 'despues',
    files: FileList | null,
  ) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    setErrorMsg('');
    try {
      const newItems: PhotoItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const dataUrl = await compressImageFile(file, 1280, 0.78);
        newItems.push({
          id: `${phase}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          phase: phase as PhotoPhase,
          dataUrl,
          capturedAt: formatGuatemalaDateTime(),
          fileName: file.name,
        });
      }

      if (phase === 'antes') {
        onChange({ photosAntes: [...report.photosAntes, ...newItems] });
      } else if (phase === 'durante') {
        onChange({ photosDurante: [...report.photosDurante, ...newItems] });
      } else {
        onChange({ photosDespues: [...report.photosDespues, ...newItems] });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error procesando las fotografías.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemovePhoto = (
    phase: 'antes' | 'durante' | 'despues',
    id: string,
  ) => {
    if (phase === 'antes') {
      onChange({ photosAntes: report.photosAntes.filter((p) => p.id !== id) });
    } else if (phase === 'durante') {
      onChange({ photosDurante: report.photosDurante.filter((p) => p.id !== id) });
    } else {
      onChange({ photosDespues: report.photosDespues.filter((p) => p.id !== id) });
    }
  };

  const allComplete =
    report.photosAntes.length >= 1 &&
    report.photosDurante.length >= 1 &&
    report.photosDespues.length >= 1;

  const handleContinue = () => {
    if (!allComplete) {
      const missing: string[] = [];
      if (report.photosAntes.length === 0) missing.push('ANTES');
      if (report.photosDurante.length === 0) missing.push('DURANTE');
      if (report.photosDespues.length === 0) missing.push('DESPUÉS');
      setErrorMsg(
        `Debes cargar al menos 1 fotografía en cada bloque obligatorio. Falta: ${missing.join(', ')}.`,
      );
      return;
    }
    setErrorMsg('');
    onNext();
  };

  return (
    <div className="space-y-5 pb-28 sm:pb-10">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
          3. Control de Calidad Fotográfico
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Adjunta al menos 1 fotografía en cada etapa (Antes, Durante y Después). Puedes agregar varias fotos por bloque.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <PhotoBlock
          phase="antes"
          stepNumber="Bloque 1"
          title="ANTES"
          subtitle="Área o fachada previa a la instalación."
          photos={report.photosAntes}
          onAddFiles={handleAddFiles}
          onRemovePhoto={handleRemovePhoto}
          isProcessing={isProcessing}
        />

        <PhotoBlock
          phase="durante"
          stepNumber="Bloque 2"
          title="DURANTE"
          subtitle="Proceso de montaje, estructura y fijación."
          photos={report.photosDurante}
          onAddFiles={handleAddFiles}
          onRemovePhoto={handleRemovePhoto}
          isProcessing={isProcessing}
        />

        <PhotoBlock
          phase="despues"
          stepNumber="Bloque 3"
          title="DESPUÉS (Entrega)"
          subtitle="Trabajo finalizado, limpio y entregado."
          photos={report.photosDespues}
          onAddFiles={handleAddFiles}
          onRemovePhoto={handleRemovePhoto}
          isProcessing={isProcessing}
        />
      </div>

      {isProcessing && (
        <div className="rounded-xl bg-slate-900 text-white px-4 py-3 text-sm font-semibold text-center">
          Optimizando fotografías para el reporte PDF...
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-[#C8102E]"
        >
          {errorMsg}
        </div>
      )}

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
            <span>Bitácora y Envío</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
