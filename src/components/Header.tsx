import React, { useState } from 'react';
import { User, CashTransfer } from '../types';
import { hasPermission, canApproveCashTransfers } from '../utils/permissions';

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onNewClient?: () => void;
  user: User | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  onNavigateToAdminSecret?: () => void;
  onFilterClientsWithDebt?: () => void;
  onViewPaymentsHistory?: () => void;
  todayPaymentsCount?: number;
  todayPaymentsTotal?: number;
  clientsAtLimitCount?: number;
  clientsAtLimitNames?: string[];
  pendingTransfersCount?: number;
  pendingTransfersList?: CashTransfer[];
  onNavigateToPendingTransfers?: (transfer?: CashTransfer) => void;
  myLatestTransferNotification?: {
    status: 'APPROVED' | 'REJECTED';
    transferNumber: string;
  } | null;
  onRefreshNotifications?: () => void;
  onOpenMobileSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  setSearchQuery,
  onNewClient,
  user,
  onOpenLogin,
  onLogout,
  onNavigateToAdminSecret,
  onFilterClientsWithDebt,
  onViewPaymentsHistory,
  todayPaymentsCount = 0,
  todayPaymentsTotal = 0,
  clientsAtLimitCount = 0,
  clientsAtLimitNames = [],
  pendingTransfersCount = 0,
  pendingTransfersList = [],
  onNavigateToPendingTransfers,
  myLatestTransferNotification = null,
  onRefreshNotifications,
  onOpenMobileSidebar,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const canViewCreditAlerts = Boolean(
    user &&
      (user.role === 'Administrador' ||
        hasPermission(user, 'client.manage', 'credit.manage', 'client.view')),
  );

  const canViewPaymentsAlert = Boolean(
    user &&
      (user.role === 'Administrador' ||
        hasPermission(user, 'cash.view', 'sales.view')),
  );

  const totalUserNotifications =
    pendingTransfersList.length +
    (myLatestTransferNotification ? 1 : 0) +
    (canViewCreditAlerts && clientsAtLimitCount > 0 ? 1 : 0) +
    (canViewPaymentsAlert && todayPaymentsCount > 0 ? 1 : 0);

  const getClientsAtLimitMessage = () => {
    if (clientsAtLimitCount === 0) {
      return "Ningún cliente requiere revisión de saldo actualmente.";
    }
    if (clientsAtLimitNames.length === 0) {
      return `${clientsAtLimitCount} cliente(s) requiere(n) revisión de saldo.`;
    }
    const maxNamesToShow = 2;
    const showingNames = clientsAtLimitNames.slice(0, maxNamesToShow);
    const extraCount = clientsAtLimitCount - showingNames.length;

    let namesStr = '';
    if (showingNames.length === 1) {
      namesStr = showingNames[0];
    } else if (showingNames.length === 2) {
      namesStr = `${showingNames[0]} y ${showingNames[1]}`;
    }

    if (extraCount > 0) {
      return `${namesStr} y ${extraCount} más requieren revisión de saldo.`;
    } else {
      return `${namesStr} requiere(n) revisión de saldo.`;
    }
  };

  return (
    <>
      <header className="flex justify-between items-center px-3 sm:px-4 md:px-8 py-3 w-full sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 h-16 shadow-2xs gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Mobile Drawer Trigger (Hamburger) */}
          {onOpenMobileSidebar && (
            <button
              onClick={onOpenMobileSidebar}
              className="md:hidden min-w-[40px] min-h-[40px] p-1.5 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              title="Abrir menú lateral"
              aria-label="Abrir menú lateral"
            >
              <span className="material-symbols-outlined text-[24px]">menu</span>
            </button>
          )}

          <div className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-sm font-bold shadow-xs shrink-0">
              POS
            </span>
            <span className="truncate">CrediManage</span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3 relative shrink-0">
          <div className="flex gap-0.5 sm:gap-1">
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                if (!showNotifications && onRefreshNotifications) {
                  onRefreshNotifications();
                }
              }}
              className="min-w-[40px] min-h-[40px] p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer relative flex items-center justify-center"
              title="Notificaciones"
              aria-label="Notificaciones del sistema"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {user && totalUserNotifications > 0 && (
                <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full border border-white shadow-2xs">
                  {totalUserNotifications}
                </span>
              )}
            </button>

            <button
              onClick={() => setShowHelpModal(true)}
              className="min-w-[40px] min-h-[40px] p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer flex items-center justify-center"
              title="Ayuda y Operaciones POS"
              aria-label="Ayuda y manual operativo POS"
            >
              <span className="material-symbols-outlined text-[20px]">help</span>
            </button>
          </div>

          {/* User Profile Avatar & Dropdown */}
          <div className="relative">
            {user ? (
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center gap-1.5 p-1 rounded-full border border-slate-200 hover:ring-2 hover:ring-indigo-500/20 transition-all cursor-pointer"
                title={`Perfil de ${user.name}`}
                aria-label={`Perfil de ${user.name} (${user.role})`}
              >
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                    {user.name.charAt(0)}
                  </div>
                )}
              </button>
            ) : (
              <button
                onClick={onOpenLogin}
                className="min-h-[38px] bg-slate-100 text-slate-700 font-semibold text-xs px-3 sm:px-3.5 py-2 rounded-xl hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Iniciar Sesión"
              >
                Iniciar Sesión
              </button>
            )}

            {/* Profile Menu Dropdown */}
            {showProfileMenu && user && (
              <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl border border-slate-200 shadow-lg py-2 z-50">
                <div className="px-4 py-3 border-b border-slate-100">
                  <p className="font-bold text-slate-900 text-xs break-words">{user.name}</p>
                  <p className="text-slate-500 text-[11px] break-all">{user.email}</p>
                  <span className="inline-block mt-1.5 px-2 py-0.5 bg-indigo-50 text-indigo-700 font-semibold text-[10px] rounded-full">
                    Rol: {user.role}
                  </span>
                </div>

                {/* Admin panel option hidden by request while retaining underlying functionality */}
                {/* {user.role === 'Administrador' && onNavigateToAdminSecret && (
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onNavigateToAdminSecret();
                    }}
                    className="w-full text-left px-4 py-2.5 text-xs text-indigo-600 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-semibold"
                  >
                    <span className="material-symbols-outlined text-[18px]">admin_panel_settings</span>
                    Panel Administrativo
                  </button>
                )} */}

                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    onLogout();
                  }}
                  className="w-full min-h-[40px] text-left px-4 py-2.5 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer font-semibold"
                >
                  <span className="material-symbols-outlined text-[18px]">logout</span>
                  Cerrar Sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6">
            <div className="flex justify-between items-center gap-2 mb-4 border-b border-slate-100 pb-3">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                Manual Operativo CrediManage POS
              </h3>
              <button
                onClick={() => setShowHelpModal(false)}
                className="min-w-[36px] min-h-[36px] text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0"
                title="Cerrar manual operativo"
                aria-label="Cerrar manual operativo"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <p><strong>1. Buscar Cliente:</strong> Utilice la barra superior para buscar por nombre, teléfono o código CLI-XXXX.</p>
              <p><strong>2. Estado de Cuenta:</strong> Presione el icono <span className="material-symbols-outlined text-[16px] inline-block align-middle">visibility</span> en la tabla de clientes para ver el límite de crédito, compras y abonos.</p>
              <p><strong>3. Registrar Abono:</strong> Dentro del Estado de Cuenta, haga clic en "Registrar Abono" o "Liquidar Adeudo". Pre-visualizará el nuevo saldo antes de confirmar.</p>
              <p><strong>4. Reglas de Borrado:</strong> No se permite eliminar clientes con saldo diferente de 0. Para preservar el historial contable, el sistema desactiva automáticamente a clientes con movimientos.</p>
              <p><strong>5. Credenciales Demo:</strong></p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-500 break-all">
                <li>Administrador: <code>admin@credimanage.pos</code> / <code>admin123</code></li>
                <li>Cajero: <code>cajero@credimanage.pos</code> / <code>cajero123</code></li>
              </ul>
            </div>
            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowHelpModal(false)}
                className="w-full sm:w-auto min-h-[40px] bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-xl font-bold text-xs cursor-pointer transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Drawer */}
      {showNotifications && (
        <div
          data-testid="notifications-drawer"
          className="fixed right-3 sm:right-4 md:right-8 top-[calc(4rem+env(safe-area-inset-top,0px)+0.35rem)] w-[calc(100vw-1.5rem)] max-w-sm sm:w-88 max-h-[75vh] overflow-y-auto bg-white rounded-2xl border border-slate-200/80 shadow-2xl p-4 z-50"
        >
          <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2">
            <h4 className="font-bold text-xs text-slate-900">Notificaciones del Sistema</h4>
            <button
              onClick={() => setShowNotifications(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer text-xs font-semibold"
              title="Cerrar notificaciones"
              aria-label="Cerrar notificaciones"
            >
              Cerrar
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {/* Notificaciones personalizadas según el rol y la petición del usuario */}
            {pendingTransfersList.length > 0 && (
              <div className="space-y-2">
                {pendingTransfersList.map((tr) => {
                  const isReceiver = user && tr.toUserId === user.id;
                  const isSender = user && tr.fromUserId === user.id && tr.toUserId !== user.id;

                  let title = 'Nueva solicitud de transferencia de caja';
                  let message = `${tr.toUser?.name || tr.toUserId} solicita operar: ${tr.cashRegister?.name || 'Caja'}${tr.store?.name ? ` - ${tr.store.name}` : ''}`;
                  let btnText = 'Ver solicitud';
                  let icon = 'swap_horiz';
                  let bgClass = 'bg-amber-50 hover:bg-amber-100/90 text-amber-900 border-amber-200/80';
                  let btnClass = 'bg-amber-600 hover:bg-amber-700 text-white';

                  if (isReceiver) {
                    if (tr.status === 'APPROVED') {
                      title = '¡Transferencia autorizada!';
                      message = `Tu solicitud para operar ${tr.cashRegister?.name || 'Caja'} fue aprobada. Ya puedes realizar el arqueo y confirmar la recepción.`;
                      btnText = 'Confirmar recepción';
                      icon = 'check_circle';
                      bgClass = 'bg-emerald-50 hover:bg-emerald-100/90 text-emerald-900 border-emerald-200/80';
                      btnClass = 'bg-emerald-600 hover:bg-emerald-700 text-white';
                    } else {
                      title = 'Tu solicitud de transferencia';
                      message = `Solicitaste operar ${tr.cashRegister?.name || 'Caja'}${tr.store?.name ? ` - ${tr.store.name}` : ''}. En espera de ${tr.modality === 'EXCEPTIONAL' ? 'autorización del Administrador' : 'confirmación de entrega'}.`;
                      btnText = 'Ver estado';
                      icon = 'schedule';
                      bgClass = 'bg-blue-50 hover:bg-blue-100/90 text-blue-900 border-blue-200/80';
                      btnClass = 'bg-blue-600 hover:bg-blue-700 text-white';
                    }
                  } else if (isSender) {
                    title = 'Solicitud de relevo en tu caja';
                    message =
                      tr.modality === 'NORMAL' && !tr.deliveryConfirmedAt
                        ? `${tr.toUser?.name || 'Otro cajero'} solicita recibir tu turno en ${tr.cashRegister?.name || 'Caja'}. Debes confirmar la entrega.`
                        : `Se solicitó un relevo sobre tu turno en ${tr.cashRegister?.name || 'Caja'} por ${tr.toUser?.name || 'otro usuario'}.`;
                    btnText = tr.modality === 'NORMAL' && !tr.deliveryConfirmedAt ? 'Confirmar entrega' : 'Ver detalle';
                    icon = 'assignment_return';
                    bgClass = 'bg-amber-50 hover:bg-amber-100/90 text-amber-900 border-amber-200/80';
                    btnClass = 'bg-amber-600 hover:bg-amber-700 text-white';
                  }

                  return (
                    <div
                      key={tr.id}
                      className={`p-2.5 rounded-xl border transition-all space-y-1.5 ${bgClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-[11px] flex items-center gap-1 min-w-0">
                          <span className="material-symbols-outlined text-[15px] shrink-0">{icon}</span>
                          <span className="break-words">{title}</span>
                        </p>
                        <span className="font-mono text-[10px] font-bold bg-white/70 px-1.5 py-0.5 rounded border border-black/5 shrink-0">
                          #{tr.requestNumber}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-90 leading-relaxed break-words">{message}</p>
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotifications(false);
                            if (onNavigateToPendingTransfers) onNavigateToPendingTransfers(tr);
                          }}
                          className={`px-2.5 py-1 font-bold rounded-lg text-[10px] cursor-pointer flex items-center gap-1 shadow-2xs transition-colors ${btnClass}`}
                        >
                          <span>{btnText}</span>
                          <span className="material-symbols-outlined text-[12px]">arrow_forward</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Notificación de resolución al solicitante cuando se aprueba o rechaza (Sección 20) */}
            {myLatestTransferNotification && (
              <div
                className={`p-2.5 rounded-xl border transition-all text-left ${
                  myLatestTransferNotification.status === 'APPROVED'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">
                    {myLatestTransferNotification.status === 'APPROVED' ? 'check_circle' : 'cancel'}
                  </span>
                  <p className="font-bold text-[11px]">
                    {myLatestTransferNotification.status === 'APPROVED'
                      ? 'Tu solicitud de transferencia de caja fue aprobada.'
                      : 'Tu solicitud fue rechazada.'}
                  </p>
                </div>
                <p className="text-[10px] text-slate-600 mt-1 font-mono">
                  Solicitud #{myLatestTransferNotification.transferNumber}
                </p>
              </div>
            )}

            {/* Alerta de clientes al límite de crédito: visible solo para Administrador o roles con gestión de crédito */}
            {canViewCreditAlerts && clientsAtLimitCount > 0 && (
              <button
                onClick={() => {
                  setShowNotifications(false);
                  if (onFilterClientsWithDebt) onFilterClientsWithDebt();
                }}
                className="w-full text-left p-2.5 bg-rose-50 hover:bg-rose-100/90 text-rose-900 rounded-xl border border-rose-200/80 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold group-hover:underline">
                    {clientsAtLimitCount} {clientsAtLimitCount === 1 ? 'Cliente' : 'Clientes'} al límite de crédito
                  </p>
                  <span className="material-symbols-outlined text-[16px] text-rose-600 group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </div>
                <p className="text-[11px] text-rose-700 mt-0.5">{getClientsAtLimitMessage()}</p>
              </button>
            )}

            {/* Abonos del día: visible para Administrador o personal con acceso a caja/ventas */}
            {canViewPaymentsAlert && todayPaymentsCount > 0 && (
              <button
                onClick={() => {
                  setShowNotifications(false);
                  if (onViewPaymentsHistory) onViewPaymentsHistory();
                }}
                className="w-full text-left p-2.5 bg-emerald-50 hover:bg-emerald-100/90 text-emerald-900 rounded-xl border border-emerald-200/80 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold group-hover:underline">
                    {todayPaymentsCount} {todayPaymentsCount === 1 ? 'Abono registrado' : 'Abonos registrados'} hoy
                  </p>
                  <span className="material-symbols-outlined text-[16px] text-emerald-600 group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </div>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  Total acumulado en caja: S/ {todayPaymentsTotal.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Soles Peruanos.
                </p>
              </button>
            )}

            {/* Estado vacío cuando no hay notificaciones pertinentes para el usuario */}
            {totalUserNotifications === 0 && (
              <div className="py-6 px-4 text-center text-slate-500 space-y-1">
                <span className="material-symbols-outlined text-slate-300 text-[28px] block mx-auto">
                  notifications_off
                </span>
                <p className="font-bold text-xs text-slate-700">Sin notificaciones pendientes</p>
                <p className="text-[11px] text-slate-400">
                  No tienes solicitudes ni alertas que requieran tu atención en este momento.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
