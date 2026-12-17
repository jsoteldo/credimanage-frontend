import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  User,
  Location,
  CashRegister,
  CashSession,
  CashSessionSummary,
  CashMovement,
  CashMovementType,
  CashTransfer,
  SalePaymentMethod,
} from '../../types';
import { api } from '../../services/api';
import { PageHeader } from '../PageHeader';
import { KpiGrid, KpiCard } from '../KpiCard';
import { OpenCashModal } from './OpenCashModal';
import { CloseCashModal } from './CloseCashModal';
import { CashMovementModal } from './CashMovementModal';
import { SessionDetailModal } from './SessionDetailModal';
import {
  CashOccupiedModal,
  RequestCashTransferModal,
  AuthorizeCashTransferModal,
  ConfirmCashReceptionModal,
  ConfirmDeliveryModal,
  CashTransferDetailModal,
  RejectCashTransferModal,
} from './CashTransferModals';
import { canCashIn, canCashOut, canApproveCashTransfers } from '../../utils/permissions';
import { useCashOperatingContext } from '../../utils/cashOperatingContext';

interface CashViewProps {
  currentUser: User | null;
  stores: Location[];
  selectedStoreId?: string;
  onSelectStoreId?: (storeId: string) => void;
  onNavigateToStoreRegisters?: (storeId: string) => void;
}

export const CashView: React.FC<CashViewProps> = ({
  currentUser,
  stores,
  selectedStoreId: controlledStoreId,
  onSelectStoreId,
  onNavigateToStoreRegisters,
}) => {
  const [activeTab, setActiveTab] = useState<'current' | 'pending_transfers' | 'transfers' | 'history' | 'registers'>('current');

  // Unified store & cash operating context shared with POS (Secciones 2, 3, 4, 11, 14, 15, 21, 22, 23)
  const {
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
    operatingContext,
    loadingCashContext: loadingCurrent,
    refreshCashContext,
  } = useCashOperatingContext({
    stores,
    currentUser,
    selectedStoreId: controlledStoreId,
    onSelectStoreId,
  });

  const currentSession = operatingContext.session;
  const [sessionSummary, setSessionSummary] = useState<CashSessionSummary | null>(null);

  // Movements state
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [loadingMovements, setLoadingMovements] = useState<boolean>(false);
  const [movementFilterType, setMovementFilterType] = useState<string>('all');
  const [movementFilterMethod, setMovementFilterMethod] = useState<string>('all');

  // Cash Transfers state (Sección 8)
  const [transfers, setTransfers] = useState<CashTransfer[]>([]);
  const [loadingTransfers, setLoadingTransfers] = useState<boolean>(false);
  const [transferFilterRegisterId, setTransferFilterRegisterId] = useState<string>('all');
  const [transferFilterStatus, setTransferFilterStatus] = useState<string>('all');
  const [transferFilterModality, setTransferFilterModality] = useState<string>('all');
  const [transferFilterUserId, setTransferFilterUserId] = useState<string>('all');
  const [transferFilterStartDate, setTransferFilterStartDate] = useState<string>('');
  const [transferFilterEndDate, setTransferFilterEndDate] = useState<string>('');
  const [availableCashiers, setAvailableCashiers] = useState<
    { id: string; name: string; email: string; role: string }[]
  >([]);

  // History state
  const [historySessions, setHistorySessions] = useState<CashSession[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [historyPage, setHistoryPage] = useState<number>(1);
  const [historyTotalPages, setHistoryTotalPages] = useState<number>(1);

  // Registers state (Admin)
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [loadingRegisters, setLoadingRegisters] = useState<boolean>(false);
  const [newRegCode, setNewRegCode] = useState<string>('');
  const [newRegName, setNewRegName] = useState<string>('');
  const [creatingRegister, setCreatingRegister] = useState<boolean>(false);

  // Modals state
  const [isOpenModalOpen, setIsOpenModalOpen] = useState<boolean>(false);
  const [isCloseModalOpen, setIsCloseModalOpen] = useState<boolean>(false);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState<boolean>(false);
  const [movementModalType, setMovementModalType] = useState<'CASH_IN' | 'CASH_OUT'>('CASH_IN');
  const [selectedHistorySessionId, setSelectedHistorySessionId] = useState<string | null>(null);

  // Cash Transfer Modals state
  const [showOccupiedModal, setShowOccupiedModal] = useState<boolean>(false);
  const [showRequestTransferModal, setShowRequestTransferModal] = useState<boolean>(false);
  const [transferToAuthorize, setTransferToAuthorize] = useState<CashTransfer | null>(null);
  const [transferToConfirmReception, setTransferToConfirmReception] = useState<CashTransfer | null>(null);
  const [transferToConfirmDelivery, setTransferToConfirmDelivery] = useState<CashTransfer | null>(null);
  const [transferDetailItem, setTransferDetailItem] = useState<CashTransfer | null>(null);
  const [transferToReject, setTransferToReject] = useState<CashTransfer | null>(null);
  const [approvingTransferId, setApprovingTransferId] = useState<string | null>(null);

  const movementsSeqRef = useRef<number>(0);
  const historySeqRef = useRef<number>(0);
  const registersSeqRef = useRef<number>(0);
  const transfersSeqRef = useRef<number>(0);

  // Limpiar estado dependiente de tienda y cerrar modales de sesión al cambiar de tienda
  useEffect(() => {
    movementsSeqRef.current += 1;
    historySeqRef.current += 1;
    registersSeqRef.current += 1;
    transfersSeqRef.current += 1;
    setSessionSummary(null);
    setMovements([]);
    setRegisters([]);
    setTransfers([]);
    setHistorySessions([]);
    setHistoryPage(1);
    setTransferFilterRegisterId('all');
    setIsCloseModalOpen(false);
    setIsMovementModalOpen(false);
    setShowOccupiedModal(false);
    setShowRequestTransferModal(false);
    setTransferToAuthorize(null);
    setTransferToConfirmReception(null);
    setTransferToConfirmDelivery(null);
    setTransferDetailItem(null);
    setTransferToReject(null);
  }, [selectedStoreId]);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const isAdmin = currentUser?.role === 'Administrador';
  const canApprove = canApproveCashTransfers(currentUser);
  const allowCashIn = canCashIn(currentUser);
  const allowCashOut = canCashOut(currentUser);

  const pendingCount = transfers.filter((t) => t.status === 'PENDING').length;

  const handleDirectApprove = async (tr: CashTransfer) => {
    setApprovingTransferId(tr.id);
    try {
      await api.approveCashTransfer(tr.id, {});
      showToast('Solicitud de transferencia aprobada exitosamente');
      await Promise.all([loadTransfers(), loadCurrentSession()]);
      try {
        window.dispatchEvent(new CustomEvent('cash-session-updated'));
      } catch {}
    } catch (err: any) {
      showToast(err.message || 'Error al aprobar la transferencia', 'error');
    } finally {
      setApprovingTransferId(null);
    }
  };

  const isSessionOpen = operatingContext.isSessionOpen;
  const isCurrentResponsible = operatingContext.isCurrentOperator;
  const isSessionOccupiedByOtherUser = operatingContext.isOccupiedByOtherUser;

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Refresh current session & summary for selectedStoreId
  const loadCurrentSession = useCallback(async () => {
    await refreshCashContext();
  }, [refreshCashContext]);

  // Synchronize summary & movements whenever currentSession changes or invalidates on store/user switch
  useEffect(() => {
    let cancelled = false;
    if (!currentSession?.id) {
      setSessionSummary(null);
      setMovements([]);
      return;
    }

    if (currentSession.summary) {
      setSessionSummary(currentSession.summary);
    }

    api
      .getCashSessionSummary(currentSession.id)
      .then((sum) => {
        if (!cancelled && sum) {
          setSessionSummary(sum);
        }
      })
      .catch(() => {
        if (!cancelled && !currentSession.summary) {
          setSessionSummary(null);
        }
      });

    loadSessionMovements(currentSession.id);

    return () => {
      cancelled = true;
    };
  }, [currentSession?.id, currentSession?.updatedAt, currentSession?.currentResponsibleUserId]);

  // Load movements for current session
  const loadSessionMovements = async (sessionId: string) => {
    const seq = ++movementsSeqRef.current;
    setLoadingMovements(true);
    try {
      const data = await api.getCashMovements({
        cashSessionId: sessionId,
        type: movementFilterType !== 'all' ? movementFilterType : undefined,
        paymentMethod: movementFilterMethod !== 'all' ? movementFilterMethod : undefined,
        limit: 100,
      });
      if (seq === movementsSeqRef.current) {
        setMovements(data.items);
      }
    } catch {
      // silently handle
    } finally {
      if (seq === movementsSeqRef.current) {
        setLoadingMovements(false);
      }
    }
  };

  // Load history
  const loadHistory = useCallback(async () => {
    const seq = ++historySeqRef.current;
    setLoadingHistory(true);
    try {
      const data = await api.getCashSessionsHistory({
        storeId: selectedStoreId || undefined,
        page: historyPage,
        limit: 15,
      });
      if (seq !== historySeqRef.current) return;
      const items = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data)
        ? (data as any)
        : [];
      setHistorySessions(items);
      setHistoryTotalPages(data?.pagination?.totalPages || 1);
    } catch {
      if (seq === historySeqRef.current) {
        showToast('Error al cargar el historial de turnos', 'error');
        setHistorySessions([]);
      }
    } finally {
      if (seq === historySeqRef.current) {
        setLoadingHistory(false);
      }
    }
  }, [selectedStoreId, historyPage]);

  // Load registers
  const loadRegisters = useCallback(async () => {
    if (!selectedStoreId) return;
    const seq = ++registersSeqRef.current;
    setLoadingRegisters(true);
    try {
      const data = await api.getCashRegisters(selectedStoreId);
      if (seq === registersSeqRef.current) {
        setRegisters(data);
      }
    } catch {
      if (seq === registersSeqRef.current) {
        showToast('Error al cargar las cajas de la tienda', 'error');
      }
    } finally {
      if (seq === registersSeqRef.current) {
        setLoadingRegisters(false);
      }
    }
  }, [selectedStoreId]);

  // Load cash transfers (Sección 8)
  const loadTransfers = useCallback(async () => {
    const seq = ++transfersSeqRef.current;
    setLoadingTransfers(true);
    try {
      const [transfersRes, regsRes, cashiersRes] = await Promise.all([
        api.getCashTransfers({
          storeId: selectedStoreId || undefined,
          cashRegisterId:
            transferFilterRegisterId !== 'all' ? transferFilterRegisterId : undefined,
          status: transferFilterStatus !== 'all' ? transferFilterStatus : undefined,
          modality: transferFilterModality !== 'all' ? transferFilterModality : undefined,
          userId: transferFilterUserId !== 'all' ? transferFilterUserId : undefined,
          startDate: transferFilterStartDate || undefined,
          endDate: transferFilterEndDate || undefined,
          limit: 50,
        }),
        selectedStoreId ? api.getCashRegisters(selectedStoreId).catch(() => []) : Promise.resolve([]),
        api.getAvailableCashiers(selectedStoreId || undefined).catch(() => []),
      ]);
      if (seq !== transfersSeqRef.current) return;
      setTransfers(transfersRes?.items || []);
      if (Array.isArray(regsRes)) setRegisters(regsRes);
      if (Array.isArray(cashiersRes)) setAvailableCashiers(cashiersRes);
    } catch {
      if (seq === transfersSeqRef.current) {
        showToast('Error al cargar las solicitudes de transferencia de caja', 'error');
        setTransfers([]);
      }
    } finally {
      if (seq === transfersSeqRef.current) {
        setLoadingTransfers(false);
      }
    }
  }, [
    selectedStoreId,
    transferFilterRegisterId,
    transferFilterStatus,
    transferFilterModality,
    transferFilterUserId,
    transferFilterStartDate,
    transferFilterEndDate,
  ]);

  // Tab data load on tab/store change
  useEffect(() => {
    if (!selectedStoreId) return;
    if (activeTab === 'transfers' || activeTab === 'pending_transfers') {
      loadTransfers();
    } else if (activeTab === 'history') {
      loadHistory();
    } else if (activeTab === 'registers') {
      loadRegisters();
    }
  }, [activeTab, selectedStoreId, loadTransfers, loadHistory, loadRegisters]);

  // Listener para sincronización reactiva de transferencias entre módulos sin recargar página
  useEffect(() => {
    const handleCashSessionUpdated = () => {
      if (activeTab === 'transfers' || activeTab === 'pending_transfers') {
        loadTransfers();
      }
    };
    window.addEventListener('cash-session-updated', handleCashSessionUpdated);
    return () => window.removeEventListener('cash-session-updated', handleCashSessionUpdated);
  }, [activeTab, loadTransfers]);

  // Reload movements if filter changes
  useEffect(() => {
    if (currentSession && activeTab === 'current') {
      loadSessionMovements(currentSession.id);
    }
  }, [movementFilterType, movementFilterMethod]);

  const handleCreateRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStoreId || !newRegCode.trim() || !newRegName.trim() || creatingRegister) return;
    setCreatingRegister(true);
    try {
      await api.createCashRegister({
        storeId: selectedStoreId,
        code: newRegCode.trim(),
        name: newRegName.trim(),
      });
      setNewRegCode('');
      setNewRegName('');
      showToast('Caja registrada exitosamente');
      loadRegisters();
    } catch (err: any) {
      showToast(err.message || 'Error al crear la caja', 'error');
    } finally {
      setCreatingRegister(false);
    }
  };

  const handleToggleRegisterStatus = async (reg: CashRegister) => {
    const nextStatus = reg.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.updateCashRegister(reg.id, { status: nextStatus });
      showToast(`Caja ${nextStatus === 'ACTIVE' ? 'activada' : 'desactivada'}`);
      loadRegisters();
    } catch (err: any) {
      showToast(err.message || 'Error al actualizar estado de la caja', 'error');
    }
  };

  const formatMoney = (val?: number | string | null) => `S/ ${Number(val || 0).toFixed(2)}`;

  const formatDateTime = (val?: string | Date | null) => {
    if (!val) return '-';
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) return '-';
      return d.toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    } catch {
      return '-';
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-2xl flex items-center space-x-3 text-sm font-semibold transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-rose-600 text-white'
          }`}
        >
          <span className="material-symbols-outlined">
            {notification.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{notification.message}</span>
        </div>
      )}

      {/* Page Header */}
      <PageHeader
        icon="point_of_sale"
        iconBgClass="bg-indigo-600"
        title="Gestión de Caja & Turnos"
        subtitle="Control de arqueo, movimientos, efectivo en gaveta y cierre diario."
        actions={
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="material-symbols-outlined text-[18px] text-slate-400">store</span>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tienda:
            </label>
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="bg-transparent border-none text-slate-900 text-xs font-bold focus:outline-none cursor-pointer"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code || 'S/C'})
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Navigation Tabs */}
      <div className="flex flex-wrap border-b border-slate-200 bg-white rounded-2xl p-1 shadow-2xs gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('current')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeTab === 'current'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">storefront</span>
          <span>Turno Actual</span>
          {currentSession && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 border border-white animate-pulse" />
          )}
        </button>

        {canApprove && (
          <button
            type="button"
            onClick={() => {
              setActiveTab('pending_transfers');
              setTransferFilterStatus('PENDING');
            }}
            className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'pending_transfers'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">pending_actions</span>
            <span>Transferencias Pendientes</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-400 text-slate-950">
                {pendingCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setActiveTab('transfers');
            setTransferFilterStatus('all');
          }}
          className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeTab === 'transfers'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">swap_horiz</span>
          <span>Transferencias de Caja</span>
          {!canApprove && currentSession?.activeTransfer && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-400 text-slate-950">
              1
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeTab === 'history'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">history</span>
          <span>Historial de Cierres</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('registers')}
            className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'registers'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span>Cajas por Tienda</span>
          </button>
        )}
      </div>

      {/* TAB 1: CURRENT SESSION */}
      {activeTab === 'current' && (
        <div className="space-y-6">
          {loadingCurrent ? (
            <div className="py-24 flex flex-col items-center justify-center space-y-3 text-slate-500">
              <span className="material-symbols-outlined animate-spin text-4xl text-indigo-600">
                progress_activity
              </span>
              <p className="text-xs font-bold text-slate-500">Verificando estado de caja...</p>
            </div>
          ) : !currentSession ? (
            /* NO OPEN SESSION BANNER FOR SELECTED STORE */
            <div className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200/80 shadow-xs text-center max-w-xl mx-auto space-y-4">
              <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto shadow-2xs border border-amber-200/60">
                <span className="material-symbols-outlined text-3xl">lock</span>
              </div>
              <h3 className="text-xl font-black text-slate-900">
                No existe una caja abierta para la tienda seleccionada
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {selectedStore
                  ? `Actualmente no hay ningún turno abierto en ${selectedStore.name}. `
                  : ''}
                Para registrar ventas en el POS, cobrar en efectivo o procesar pagos presenciales en esta tienda,
                debes abrir un turno indicando el fondo inicial de la gaveta.
              </p>

              {operatingContext.otherStoreOpenSessions.length > 0 && (
                <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-2xl text-xs text-indigo-900 space-y-2 text-left">
                  <p className="font-semibold">
                    Tienes un turno abierto actualmente en{' '}
                    <strong>{operatingContext.otherStoreOpenSessions[0].storeName}</strong> (
                    {operatingContext.otherStoreOpenSessions[0].cashRegisterName}).
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedStoreId(operatingContext.otherStoreOpenSessions[0].storeId)
                    }
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    Cambiar a {operatingContext.otherStoreOpenSessions[0].storeName}
                  </button>
                </div>
              )}

              {operatingContext.canOpenRegister && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setIsOpenModalOpen(true)}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs shadow-indigo-600/30 transition-all flex items-center gap-2 mx-auto cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">lock_open</span>
                    <span>Abrir Turno de Caja</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* ACTIVE SESSION VIEW */
            <>
              {/* SECCIÓN 6: Banner informativo cuando la caja está abierta por otro usuario */}
              {isSessionOccupiedByOtherUser && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                      <span className="material-symbols-outlined text-amber-600 text-[20px]">lock</span>
                      <span>Caja actualmente en uso</span>
                    </div>
                    <p className="text-xs text-amber-800">
                      La caja seleccionada se encuentra abierta y asignada a otro usuario (
                      <strong>
                        {currentSession.currentResponsibleUser?.name ||
                          currentSession.openedByUser?.name ||
                          'Otro cajero'}
                      </strong>
                      ). Para continuar operando, debes solicitar una transferencia de caja.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {currentSession.activeTransfer ? (
                      <>
                        {currentSession.activeTransfer.toUserId === currentUser?.id &&
                          currentSession.activeTransfer.status !== 'COMPLETED' &&
                          (currentSession.activeTransfer.status === 'APPROVED' ||
                            (currentSession.activeTransfer.modality === 'NORMAL' &&
                              Boolean(currentSession.activeTransfer.deliveryConfirmedAt))) && (
                            <button
                              type="button"
                              onClick={() =>
                                setTransferToConfirmReception(currentSession.activeTransfer!)
                              }
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                            >
                              Confirmar recepción de caja
                            </button>
                          )}
                        {isAdmin && currentSession.activeTransfer.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() =>
                              setTransferToAuthorize(currentSession.activeTransfer!)
                            }
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                          >
                            Autorizar transferencia
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowOccupiedModal(true)}
                          className="px-3.5 py-2 bg-white border border-amber-300 text-amber-900 text-xs font-bold rounded-xl cursor-pointer"
                        >
                          Ver estado ({currentSession.activeTransfer.requestNumber})
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowRequestTransferModal(true)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
                      >
                        Solicitar transferencia de caja
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Banner si existe una solicitud activa sobre la sesión actual */}
              {!isSessionOccupiedByOtherUser && currentSession.activeTransfer && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-indigo-900 space-y-0.5">
                    <div className="font-bold text-sm">
                      Solicitud de transferencia activa #{currentSession.activeTransfer.requestNumber} (
                      {currentSession.activeTransfer.status === 'APPROVED'
                        ? 'Aprobada'
                        : 'Pendiente'}
                      )
                    </div>
                    <div>
                      Modalidad:{' '}
                      <strong>
                        {currentSession.activeTransfer.modality === 'EXCEPTIONAL'
                          ? 'Excepcional'
                          : 'Normal'}
                      </strong>{' '}
                      · Receptor:{' '}
                      <strong>
                        {currentSession.activeTransfer.toUser?.name ||
                          currentSession.activeTransfer.toUserId}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentSession.activeTransfer.modality === 'NORMAL' &&
                      !currentSession.activeTransfer.deliveryConfirmedAt &&
                      currentUser?.id === currentSession.activeTransfer.fromUserId && (
                        <button
                          type="button"
                          onClick={() =>
                            setTransferToConfirmDelivery(currentSession.activeTransfer!)
                          }
                          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                        >
                          Confirmar entrega de caja
                        </button>
                      )}
                    {isAdmin && currentSession.activeTransfer.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() =>
                          setTransferToAuthorize(currentSession.activeTransfer!)
                        }
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                      >
                        Autorizar transferencia
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTransferDetailItem(currentSession.activeTransfer!)}
                      className="px-3 py-1.5 bg-white border border-indigo-200 text-indigo-700 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Ver detalle
                    </button>
                  </div>
                </div>
              )}

              {/* Active Session Info Banner */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      TURNO EN CURSO
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      Abierto:{' '}
                      {new Date(currentSession.openedAt).toLocaleTimeString('es-PE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight break-words">
                    {currentSession.cashRegister?.name || 'Caja 01'}{' '}
                    <span className="text-slate-300 font-light">·</span>{' '}
                    <span className="text-indigo-600 font-bold text-lg sm:text-xl">
                      {currentSession.store?.name}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1 font-medium">
                    <span className="material-symbols-outlined text-[16px] text-slate-400">person</span>
                    <span>
                      Responsable actual:{' '}
                      <strong className="text-slate-800 font-bold">
                        {currentSession.currentResponsibleUser?.name ||
                          currentSession.openedByUser?.name ||
                          'Usuario'}
                      </strong>
                    </span>
                    {currentSession.currentResponsibleUserId &&
                      currentSession.openedByUserId &&
                      currentSession.currentResponsibleUserId !== currentSession.openedByUserId && (
                        <span className="text-[11px] text-indigo-600 font-semibold ml-1">
                          (Apertura: {currentSession.openedByUser?.name})
                        </span>
                      )}
                    <span className="mx-2 text-slate-300">·</span>
                    <span>Fondo Inicial: <strong className="font-mono font-bold text-slate-800">{formatMoney(currentSession.openingCashAmount)}</strong></span>
                  </p>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
                  <button
                    type="button"
                    onClick={() => setShowRequestTransferModal(true)}
                    className="min-h-[40px] sm:min-h-0 justify-center px-3.5 sm:px-4 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold rounded-xl shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">swap_horiz</span>
                    <span>
                      {isSessionOccupiedByOtherUser
                        ? 'Solicitar Transferencia'
                        : 'Transferir Caja / Relevo'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!operatingContext.canCashIn}
                    title={
                      !isSessionOpen
                        ? 'La caja se encuentra cerrada.'
                        : !isCurrentResponsible
                          ? 'No eres el responsable operativo actual de esta caja.'
                          : !allowCashIn
                            ? 'No tienes permiso para registrar ingresos manuales de caja.'
                            : undefined
                    }
                    onClick={() => {
                      if (!operatingContext.canCashIn) return;
                      setMovementModalType('CASH_IN');
                      setIsMovementModalOpen(true);
                    }}
                    className={`min-h-[40px] sm:min-h-0 justify-center px-3.5 sm:px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 ${
                      !operatingContext.canCashIn
                        ? 'opacity-40 cursor-not-allowed bg-slate-400 hover:bg-slate-400'
                        : 'cursor-pointer'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">add_circle</span>
                    <span>Ingreso</span>
                  </button>

                  <button
                    type="button"
                    disabled={!operatingContext.canCashOut}
                    title={
                      !isSessionOpen
                        ? 'La caja se encuentra cerrada.'
                        : !isCurrentResponsible
                          ? 'No eres el responsable operativo actual de esta caja.'
                          : !allowCashOut
                            ? 'No tienes permiso para registrar retiros de caja.'
                            : undefined
                    }
                    onClick={() => {
                      if (!operatingContext.canCashOut) return;
                      setMovementModalType('CASH_OUT');
                      setIsMovementModalOpen(true);
                    }}
                    className={`min-h-[40px] sm:min-h-0 justify-center px-3.5 sm:px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 ${
                      !operatingContext.canCashOut
                        ? 'opacity-40 cursor-not-allowed bg-slate-400 hover:bg-slate-400'
                        : 'cursor-pointer'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">remove_circle</span>
                    <span>Retiro</span>
                  </button>

                  <button
                    type="button"
                    disabled={!operatingContext.canClose}
                    title={
                      !isSessionOpen
                        ? 'La caja se encuentra cerrada.'
                        : !operatingContext.canClose
                          ? 'La caja está asignada a otro cajero.'
                          : undefined
                    }
                    onClick={() => {
                      if (!operatingContext.canClose) return;
                      setIsCloseModalOpen(true);
                    }}
                    className="min-h-[40px] sm:min-h-0 justify-center px-3.5 sm:px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 text-xs font-black rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
                    <span>Arqueo / Cerrar Turno</span>
                  </button>
                </div>
              </div>

              {/* Main Financial KPI Cards */}
              <KpiGrid>
                {/* 1. Physical Cash Expected */}
                <KpiCard
                  title="Efectivo Esperado en Gaveta"
                  value={formatMoney(sessionSummary?.expectedCashAmount)}
                  subtitle={`Inicial: ${formatMoney(sessionSummary?.openingCash)} · Efec: +${formatMoney(sessionSummary?.cashSales)} · Mov: ${
                    (sessionSummary?.cashIn || 0) - (sessionSummary?.cashOut || 0) >= 0 ? '+' : ''
                  }${formatMoney((sessionSummary?.cashIn || 0) - (sessionSummary?.cashOut || 0))}`}
                  icon="point_of_sale"
                  iconBgClass="bg-emerald-50"
                  iconColorClass="text-emerald-600"
                  valueColorClass="text-emerald-700"
                  subtitleColorClass="text-slate-500"
                  isMono
                />

                {/* 2. Total Turn Sales */}
                <KpiCard
                  title="Total Ventas del Turno"
                  value={formatMoney(sessionSummary?.totalSalesAmount)}
                  subtitle={`${sessionSummary?.salesCount || 0} comprobantes emitidos en este turno`}
                  icon="receipt_long"
                  iconBgClass="bg-indigo-50"
                  iconColorClass="text-indigo-600"
                  valueColorClass="text-slate-900"
                  isMono
                />

                {/* 3. Credit Sales */}
                <KpiCard
                  title="Ventas a Crédito (Deuda)"
                  value={formatMoney(sessionSummary?.creditSales)}
                  subtitle="Genera cuenta por cobrar (no ingresa efectivo)"
                  icon="shopping_bag"
                  iconBgClass="bg-rose-50"
                  iconColorClass="text-rose-600"
                  valueColorClass="text-rose-600"
                  subtitleColorClass="text-rose-600"
                  isMono
                />

                {/* 4. Digital payments sum */}
                <KpiCard
                  title="Cobros Digitales / Bancarios"
                  value={formatMoney(
                    (sessionSummary?.yapeSales || 0) +
                      (sessionSummary?.plinSales || 0) +
                      (sessionSummary?.cardSales || 0) +
                      (sessionSummary?.transferSales || 0),
                  )}
                  subtitle="Yape, Plin, Tarjetas y Transferencias"
                  icon="qr_code_2"
                  iconBgClass="bg-blue-50"
                  iconColorClass="text-blue-600"
                  valueColorClass="text-blue-700"
                  isMono
                />
              </KpiGrid>

              {/* Methods Breakdown Pill Card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-slate-400">payments</span>
                  <span>Desglose de Ventas por Método de Pago</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/70">
                    <span className="text-[11px] font-bold text-slate-600 block">Efectivo</span>
                    <strong className="text-sm font-mono font-bold text-slate-900">
                      {formatMoney(sessionSummary?.methodsSummary?.CASH || 0)}
                    </strong>
                  </div>
                  <div className="bg-purple-50/50 p-3 rounded-xl border border-purple-200/60">
                    <span className="text-[11px] font-bold text-purple-700 block">
                      Yape
                    </span>
                    <strong className="text-sm font-mono font-bold text-purple-900">
                      {formatMoney(sessionSummary?.methodsSummary?.YAPE || 0)}
                    </strong>
                  </div>
                  <div className="bg-teal-50/50 p-3 rounded-xl border border-teal-200/60">
                    <span className="text-[11px] font-bold text-teal-700 block">
                      Plin
                    </span>
                    <strong className="text-sm font-mono font-bold text-teal-900">
                      {formatMoney(sessionSummary?.methodsSummary?.PLIN || 0)}
                    </strong>
                  </div>
                  <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-200/60">
                    <span className="text-[11px] font-bold text-blue-700 block">
                      Tarjetas
                    </span>
                    <strong className="text-sm font-mono font-bold text-blue-900">
                      {formatMoney(sessionSummary?.methodsSummary?.CARD || 0)}
                    </strong>
                  </div>
                  <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-200/60">
                    <span className="text-[11px] font-bold text-indigo-700 block">
                      Transferencias
                    </span>
                    <strong className="text-sm font-mono font-bold text-indigo-900">
                      {formatMoney(sessionSummary?.methodsSummary?.TRANSFER || 0)}
                    </strong>
                  </div>
                  <div className="bg-rose-50/50 p-3 rounded-xl border border-rose-200/60">
                    <span className="text-[11px] font-bold text-rose-700 block">
                      Crédito
                    </span>
                    <strong className="text-sm font-mono font-bold text-rose-900">
                      {formatMoney(sessionSummary?.methodsSummary?.CREDIT || 0)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Movements Section */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <span className="material-symbols-outlined text-indigo-600 text-[20px]">receipt_long</span>
                      <span>Movimientos de este Turno ({movements.length})</span>
                    </h3>
                  </div>

                  {/* Filters */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={movementFilterType}
                      onChange={(e) => setMovementFilterType(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="all">Todos los Tipos</option>
                      <option value="OPENING">Apertura</option>
                      <option value="SALE">Ventas</option>
                      <option value="SALE_REVERSAL">Anulaciones</option>
                      <option value="CASH_IN">Ingresos</option>
                      <option value="CASH_OUT">Retiros</option>
                      <option value="DEBT_PAYMENT">Cobro Deuda</option>
                      <option value="LOAN_PAYMENT">Cobro Préstamo</option>
                    </select>

                    <select
                      value={movementFilterMethod}
                      onChange={(e) => setMovementFilterMethod(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="all">Todos los Métodos</option>
                      <option value="CASH">Efectivo</option>
                      <option value="YAPE">Yape</option>
                      <option value="PLIN">Plin</option>
                      <option value="CARD">Tarjeta</option>
                      <option value="TRANSFER">Transferencia</option>
                    </select>
                  </div>
                </div>

                {loadingMovements ? (
                  <div className="py-12 flex justify-center text-slate-400">
                    <span className="material-symbols-outlined animate-spin text-3xl text-indigo-600">
                      progress_activity
                    </span>
                  </div>
                ) : movements.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-xs">
                    No se encontraron movimientos registrados en este turno.
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          <tr>
                            <th className="py-3.5 px-4">Hora</th>
                            <th className="py-3.5 px-4">Tipo</th>
                            <th className="py-3.5 px-4">Método</th>
                            <th className="py-3.5 px-4">Descripción</th>
                            <th className="py-3.5 px-4 text-right">Ingreso</th>
                            <th className="py-3.5 px-4 text-right">Egreso</th>
                            <th className="py-3.5 px-4">Usuario</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {movements.map((m) => {
                            const isOut =
                              m.type === 'CASH_OUT' ||
                              m.type === 'SALE_REVERSAL' ||
                              m.amount < 0;
                            const absAmount = Math.abs(m.amount);
                            return (
                              <tr
                                key={m.id}
                                className="hover:bg-slate-50/80 transition-colors"
                              >
                                <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                                  {new Date(m.createdAt).toLocaleTimeString('es-PE', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    m.type === 'OPENING'
                                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                      : m.type === 'SALE'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : m.type === 'CASH_IN'
                                      ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                      : m.type === 'CASH_OUT'
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                                  }`}>
                                    {m.type}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className="font-mono text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                                    {m.paymentMethod}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-slate-700 font-medium">
                                  {m.description || m.notes || <span className="text-slate-300">--</span>}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600 whitespace-nowrap">
                                  {!isOut ? `+S/ ${absAmount.toFixed(2)}` : '-'}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-600 whitespace-nowrap">
                                  {isOut ? `-S/ ${absAmount.toFixed(2)}` : '-'}
                                </td>
                                <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                                  {m.createdByUser?.name || 'Usuario'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {movements.map((m) => {
                        const isOut =
                          m.type === 'CASH_OUT' ||
                          m.type === 'SALE_REVERSAL' ||
                          m.amount < 0;
                        const absAmount = Math.abs(m.amount);
                        return (
                          <div key={m.id} className="p-4 space-y-2 text-xs">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-slate-900">
                                {m.type}
                              </span>
                              <span
                                className={`text-sm font-mono font-bold ${
                                  isOut
                                    ? 'text-rose-600'
                                    : 'text-emerald-600'
                                }`}
                              >
                                {isOut ? '-' : '+'}S/ {absAmount.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between text-slate-500">
                              <span className="px-2 py-0.5 rounded bg-slate-100 font-mono font-bold text-[10px] text-slate-700">
                                {m.paymentMethod}
                              </span>
                              <span className="font-mono text-slate-400">
                                {new Date(m.createdAt).toLocaleTimeString('es-PE', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            {m.description && (
                              <p className="text-slate-600 text-xs">
                                {m.description}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: CASH TRANSFERS (SECCIÓN 8: SOLICITUDES E HISTORIAL DE TRANSFERENCIAS DE CAJA) */}
      {(activeTab === 'transfers' || activeTab === 'pending_transfers') && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden space-y-4 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {activeTab === 'pending_transfers'
                  ? 'Transferencias Pendientes'
                  : 'Solicitudes de transferencia de caja'}
              </h3>
              <p className="text-xs text-slate-500">
                {activeTab === 'pending_transfers'
                  ? 'Bandeja de solicitudes de transferencia de caja pendientes de evaluación y aprobación'
                  : 'Gestión de relevos de cajeros, autorizaciones administrativas e historial de transferencias'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {currentSession && currentSession.status === 'OPEN' && !currentSession.activeTransfer && (
                <button
                  type="button"
                  onClick={() => setShowRequestTransferModal(true)}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">swap_horiz</span>
                  <span>Solicitar transferencia de caja</span>
                </button>
              )}
              <button
                type="button"
                onClick={loadTransfers}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center space-x-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">refresh</span>
                <span>Actualizar</span>
              </button>
            </div>
          </div>

          {/* Filtros rápidos de estado (Sección 18: Todas, Pendientes, Aprobadas, Rechazadas) */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'Todas' },
              { id: 'PENDING', label: 'Pendientes' },
              { id: 'APPROVED', label: 'Aprobadas' },
              { id: 'REJECTED', label: 'Rechazadas' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTransferFilterStatus(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  transferFilterStatus === f.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
                {f.id === 'PENDING' && pendingCount > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-400 text-slate-950 font-extrabold">
                    {pendingCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Filtros avanzados de búsqueda (caja, fecha, modalidad, cajero) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Caja
              </label>
              <select
                value={transferFilterRegisterId}
                onChange={(e) => setTransferFilterRegisterId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold text-slate-700"
              >
                <option value="all">Todas las cajas</option>
                {registers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Modalidad
              </label>
              <select
                value={transferFilterModality}
                onChange={(e) => setTransferFilterModality(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold text-slate-700"
              >
                <option value="all">Todas</option>
                <option value="NORMAL">Normal</option>
                <option value="EXCEPTIONAL">Excepcional</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Cajero
              </label>
              <select
                value={transferFilterUserId}
                onChange={(e) => setTransferFilterUserId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold text-slate-700"
              >
                <option value="all">Todos los cajeros</option>
                {availableCashiers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Desde fecha
              </label>
              <input
                type="date"
                value={transferFilterStartDate}
                onChange={(e) => setTransferFilterStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold text-slate-700"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Hasta fecha
              </label>
              <input
                type="date"
                value={transferFilterEndDate}
                onChange={(e) => setTransferFilterEndDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold text-slate-700"
              />
            </div>
          </div>

          {loadingTransfers ? (
            <div className="py-16 flex justify-center text-slate-400">
              <span className="material-symbols-outlined animate-spin text-3xl text-indigo-600">
                progress_activity
              </span>
            </div>
          ) : transfers.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-xs">
              {transferFilterStatus === 'PENDING' || activeTab === 'pending_transfers'
                ? 'No hay solicitudes de transferencia pendientes.'
                : 'No se encontraron solicitudes de transferencia de caja con los filtros seleccionados.'}
            </div>
          ) : (
            <>
              {/* Desktop Table (hidden md:block) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-3">N° Solicitud</th>
                      <th className="py-3 px-3">Caja</th>
                      <th className="py-3 px-3">Tienda</th>
                      <th className="py-3 px-3">Usuario actual responsable</th>
                      <th className="py-3 px-3">Usuario solicitante</th>
                      <th className="py-3 px-3">Fecha/hora solicitud</th>
                      <th className="py-3 px-3">Motivo</th>
                      <th className="py-3 px-3 text-center">Estado</th>
                      <th className="py-3 px-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {transfers.map((tr) => {
                      const statusLabel =
                        tr.status === 'PENDING'
                          ? 'Pendiente'
                          : tr.status === 'APPROVED'
                            ? 'Aprobada'
                            : tr.status === 'COMPLETED'
                              ? 'Completada'
                              : tr.status === 'REJECTED'
                                ? 'Rechazada'
                                : 'Cancelada';

                      const statusBadgeClass =
                        tr.status === 'PENDING'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : tr.status === 'APPROVED'
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : tr.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border-rose-200';

                      const canConfirmDelivery =
                        tr.status === 'PENDING' &&
                        tr.modality === 'NORMAL' &&
                        !tr.deliveryConfirmedAt &&
                        (currentUser?.id === tr.fromUserId || currentUser?.id === tr.toUserId);
                      const canConfirmReception =
                        currentUser?.id === tr.toUserId &&
                        tr.status !== 'COMPLETED' &&
                        (tr.status === 'APPROVED' ||
                          (tr.status === 'PENDING' &&
                            tr.modality === 'NORMAL' &&
                            Boolean(tr.deliveryConfirmedAt)));
                      const canCancel =
                        (tr.status === 'PENDING' || tr.status === 'APPROVED') &&
                        (isAdmin ||
                          currentUser?.id === tr.requestedByUserId ||
                          currentUser?.id === tr.fromUserId ||
                          currentUser?.id === tr.toUserId);

                      return (
                        <tr key={tr.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                            <div>#{tr.requestNumber}</div>
                            {tr.pendingIncident && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                                Incidencia sin arqueo
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-800 whitespace-nowrap">
                            {tr.cashRegister?.name || 'Caja'}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                            {tr.store?.name || stores.find((s) => s.id === tr.storeId)?.name || 'Tienda'}
                          </td>
                          <td className="py-3 px-3 text-slate-700">
                            {tr.fromUser?.name || tr.fromUserId}
                          </td>
                          <td className="py-3 px-3 font-semibold text-indigo-700">
                            {tr.toUser?.name || tr.toUserId}
                          </td>
                          <td className="py-3 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                            {formatDateTime(tr.requestedAt)}
                          </td>
                          <td className="py-3 px-3 text-slate-700 max-w-[200px] truncate" title={tr.reason}>
                            {tr.reason || '—'}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadgeClass}`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {tr.status === 'PENDING' && canApprove && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleDirectApprove(tr)}
                                    disabled={approvingTransferId === tr.id}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-lg text-[11px] cursor-pointer flex items-center gap-1 shadow-2xs"
                                  >
                                    {approvingTransferId === tr.id ? (
                                      <>
                                        <span className="material-symbols-outlined text-[13px] animate-spin">
                                          progress_activity
                                        </span>
                                        <span>Aprobando...</span>
                                      </>
                                    ) : (
                                      <span>Aprobar</span>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setTransferToReject(tr)}
                                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-[11px] cursor-pointer shadow-2xs"
                                  >
                                    Rechazar
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() => setTransferDetailItem(tr)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-[11px] cursor-pointer"
                              >
                                Ver detalle
                              </button>

                              {canConfirmDelivery && (
                                <button
                                  type="button"
                                  onClick={() => setTransferToConfirmDelivery(tr)}
                                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px] cursor-pointer"
                                >
                                  Confirmar entrega
                                </button>
                              )}

                              {canConfirmReception && (
                                <button
                                  type="button"
                                  onClick={() => setTransferToConfirmReception(tr)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] cursor-pointer"
                                >
                                  Confirmar recepción
                                </button>
                              )}

                              {canCancel && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await api.cancelCashTransfer(tr.id, {
                                        cancellationReason: 'Cancelada desde panel de transferencias',
                                      });
                                      showToast('Solicitud de transferencia cancelada');
                                      loadTransfers();
                                      loadCurrentSession();
                                    } catch (err: any) {
                                      showToast(
                                        err.message || 'No se pudo cancelar la solicitud',
                                        'error',
                                      );
                                    }
                                  }}
                                  className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg text-[11px] cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards (md:hidden) */}
              <div className="md:hidden space-y-3">
                {transfers.map((tr) => {
                  const statusLabel =
                    tr.status === 'PENDING'
                      ? 'Pendiente'
                      : tr.status === 'APPROVED'
                        ? 'Aprobada'
                        : tr.status === 'COMPLETED'
                          ? 'Completada'
                          : tr.status === 'REJECTED'
                            ? 'Rechazada'
                            : 'Cancelada';

                  const statusBadgeClass =
                    tr.status === 'PENDING'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : tr.status === 'APPROVED'
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : tr.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200';

                  const canConfirmDelivery =
                    tr.status === 'PENDING' &&
                    tr.modality === 'NORMAL' &&
                    !tr.deliveryConfirmedAt &&
                    (currentUser?.id === tr.fromUserId || currentUser?.id === tr.toUserId);
                  const canConfirmReception =
                    currentUser?.id === tr.toUserId &&
                    (tr.status === 'APPROVED' ||
                      (tr.status === 'PENDING' &&
                        tr.modality === 'NORMAL' &&
                        Boolean(tr.deliveryConfirmedAt)));

                  return (
                    <div
                      key={tr.id}
                      className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3 text-xs"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div>
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            #{tr.requestNumber}
                          </span>
                          <span className="text-[10px] text-slate-500 block font-mono">
                            {formatDateTime(tr.requestedAt)}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadgeClass}`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-slate-600">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Caja
                          </span>
                          <span className="font-bold text-slate-800">
                            {tr.cashRegister?.name || 'Caja'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Tienda
                          </span>
                          <span className="font-medium text-slate-800">
                            {tr.store?.name ||
                              stores.find((s) => s.id === tr.storeId)?.name ||
                              'Tienda'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Responsable actual
                          </span>
                          <span className="text-slate-800">
                            {tr.fromUser?.name || tr.fromUserId}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Solicitante
                          </span>
                          <span className="font-bold text-indigo-700">
                            {tr.toUser?.name || tr.toUserId}
                          </span>
                        </div>
                      </div>

                      {tr.reason && (
                        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-[11px]">
                          <span className="text-slate-500 block font-semibold text-[10px] uppercase">
                            Motivo:
                          </span>
                          <span className="text-slate-800">{tr.reason}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        {tr.status === 'PENDING' && canApprove && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDirectApprove(tr)}
                              disabled={approvingTransferId === tr.id}
                              className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-lg text-xs cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                            >
                              {approvingTransferId === tr.id ? (
                                <>
                                  <span className="material-symbols-outlined text-sm animate-spin">
                                    progress_activity
                                  </span>
                                  <span>Aprobando...</span>
                                </>
                              ) : (
                                <span>Aprobar</span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTransferToReject(tr)}
                              className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs cursor-pointer text-center shadow-2xs"
                            >
                              Rechazar
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setTransferDetailItem(tr)}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs cursor-pointer"
                        >
                          Ver detalle
                        </button>
                        {canConfirmDelivery && (
                          <button
                            type="button"
                            onClick={() => setTransferToConfirmDelivery(tr)}
                            className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs cursor-pointer"
                          >
                            Confirmar entrega
                          </button>
                        )}
                        {canConfirmReception && (
                          <button
                            type="button"
                            onClick={() => setTransferToConfirmReception(tr)}
                            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs cursor-pointer"
                          >
                            Confirmar recepción
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: HISTORY OF SESSIONS */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden space-y-4 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              Historial de Turnos de Caja
            </h3>
            <button
              onClick={loadHistory}
              className="text-xs text-slate-500 hover:text-slate-900 flex items-center space-x-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">refresh</span>
              <span>Actualizar</span>
            </button>
          </div>

          {loadingHistory ? (
            <div className="py-16 flex justify-center text-slate-400">
              <span className="material-symbols-outlined animate-spin text-3xl text-indigo-600">
                progress_activity
              </span>
            </div>
          ) : !Array.isArray(historySessions) || historySessions.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-xs">
              No hay turnos registrados para esta tienda.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-3">Caja</th>
                      <th className="py-3 px-3">Usuario Apertura</th>
                      <th className="py-3 px-3">Apertura</th>
                      <th className="py-3 px-3">Cierre</th>
                      <th className="py-3 px-3 text-right">Fondo Inicial</th>
                      <th className="py-3 px-3 text-right">Esperado</th>
                      <th className="py-3 px-3 text-right">Contado</th>
                      <th className="py-3 px-3 text-right">Diferencia</th>
                      <th className="py-3 px-3 text-center">Estado</th>
                      <th className="py-3 px-3 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {historySessions.map((s) => {
                      const diff =
                        s.differenceAmount !== null && s.differenceAmount !== undefined
                          ? Number(s.differenceAmount)
                          : null;
                      const openingCash = Number(s.openingCashAmount || 0);
                      const expectedCash = Number(s.expectedCashAmount || 0);
                      const countedCash =
                        s.countedCashAmount !== null && s.countedCashAmount !== undefined
                          ? Number(s.countedCashAmount)
                          : null;

                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                          onClick={() => setSelectedHistorySessionId(s.id)}
                        >
                          <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                            {s.cashRegister?.name || 'Caja'}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {s.currentResponsibleUser?.name || s.openedByUser?.name || 'Usuario'}
                          </td>
                          <td className="py-3 px-3 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                            {formatDateTime(s.openedAt)}
                          </td>
                          <td className="py-3 px-3 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                            {formatDateTime(s.closedAt)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-medium text-slate-700 whitespace-nowrap">
                            {formatMoney(openingCash)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatMoney(expectedCash)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {countedCash !== null ? formatMoney(countedCash) : '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold whitespace-nowrap">
                            {diff !== null && !isNaN(diff) ? (
                              <span
                                className={
                                  diff < 0
                                    ? 'text-rose-600'
                                    : diff > 0
                                    ? 'text-blue-600'
                                    : 'text-emerald-600'
                                }
                              >
                                {diff > 0 ? '+' : ''}
                                {diff.toFixed(2)}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.status === 'OPEN'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              {s.status === 'OPEN' ? 'ABIERTO' : 'CERRADO'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedHistorySessionId(s.id);
                              }}
                              className="p-1 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                              title="Ver Detalle"
                            >
                              <span className="material-symbols-outlined text-base">visibility</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="lg:hidden space-y-3">
                {historySessions.map((s) => {
                  const diff =
                    s.differenceAmount !== null && s.differenceAmount !== undefined
                      ? Number(s.differenceAmount)
                      : null;
                  const expectedCash = Number(s.expectedCashAmount || 0);
                  const countedCash =
                    s.countedCashAmount !== null && s.countedCashAmount !== undefined
                      ? Number(s.countedCashAmount)
                      : null;

                  return (
                    <div
                      key={s.id}
                      onClick={() => setSelectedHistorySessionId(s.id)}
                      className="p-4 bg-white rounded-xl border border-slate-200 space-y-2 text-xs cursor-pointer hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex justify-between items-center">
                        <strong className="text-sm font-bold text-slate-900">
                          {s.cashRegister?.name || 'Caja'}
                        </strong>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.status === 'OPEN'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {s.status === 'OPEN' ? 'ABIERTO' : 'CERRADO'}
                        </span>
                      </div>
                      <div className="text-slate-500">
                        Cajero: {s.currentResponsibleUser?.name || s.openedByUser?.name || 'Usuario'}
                      </div>
                      <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2 pt-1.5 border-t border-slate-100 font-mono">
                        <div>
                          <span className="text-[10px] text-slate-400 block font-sans">Esperado</span>
                          <strong className="text-slate-900 whitespace-nowrap">
                            {formatMoney(expectedCash)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-sans">Contado</span>
                          <strong className="text-slate-900 whitespace-nowrap">
                            {countedCash !== null ? formatMoney(countedCash) : '-'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-sans">Diferencia</span>
                          <strong
                            className={`whitespace-nowrap ${
                              diff !== null && !isNaN(diff) && diff < 0
                                ? 'text-rose-600'
                                : diff !== null && !isNaN(diff) && diff > 0
                                ? 'text-blue-600'
                                : 'text-emerald-600'
                            }`}
                          >
                            {diff !== null && !isNaN(diff)
                              ? `${diff > 0 ? '+' : ''}${diff.toFixed(2)}`
                              : '-'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* History Pagination */}
              {historyTotalPages > 1 && (
                <div className="flex justify-between items-center pt-3 border-t border-slate-100 text-xs">
                  <span className="text-slate-500">
                    Página {historyPage} de {historyTotalPages}
                  </span>
                  <div className="flex space-x-2">
                    <button
                      disabled={historyPage <= 1}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      Anterior
                    </button>
                    <button
                      disabled={historyPage >= historyTotalPages}
                      onClick={() => setHistoryPage((p) => p + 1)}
                      className="px-3 py-1 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: REGISTERS MANAGEMENT (ADMIN) */}
      {activeTab === 'registers' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* New Register Form */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <span className="material-symbols-outlined text-indigo-600 text-[20px]">add_box</span>
              <span>Nueva Caja en Tienda</span>
            </h3>

            <form onSubmit={handleCreateRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Código Identificador
                </label>
                <input
                  type="text"
                  value={newRegCode}
                  onChange={(e) => setNewRegCode(e.target.value)}
                  placeholder="Ej. CAJA-01, CAJA-NORTE"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 uppercase"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre Descriptivo
                </label>
                <input
                  type="text"
                  value={newRegName}
                  onChange={(e) => setNewRegName(e.target.value)}
                  placeholder="Ej. Caja Principal, Caja Mostrador 2"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={creatingRegister}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-600/30 transition flex items-center justify-center space-x-2 cursor-pointer"
              >
                {creatingRegister ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                    <span>Creando Caja...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-base">save</span>
                    <span>Registrar Caja</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* List of Registers */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center justify-between">
              <span>Cajas Configuradas ({registers.length})</span>
              <button
                onClick={loadRegisters}
                className="text-xs text-slate-500 hover:text-slate-900 flex items-center space-x-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">refresh</span>
                <span>Actualizar</span>
              </button>
            </h3>

            {loadingRegisters ? (
              <div className="py-12 flex justify-center text-slate-400">
                <span className="material-symbols-outlined animate-spin text-3xl text-indigo-600">
                  progress_activity
                </span>
              </div>
            ) : registers.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No hay cajas registradas para esta tienda.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {registers.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <strong className="text-sm font-bold text-slate-900">
                          {r.name}
                        </strong>
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono font-bold">
                          {r.code}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Estado:{' '}
                        <span
                          className={`font-semibold ${
                            r.status === 'ACTIVE'
                              ? 'text-emerald-600'
                              : 'text-slate-400'
                          }`}
                        >
                          {r.status === 'ACTIVE' ? 'Activa' : 'Inactiva'}
                        </span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleRegisterStatus(r)}
                      className={`px-3 py-1 text-xs font-bold rounded-xl transition cursor-pointer ${
                        r.status === 'ACTIVE'
                          ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                      }`}
                    >
                      {r.status === 'ACTIVE' ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALS */}
      <OpenCashModal
        isOpen={isOpenModalOpen}
        onClose={() => setIsOpenModalOpen(false)}
        onSuccess={(createdSession) => {
          showToast('Turno de caja abierto correctamente');
          if (createdSession?.storeId && createdSession.storeId !== selectedStoreId) {
            setSelectedStoreId(createdSession.storeId);
          }
          loadCurrentSession();
          try {
            window.dispatchEvent(new CustomEvent('cash-session-updated'));
          } catch {}
        }}
        currentUser={currentUser}
        stores={stores}
        initialStoreId={selectedStoreId}
        onConfigureRegisters={(targetStoreId) => {
          setIsOpenModalOpen(false);
          onNavigateToStoreRegisters?.(targetStoreId);
        }}
      />

      <CloseCashModal
        isOpen={isCloseModalOpen}
        onClose={() => setIsCloseModalOpen(false)}
        onSuccess={() => {
          showToast('Turno de caja cerrado correctamente');
          loadCurrentSession();
          try {
            window.dispatchEvent(new CustomEvent('cash-session-updated'));
          } catch {}
        }}
        session={currentSession}
      />

      <CashMovementModal
        isOpen={isMovementModalOpen}
        onClose={() => setIsMovementModalOpen(false)}
        onSuccess={() => {
          showToast('Movimiento registrado en caja');
          loadCurrentSession();
          try {
            window.dispatchEvent(new CustomEvent('cash-session-updated'));
          } catch {}
        }}
        session={currentSession}
        summary={sessionSummary}
        defaultType={movementModalType}
        currentUser={currentUser}
      />

      <SessionDetailModal
        isOpen={!!selectedHistorySessionId}
        onClose={() => setSelectedHistorySessionId(null)}
        sessionId={selectedHistorySessionId}
      />

      {/* MODALES DE TRANSFERENCIA DE CAJA (SECCIONES 6, 7, 9, 10, 16) */}
      {showOccupiedModal && currentSession && currentUser && (
        <CashOccupiedModal
          session={currentSession}
          currentUser={currentUser}
          onClose={() => setShowOccupiedModal(false)}
          onRefreshSession={loadCurrentSession}
          onRequestTransfer={() => {
            setShowOccupiedModal(false);
            setShowRequestTransferModal(true);
          }}
          onConfirmReception={(tr) => {
            setShowOccupiedModal(false);
            setTransferToConfirmReception(tr);
          }}
          onManageTransfer={(tr) => {
            setShowOccupiedModal(false);
            if (tr) setTransferToAuthorize(tr);
            else setActiveTab('transfers');
          }}
          onOpenTransfersTab={() => {
            setShowOccupiedModal(false);
            setActiveTab('transfers');
          }}
        />
      )}

      {showRequestTransferModal && currentSession && currentUser && (
        <RequestCashTransferModal
          session={currentSession}
          currentUser={currentUser}
          onClose={() => setShowRequestTransferModal(false)}
          onCreated={(created) => {
            setShowRequestTransferModal(false);
            showToast(
              created.message ||
                'Tu solicitud de transferencia de caja ha sido registrada correctamente.',
            );
            loadCurrentSession();
            if (activeTab === 'transfers') loadTransfers();
            if (
              created.modality === 'NORMAL' &&
              !created.deliveryConfirmedAt &&
              currentUser.id !== created.fromUserId
            ) {
              setTransferToConfirmDelivery(created);
            } else if (
              created.modality === 'NORMAL' &&
              created.deliveryConfirmedAt &&
              currentUser.id === created.toUserId
            ) {
              setTransferToConfirmReception(created);
            } else if (isAdmin) {
              setTransferToAuthorize(created);
            }
          }}
        />
      )}

      {transferToConfirmDelivery && currentUser && (
        <ConfirmDeliveryModal
          transfer={transferToConfirmDelivery}
          currentUser={currentUser}
          onClose={() => setTransferToConfirmDelivery(null)}
          onConfirmed={(updated) => {
            setTransferToConfirmDelivery(null);
            showToast('Entrega de caja confirmada correctamente');
            loadCurrentSession();
            if (activeTab === 'transfers') loadTransfers();
            if (currentUser.id === updated.toUserId) {
              setTransferToConfirmReception(updated);
            }
          }}
        />
      )}

      {transferToAuthorize && (
        <AuthorizeCashTransferModal
          transfer={transferToAuthorize}
          onClose={() => setTransferToAuthorize(null)}
          onUpdated={(updated) => {
            setTransferToAuthorize(null);
            showToast(
              updated.status === 'APPROVED'
                ? 'Transferencia de caja autorizada correctamente'
                : 'Solicitud de transferencia rechazada',
            );
            loadCurrentSession();
            if (activeTab === 'transfers') loadTransfers();
            if (
              updated.status === 'APPROVED' &&
              currentUser?.id === updated.toUserId
            ) {
              setTransferToConfirmReception(updated);
            }
          }}
        />
      )}

      {transferToConfirmReception && currentUser && (
        <ConfirmCashReceptionModal
          transfer={transferToConfirmReception}
          currentUser={currentUser}
          onClose={() => setTransferToConfirmReception(null)}
          onCompleted={(res) => {
            setTransferToConfirmReception(null);
            showToast(
              res.message ||
                'Transferencia completada correctamente. Ahora eres el responsable de la caja y puedes continuar registrando ventas.',
            );
            loadCurrentSession();
            if (activeTab === 'transfers') loadTransfers();
          }}
        />
      )}

      {transferDetailItem && currentUser && (
        <CashTransferDetailModal
          transfer={transferDetailItem}
          currentUser={currentUser}
          onClose={() => setTransferDetailItem(null)}
          onUpdated={(updated) => {
            setTransferDetailItem(updated);
            loadCurrentSession();
            if (activeTab === 'transfers' || activeTab === 'pending_transfers') loadTransfers();
          }}
        />
      )}

      {transferToReject && (
        <RejectCashTransferModal
          transfer={transferToReject}
          onClose={() => setTransferToReject(null)}
          onRejected={() => {
            setTransferToReject(null);
            showToast('Solicitud de transferencia rechazada');
            loadCurrentSession();
            loadTransfers();
          }}
        />
      )}
    </div>
  );
};
