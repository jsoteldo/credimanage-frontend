import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  CashSession,
  CashTransfer,
  CashTransferModality,
  User,
} from '../../types';
import { api } from '../../services/api';
import { canApproveCashTransfers } from '../../utils/permissions';

const TRANSFER_REASONS = [
  'Cambio de turno',
  'Salida de emergencia',
  'Ausencia imprevista',
  'Reasignación administrativa',
  'Otro',
] as const;

export const formatDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// ============================================================================
// SECCIÓN 6: PANTALLA / MODAL "CAJA ACTUALMENTE EN USO"
// ============================================================================

interface CashOccupiedModalProps {
  session: CashSession;
  currentUser: User;
  onClose: () => void;
  onRequestTransfer: () => void;
  onConfirmReception?: (transfer: CashTransfer) => void;
  onManageTransfer?: (transfer?: CashTransfer | null) => void;
  onOpenTransfersTab?: () => void;
  onRefreshSession?: () => void;
}

export const CashOccupiedModal: React.FC<CashOccupiedModalProps> = ({
  session,
  currentUser,
  onClose,
  onRequestTransfer,
  onConfirmReception,
  onManageTransfer,
  onOpenTransfersTab,
  onRefreshSession,
}) => {
  const isAdmin = currentUser?.role === 'Administrador' || canApproveCashTransfers(currentUser);
  const currentResponsibleName =
    session.currentResponsibleUser?.name ||
    session.openedByUser?.name ||
    'Otro cajero';
  const registerName = session.cashRegister?.name || 'Caja Principal';
  const registerCode = session.cashRegister?.code || '';
  const activeTransfer = session.activeTransfer || null;

  const [loadingRelief, setLoadingRelief] = useState(false);
  const [pendingBoxTransfers, setPendingBoxTransfers] = useState<CashTransfer[] | null>(null);
  const [noPendingNotice, setNoPendingNotice] = useState(false);
  const [showBoxPendingList, setShowBoxPendingList] = useState(false);

  const isReceiverOfActiveTransfer =
    activeTransfer && activeTransfer.toUserId === currentUser?.id;
  const isApproved =
    activeTransfer?.status === 'APPROVED' ||
    session.currentResponsibleUserId === currentUser?.id;
  const canConfirmReceptionNow =
    isReceiverOfActiveTransfer &&
    activeTransfer.status !== 'COMPLETED' &&
    (activeTransfer.status === 'APPROVED' ||
      (activeTransfer.modality === 'NORMAL' &&
        Boolean(activeTransfer.deliveryConfirmedAt)));

  const handleManageRelief = async () => {
    // Si ya existe activeTransfer en PENDING en la sesión y hay onManageTransfer:
    if (activeTransfer && activeTransfer.status === 'PENDING' && onManageTransfer) {
      onManageTransfer(activeTransfer);
      return;
    }

    setLoadingRelief(true);
    setNoPendingNotice(false);
    setShowBoxPendingList(false);
    try {
      let res = await api.getCashTransfers({
        cashRegisterId: session.cashRegisterId,
        cashSessionId: session.id,
        status: 'PENDING',
      });

      let pendingItems = (res?.items || []).filter((t) => t.status === 'PENDING');

      if (pendingItems.length === 0 && session.cashRegisterId) {
        const altRes = await api.getCashTransfers({
          cashRegisterId: session.cashRegisterId,
          status: 'PENDING',
        });
        pendingItems = (altRes?.items || []).filter((t) => t.status === 'PENDING');
      }

      if (pendingItems.length === 1 && onManageTransfer) {
        // Caso 3: Exactamente una solicitud pendiente -> abrir modal de autorización directamente
        onManageTransfer(pendingItems[0]);
      } else if (pendingItems.length > 1) {
        // Caso 4: Múltiples solicitudes pendientes de esta caja -> mostrar lista compacta para seleccionar
        setPendingBoxTransfers(pendingItems);
        setShowBoxPendingList(true);
      } else if (activeTransfer && activeTransfer.status === 'PENDING' && onManageTransfer) {
        onManageTransfer(activeTransfer);
      } else {
        // Caso 5: No hay solicitudes pendientes para esta caja
        setPendingBoxTransfers([]);
        setNoPendingNotice(true);
        if (!onManageTransfer && onOpenTransfersTab) {
          onOpenTransfersTab();
        }
      }
    } catch {
      if (activeTransfer && activeTransfer.status === 'PENDING' && onManageTransfer) {
        onManageTransfer(activeTransfer);
      } else if (!onManageTransfer && onOpenTransfersTab) {
        onOpenTransfersTab();
      } else {
        setNoPendingNotice(true);
      }
    } finally {
      setLoadingRelief(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Caja actualmente en uso
              </h3>
              <p className="text-xs text-amber-800 font-medium">
                Control de responsabilidad operativa de caja
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onRefreshSession && (
              <button
                type="button"
                onClick={onRefreshSession}
                className="text-amber-800 hover:text-amber-950 p-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title="Actualizar estado de caja"
              >
                <Clock className="w-4 h-4" />
                <span className="hidden sm:inline">Actualizar</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {isApproved ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start space-x-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-950 leading-relaxed font-medium">
                <p className="font-bold text-emerald-900">¡Tu solicitud fue aprobada!</p>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Ahora eres el responsable de operar esta caja y puedes continuar directamente con tus ventas.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-800 leading-relaxed font-medium">
                La caja seleccionada se encuentra abierta y asignada a otro usuario. Para continuar operando, debes solicitar una transferencia de caja.
              </p>
            </div>
          )}

          {/* Datos de la caja */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 font-medium">Nombre de la caja:</span>
              <span className="font-bold text-slate-900">
                {registerName} {registerCode ? `(${registerCode})` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 font-medium">Cajero responsable actual:</span>
              <span className="font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-200">
                {currentResponsibleName}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 font-medium">Fecha y hora de apertura:</span>
              <span className="font-semibold text-slate-800">
                {formatDateTime(session.openedAt)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 font-medium">Estado de la caja:</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                Abierta
              </span>
            </div>
          </div>

          {/* Si existe una solicitud activa sobre la sesión */}
          {activeTransfer && (
            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                  Solicitud activa #{activeTransfer.requestNumber}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    activeTransfer.status === 'APPROVED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {activeTransfer.status === 'APPROVED' ? 'Aprobada' : 'Pendiente'}
                </span>
              </div>
              <p className="text-xs text-indigo-900">
                Modalidad:{' '}
                <strong>
                  {activeTransfer.modality === 'EXCEPTIONAL' ? 'Excepcional' : 'Normal'}
                </strong>{' '}
                • Receptor:{' '}
                <strong>{activeTransfer.toUser?.name || 'Cajero receptor'}</strong>
              </p>
              {canConfirmReceptionNow && onConfirmReception && (
                <button
                  type="button"
                  onClick={() => onConfirmReception(activeTransfer)}
                  className="w-full mt-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm flex items-center justify-center space-x-2 shadow-sm transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar recepción de caja ahora</span>
                </button>
              )}
            </div>
          )}

          {/* Opciones administrativas si el usuario tiene permiso */}
          {isAdmin && (
            <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0" />
                <span className="text-xs text-slate-700 font-medium">
                  Como <strong>Administrador</strong>, puedes gestionar el relevo o autorizar solicitudes pendientes.
                </span>
              </div>
              <button
                type="button"
                onClick={handleManageRelief}
                disabled={loadingRelief}
                className="ml-3 shrink-0 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 flex items-center space-x-1.5 shadow-sm"
                aria-label="Gestionar relevo de caja"
              >
                {loadingRelief ? (
                  <>
                    <Clock className="w-3.5 h-3.5 animate-spin" />
                    <span>Consultando...</span>
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>
                      {activeTransfer?.status === 'PENDING' ? 'Autorizar relevo' : 'Gestionar relevo'}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Caso 4: Múltiples solicitudes de esta caja */}
          {showBoxPendingList && pendingBoxTransfers && pendingBoxTransfers.length > 1 && (
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Users className="w-4 h-4 text-indigo-700" />
                  <span className="text-xs font-bold text-indigo-900 uppercase">
                    Solicitudes de relevo de esta caja ({pendingBoxTransfers.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBoxPendingList(false)}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                >
                  Cerrar lista
                </button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {pendingBoxTransfers.map((tr) => (
                  <div
                    key={tr.id}
                    className="bg-white p-3 rounded-xl border border-indigo-100 flex items-center justify-between shadow-2xs hover:border-indigo-300 transition-colors"
                  >
                    <div className="text-xs space-y-0.5">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono font-bold text-indigo-900">#{tr.requestNumber}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                          {tr.modality === 'EXCEPTIONAL' ? 'Excepcional' : 'Normal'}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Solicitante: <strong className="text-slate-800">{tr.toUser?.name || tr.toUserId}</strong>
                      </p>
                      {tr.reason && <p className="text-[11px] text-slate-500 italic truncate max-w-xs">{tr.reason}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onManageTransfer?.(tr)}
                      className="ml-3 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0 shadow-2xs"
                    >
                      Revisar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Caso 5: No hay solicitudes pendientes para esta caja */}
          {noPendingNotice && (
            <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 space-y-2.5 text-xs text-slate-700 animate-fade-in">
              <div className="flex items-center space-x-2 text-slate-800 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>No hay solicitudes de relevo pendientes para esta caja.</span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Actualmente ningún usuario ha registrado una solicitud pendiente de transferencia para operar esta caja ({registerName}).
              </p>
              <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setNoPendingNotice(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 cursor-pointer rounded-lg hover:bg-slate-200 transition-colors"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={onRequestTransfer}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shadow-2xs"
                >
                  Iniciar solicitud de relevo
                </button>
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end space-x-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 text-sm transition-colors cursor-pointer"
            >
              Cerrar
            </button>
            {isApproved ? (
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center space-x-2 shadow-md shadow-emerald-600/20 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Comenzar a operar caja</span>
              </button>
            ) : !activeTransfer ? (
              <button
                type="button"
                onClick={onRequestTransfer}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center space-x-2 shadow-md shadow-indigo-600/20 transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>Solicitar transferencia de caja</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SECCIÓN 7: PANTALLA / MODAL "SOLICITAR TRANSFERENCIA DE CAJA"
// ============================================================================

interface RequestCashTransferModalProps {
  session: CashSession;
  currentUser: User;
  onClose: () => void;
  onCreated: (transfer: CashTransfer) => void;
}

export const RequestCashTransferModal: React.FC<RequestCashTransferModalProps> = ({
  session,
  currentUser,
  onClose,
  onCreated,
}) => {
  const activeResponsibleId =
    session.currentResponsibleUserId || session.openedByUserId;
  const isCurrentResponsible = currentUser?.id === activeResponsibleId;

  const [modality, setModality] = useState<CashTransferModality>(
    isCurrentResponsible ? 'NORMAL' : 'EXCEPTIONAL',
  );
  const [reason, setReason] = useState<string>('Cambio de turno');
  const [observations, setObservations] = useState<string>('');
  const [availableCashiers, setAvailableCashiers] = useState<
    { id: string; name: string; email: string; role: string }[]
  >([]);
  const [selectedToUserId, setSelectedToUserId] = useState<string>(
    isCurrentResponsible ? '' : currentUser.id,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdTransfer, setCreatedTransfer] = useState<CashTransfer | null>(null);

  useEffect(() => {
    if (isCurrentResponsible || currentUser?.role === 'Administrador') {
      api
        .getAvailableCashiers(session.storeId)
        .then((users) => {
          const filtered = (users || []).filter((u) => u.id !== activeResponsibleId);
          setAvailableCashiers(filtered);
          if (isCurrentResponsible && filtered.length > 0 && !selectedToUserId) {
            setSelectedToUserId(filtered[0].id);
          }
        })
        .catch(() => {});
    }
  }, [session.storeId, activeResponsibleId, isCurrentResponsible, currentUser?.role]);

  const isObservationsMandatory =
    modality === 'EXCEPTIONAL' || reason === 'Otro';

  const currentResponsibleName =
    session.currentResponsibleUser?.name ||
    session.openedByUser?.name ||
    'Cajero actual';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const targetUserId = isCurrentResponsible ? selectedToUserId : currentUser.id;
    if (!targetUserId) {
      setError('Debes seleccionar el cajero receptor.');
      return;
    }
    if (targetUserId === activeResponsibleId) {
      setError(
        'No se permite transferir una caja al mismo usuario que ya tiene el turno activo.',
      );
      return;
    }
    if (isObservationsMandatory && !observations.trim()) {
      setError(
        'Las observaciones son obligatorias para transferencias excepcionales y cuando el motivo es "Otro".',
      );
      return;
    }

    setLoading(true);
    try {
      const created = await api.createCashTransfer({
        cashSessionId: session.id,
        cashRegisterId: session.cashRegisterId,
        toUserId: targetUserId,
        modality,
        reason,
        observations: observations.trim() || undefined,
        confirmDeliveryNow: isCurrentResponsible && modality === 'NORMAL',
      });
      try {
        window.dispatchEvent(new CustomEvent('cash-session-updated'));
      } catch {}
      setCreatedTransfer(created);
    } catch (err: any) {
      setError(err.message || 'No se pudo registrar la solicitud de transferencia.');
    } finally {
      setLoading(false);
    }
  };

  if (createdTransfer) {
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">
            Solicitud registrada
          </h3>
          <p className="text-sm text-slate-700 font-medium">
            Tu solicitud de transferencia de caja ha sido registrada correctamente.
          </p>
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-left text-xs space-y-1.5 text-slate-600">
            <div className="flex justify-between">
              <span>N° de solicitud:</span>
              <strong className="text-slate-900">{createdTransfer.requestNumber}</strong>
            </div>
            <div className="flex justify-between">
              <span>Modalidad:</span>
              <strong className="text-slate-900">
                {createdTransfer.modality === 'EXCEPTIONAL' ? 'Excepcional' : 'Normal'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Estado:</span>
              <strong className="text-amber-700">Pendiente</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCreated(createdTransfer)}
            className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition-colors"
          >
            Continuar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <ArrowRightLeft className="w-5 h-5 text-indigo-400" />
            <h3 className="text-lg font-bold">Solicitar transferencia de caja</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Caja (solo lectura) */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Caja
              </label>
              <input
                type="text"
                readOnly
                value={`${session.cashRegister?.name || 'Caja'} ${
                  session.cashRegister?.code ? `(${session.cashRegister.code})` : ''
                }`}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-700 text-sm font-semibold cursor-not-allowed"
              />
            </div>

            {/* Cajero actual (solo lectura) */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Cajero actual
              </label>
              <input
                type="text"
                readOnly
                value={currentResponsibleName}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-700 text-sm font-semibold cursor-not-allowed"
              />
            </div>
          </div>

          {/* Cajero receptor */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Cajero receptor
            </label>
            {isCurrentResponsible ? (
              <select
                value={selectedToUserId}
                onChange={(e) => setSelectedToUserId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="">Selecciona al cajero que recibirá la caja...</option>
                {availableCashiers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                readOnly
                value={`${currentUser.name} (Usuario autenticado)`}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-700 text-sm font-semibold cursor-not-allowed"
              />
            )}
          </div>

          {/* Tipo de transferencia */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
              Tipo de transferencia
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setModality('NORMAL')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  modality === 'NORMAL'
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-bold text-slate-900">Normal</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Ambos cajeros están presentes y confirman entrega/recepción.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setModality('EXCEPTIONAL')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  modality === 'EXCEPTIONAL'
                    ? 'border-amber-600 bg-amber-50/70 ring-2 ring-amber-500/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-bold text-slate-900">Excepcional</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  El cajero anterior no está disponible. Requiere autorización de Admin.
                </div>
              </button>
            </div>
          </div>

          {/* Motivo */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Motivo
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              {TRANSFER_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Observaciones */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Observaciones{' '}
              {isObservationsMandatory && (
                <span className="text-rose-600 font-bold">* (Obligatorio)</span>
              )}
            </label>
            <textarea
              rows={3}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder={
                isObservationsMandatory
                  ? 'Describe obligatoriamente el detalle o motivo de la transferencia...'
                  : 'Observaciones adicionales (opcional)...'
              }
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 disabled:opacity-50"
            >
              {loading ? 'Enviando...' : 'Enviar solicitud'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// MODAL DE CONFIRMACIÓN DE ENTREGA POR CAJERO SALIENTE (RN10 - NORMAL)
// ============================================================================

interface ConfirmDeliveryModalProps {
  transfer: CashTransfer;
  currentUser: User;
  onClose: () => void;
  onConfirmed: (updated: CashTransfer) => void;
}

export const ConfirmDeliveryModal: React.FC<ConfirmDeliveryModalProps> = ({
  transfer,
  currentUser,
  onClose,
  onConfirmed,
}) => {
  const isOutgoingCashierLoggedIn = currentUser?.id === transfer.fromUserId;
  const [cashierPassword, setCashierPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isOutgoingCashierLoggedIn && !cashierPassword) {
      setError(
        'Ingresa la contraseña del cajero saliente para autenticar la entrega de caja.',
      );
      return;
    }

    setLoading(true);
    try {
      const updated = await api.confirmCashTransferDelivery(transfer.id, {
        notes: notes.trim() || undefined,
        cashierPassword: !isOutgoingCashierLoggedIn ? cashierPassword : undefined,
      });
      onConfirmed(updated);
    } catch (err: any) {
      setError(err.message || 'No se pudo confirmar la entrega.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 bg-indigo-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <UserCheck className="w-5 h-5 text-indigo-300" />
            <h3 className="text-base font-bold">
              Confirmar entrega de caja ({transfer.requestNumber})
            </h3>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Cajero que entrega:</span>
              <strong className="text-slate-900">
                {transfer.fromUser?.name || transfer.fromUserId}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Cajero que recibe:</span>
              <strong className="text-indigo-700">
                {transfer.toUser?.name || transfer.toUserId}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Motivo:</span>
              <strong className="text-slate-800">{transfer.reason}</strong>
            </div>
          </div>

          {!isOutgoingCashierLoggedIn && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Contraseña de {transfer.fromUser?.name || 'Cajero saliente'} *
              </label>
              <input
                type="password"
                required
                value={cashierPassword}
                onChange={(e) => setCashierPassword(e.target.value)}
                placeholder="Autenticar entrega del cajero saliente..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Notas de entrega (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Se entrega fondo y comprobantes en orden..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
            >
              {loading ? 'Confirmando...' : 'Confirmar entrega'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// SECCIÓN 9: PANTALLA / MODAL "AUTORIZAR TRANSFERENCIA DE CAJA" (ADMIN)
// ============================================================================

interface AuthorizeCashTransferModalProps {
  transfer: CashTransfer;
  onClose: () => void;
  onUpdated: (updated: CashTransfer) => void;
}

export const AuthorizeCashTransferModal: React.FC<AuthorizeCashTransferModalProps> = ({
  transfer,
  onClose,
  onUpdated,
}) => {
  const [detail, setDetail] = useState<CashTransfer>(transfer);
  const [countedCashInput, setCountedCashInput] = useState<string>(
    transfer.countedCashAmount !== null && transfer.countedCashAmount !== undefined
      ? String(transfer.countedCashAmount)
      : '',
  );
  const [arqueoObservations, setArqueoObservations] = useState<string>(
    transfer.arqueoObservations || '',
  );
  const [skipArqueo, setSkipArqueo] = useState<boolean>(Boolean(transfer.withoutArqueo));
  const [noArqueoReason, setNoArqueoReason] = useState<string>(
    transfer.noArqueoReason || '',
  );
  const [showRejectPrompt, setShowRejectPrompt] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getCashTransferById(transfer.id)
      .then((res) => {
        setDetail(res);
        if (
          res.countedCashAmount !== null &&
          res.countedCashAmount !== undefined &&
          countedCashInput === ''
        ) {
          setCountedCashInput(String(res.countedCashAmount));
        }
      })
      .catch(() => {});
  }, [transfer.id]);

  const expectedCash =
    detail.liveExpectedCashAmount !== undefined
      ? Number(detail.liveExpectedCashAmount)
      : Number(detail.expectedCashAmount || 0);

  const hasEnteredCountedCash = countedCashInput.trim() !== '' && !isNaN(Number(countedCashInput));
  const countedCashNum = hasEnteredCountedCash
    ? Math.round(Number(countedCashInput) * 100) / 100
    : 0;
  const difference = hasEnteredCountedCash
    ? Math.round((countedCashNum - expectedCash) * 100) / 100
    : 0;

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (skipArqueo) {
      if (detail.modality !== 'EXCEPTIONAL') {
        setError(
          'La recepción sin arqueo solo está permitida en transferencias excepcionales.',
        );
        return;
      }
      if (!noArqueoReason.trim()) {
        setError(
          'Debes indicar obligatoriamente el motivo para autorizar la recepción sin arqueo.',
        );
        return;
      }
    } else {
      if (!hasEnteredCountedCash || countedCashNum < 0) {
        setError('Debes ingresar un saldo contado válido para el arqueo de recepción.');
        return;
      }
      if (difference !== 0 && !arqueoObservations.trim()) {
        setError(
          'Existe una diferencia en el arqueo. Debes registrar obligatoriamente una observación del arqueo (RN16).',
        );
        return;
      }
    }

    setLoading(true);
    try {
      const updated = await api.approveCashTransfer(detail.id, {
        countedCashAmount: skipArqueo ? undefined : countedCashNum,
        arqueoObservations: arqueoObservations.trim() || undefined,
        skipArqueo,
        noArqueoReason: skipArqueo ? noArqueoReason.trim() : undefined,
      });
      try {
        window.dispatchEvent(new CustomEvent('cash-session-updated'));
      } catch {}
      onUpdated(updated);
    } catch (err: any) {
      setError(err.message || 'No se pudo autorizar la transferencia.');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    setError(null);
    setLoading(true);
    try {
      const updated = await api.rejectCashTransfer(detail.id, {
        rejectionReason: rejectionReason.trim() || undefined,
      });
      try {
        window.dispatchEvent(new CustomEvent('cash-session-updated'));
      } catch {}
      onUpdated(updated);
    } catch (err: any) {
      setError(err.message || 'No se pudo rechazar la solicitud.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-lg font-bold">Autorizar transferencia de caja</h3>
              <p className="text-xs text-slate-400">
                Solicitud #{detail.requestNumber} • Revisión administrativa y control de arqueo
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Información de la solicitud */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              Información de la solicitud
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block">Caja:</span>
                <strong className="text-slate-900 text-sm">
                  {detail.cashRegister?.name || 'Caja'}{' '}
                  {detail.cashRegister?.code ? `(${detail.cashRegister.code})` : ''}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Tipo de transferencia:</span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold mt-0.5 ${
                    detail.modality === 'EXCEPTIONAL'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  {detail.modality === 'EXCEPTIONAL' ? 'Excepcional' : 'Normal'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Cajero anterior:</span>
                <strong className="text-slate-900">
                  {detail.fromUser?.name || detail.fromUserId}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Cajero receptor:</span>
                <strong className="text-indigo-700">
                  {detail.toUser?.name || detail.toUserId}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Apertura de la sesión:</span>
                <strong className="text-slate-800">
                  {formatDateTime(detail.cashSession?.openedAt)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Fecha y hora de solicitud:</span>
                <strong className="text-slate-800">
                  {formatDateTime(detail.requestedAt)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Motivo:</span>
                <strong className="text-slate-900">{detail.reason}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Observaciones registradas:</span>
                <span className="text-slate-800 font-medium">
                  {detail.observations || 'Sin observaciones adicionales'}
                </span>
              </div>
            </div>
          </div>

          {/* Opción: Recepción sin arqueo (solo en transferencias excepcionales - RN17) */}
          {detail.modality === 'EXCEPTIONAL' && (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipArqueo}
                  onChange={(e) => setSkipArqueo(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <div>
                  <span className="text-sm font-bold text-amber-900 block">
                    Autorizar recepción sin arqueo (Excepcional - RN17)
                  </span>
                  <span className="text-xs text-amber-800">
                    Si no es posible realizar el conteo en este momento, marca la transferencia como &quot;Recepción sin arqueo&quot; y deja una incidencia pendiente de revisión.
                  </span>
                </div>
              </label>

              {skipArqueo && (
                <div>
                  <label className="block text-xs font-bold text-amber-900 uppercase mb-1">
                    Motivo obligatorio de recepción sin arqueo *
                  </label>
                  <textarea
                    rows={2}
                    value={noArqueoReason}
                    onChange={(e) => setNoArqueoReason(e.target.value)}
                    placeholder="Indica por qué se autoriza la recepción sin arqueo físico inmediato..."
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>
          )}

          {/* Sección: Arqueo de recepción (con soporte de arqueo ciego) */}
          {!skipArqueo && (
            <div className="space-y-4 border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                  <DollarSign className="w-4 h-4 text-indigo-600" />
                  <span>Arqueo de recepción</span>
                </h4>
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                  Arqueo ciego: ingresa primero el efectivo contado
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 1. Saldo contado */}
                <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-200">
                  <label className="block text-xs font-bold text-indigo-900 uppercase mb-1">
                    Saldo contado (S/) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={countedCashInput}
                    onChange={(e) => setCountedCashInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-1.5 rounded-lg border border-indigo-300 bg-white text-base font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* 2. Saldo esperado según sistema (se muestra tras ingresar el saldo contado) */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Saldo esperado (Sistema)
                  </span>
                  {hasEnteredCountedCash ? (
                    <div className="text-lg font-extrabold text-slate-900">
                      S/ {expectedCash.toFixed(2)}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 italic mt-2">
                      Se mostrará al ingresar el saldo contado
                    </div>
                  )}
                </div>

                {/* 3. Diferencia calculada */}
                <div
                  className={`p-3 rounded-xl border ${
                    !hasEnteredCountedCash
                      ? 'bg-slate-50 border-slate-200'
                      : difference === 0
                        ? 'bg-emerald-50 border-emerald-200'
                        : difference > 0
                          ? 'bg-blue-50 border-blue-200'
                          : 'bg-rose-50 border-rose-200'
                  }`}
                >
                  <span className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Diferencia
                  </span>
                  {hasEnteredCountedCash ? (
                    <div>
                      <div
                        className={`text-lg font-extrabold ${
                          difference === 0
                            ? 'text-emerald-700'
                            : difference > 0
                              ? 'text-blue-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {difference > 0 ? '+' : ''}S/ {difference.toFixed(2)}
                      </div>
                      <span
                        className={`inline-block text-[11px] font-bold uppercase ${
                          difference === 0
                            ? 'text-emerald-700'
                            : difference > 0
                              ? 'text-blue-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {difference === 0
                          ? 'Sin diferencias'
                          : difference > 0
                            ? 'Sobrante'
                            : 'Faltante'}
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 italic mt-2">
                      Pendiente de conteo
                    </div>
                  )}
                </div>
              </div>

              {hasEnteredCountedCash && difference !== 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start space-x-2.5 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Atención (RN16 / RN29):</strong> Se detectó una diferencia de{' '}
                    <strong>S/ {difference.toFixed(2)}</strong>. Esta diferencia quedará registrada como control de arqueo del turno saliente y no se atribuirá al nuevo cajero. Es obligatorio registrar una observación.
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Observación del arqueo{' '}
                  {hasEnteredCountedCash && difference !== 0 && (
                    <span className="text-rose-600">* (Obligatorio por diferencia)</span>
                  )}
                </label>
                <textarea
                  rows={2}
                  value={arqueoObservations}
                  onChange={(e) => setArqueoObservations(e.target.value)}
                  placeholder="Observaciones del conteo o justificación de la diferencia..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Formulario de rechazo si se activa */}
          {showRejectPrompt && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
              <label className="block text-xs font-bold text-rose-900 uppercase">
                Motivo del rechazo de la solicitud *
              </label>
              <textarea
                rows={2}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Indica por qué se rechaza esta transferencia..."
                className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white text-sm outline-none"
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowRejectPrompt(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                >
                  Volver
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleReject}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  {loading ? 'Rechazando...' : 'Confirmar rechazo'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => setShowRejectPrompt(true)}
            disabled={loading || showRejectPrompt}
            className="px-4 py-2.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-sm flex items-center space-x-1.5 transition-colors disabled:opacity-50"
          >
            <XCircle className="w-4 h-4" />
            <span>Rechazar solicitud</span>
          </button>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-white text-sm"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApprove}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center space-x-2 shadow-md shadow-emerald-600/20 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? 'Autorizando...' : 'Autorizar transferencia'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SECCIÓN 10: PANTALLA / MODAL "CONFIRMAR RECEPCIÓN DE CAJA" (CAJERO RECEPTOR)
// ============================================================================

interface ConfirmCashReceptionModalProps {
  transfer: CashTransfer;
  currentUser: User;
  onClose: () => void;
  onCompleted: (result: CashTransfer & { session?: CashSession; message?: string }) => void;
}

export const ConfirmCashReceptionModal: React.FC<ConfirmCashReceptionModalProps> = ({
  transfer,
  onClose,
  onCompleted,
}) => {
  const [detail, setDetail] = useState<CashTransfer>(transfer);
  const isCompleted =
    detail.status === 'COMPLETED' ||
    (detail.status as string) === 'APPROVED_AND_RECEIVED' ||
    (detail.status as string) === 'TRANSFERRED';

  const hasPreApprovedArqueo =
    detail.status === 'APPROVED' &&
    (detail.withoutArqueo ||
      (detail.countedCashAmount !== null && detail.countedCashAmount !== undefined));

  const [countedCashInput, setCountedCashInput] = useState<string>(
    detail.countedCashAmount !== null && detail.countedCashAmount !== undefined
      ? String(detail.countedCashAmount)
      : '',
  );
  const [arqueoObservations, setArqueoObservations] = useState<string>(
    detail.arqueoObservations || '',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<
    (CashTransfer & { session?: CashSession; message?: string }) | null
  >(null);

  useEffect(() => {
    api
      .getCashTransferById(transfer.id)
      .then((res) => {
        setDetail(res);
        if (
          res.countedCashAmount !== null &&
          res.countedCashAmount !== undefined &&
          countedCashInput === ''
        ) {
          setCountedCashInput(String(res.countedCashAmount));
        }
        if (res.arqueoObservations && !arqueoObservations) {
          setArqueoObservations(res.arqueoObservations);
        }
      })
      .catch(() => {});
  }, [transfer.id]);

  const expectedCash =
    detail.liveExpectedCashAmount !== undefined
      ? Number(detail.liveExpectedCashAmount)
      : Number(detail.expectedCashAmount || 0);

  const hasCounted = countedCashInput.trim() !== '' && !isNaN(Number(countedCashInput));
  const countedCashNum = hasCounted
    ? Math.round(Number(countedCashInput) * 100) / 100
    : 0;
  const difference = hasCounted
    ? Math.round((countedCashNum - expectedCash) * 100) / 100
    : 0;

  const handleConfirmReception = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCompleted) return;
    setError(null);

    if (!detail.withoutArqueo && !hasCounted) {
      setError('Debes ingresar el saldo contado en el arqueo de recepción.');
      return;
    }

    if (!detail.withoutArqueo && difference !== 0 && !arqueoObservations.trim()) {
      setError(
        'Existe una diferencia de efectivo en el arqueo. Debes registrar una observación obligatoria (RN16).',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await api.confirmCashTransferReception(detail.id, {
        countedCashAmount: detail.withoutArqueo ? undefined : countedCashNum,
        arqueoObservations: arqueoObservations.trim() || undefined,
      });
      setCompletedResult(res);
      setDetail((prev) => ({ ...prev, status: 'COMPLETED' }));
      try {
        window.dispatchEvent(new CustomEvent('cash-session-updated'));
      } catch {}
    } catch (err: any) {
      const errMsg = err.message || 'No se pudo confirmar la recepción de caja.';
      if (
        errMsg.includes('RN30') ||
        errMsg.includes('completada anteriormente') ||
        errMsg.includes('ya fue completada')
      ) {
        setDetail((prev) => ({
          ...prev,
          status: 'COMPLETED',
        }));
        setError(null);
      } else {
        setError(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  if (completedResult) {
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">
            Recepción de caja confirmada
          </h3>
          <p className="text-sm text-slate-700 font-medium leading-relaxed">
            Transferencia completada correctamente. Ahora eres el responsable de la caja y puedes continuar registrando ventas.
          </p>
          <button
            type="button"
            onClick={() => {
              try {
                window.dispatchEvent(new CustomEvent('cash-session-updated'));
              } catch {}
              onCompleted(completedResult);
            }}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/20 transition-colors cursor-pointer"
          >
            Comenzar a operar caja
          </button>
        </div>
      </div>
    );
  }

  const content = (
    <div className="p-6 overflow-y-auto space-y-4 flex-1">
      {isCompleted && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start space-x-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-950 leading-relaxed font-medium">
            <p className="font-bold text-emerald-900 text-sm">Transferencia completada</p>
            <p className="mt-0.5 text-emerald-800">
              Esta transferencia ya fue completada. La caja se encuentra asignada al nuevo responsable.
            </p>
            {detail.completedAt && (
              <p className="mt-1 text-[11px] text-emerald-700">
                Completada el: {formatDateTime(detail.completedAt)}
              </p>
            )}
          </div>
        </div>
      )}

      {!isCompleted && error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-start space-x-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Resumen de responsabilidad */}
      <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Caja:</span>
          <strong className="text-slate-900">
            {detail.cashRegister?.name || 'Caja'}{' '}
            {detail.cashRegister?.code ? `(${detail.cashRegister.code})` : ''}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Responsable anterior:</span>
          <strong className="text-slate-800">
            {detail.fromUser?.name || detail.fromUserId}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Nuevo responsable:</span>
          <strong className="text-indigo-700">
            {detail.toUser?.name || detail.toUserId}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Modalidad de transferencia:</span>
          <strong className="text-slate-900">
            {detail.modality === 'EXCEPTIONAL' ? 'Excepcional' : 'Normal'}
          </strong>
        </div>
        {detail.authorizedByUser && (
          <div className="flex justify-between">
            <span className="text-slate-500">Autorización administrativa:</span>
            <strong className="text-emerald-700">
              Autorizado por {detail.authorizedByUser.name}
            </strong>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-slate-500">Observaciones de solicitud:</span>
          <span className="text-slate-700 font-medium">
            {detail.observations || '—'}
          </span>
        </div>
      </div>

      {/* Arqueo de recepción */}
      {detail.withoutArqueo ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="font-bold flex items-center space-x-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <span>Recepción autorizada SIN ARQUEO (Incidencia pendiente)</span>
          </div>
          <p>Motivo: {detail.noArqueoReason || 'No especificado'}</p>
          <p className="text-[11px] text-amber-800">
            Saldo esperado referencial en sistema: S/ {expectedCash.toFixed(2)}
          </p>
        </div>
      ) : isCompleted ? (
        <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-700">
              Arqueo de recepción (Histórico)
            </span>
            <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              Completado
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
              <span className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Saldo recibido
              </span>
              <div className="text-sm font-extrabold text-slate-900 mt-1">
                {detail.countedCashAmount !== null && detail.countedCashAmount !== undefined
                  ? `S/ ${Number(detail.countedCashAmount).toFixed(2)}`
                  : hasCounted
                    ? `S/ ${countedCashNum.toFixed(2)}`
                    : '—'}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
              <span className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Saldo esperado
              </span>
              <div className="text-sm font-extrabold text-slate-900 mt-1">
                S/ {expectedCash.toFixed(2)}
              </div>
            </div>

            <div
              className={`p-2.5 rounded-xl border bg-white ${
                (detail.differenceAmount !== null && detail.differenceAmount !== undefined
                  ? Number(detail.differenceAmount)
                  : difference) === 0
                  ? 'border-emerald-200 text-emerald-700'
                  : (detail.differenceAmount !== null && detail.differenceAmount !== undefined
                      ? Number(detail.differenceAmount)
                      : difference) > 0
                    ? 'border-blue-200 text-blue-700'
                    : 'border-rose-200 text-rose-700'
              }`}
            >
              <span className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Diferencia
              </span>
              <div className="text-sm font-extrabold">
                {(() => {
                  const diff =
                    detail.differenceAmount !== null && detail.differenceAmount !== undefined
                      ? Number(detail.differenceAmount)
                      : difference;
                  return `${diff > 0 ? '+' : ''}S/ ${diff.toFixed(2)}`;
                })()}
              </div>
            </div>
          </div>

          {detail.arqueoObservations && (
            <div className="pt-2 border-t border-slate-200 text-xs">
              <span className="text-slate-500 font-medium">Observaciones de recepción:</span>
              <p className="text-slate-800 font-medium mt-0.5">
                {detail.arqueoObservations}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-700">
              Arqueo de recepción
            </span>
            {!hasPreApprovedArqueo && (
              <span className="text-[11px] text-slate-500">
                Ingresa el saldo contado para verificar diferencias
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200">
              <label className="block text-[11px] font-bold text-indigo-900 uppercase mb-1">
                Saldo de recepción (S/)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                readOnly={hasPreApprovedArqueo}
                value={countedCashInput}
                onChange={(e) => setCountedCashInput(e.target.value)}
                placeholder="0.00"
                className={`w-full px-2.5 py-1.5 rounded-lg border border-indigo-300 text-sm font-bold text-slate-900 outline-none ${
                  hasPreApprovedArqueo ? 'bg-slate-100 cursor-not-allowed' : 'bg-white'
                }`}
              />
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Saldo esperado
              </span>
              {hasCounted ? (
                <div className="text-sm font-extrabold text-slate-900 mt-1">
                  S/ {expectedCash.toFixed(2)}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 italic mt-1">
                  Ingresa conteo
                </div>
              )}
            </div>

            <div
              className={`p-2.5 rounded-xl border ${
                !hasCounted
                  ? 'bg-slate-50 border-slate-200'
                  : difference === 0
                    ? 'bg-emerald-50 border-emerald-200'
                    : difference > 0
                      ? 'bg-blue-50 border-blue-200'
                      : 'bg-rose-50 border-rose-200'
              }`}
            >
              <span className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Diferencia
              </span>
              {hasCounted ? (
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {difference > 0 ? '+' : ''}S/ {difference.toFixed(2)}
                  </div>
                  <span className="text-[10px] font-bold uppercase">
                    {difference === 0
                      ? 'Sin diferencias'
                      : difference > 0
                        ? 'Sobrante'
                        : 'Faltante'}
                  </span>
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 italic mt-1">—</div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Observaciones de recepción{' '}
              {hasCounted && difference !== 0 && (
                <span className="text-rose-600">* (Obligatorio)</span>
              )}
            </label>
            <textarea
              rows={2}
              value={arqueoObservations}
              onChange={(e) => setArqueoObservations(e.target.value)}
              placeholder="Observaciones sobre el efectivo recibido..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      )}

      {isCompleted ? (
        <div className="flex items-center justify-end pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              try {
                window.dispatchEvent(new CustomEvent('cash-session-updated'));
              } catch {}
              onCompleted(detail as any);
              onClose();
            }}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm flex items-center space-x-2 shadow-sm transition-colors cursor-pointer"
          >
            <span>Cerrar</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center space-x-2 shadow-md shadow-emerald-600/20 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{loading ? 'Confirmando...' : 'Confirmar recepción'}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-indigo-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-lg font-bold">
                {isCompleted ? 'Transferencia completada' : 'Confirmar recepción de caja'}
              </h3>
              <p className="text-xs text-indigo-200">
                Solicitud #{detail.requestNumber} {isCompleted ? '• Modo solo consulta' : ''}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-indigo-200 hover:text-white cursor-pointer" aria-label="Cerrar modal">
            <X className="w-5 h-5" />
          </button>
        </div>

        {isCompleted ? (
          <div>{content}</div>
        ) : (
          <form onSubmit={handleConfirmReception}>{content}</form>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// SECCIÓN 16: MODAL DE DETALLE Y AUDITORÍA DE TRANSFERENCIA (+ RESOLUCIÓN INCIDENCIA)
// ============================================================================

interface CashTransferDetailModalProps {
  transfer: CashTransfer;
  currentUser: User;
  onClose: () => void;
  onUpdated?: (updated: CashTransfer) => void;
}

export const CashTransferDetailModal: React.FC<CashTransferDetailModalProps> = ({
  transfer,
  currentUser,
  onClose,
  onUpdated,
}) => {
  const [detail, setDetail] = useState<CashTransfer>(transfer);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolutionCountedCash, setResolutionCountedCash] = useState('');
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const canApprove = canApproveCashTransfers(currentUser);
  const isAdmin = currentUser?.role === 'Administrador';

  useEffect(() => {
    api
      .getCashTransferById(transfer.id)
      .then(setDetail)
      .catch(() => {});
  }, [transfer.id]);

  const handleResolveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!resolutionNotes.trim()) {
      setError('Debes ingresar las notas de resolución de la incidencia.');
      return;
    }
    setResolving(true);
    try {
      const updated = await api.resolveCashTransferIncident(detail.id, {
        resolutionNotes: resolutionNotes.trim(),
        countedCashAmount:
          resolutionCountedCash.trim() !== ''
            ? Number(resolutionCountedCash)
            : undefined,
      });
      setDetail(updated);
      if (onUpdated) onUpdated(updated);
    } catch (err: any) {
      setError(err.message || 'No se pudo resolver la incidencia.');
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <FileText className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="text-lg font-bold">
                Detalle y Trazabilidad de Transferencia #{detail.requestNumber}
              </h3>
              <p className="text-xs text-slate-400">
                Registro auditable de relevo de cajero (Sección 16)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Trazabilidad de actores y tiempos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-500 block">Caja / Tienda:</span>
              <strong className="text-slate-900 text-sm">
                {detail.cashRegister?.name} ({detail.cashRegister?.code}) —{' '}
                {detail.store?.name || 'Tienda'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Estado / Modalidad:</span>
              <strong className="text-slate-900 text-sm">
                {detail.status} ({detail.modality === 'EXCEPTIONAL' ? 'Excepcional' : 'Normal'})
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Cajero saliente (entrega):</span>
              <strong className="text-slate-900">
                {detail.fromUser?.name || detail.fromUserId}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Cajero entrante (recibe):</span>
              <strong className="text-indigo-700">
                {detail.toUser?.name || detail.toUserId}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Solicitado por:</span>
              <strong className="text-slate-800">
                {detail.requestedByUser?.name || detail.requestedByUserId} (
                {formatDateTime(detail.requestedAt)})
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Entrega confirmada:</span>
              <strong className="text-slate-800">
                {detail.deliveryConfirmedAt
                  ? `${detail.deliveryConfirmedBy?.name || 'Confirmada'} (${formatDateTime(
                      detail.deliveryConfirmedAt,
                    )})`
                  : 'No aplica / Excepcional'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Autorizado / Evaluado por:</span>
              <strong className="text-slate-800">
                {detail.authorizedByUser?.name || 'Confirmación directa entre cajeros'}
                {detail.approvedAt ? ` (${formatDateTime(detail.approvedAt)})` : ''}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Recepción completada:</span>
              <strong className="text-emerald-700">
                {detail.completedAt ? formatDateTime(detail.completedAt) : 'Pendiente'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Motivo:</span>
              <strong className="text-slate-900">{detail.reason}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Observaciones:</span>
              <span className="text-slate-800">{detail.observations || '—'}</span>
            </div>
          </div>

          {/* Arqueo de control registrado */}
          <div className="p-4 rounded-xl border border-slate-200 space-y-2">
            <h4 className="font-bold text-slate-900 uppercase">
              Datos de Arqueo de Recepción
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1">
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-500 block">Saldo esperado:</span>
                <strong className="text-sm text-slate-900">
                  {detail.expectedCashAmount !== null &&
                  detail.expectedCashAmount !== undefined
                    ? `S/ ${Number(detail.expectedCashAmount).toFixed(2)}`
                    : '—'}
                </strong>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-500 block">Saldo contado:</span>
                <strong className="text-sm text-slate-900">
                  {detail.withoutArqueo && detail.countedCashAmount === null
                    ? 'Sin arqueo'
                    : detail.countedCashAmount !== null &&
                        detail.countedCashAmount !== undefined
                      ? `S/ ${Number(detail.countedCashAmount).toFixed(2)}`
                      : '—'}
                </strong>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-500 block">Diferencia:</span>
                <strong
                  className={`text-sm ${
                    Number(detail.differenceAmount || 0) === 0
                      ? 'text-emerald-700'
                      : Number(detail.differenceAmount || 0) > 0
                        ? 'text-blue-700'
                        : 'text-rose-700'
                  }`}
                >
                  {detail.differenceAmount !== null &&
                  detail.differenceAmount !== undefined
                    ? `${Number(detail.differenceAmount) > 0 ? '+' : ''}S/ ${Number(
                        detail.differenceAmount,
                      ).toFixed(2)}`
                    : '—'}
                </strong>
              </div>
            </div>
            {detail.arqueoObservations && (
              <p className="text-slate-700 pt-1">
                <strong>Observación de arqueo:</strong> {detail.arqueoObservations}
              </p>
            )}
            {detail.rejectionReason && (
              <p className="text-rose-700 pt-1">
                <strong>Motivo de rechazo:</strong> {detail.rejectionReason}
              </p>
            )}
          </div>

          {/* Incidencia de recepción sin arqueo */}
          {(detail.withoutArqueo || detail.pendingIncident) && (
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                detail.pendingIncident
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">
                  {detail.pendingIncident
                    ? 'Incidencia Pendiente: Recepción sin arqueo'
                    : 'Incidencia de arqueo resuelta'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white/80">
                  {detail.pendingIncident ? 'Pendiente de revisión' : 'Resuelta'}
                </span>
              </div>
              <p>
                <strong>Motivo de recepción sin arqueo:</strong>{' '}
                {detail.noArqueoReason || '—'}
              </p>

              {detail.incidentResolutionNotes && (
                <p>
                  <strong>Resolución ({formatDateTime(detail.incidentResolvedAt)}):</strong>{' '}
                  {detail.incidentResolutionNotes}
                </p>
              )}

              {detail.pendingIncident && isAdmin && (
                <form
                  onSubmit={handleResolveIncident}
                  className="pt-2 border-t border-amber-200 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold uppercase mb-1">
                        Saldo verificado posteriormente (S/) (opcional)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={resolutionCountedCash}
                        onChange={(e) => setResolutionCountedCash(e.target.value)}
                        placeholder="Ej. 350.00"
                        className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase mb-1">
                        Notas de resolución *
                      </label>
                      <input
                        type="text"
                        required
                        value={resolutionNotes}
                        onChange={(e) => setResolutionNotes(e.target.value)}
                        placeholder="Resultado de la verificación administrativa..."
                        className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={resolving}
                      className="px-4 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold"
                    >
                      {resolving ? 'Guardando...' : 'Marcar incidencia como resuelta'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
          {successMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {detail.status === 'PENDING' && canApprove && (
              <>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={async () => {
                    setActionLoading(true);
                    setError(null);
                    try {
                      const updated = await api.approveCashTransfer(detail.id, {});
                      setDetail(updated);
                      setSuccessMessage('Solicitud aprobada exitosamente. Responsabilidad transferida.');
                      if (onUpdated) onUpdated(updated);
                    } catch (err: any) {
                      setError(err.message || 'Error al aprobar la transferencia.');
                    } finally {
                      setActionLoading(false);
                    }
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{actionLoading ? 'Aprobando...' : 'Aprobar'}</span>
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setShowRejectModal(true)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Rechazar</span>
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 cursor-pointer transition-colors"
          >
            Cerrar
          </button>
        </div>

        {showRejectModal && (
          <RejectCashTransferModal
            transfer={detail}
            onClose={() => setShowRejectModal(false)}
            onRejected={(updated) => {
              setDetail(updated);
              setShowRejectModal(false);
              setSuccessMessage('Solicitud rechazada.');
              if (onUpdated) onUpdated(updated);
            }}
          />
        )}
      </div>
    </div>
  );
};

// ============================================================================
// MODAL PARA RECHAZAR SOLICITUD DE TRANSFERENCIA (RECHAZO CON MOTIVO OPCIONAL)
// ============================================================================

interface RejectCashTransferModalProps {
  transfer: CashTransfer;
  onClose: () => void;
  onRejected: (updated: CashTransfer) => void;
}

export const RejectCashTransferModal: React.FC<RejectCashTransferModalProps> = ({
  transfer,
  onClose,
  onRejected,
}) => {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const updated = await api.rejectCashTransfer(transfer.id, {
        rejectionReason: reason.trim() || undefined,
      });
      onRejected(updated);
    } catch (err: any) {
      setError(err.message || 'Error al rechazar la solicitud.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-sm">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Rechazar solicitud</h3>
              <p className="text-xs text-rose-800 font-medium">#{transfer.requestNumber}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
              {error}
            </div>
          )}

          <p className="text-xs text-slate-600 leading-relaxed">
            ¿Confirmas el rechazo de la solicitud de transferencia de{' '}
            <strong>{transfer.requestedByUser?.name || transfer.toUser?.name || 'este cajero'}</strong>{' '}
            para la caja <strong>{transfer.cashRegister?.name || 'Caja'}</strong>?
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Motivo del rechazo (opcional)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Indica opcionalmente el motivo del rechazo..."
              rows={3}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Rechazando...' : 'Confirmar rechazo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

