import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_APP_CONFIG, encodeConfigForShareUrl } from '../config/appConfig';
import { AppConfig } from '../types';

interface AdminSettingsModalProps {
  isOpen: boolean;
  config: AppConfig;
  gmailUser: User | null;
  hasGmailToken: boolean;
  onSaveConfig: (next: AppConfig) => void;
  onConnectGmail: () => Promise<void>;
  onDisconnectGmail: () => Promise<void>;
  onClose: () => void;
}

export const AdminSettingsModal: React.FC<AdminSettingsModalProps> = ({
  isOpen,
  config,
  gmailUser,
  hasGmailToken,
  onSaveConfig,
  onConnectGmail,
  onDisconnectGmail,
  onClose,
}) => {
  const [draft, setDraft] = useState<AppConfig>(() => structuredClone(config));
  const [newInstallerName, setNewInstallerName] = useState('');
  const [newRepName, setNewRepName] = useState('');
  const [newRepEmail, setNewRepEmail] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [linkCopiedNotice, setLinkCopiedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setDraft(structuredClone(config));
      setErrorMsg('');
      setSavedNotice(false);
      setLinkCopiedNotice(false);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleAddInstaller = () => {
    const trimmed = newInstallerName.trim();
    if (!trimmed) return;
    setDraft((prev) => ({
      ...prev,
      installers: [
        ...prev.installers,
        { id: `inst-${Date.now()}`, name: trimmed },
      ],
    }));
    setNewInstallerName('');
    setErrorMsg('');
  };

  const handleRemoveInstaller = (id: string) => {
    if (draft.installers.length <= 1) {
      setErrorMsg('Debe permanecer al menos 1 técnico instalador en la lista.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      installers: prev.installers.filter((i) => i.id !== id),
    }));
  };

  const handleAddSalesRep = () => {
    const name = newRepName.trim();
    const email = newRepEmail.trim();
    if (!name || !email || !email.includes('@')) {
      setErrorMsg('Ingresa nombre completo y correo válido para el ejecutivo de ventas.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      salesReps: [
        ...prev.salesReps,
        { id: `rep-${Date.now()}`, name, email },
      ],
    }));
    setNewRepName('');
    setNewRepEmail('');
    setErrorMsg('');
  };

  const handleRemoveSalesRep = (id: string) => {
    if (draft.salesReps.length <= 1) {
      setErrorMsg('Debe permanecer al menos 1 ejecutivo de ventas.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      salesReps: prev.salesReps.filter((r) => r.id !== id),
    }));
  };

  const handleRestoreDefaults = () => {
    setDraft(structuredClone(DEFAULT_APP_CONFIG));
    setErrorMsg('');
  };

  const getNormalizedDraft = (): AppConfig | null => {
    if (!draft.productionCcEmail.trim() || !draft.productionCcEmail.includes('@')) {
      setErrorMsg('El correo obligatorio (CC) de Producción debe ser válido.');
      return null;
    }
    if (!draft.whatsappGroupName.trim()) {
      setErrorMsg('El nombre del grupo de WhatsApp no puede estar vacío.');
      return null;
    }
    return {
      ...draft,
      productionCcEmail: draft.productionCcEmail.trim(),
      whatsappGroupName: draft.whatsappGroupName.trim(),
    };
  };

  const buildTeamSyncUrl = (normalized: AppConfig): string => {
    const encoded = encodeConfigForShareUrl(normalized);
    return `${window.location.origin}${window.location.pathname}?cfg=${encoded}`;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = getNormalizedDraft();
    if (!normalized) return;
    onSaveConfig(normalized);
    setSavedNotice(true);
    window.setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 600);
  };

  const handleCopySyncLink = async () => {
    const normalized = getNormalizedDraft();
    if (!normalized) return;
    onSaveConfig(normalized);
    const syncUrl = buildTeamSyncUrl(normalized);
    try {
      await navigator.clipboard.writeText(syncUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = syncUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setErrorMsg('');
    setLinkCopiedNotice(true);
    window.setTimeout(() => setLinkCopiedNotice(false), 3500);
  };

  const currentSyncWhatsAppHref = (() => {
    try {
      const normalized: AppConfig = {
        ...draft,
        productionCcEmail: draft.productionCcEmail.trim() || DEFAULT_APP_CONFIG.productionCcEmail,
        whatsappGroupName: draft.whatsappGroupName.trim() || DEFAULT_APP_CONFIG.whatsappGroupName,
      };
      const syncUrl = buildTeamSyncUrl(normalized);
      const message = `Actualización de lista (instaladores y vendedores) para Registro de Instalación CV Signs. Abre este enlace en tu teléfono:\n${syncUrl}`;
      return `https://wa.me/?text=${encodeURIComponent(message)}`;
    } catch {
      return 'https://wa.me/';
    }
  })();

  const handleGoogleConnect = async () => {
    setIsConnecting(true);
    setErrorMsg('');
    try {
      await onConnectGmail();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo conectar la cuenta de Google.',
      );
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-settings-title"
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#C8102E] text-white shrink-0">
          <div>
            <h2 id="admin-settings-title" className="font-display text-lg sm:text-xl font-extrabold">
              Administración y Configuración
            </h2>
            <p className="text-xs text-red-100">
              CV Signs · Parámetros operativos y destinatarios
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
            aria-label="Cerrar configuración"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="overflow-y-auto p-5 space-y-6 flex-1">
          {/* Gmail OAuth Account Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#C8102E]" />
                  Cuenta Google para envío por Gmail API
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {gmailUser && hasGmailToken
                    ? `Conectado como ${gmailUser.email}`
                    : 'Conecta una cuenta de Google para enviar los PDF directamente desde la app.'}
                </p>
              </div>
              {gmailUser && hasGmailToken ? (
                <button
                  type="button"
                  onClick={onDisconnectGmail}
                  className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Desconectar</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={handleGoogleConnect}
                  className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-bold flex items-center gap-2 shadow-sm hover:bg-slate-50 transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>{isConnecting ? 'Conectando...' : 'Sign in with Google'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Fixed Production CC + WhatsApp Group */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cfg-prod-cc"
                className="flex items-center gap-1.5 text-sm font-bold text-slate-900 mb-1.5"
              >
                <Mail className="w-4 h-4 text-[#C8102E]" />
                Correo fijo CC (Asistente de Producción)
              </label>
              <input
                id="cfg-prod-cc"
                type="email"
                required
                value={draft.productionCcEmail}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, productionCcEmail: e.target.value }))
                }
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:border-[#C8102E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-wa-group"
                className="flex items-center gap-1.5 text-sm font-bold text-slate-900 mb-1.5"
              >
                <MessageCircle className="w-4 h-4 text-[#C8102E]" />
                Grupo de WhatsApp destino
              </label>
              <input
                id="cfg-wa-group"
                type="text"
                required
                value={draft.whatsappGroupName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, whatsappGroupName: e.target.value }))
                }
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:border-[#C8102E] focus:outline-none"
              />
            </div>
          </div>

          {/* Installers List */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#C8102E]" />
              Técnicos Instaladores ({draft.installers.length})
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Nombre del técnico instalador..."
                value={newInstallerName}
                onChange={(e) => setNewInstallerName(e.target.value)}
                className="flex-1 min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm focus:border-[#C8102E] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddInstaller}
                className="min-h-[48px] px-4 rounded-xl bg-slate-900 text-white font-bold text-sm flex items-center gap-1.5 hover:bg-slate-800 transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {draft.installers.map((inst, idx) => (
                <div key={inst.id} className="flex items-center gap-2 px-3 py-2 bg-white">
                  <span className="text-xs font-mono text-slate-400 w-6">{idx + 1}.</span>
                  <input
                    type="text"
                    value={inst.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        installers: prev.installers.map((item) =>
                          item.id === inst.id ? { ...item, name: val } : item,
                        ),
                      }));
                    }}
                    className="flex-1 min-h-[40px] px-2 text-sm font-semibold text-slate-900 rounded-lg focus:bg-slate-50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveInstaller(inst.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-600 transition"
                    aria-label={`Eliminar ${inst.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Sales Reps List */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#C8102E]" />
              Ejecutivos de Ventas ({draft.salesReps.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                placeholder="Nombre del vendedor..."
                value={newRepName}
                onChange={(e) => setNewRepName(e.target.value)}
                className="sm:col-span-5 min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm focus:border-[#C8102E] focus:outline-none"
              />
              <input
                type="email"
                placeholder="correo@cvisualgt.com"
                value={newRepEmail}
                onChange={(e) => setNewRepEmail(e.target.value)}
                className="sm:col-span-5 min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm focus:border-[#C8102E] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSalesRep}
                className="sm:col-span-2 min-h-[48px] px-3 rounded-xl bg-slate-900 text-white font-bold text-sm flex items-center justify-center gap-1 hover:bg-slate-800 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {draft.salesReps.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2 bg-white"
                >
                  <input
                    type="text"
                    value={rep.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        salesReps: prev.salesReps.map((r) =>
                          r.id === rep.id ? { ...r, name: val } : r,
                        ),
                      }));
                    }}
                    className="flex-1 min-h-[40px] px-2 text-sm font-semibold text-slate-900 rounded-lg focus:bg-slate-50 focus:outline-none"
                  />
                  <input
                    type="email"
                    value={rep.email}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        salesReps: prev.salesReps.map((r) =>
                          r.id === rep.id ? { ...r, email: val } : r,
                        ),
                      }));
                    }}
                    className="flex-1 min-h-[40px] px-2 text-xs font-mono text-slate-700 rounded-lg focus:bg-slate-50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSalesRep(rep.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-600 transition self-end sm:self-center"
                    aria-label={`Eliminar ${rep.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Free Team Sync via Link */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#C8102E]" />
                Actualizar todos los teléfonos con un solo enlace
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Guarda tus cambios y comparte este enlace en el grupo de WhatsApp ({draft.whatsappGroupName || 'Sinergia SCV'}). Quien lo abra actualizará su lista automáticamente.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopySyncLink}
                className="min-h-[48px] px-4 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold flex items-center gap-2 hover:bg-slate-800 transition"
              >
                {linkCopiedNotice ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>
                  {linkCopiedNotice ? 'Enlace copiado al portapapeles' : 'Copiar enlace de actualización'}
                </span>
              </button>
              <a
                href={currentSyncWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  const normalized = getNormalizedDraft();
                  if (normalized) onSaveConfig(normalized);
                }}
                className="min-h-[48px] px-4 rounded-xl bg-[#16A34A] text-white text-xs sm:text-sm font-bold flex items-center gap-2 hover:bg-[#15803D] transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enviar enlace por WhatsApp</span>
              </a>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-[#C8102E]">
              {errorMsg}
            </div>
          )}

          {/* Modal Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="min-h-[48px] px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restaurar valores iniciales</span>
            </button>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-50 transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[48px] px-6 rounded-xl bg-[#C8102E] text-white font-bold text-sm flex items-center gap-2 hover:bg-[#9E0B22] transition shadow-sm"
              >
                {savedNotice ? <Check className="w-4 h-4" /> : null}
                <span>{savedNotice ? 'Guardado' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
