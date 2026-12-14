import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  CashOperatingBlockReason,
  CashOperatingContextResponse,
  CashRegister,
  CashSession,
  CashTransfer,
  Location,
  OtherStoreOpenSessionInfo,
  User,
} from '../types';
import { api } from '../services/api';
import {
  canCashIn,
  canCashOut,
  canCloseCash,
  canCreateSale,
  canOpenCash,
} from './permissions';

export interface ResolvedFrontendCashContext {
  storeId: string | null;
  cashRegisterId: string | null;
  cashRegister: CashRegister | null;
  cashSessionId: string | null;
  status: 'OPEN' | 'CLOSED';
  session: CashSession | null;
  openedByUserId: string | null;
  openedBy: { id: string; name: string; email?: string | null } | null;
  currentOperatorId: string | null;
  currentOperator: { id: string; name: string; email?: string | null } | null;
  isSessionOpen: boolean;
  isCurrentOperator: boolean;
  isOccupiedByOtherUser: boolean;
  canOperate: boolean;
  canSell: boolean;
  canCashIn: boolean;
  canCashOut: boolean;
  canClose: boolean;
  canOpenRegister: boolean;
  blockReason: CashOperatingBlockReason;
  blockMessage: string | null;
  pendingTransfer: CashTransfer | null;
  otherStoreOpenSessions: OtherStoreOpenSessionInfo[];
}

/**
 * Filtro único oficial para obtener ubicaciones de tipo tienda (STORE) activas.
 * Evita divergencias entre POS, Caja y selector global.
 */
export function getActiveStoreLocations(locations: Location[] = []): Location[] {
  return (locations || []).filter(
    (loc) => loc.active && (loc.type === 'STORE' || !loc.type),
  );
}

/**
 * Determina el ID del responsable operativo actual de una CashSession.
 * `currentResponsibleUserId` es la fuente de verdad operativa; `openedByUserId`
 * solo actúa como respaldo para registros legados sin `currentResponsibleUserId`.
 */
export function getSessionCurrentOperatorId(
  session?: Partial<CashSession> | null,
): string | null {
  if (!session) return null;
  if (session.currentResponsibleUserId) {
    return String(session.currentResponsibleUserId);
  }
  if (session.openedByUserId) {
    return String(session.openedByUserId);
  }
  return null;
}

/**
 * Normaliza y resuelve el contexto operativo de caja a partir de la respuesta
 * canónica del backend (`GET /api/cash/sessions/current?storeId=...`) o de un
 * objeto `CashSession | null` legado (p. ej. en pruebas unitarias).
 *
 * Garantiza en un único lugar:
 * - Tienda seleccionada obligatoria (`selectedStoreId === session.storeId`).
 * - Ninguna sesión de otra tienda puede habilitar ventas/movimientos en la tienda actual.
 * - `canOperate`, `canSell`, `canCashIn`, `canCashOut`, `canClose` consistentes entre POS y Caja.
 */
export function resolveCashOperatingContext(
  rawResponse:
    | (Partial<CashOperatingContextResponse> & Partial<CashSession>)
    | null
    | undefined,
  params: {
    selectedStoreId?: string | null;
    currentUser?: User | null;
  },
): ResolvedFrontendCashContext {
  const trimmedStoreId =
    typeof params.selectedStoreId === 'string' && params.selectedStoreId.trim()
      ? params.selectedStoreId.trim()
      : null;
  const currentUser = params.currentUser;
  const allowOpenRegister =
    currentUser === undefined ? true : canOpenCash(currentUser);

  if (!trimmedStoreId) {
    return {
      storeId: null,
      cashRegisterId: null,
      cashRegister: null,
      cashSessionId: null,
      status: 'CLOSED',
      session: null,
      openedByUserId: null,
      openedBy: null,
      currentOperatorId: null,
      currentOperator: null,
      isSessionOpen: false,
      isCurrentOperator: false,
      isOccupiedByOtherUser: false,
      canOperate: false,
      canSell: false,
      canCashIn: false,
      canCashOut: false,
      canClose: false,
      canOpenRegister: allowOpenRegister,
      blockReason: 'STORE_REQUIRED',
      blockMessage: 'Debes seleccionar una tienda para operar caja o registrar ventas.',
      pendingTransfer: null,
      otherStoreOpenSessions: rawResponse?.otherStoreOpenSessions || [],
    };
  }

  // Respuesta vacía o respuesta canónica sin sesión abierta en la tienda seleccionada
  const isCanonicalNoSession =
    rawResponse &&
    'cashSessionId' in rawResponse &&
    rawResponse.cashSessionId === null &&
    !rawResponse.id;

  if (!rawResponse || isCanonicalNoSession) {
    const backendBlockReason =
      (rawResponse?.blockReason as CashOperatingBlockReason | undefined) ||
      'NO_OPEN_SESSION_FOR_SELECTED_STORE';
    const backendBlockMessage =
      rawResponse?.blockMessage ||
      'No existe una caja abierta para la tienda seleccionada.';

    return {
      storeId: trimmedStoreId,
      cashRegisterId: rawResponse?.cashRegisterId || null,
      cashRegister: rawResponse?.cashRegister || null,
      cashSessionId: null,
      status: 'CLOSED',
      session: null,
      openedByUserId: null,
      openedBy: null,
      currentOperatorId: null,
      currentOperator: null,
      isSessionOpen: false,
      isCurrentOperator: false,
      isOccupiedByOtherUser: false,
      canOperate: false,
      canSell: false,
      canCashIn: false,
      canCashOut: false,
      canClose: false,
      canOpenRegister: allowOpenRegister,
      blockReason: backendBlockReason,
      blockMessage: backendBlockMessage,
      pendingTransfer: null,
      otherStoreOpenSessions: rawResponse?.otherStoreOpenSessions || [],
    };
  }

  // Extraer la entidad CashSession real
  const sessionCandidate: CashSession | null =
    (rawResponse.session as CashSession | undefined) ||
    (rawResponse.id ? (rawResponse as unknown as CashSession) : null);

  if (!sessionCandidate) {
    return {
      storeId: trimmedStoreId,
      cashRegisterId: rawResponse.cashRegisterId || null,
      cashRegister: rawResponse.cashRegister || null,
      cashSessionId: null,
      status: 'CLOSED',
      session: null,
      openedByUserId: null,
      openedBy: null,
      currentOperatorId: null,
      currentOperator: null,
      isSessionOpen: false,
      isCurrentOperator: false,
      isOccupiedByOtherUser: false,
      canOperate: false,
      canSell: false,
      canCashIn: false,
      canCashOut: false,
      canClose: false,
      canOpenRegister: allowOpenRegister,
      blockReason:
        (rawResponse.blockReason as CashOperatingBlockReason | undefined) ||
        'NO_OPEN_SESSION_FOR_SELECTED_STORE',
      blockMessage:
        rawResponse.blockMessage ||
        'No existe una caja abierta para la tienda seleccionada.',
      pendingTransfer: null,
      otherStoreOpenSessions: rawResponse.otherStoreOpenSessions || [],
    };
  }

  // INVARIANTE CRÍTICO: Si la sesión devuelta pertenece a OTRA tienda distinta de `trimmedStoreId`,
  // descartarla inmediatamente como sesión activa de esta tienda y registrarla en `otherStoreOpenSessions`.
  if (sessionCandidate.storeId && sessionCandidate.storeId !== trimmedStoreId) {
    const otherList = [...(rawResponse.otherStoreOpenSessions || [])];
    const opId = getSessionCurrentOperatorId(sessionCandidate);
    if (
      currentUser?.id &&
      opId === currentUser.id &&
      !otherList.some((o) => o.cashSessionId === sessionCandidate.id)
    ) {
      otherList.push({
        cashSessionId: sessionCandidate.id,
        storeId: sessionCandidate.storeId,
        storeName: sessionCandidate.store?.name || sessionCandidate.storeId,
        cashRegisterId: sessionCandidate.cashRegisterId,
        cashRegisterName: sessionCandidate.cashRegister?.name || 'Caja',
      });
    }

    return {
      storeId: trimmedStoreId,
      cashRegisterId: null,
      cashRegister: null,
      cashSessionId: null,
      status: 'CLOSED',
      session: null,
      openedByUserId: null,
      openedBy: null,
      currentOperatorId: null,
      currentOperator: null,
      isSessionOpen: false,
      isCurrentOperator: false,
      isOccupiedByOtherUser: false,
      canOperate: false,
      canSell: false,
      canCashIn: false,
      canCashOut: false,
      canClose: false,
      canOpenRegister: allowOpenRegister,
      blockReason: 'NO_OPEN_SESSION_FOR_SELECTED_STORE',
      blockMessage: 'No existe una caja abierta para la tienda seleccionada.',
      pendingTransfer: null,
      otherStoreOpenSessions: otherList,
    };
  }

  const isSessionOpen = sessionCandidate.status === 'OPEN';
  const currentOperatorId =
    rawResponse.currentOperatorId ||
    getSessionCurrentOperatorId(sessionCandidate);
  const currentOperator =
    rawResponse.currentOperator ||
    sessionCandidate.currentResponsibleUser ||
    (!sessionCandidate.currentResponsibleUserId
      ? sessionCandidate.openedByUser || null
      : null);

  const openedByUserId =
    rawResponse.openedByUserId || sessionCandidate.openedByUserId || null;
  const openedBy =
    rawResponse.openedBy || sessionCandidate.openedByUser || null;

  let isCurrentOperator = false;
  if (currentUser === null) {
    isCurrentOperator = false;
  } else if (currentUser?.id) {
    isCurrentOperator = currentOperatorId
      ? currentOperatorId === currentUser.id
      : true;
  } else {
    // Modo standalone sin usuario explícito en pruebas unitarias legadas de POS
    isCurrentOperator = !currentOperatorId;
  }

  const isOccupiedByOtherUser = Boolean(
    isSessionOpen &&
      currentUser?.id &&
      currentOperatorId &&
      currentOperatorId !== currentUser.id,
  );

  const canOperate = Boolean(isSessionOpen && isCurrentOperator);

  const hasPosPermission =
    currentUser === undefined
      ? true
      : currentUser === null
        ? false
        : currentUser.role === 'Cajero' &&
            Array.isArray(currentUser.permissions) &&
            !currentUser.permissions.some((p) => p.startsWith('sales.'))
          ? true
          : canCreateSale(currentUser);

  const allowCashInPerm = currentUser ? canCashIn(currentUser) : false;
  const allowCashOutPerm = currentUser ? canCashOut(currentUser) : false;
  const allowClosePerm = currentUser ? canCloseCash(currentUser) : false;
  const isAdmin = currentUser?.role === 'Administrador';

  const canSell =
    typeof rawResponse.canSell === 'boolean' && currentUser?.id
      ? Boolean(rawResponse.canSell && canOperate && hasPosPermission)
      : Boolean(canOperate && hasPosPermission);

  const resolvedCanCashIn = Boolean(canOperate && allowCashInPerm);
  const resolvedCanCashOut = Boolean(canOperate && allowCashOutPerm);
  const resolvedCanClose = Boolean(
    isSessionOpen && ((isCurrentOperator && allowClosePerm) || isAdmin),
  );

  const pendingTransfer =
    rawResponse.pendingTransfer || sessionCandidate.activeTransfer || null;

  let blockReason: CashOperatingBlockReason = 'NONE';
  let blockMessage: string | null = null;

  if (currentUser === null) {
    blockReason = 'UNAUTHENTICATED';
    blockMessage = 'Debes iniciar sesión para operar la caja.';
  } else if (!isSessionOpen) {
    blockReason = 'NO_OPEN_SESSION_FOR_SELECTED_STORE';
    blockMessage = 'No existe una caja abierta para la tienda seleccionada.';
  } else if (isOccupiedByOtherUser) {
    blockReason = 'OCCUPIED_BY_OTHER_USER';
    const operatorName = currentOperator?.name || 'otro operador';
    blockMessage = `La caja está siendo operada por ${operatorName}.`;
  } else if (!hasPosPermission) {
    blockReason = 'INSUFFICIENT_POS_PERMISSIONS';
    blockMessage =
      'No cuentas con permisos para registrar ventas en el Punto de Venta.';
  }

  const normalizedSession: CashSession = {
    ...sessionCandidate,
    currentResponsibleUserId:
      currentOperatorId || sessionCandidate.currentResponsibleUserId,
    currentResponsibleUser:
      currentOperator || sessionCandidate.currentResponsibleUser,
    activeTransfer: pendingTransfer,
  };

  return {
    storeId: trimmedStoreId,
    cashRegisterId: normalizedSession.cashRegisterId,
    cashRegister: normalizedSession.cashRegister || null,
    cashSessionId: normalizedSession.id,
    status: isSessionOpen ? 'OPEN' : 'CLOSED',
    session: normalizedSession,
    openedByUserId,
    openedBy,
    currentOperatorId,
    currentOperator,
    isSessionOpen,
    isCurrentOperator,
    isOccupiedByOtherUser,
    canOperate,
    canSell,
    canCashIn: resolvedCanCashIn,
    canCashOut: resolvedCanCashOut,
    canClose: resolvedCanClose,
    canOpenRegister: allowOpenRegister,
    blockReason,
    blockMessage,
    pendingTransfer,
    otherStoreOpenSessions: rawResponse.otherStoreOpenSessions || [],
  };
}

/**
 * Hook centralizado para sincronizar tienda seleccionada, sesión operativa,
 * invalidación inmediata ante cambio de tienda o cambio de usuario (login/logout),
 * y suscripción a eventos `cash-session-updated`.
 */
export function useCashOperatingContext(options: {
  stores: Location[];
  currentUser?: User | null;
  selectedStoreId?: string;
  onSelectStoreId?: (storeId: string) => void;
}) {
  const {
    stores,
    currentUser,
    selectedStoreId: controlledStoreId,
    onSelectStoreId,
  } = options;

  const [internalStoreId, setInternalStoreId] = useState<string>(() => {
    if (controlledStoreId && stores.some((s) => s.id === controlledStoreId)) {
      return controlledStoreId;
    }
    return stores.length > 0 ? stores[0].id : '';
  });

  const isControlled = controlledStoreId !== undefined;
  const effectiveStoreId = isControlled ? controlledStoreId : internalStoreId;

  const setSelectedStoreId = useCallback(
    (nextStoreId: string) => {
      if (!isControlled) {
        setInternalStoreId(nextStoreId);
      }
      onSelectStoreId?.(nextStoreId);
    },
    [isControlled, onSelectStoreId],
  );

  // Garantizar que siempre haya una tienda válida seleccionada cuando existen tiendas activas
  useEffect(() => {
    if (
      stores.length > 0 &&
      (!effectiveStoreId || !stores.some((s) => s.id === effectiveStoreId))
    ) {
      setSelectedStoreId(stores[0].id);
    }
  }, [stores, effectiveStoreId, setSelectedStoreId]);

  const [rawSessionData, setRawSessionData] = useState<any>(null);
  const [fetchedForKey, setFetchedForKey] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(Boolean(effectiveStoreId));
  const requestSeqRef = useRef<number>(0);

  const currentUserKey =
    currentUser === undefined
      ? '__standalone__'
      : currentUser === null
        ? '__anon__'
        : currentUser.id;
  const activeContextKey = `${currentUserKey}::${effectiveStoreId || ''}`;

  // Al cambiar de tienda o de usuario autenticado (logout/login), invalidar de inmediato cualquier sesión anterior
  const effectiveRawData =
    fetchedForKey === activeContextKey ? rawSessionData : null;

  const refreshCashContext = useCallback(async () => {
    if (!effectiveStoreId || currentUser === null) {
      requestSeqRef.current += 1;
      setRawSessionData(null);
      setFetchedForKey(activeContextKey);
      setLoading(false);
      return null;
    }

    const seq = ++requestSeqRef.current;
    const targetKey = `${currentUserKey}::${effectiveStoreId}`;
    setLoading(true);

    try {
      const response = await api.getCurrentCashSession(effectiveStoreId);
      if (seq !== requestSeqRef.current) {
        return null;
      }
      setRawSessionData(response);
      setFetchedForKey(targetKey);
      return response;
    } catch {
      if (seq === requestSeqRef.current) {
        setRawSessionData(null);
        setFetchedForKey(targetKey);
      }
      return null;
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [effectiveStoreId, currentUser, currentUserKey, activeContextKey]);

  // Refetch automático al montar, al cambiar tienda o al cambiar usuario autenticado
  useEffect(() => {
    setRawSessionData(null);
    refreshCashContext();
  }, [refreshCashContext]);

  // Escuchar eventos reactivos globales de apertura, cierre o transferencia de caja
  useEffect(() => {
    const handleCashUpdated = () => {
      refreshCashContext();
    };
    window.addEventListener('cash-session-updated', handleCashUpdated);
    return () => {
      window.removeEventListener('cash-session-updated', handleCashUpdated);
    };
  }, [refreshCashContext]);

  const operatingContext = useMemo(
    () =>
      resolveCashOperatingContext(effectiveRawData, {
        selectedStoreId: effectiveStoreId,
        currentUser,
      }),
    [effectiveRawData, effectiveStoreId, currentUser],
  );

  const selectedStore = useMemo(
    () => stores.find((s) => s.id === effectiveStoreId) || null,
    [stores, effectiveStoreId],
  );

  return {
    selectedStoreId: effectiveStoreId,
    selectedStore,
    setSelectedStoreId,
    operatingContext,
    loadingCashContext: loading || (Boolean(effectiveStoreId) && currentUser !== null && fetchedForKey !== activeContextKey),
    refreshCashContext,
  };
}
