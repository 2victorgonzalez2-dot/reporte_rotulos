import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck,
  Mail,
  MessageCircle,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { QUICK_OBSERVATIONS } from '../config/appConfig';
import { sendReportEmailViaGmailApi } from '../services/gmailAuth';
import { AppConfig, InstallationReport } from '../types';
import { formatDurationHuman } from '../utils/geo';
import { formatGuatemalaDateTime } from '../utils/guatemalaTime';
import { GeneratedPdfResult, generateInstallationPdf } from '../utils/pdfGenerator';

interface Step4ObservationsAndSendProps {
  config: AppConfig;
  report: InstallationReport;
  mapsApiKey: string;
  gmailUser: User | null;
  hasGmailToken: boolean;
  onConnectGmail: () => Promise<{ user: User; accessToken: string } | null>;
  onChange: (patch: Partial<InstallationReport>) => void;
  onFinalizeReport: (finalizedReport: InstallationReport) => void;
  onBack: () => void;
  onFinishToHome: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const Step4ObservationsAndSend: React.FC<Step4ObservationsAndSendProps> = ({
  config,
  report,
  mapsApiKey,
  gmailUser,
  hasGmailToken,
  onConnectGmail,
  onChange,
  onFinalizeReport,
  onBack,
  onFinishToHome,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfResult, setPdfResult] = useState<GeneratedPdfResult | null>(null);
  const [deliveryStatusMsg, setDeliveryStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Mandatory explicit confirmation dialog state before sending via Gmail API
  const [showEmailConfirmModal, setShowEmailConfirmModal] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleVoiceDictation = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceMessage(
        'El dictado por voz no está disponible en este navegador. Utiliza el teclado o los botones rápidos.',
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    setVoiceMessage('');
    const recognition = new SpeechRec();
    recognition.lang = 'es-GT';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript + ' ';
        }
      }
      if (transcript.trim()) {
        const current = report.observations.trim();
        onChange({
          observations: current ? `${current}\n${transcript.trim()}` : transcript.trim(),
        });
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceMessage('No se pudo activar el micrófono. Verifica los permisos.');
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleAppendQuickObservation = (text: string) => {
    const current = report.observations.trim();
    if (current.includes(text)) return;
    onChange({
      observations: current ? `${current}\n• ${text}` : `• ${text}`,
    });
  };

  const handleFinalizeAndGeneratePdf = async () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    setIsGeneratingPdf(true);
    setErrorMsg('');
    setDeliveryStatusMsg('');

    try {
      const finalizedNow = Date.now();
      const finalizedFormatted = formatGuatemalaDateTime(finalizedNow);
      const updatedReport: InstallationReport = {
        ...report,
        finalizedAt: finalizedFormatted,
        finalizedTimestamp: finalizedNow,
      };

      const generated = await generateInstallationPdf(updatedReport, mapsApiKey);
      setPdfResult(generated);
      onChange({
        finalizedAt: finalizedFormatted,
        finalizedTimestamp: finalizedNow,
      });
      onFinalizeReport(updatedReport);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Ocurrió un error al generar el PDF.',
      );
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const triggerPdfDownload = (pdf: GeneratedPdfResult) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(pdf.blob);
    link.download = pdf.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };

  const whatsappSummaryText = [
    `*REPORTE DE INSTALACIÓN · CV SIGNS*`,
    `Grupo destino: *${config.whatsappGroupName}*`,
    `OT: *#${report.otNumber}*`,
    `Fecha Guatemala: ${report.guatemalaDateTime}`,
    `Responsable: ${report.installerName}`,
    `Ejecutivo de Ventas: ${report.salesRepName}`,
    `Distancia: ${report.route.distanceKm.toFixed(2)} km · Conducción: ${formatDurationHuman(report.route.drivingSeconds)} · Detenido: ${formatDurationHuman(report.route.totalStoppedSeconds)}`,
    `Fotos: Antes (${report.photosAntes.length}) / Durante (${report.photosDurante.length}) / Después (${report.photosDespues.length})`,
    report.observations.trim() ? `Observaciones: ${report.observations.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappWebUrl = `https://wa.me/?text=${encodeURIComponent(whatsappSummaryText)}`;

  const handleWhatsAppShare = async () => {
    if (!pdfResult) return;
    setErrorMsg('');
    const pdfFile = new File([pdfResult.blob], pdfResult.fileName, {
      type: 'application/pdf',
    });

    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };

    // Mobile native share with PDF file attached
    if (nav.share && nav.canShare?.({ files: [pdfFile] })) {
      try {
        await nav.share({
          title: `Reporte OT #${report.otNumber} - ${config.whatsappGroupName}`,
          text: whatsappSummaryText,
          files: [pdfFile],
        });
        onChange({ sentViaWhatsApp: true });
        setDeliveryStatusMsg(
          `Reporte compartido. Selecciona el grupo "${config.whatsappGroupName}" en WhatsApp.`,
        );
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }

    // Desktop / fallback: download PDF + copy summary + instruct user to drop into WhatsApp group
    triggerPdfDownload(pdfResult);
    try {
      await navigator.clipboard.writeText(whatsappSummaryText);
    } catch {
      // Clipboard optional
    }
    onChange({ sentViaWhatsApp: true });
    setDeliveryStatusMsg(
      `PDF descargado y resumen copiado. Abre el grupo "${config.whatsappGroupName}" con el botón de WhatsApp y adjunta el archivo.`,
    );
  };

  const emailSubject = `Reporte de Instalación - OT #${report.otNumber} - ${report.installerName}`;

  const handlePrepareEmailSend = async () => {
    setErrorMsg('');
    try {
      if (!hasGmailToken) {
        const res = await onConnectGmail();
        if (!res) return;
      }
      setShowEmailConfirmModal(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.',
      );
    }
  };

  const handleConfirmSendGmail = async () => {
    if (!pdfResult) return;
    setIsSendingEmail(true);
    setErrorMsg('');

    try {
      const htmlBody = `
        <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5;">
          <div style="background:#C8102E; color:#ffffff; padding:16px 20px; border-radius:8px 8px 0 0;">
            <h2 style="margin:0; font-size:18px;">CV Signs · Comunicación Visual S.A.</h2>
            <p style="margin:4px 0 0; font-size:13px;">Reporte Oficial de Instalación — OT #${report.otNumber}</p>
          </div>
          <div style="border:1px solid #e2e8f0; border-top:none; padding:16px 20px; border-radius:0 0 8px 8px;">
            <p><strong>Fecha y Hora (Guatemala GMT-6):</strong> ${report.guatemalaDateTime}</p>
            <p><strong>Responsable de Instalación:</strong> ${report.installerName}</p>
            <p><strong>Ejecutivo de Ventas:</strong> ${report.salesRepName} (${report.salesRepEmail})</p>
            <p><strong>Ruta GPS:</strong> ${report.route.distanceKm.toFixed(2)} km · Conducción ${formatDurationHuman(report.route.drivingSeconds)} · Detenido ${formatDurationHuman(report.route.totalStoppedSeconds)} (${report.route.stops.length} paradas)</p>
            <p><strong>Observaciones:</strong><br/>${(report.observations.trim() || 'Sin observaciones adicionales.').replace(/\n/g, '<br/>')}</p>
            <p style="margin-top:16px; color:#475569; font-size:12px;">Se adjunta el reporte completo en formato PDF con fotografías de Antes, Durante, Después y mapa de ruta.</p>
          </div>
        </div>
      `;

      await sendReportEmailViaGmailApi({
        toEmail: report.salesRepEmail,
        ccEmail: config.productionCcEmail,
        subject: emailSubject,
        htmlBody,
        pdfFileName: pdfResult.fileName,
        pdfBase64: pdfResult.base64Content,
      });

      setShowEmailConfirmModal(false);
      onChange({ sentViaEmail: true });
      setDeliveryStatusMsg(
        `Correo enviado vía Gmail a ${report.salesRepEmail} con copia (CC) a ${config.productionCcEmail}.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error enviando correo';
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setShowEmailConfirmModal(false);
        setErrorMsg('Tu sesión de Gmail expiró. Vuelve a presionar "Enviar por Gmail" para reconectar.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsSendingEmail(false);
    }
  };

  const mailtoHref = `mailto:${encodeURIComponent(report.salesRepEmail)}?cc=${encodeURIComponent(
    config.productionCcEmail,
  )}&subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(
    `${whatsappSummaryText}\n\n(Adjuntar el archivo PDF descargado: ${pdfResult?.fileName || ''})`,
  )}`;

  return (
    <div className="space-y-5 pb-28 sm:pb-10">
      {/* Observations & Voice Dictation */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
              4. Bitácora de Incidencias y Envío
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Anota observaciones, dicta por voz o usa los botones rápidos de incidencias.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleVoiceDictation}
            className={`min-h-[50px] px-4 rounded-xl font-bold text-sm flex items-center gap-2 transition ${
              isListening
                ? 'bg-[#C8102E] text-white shadow-md'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>{isListening ? 'Detener Dictado' : 'Dictar por Voz'}</span>
          </button>
        </div>

        {voiceMessage && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
            {voiceMessage}
          </p>
        )}

        <div>
          <label htmlFor="obs-textarea" className="block text-sm font-bold text-slate-900 mb-2">
            Observaciones e incidencias en sitio
          </label>
          <textarea
            id="obs-textarea"
            rows={5}
            placeholder="Describe cualquier novedad técnica, condición del sitio, entrega al cliente o material extra..."
            value={report.observations}
            onChange={(e) => onChange({ observations: e.target.value })}
            className="w-full p-4 rounded-xl border-2 border-slate-300 text-slate-900 text-base leading-relaxed focus:border-[#C8102E] focus:outline-none transition"
          />
        </div>

        <div>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
            Incidencias comunes (toca para agregar)
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_OBSERVATIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleAppendQuickObservation(item)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold text-left hover:bg-red-50 hover:border-red-200 hover:text-[#C8102E] active:scale-[0.98] transition"
              >
                + {item}
              </button>
            ))}
          </div>
        </div>

        {/* Generate / Finalize CTA */}
        <div className="pt-2">
          <button
            type="button"
            disabled={isGeneratingPdf}
            onClick={handleFinalizeAndGeneratePdf}
            className="w-full min-h-[58px] px-6 rounded-xl bg-[#C8102E] text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-3 shadow-md hover:bg-[#9E0B22] active:scale-[0.99] transition disabled:opacity-60"
          >
            <FileCheck className="w-6 h-6 shrink-0" />
            <span>
              {isGeneratingPdf
                ? 'Generando PDF con mapa y fotografías...'
                : pdfResult
                  ? 'Regenerar Reporte PDF'
                  : 'Finalizar y Enviar Reporte'}
            </span>
          </button>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-[#C8102E]"
        >
          {errorMsg}
        </div>
      )}

      {/* Delivery Section once PDF is ready */}
      {pdfResult && (
        <section className="bg-white rounded-2xl border-2 border-[#C8102E] p-5 sm:p-6 shadow-md space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                  PDF Profesional Generado
                </h3>
                <p className="text-xs font-mono text-slate-600">{pdfResult.fileName}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => triggerPdfDownload(pdfResult)}
              className="min-h-[48px] px-4 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 font-bold text-sm flex items-center gap-2 hover:bg-slate-200 transition"
            >
              <Download className="w-4 h-4 text-[#C8102E]" />
              <span>Descargar PDF</span>
            </button>
          </div>

          {deliveryStatusMsg && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-900"
            >
              {deliveryStatusMsg}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Primary Option: WhatsApp Group */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
              <div>
                <p className="text-xs font-bold text-emerald-800 uppercase">
                  Opción Principal · WhatsApp
                </p>
                <h4 className="font-display text-base font-extrabold text-slate-900 mt-0.5">
                  Grupo: {config.whatsappGroupName}
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  En móvil comparte el PDF directo. En PC descarga el PDF y abre WhatsApp con el resumen listo.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="flex-1 min-h-[54px] px-4 rounded-xl bg-emerald-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm hover:bg-emerald-700 active:scale-[0.98] transition"
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                  <span>Enviar PDF a {config.whatsappGroupName}</span>
                </button>

                <a
                  href={whatsappWebUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[54px] px-4 rounded-xl bg-white border border-emerald-300 text-emerald-900 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-emerald-50 transition shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir WhatsApp Web</span>
                </a>
              </div>
            </div>

            {/* Email via Gmail API */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div>
                <p className="text-xs font-bold text-[#C8102E] uppercase">
                  Envío por Correo Corporativo
                </p>
                <h4 className="font-display text-base font-extrabold text-slate-900 mt-0.5">
                  {emailSubject}
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Para: <span className="font-mono text-slate-800">{report.salesRepEmail}</span>
                  <br />
                  CC obligatorio: <span className="font-mono text-slate-800">{config.productionCcEmail}</span>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handlePrepareEmailSend}
                  className="flex-1 min-h-[54px] px-4 rounded-xl bg-[#C8102E] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm hover:bg-[#9E0B22] active:scale-[0.98] transition"
                >
                  <Mail className="w-5 h-5 shrink-0" />
                  <span>
                    {hasGmailToken && gmailUser ? 'Enviar por Gmail' : 'Conectar Google y Enviar'}
                  </span>
                </button>

                <a
                  href={mailtoHref}
                  className="min-h-[54px] px-4 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 transition shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>App de Correo</span>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onFinishToHome}
              className="w-full sm:w-auto min-h-[52px] px-6 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 transition"
            >
              Volver al Panel Principal
            </button>
          </div>
        </section>
      )}

      {/* Bottom Sticky Back */}
      {!pdfResult && (
        <div className="fixed sm:static bottom-0 left-0 right-0 z-30 bg-white/95 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none border-t sm:border-t-0 border-slate-200 p-3 sm:p-0 pb-safe">
          <div className="max-w-5xl mx-auto flex justify-start">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[54px] px-5 rounded-xl bg-white border-2 border-slate-300 text-slate-800 font-bold text-sm sm:text-base flex items-center justify-center gap-2 hover:bg-slate-100 transition"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Anterior</span>
            </button>
          </div>
        </div>
      )}

      {/* Mandatory Explicit User Confirmation Modal before Sending Email via Gmail API */}
      {showEmailConfirmModal && pdfResult && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gmail-confirm-title"
        >
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-6 h-6 text-[#C8102E] shrink-0" />
                <h3 id="gmail-confirm-title" className="font-display text-lg font-extrabold text-slate-900">
                  Confirmar envío por Gmail
                </h3>
              </div>
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={() => setShowEmailConfirmModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900"
                aria-label="Cancelar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-700">
              <p>
                <strong>Remitente:</strong> {gmailUser?.email || 'Cuenta Google conectada'}
              </p>
              <p>
                <strong>Para (Vendedor):</strong> {report.salesRepEmail}
              </p>
              <p>
                <strong>CC (Producción):</strong> {config.productionCcEmail}
              </p>
              <p>
                <strong>Asunto:</strong> {emailSubject}
              </p>
              <p>
                <strong>Adjunto:</strong> {pdfResult.fileName}
              </p>
            </div>

            <p className="text-xs text-slate-600">
              ¿Confirmas enviar este correo con el reporte PDF adjunto usando tu cuenta de Gmail?
            </p>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={() => setShowEmailConfirmModal(false)}
                className="flex-1 min-h-[50px] rounded-xl border border-slate-300 text-slate-800 font-bold text-sm hover:bg-slate-50 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={handleConfirmSendGmail}
                className="flex-1 min-h-[50px] rounded-xl bg-[#C8102E] text-white font-extrabold text-sm hover:bg-[#9E0B22] transition disabled:opacity-60"
              >
                {isSendingEmail ? 'Enviando...' : 'Confirmar y Enviar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
