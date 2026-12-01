import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { User } from 'firebase/auth';
import { CheckCircle2, Home, Settings, X } from 'lucide-react';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { CVLogo } from './components/CVLogo';
import { DashboardHome } from './components/DashboardHome';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { Step1GeneralData } from './components/Step1GeneralData';
import { Step2GpsTracking } from './components/Step2GpsTracking';
import { Step3QualityPhotos } from './components/Step3QualityPhotos';
import { Step4ObservationsAndSend } from './components/Step4ObservationsAndSend';
import { StepIndicator } from './components/StepIndicator';
import {
  decodeConfigFromShareParam,
  getReportsStorageKey,
  loadAppConfig,
  saveAppConfig,
} from './config/appConfig';
import {
  getCachedGmailAccessToken,
  initGmailAuth,
  logoutGmailAuth,
  signInWithGoogleForGmail,
} from './services/gmailAuth';
import {
  AppConfig,
  CompletedReportSummary,
  InstallationReport,
  WizardStep,
} from './types';
import { formatGuatemalaDateTime, getGuatemalaDateKey } from './utils/guatemalaTime';
import { generateInstallationPdf } from './utils/pdfGenerator';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function createEmptyReport(): InstallationReport {
  const now = Date.now();
  return {
    id: `rep-${now}-${Math.random().toString(36).slice(2, 6)}`,
    otNumber: '',
    guatemalaDateTime: formatGuatemalaDateTime(now),
    guatemalaDateKey: getGuatemalaDateKey(now),
    installerId: '',
    installerName: '',
    salesRepId: '',
    salesRepName: '',
    salesRepEmail: '',
    physicalOrderPhoto: null,
    route: {
      status: 'idle',
      startTime: null,
      endTime: null,
      origin: null,
      destination: null,
      waypoints: [],
      stops: [],
      distanceKm: 0,
      totalElapsedSeconds: 0,
      totalStoppedSeconds: 0,
      drivingSeconds: 0,
    },
    photosAntes: [],
    photosDurante: [],
    photosDespues: [],
    observations: '',
    finalizedAt: null,
    finalizedTimestamp: null,
    sentViaWhatsApp: false,
    sentViaEmail: false,
  };
}

function loadCompletedReports(): CompletedReportSummary[] {
  try {
    const raw = localStorage.getItem(getReportsStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCompletedReports(reports: CompletedReportSummary[]): void {
  try {
    // Keep last 30 reports to stay comfortably within localStorage quota
    localStorage.setItem(getReportsStorageKey(), JSON.stringify(reports.slice(0, 30)));
  } catch {
    // If photos make localStorage tight, trim older entries
    try {
      localStorage.setItem(getReportsStorageKey(), JSON.stringify(reports.slice(0, 10)));
    } catch {
      // Ignore storage quota overflow gracefully
    }
  }
}

export default function App() {
  const [config, setConfig] = useState<AppConfig>(() => loadAppConfig());
  const [completedReports, setCompletedReports] = useState<CompletedReportSummary[]>(
    () => loadCompletedReports(),
  );

  const [viewMode, setViewMode] = useState<'home' | 'wizard'>('home');
  const [activeDraft, setActiveDraft] = useState<InstallationReport | null>(null);
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<WizardStep>(1);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [configSyncedBanner, setConfigSyncedBanner] = useState(false);

  const [gmailUser, setGmailUser] = useState<User | null>(null);
  const [hasGmailToken, setHasGmailToken] = useState<boolean>(
    () => !!getCachedGmailAccessToken(),
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cfgParam = params.get('cfg');
    if (cfgParam) {
      const imported = decodeConfigFromShareParam(cfgParam);
      if (imported) {
        setConfig(imported);
        saveAppConfig(imported);
        setConfigSyncedBanner(true);
      }
      params.delete('cfg');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  useEffect(() => {
    const unsub = initGmailAuth(
      (user) => {
        setGmailUser(user);
        setHasGmailToken(true);
      },
      (user) => {
        setGmailUser(user);
        setHasGmailToken(false);
      },
    );
    return () => unsub();
  }, []);

  const handleSaveConfig = (next: AppConfig) => {
    setConfig(next);
    saveAppConfig(next);
  };

  const handleConnectGmail = async () => {
    const res = await signInWithGoogleForGmail();
    if (res) {
      setGmailUser(res.user);
      setHasGmailToken(true);
    }
    return res;
  };

  const handleDisconnectGmail = async () => {
    await logoutGmailAuth();
    setGmailUser(null);
    setHasGmailToken(false);
  };

  const handleStartNewReport = () => {
    setActiveDraft(createEmptyReport());
    setCurrentStep(1);
    setMaxReachedStep(1);
    setViewMode('wizard');
  };

  const handleResumeDraft = () => {
    if (!activeDraft) {
      handleStartNewReport();
      return;
    }
    setViewMode('wizard');
  };

  const handlePatchDraft = useCallback((patch: Partial<InstallationReport>) => {
    setActiveDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const goToStep = (step: WizardStep) => {
    setCurrentStep(step);
    setMaxReachedStep((prev) => (step > prev ? step : prev));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinalizeReport = useCallback((finalized: InstallationReport) => {
    const summary: CompletedReportSummary = {
      id: finalized.id,
      otNumber: finalized.otNumber,
      guatemalaDateTime: finalized.guatemalaDateTime,
      guatemalaDateKey: finalized.guatemalaDateKey,
      installerName: finalized.installerName,
      salesRepName: finalized.salesRepName,
      salesRepEmail: finalized.salesRepEmail,
      distanceKm: finalized.route.distanceKm,
      drivingSeconds: finalized.route.drivingSeconds,
      totalStoppedSeconds: finalized.route.totalStoppedSeconds,
      photoCount:
        finalized.photosAntes.length +
        finalized.photosDurante.length +
        finalized.photosDespues.length,
      finalizedTimestamp: finalized.finalizedTimestamp || Date.now(),
      sentViaWhatsApp: finalized.sentViaWhatsApp,
      sentViaEmail: finalized.sentViaEmail,
      reportSnapshot: finalized,
    };

    setCompletedReports((prev) => {
      const filtered = prev.filter((r) => r.id !== summary.id);
      const updated = [summary, ...filtered];
      saveCompletedReports(updated);
      return updated;
    });
  }, []);

  const handleFinishToHome = () => {
    setActiveDraft(null);
    setCurrentStep(1);
    setMaxReachedStep(1);
    setViewMode('home');
  };

  const handleDownloadHistoricalPdf = async (summary: CompletedReportSummary) => {
    const generated = await generateInstallationPdf(summary.reportSnapshot, MAPS_API_KEY);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(generated.blob);
    link.download = generated.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="es"
      region="GT"
      libraries={['marker', 'routes']}
    >
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Top Corporate Bar (3 clean zones, <= 56px height) */}
        <header className="sticky top-0 z-40 h-14 bg-[#C8102E] text-white shadow-sm px-3 sm:px-6 flex items-center justify-between gap-4 pt-safe">
          <button
            type="button"
            onClick={() => setViewMode('home')}
            className="flex items-center gap-2 min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-lg"
            aria-label="Ir al inicio de CV Signs"
          >
            <CVLogo variant="header" />
          </button>

          <div className="hidden md:flex items-center gap-6 text-sm font-semibold text-red-50">
            <button
              type="button"
              onClick={() => setViewMode('home')}
              className={`hover:text-white transition whitespace-nowrap ${
                viewMode === 'home' ? 'underline underline-offset-4 text-white' : ''
              }`}
            >
              Inicio
            </button>
            <button
              type="button"
              onClick={activeDraft ? handleResumeDraft : handleStartNewReport}
              className={`hover:text-white transition whitespace-nowrap ${
                viewMode === 'wizard' ? 'underline underline-offset-4 text-white' : ''
              }`}
            >
              {activeDraft ? 'Registro Activo' : 'Nuevo Registro'}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            {viewMode === 'wizard' && (
              <button
                type="button"
                onClick={() => setViewMode('home')}
                className="md:hidden min-h-[40px] min-w-[40px] rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
                aria-label="Inicio"
              >
                <Home className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="min-h-[40px] px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
              aria-label="Abrir configuración"
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Configuración</span>
            </button>
          </div>
        </header>

        <OfflineIndicator />

        {viewMode === 'wizard' && activeDraft && (
          <StepIndicator
            currentStep={currentStep}
            maxReachedStep={maxReachedStep}
            onSelectStep={(step) => goToStep(step)}
          />
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-7">
          {configSyncedBanner && (
            <div className="mb-5 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-3 text-emerald-900 shadow-sm">
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  Lista de técnicos, vendedores y correos actualizada correctamente desde el enlace compartido.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfigSyncedBanner(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-emerald-100 flex items-center justify-center shrink-0"
                aria-label="Cerrar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {viewMode === 'home' || !activeDraft ? (
            <DashboardHome
              config={config}
              completedReports={completedReports}
              hasActiveDraft={!!activeDraft}
              draftOtNumber={activeDraft?.otNumber || ''}
              onStartNewReport={handleStartNewReport}
              onResumeDraft={handleResumeDraft}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onDownloadHistoricalPdf={handleDownloadHistoricalPdf}
            />
          ) : (
            <>
              {currentStep === 1 && (
                <Step1GeneralData
                  config={config}
                  report={activeDraft}
                  onChange={handlePatchDraft}
                  onNext={() => goToStep(2)}
                />
              )}

              {currentStep === 2 && (
                <Step2GpsTracking
                  report={activeDraft}
                  onChange={handlePatchDraft}
                  onBack={() => goToStep(1)}
                  onNext={() => goToStep(3)}
                />
              )}

              {currentStep === 3 && (
                <Step3QualityPhotos
                  report={activeDraft}
                  onChange={handlePatchDraft}
                  onBack={() => goToStep(2)}
                  onNext={() => goToStep(4)}
                />
              )}

              {currentStep === 4 && (
                <Step4ObservationsAndSend
                  config={config}
                  report={activeDraft}
                  mapsApiKey={MAPS_API_KEY}
                  gmailUser={gmailUser}
                  hasGmailToken={hasGmailToken}
                  onConnectGmail={handleConnectGmail}
                  onChange={handlePatchDraft}
                  onFinalizeReport={handleFinalizeReport}
                  onBack={() => goToStep(3)}
                  onFinishToHome={handleFinishToHome}
                />
              )}
            </>
          )}
        </main>

        <AdminSettingsModal
          isOpen={isSettingsOpen}
          config={config}
          gmailUser={gmailUser}
          hasGmailToken={hasGmailToken}
          onSaveConfig={handleSaveConfig}
          onConnectGmail={async () => {
            await handleConnectGmail();
          }}
          onDisconnectGmail={handleDisconnectGmail}
          onClose={() => setIsSettingsOpen(false)}
        />
      </div>
    </APIProvider>
  );
}
