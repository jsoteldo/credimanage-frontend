import React, { useState, useEffect } from 'react';
import { Client } from '../types';
import { api } from '../services/api';
import {
  interpolateWhatsAppTemplate,
  DEFAULT_WHATSAPP_REMINDER_TEMPLATE,
} from '../utils/whatsappReminder';

interface PaymentRemindersModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
  onPayClient: (client: Client) => void;
  onAddDebtClient: (client: Client) => void;
  onViewStatement: (client: Client) => void;
  onOpenReminderConfig?: () => void;
}

export const PaymentRemindersModal: React.FC<PaymentRemindersModalProps> = ({
  isOpen,
  onClose,
  clients,
  onPayClient,
  onAddDebtClient,
  onViewStatement,
  onOpenReminderConfig,
}) => {
  const [filterPeriod, setFilterPeriod] = useState<string>('TODOS');
  const [statusFilter, setStatusFilter] = useState<'HOY_VENCIDO' | 'PROXIMOS' | 'TODOS'>('HOY_VENCIDO');
  const [reminderTemplate, setReminderTemplate] = useState<string>(
    DEFAULT_WHATSAPP_REMINDER_TEMPLATE,
  );
  const [clientForWhatsApp, setClientForWhatsApp] = useState<Client | null>(null);
  const [sendWhatsAppMessage, setSendWhatsAppMessage] = useState<string>('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      api
        .getWhatsAppReminderConfig()
        .then((cfg) => {
          if (cfg && cfg.template) {
            setReminderTemplate(cfg.template);
          }
        })
        .catch((err) => {
          console.warn('Usando plantilla predeterminada de WhatsApp:', err);
        });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  // Filter clients with debt (> 0) and active status
  const debtClients = clients.filter((c) => c.status === 'Activo' && c.currentBalance > 0);

  // Categorize based on due date
  const dueTodayOrOverdue = debtClients.filter((c) => {
    if (!c.nextDueDate) return false;
    return c.nextDueDate <= todayStr;
  });

  const upcoming7Days = debtClients.filter((c) => {
    if (!c.nextDueDate) return false;
    const future = new Date();
    future.setDate(future.getDate() + 7);
    const futureStr = future.toISOString().split('T')[0];
    return c.nextDueDate > todayStr && c.nextDueDate <= futureStr;
  });

  // Filtered list for current selection
  let displayedClients = debtClients;
  if (statusFilter === 'HOY_VENCIDO') {
    displayedClients = dueTodayOrOverdue;
  } else if (statusFilter === 'PROXIMOS') {
    displayedClients = upcoming7Days;
  }

  if (filterPeriod !== 'TODOS') {
    displayedClients = displayedClients.filter((c) => c.paymentPeriod === filterPeriod);
  }

  // Send WhatsApp reminder helper: validates phone & opens confirmation modal with editable text
  const handleWhatsAppReminder = (client: Client) => {
    setPhoneError(null);
    const rawPhone = client.phone || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.trim() === '') {
      setPhoneError('El cliente no tiene un número de teléfono registrado.');
      return;
    }
    const initialText = interpolateWhatsAppTemplate(reminderTemplate, client);
    setClientForWhatsApp(client);
    setSendWhatsAppMessage(initialText);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-2.5 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl my-2 sm:my-6 overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[90vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 bg-slate-50 flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-2.5 shrink-0">
          <div className="order-1 flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
              <span className="material-symbols-outlined text-[22px] sm:text-[24px]">notifications_active</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight leading-snug">
                Recordatorios y Calendario de Cobranzas
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium leading-snug">
                Gestión de fechas límite y periodos de cobro de clientes con deuda activa.
              </p>
            </div>
          </div>
          {onOpenReminderConfig && (
            <button
              type="button"
              onClick={onOpenReminderConfig}
              className="order-3 sm:order-2 w-full sm:w-auto min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
              title="Configurar plantilla predeterminada de mensajes de cobranza por WhatsApp"
            >
              <span className="material-symbols-outlined text-[16px]">tune</span>
              <span>Configurar Plantilla</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="order-2 sm:order-3 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center shrink-0"
            title="Cerrar modal"
            aria-label="Cerrar modal"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Controlled Phone Error Banner */}
        {phoneError && (
          <div className="mx-4 sm:mx-6 mt-3 sm:mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-rose-600 shrink-0">error</span>
            <span className="flex-1">{phoneError}</span>
            <button
              type="button"
              onClick={() => setPhoneError(null)}
              className="text-rose-500 hover:text-rose-700 cursor-pointer p-1"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        )}

        {/* Top Summary Badges */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-slate-50/60 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 shrink-0">
          <button
            onClick={() => setStatusFilter('HOY_VENCIDO')}
            className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              statusFilter === 'HOY_VENCIDO'
                ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-500/20'
                : 'bg-white border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                Cobrar Hoy / Vencidos
              </div>
              <div className="text-base sm:text-lg font-black text-rose-600 font-mono whitespace-nowrap">
                {dueTodayOrOverdue.length} Clientes
              </div>
            </div>
            <span className="material-symbols-outlined text-rose-500 text-[20px] sm:text-[24px] shrink-0">priority_high</span>
          </button>

          <button
            onClick={() => setStatusFilter('PROXIMOS')}
            className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              statusFilter === 'PROXIMOS'
                ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-500/20'
                : 'bg-white border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                Próximos 7 Días
              </div>
              <div className="text-base sm:text-lg font-black text-amber-700 font-mono whitespace-nowrap">
                {upcoming7Days.length} Clientes
              </div>
            </div>
            <span className="material-symbols-outlined text-amber-600 text-[20px] sm:text-[24px] shrink-0">event_upcoming</span>
          </button>

          <button
            onClick={() => setStatusFilter('TODOS')}
            className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              statusFilter === 'TODOS'
                ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-500/20'
                : 'bg-white border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                Total con Deuda Activa
              </div>
              <div className="text-base sm:text-lg font-black text-indigo-700 font-mono whitespace-nowrap">
                {debtClients.length} Clientes
              </div>
            </div>
            <span className="material-symbols-outlined text-indigo-600 text-[20px] sm:text-[24px] shrink-0">groups</span>
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-100 flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-2 sm:gap-3 text-xs shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 font-bold text-slate-700 w-full sm:w-auto">
            <span className="shrink-0">Periodo de Pago:</span>
            <div className="flex flex-wrap gap-1.5">
              {['TODOS', 'Semanal', 'Quincenal', 'Mensual', 'Día Fijo'].map((period) => (
                <button
                  key={period}
                  onClick={() => setFilterPeriod(period)}
                  className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    filterPeriod === period
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>
          <div className="text-slate-400 font-medium text-[11px] sm:text-xs">
            Mostrando {displayedClients.length} de {debtClients.length} clientes pendientes
          </div>
        </div>

        {/* Client List */}
        <div className="overflow-y-auto flex-1 p-3.5 sm:p-6">
          {displayedClients.length === 0 ? (
            <div className="text-center py-10 sm:py-12 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <span className="material-symbols-outlined text-slate-300 text-[48px] mb-2">
                check_circle
              </span>
              <p className="text-slate-700 font-bold text-sm">Sin cobranzas pendientes en este filtro</p>
              <p className="text-slate-400 text-xs mt-1">
                No hay clientes con deuda registrados para la categoría seleccionada.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedClients.map((client) => {
                const isOverdue = client.nextDueDate && client.nextDueDate < todayStr;
                const isToday = client.nextDueDate === todayStr;

                return (
                  <div
                    key={client.id}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 ${
                      isOverdue
                        ? 'bg-rose-50/50 border-rose-200/80 hover:bg-rose-50'
                        : isToday
                        ? 'bg-amber-50/50 border-amber-200/80 hover:bg-amber-50'
                        : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
                    }`}
                  >
                    {/* Left: Client Info & Due Status */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="font-mono text-xs font-bold text-slate-400 shrink-0">
                          {client.clientNumber}
                        </span>
                        <h4 className="font-extrabold text-slate-900 text-sm break-words min-w-0">
                          {client.name}
                        </h4>

                        {/* Status badge */}
                        {isOverdue && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-extrabold shrink-0 whitespace-nowrap">
                            <span className="material-symbols-outlined text-[12px]">warning</span>
                            ¡Vencido!
                          </span>
                        )}
                        {isToday && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold shrink-0 whitespace-nowrap">
                            <span className="material-symbols-outlined text-[12px]">today</span>
                            ¡Cobrar Hoy!
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-xs text-slate-600 font-medium">
                        <span className="inline-flex items-center gap-1 text-indigo-700 font-semibold bg-indigo-50 px-2 py-0.5 rounded-md">
                          <span className="material-symbols-outlined text-[14px]">event_repeat</span>
                          {client.paymentPeriod || 'Mensual'}: {client.paymentDay || 'No definido'}
                        </span>
                        {client.nextDueDate && (
                          <span className="font-mono text-slate-500 whitespace-nowrap">
                            Próximo cobro: <strong>{client.nextDueDate}</strong>
                          </span>
                        )}
                        {client.phone && (
                          <span className="inline-flex items-center gap-1 text-slate-500 font-mono whitespace-nowrap">
                            <span className="material-symbols-outlined text-[14px]">call</span>
                            {client.phone}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Middle: Debt Amount */}
                    <div className="text-left md:text-right shrink-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Deuda Total
                      </div>
                      <div className="text-base font-black text-rose-600 font-mono whitespace-nowrap">
                        S/ {client.currentBalance.toLocaleString('es-PE', { minimumFractionDigits: 2 })} PEN
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 border-t md:border-t-0 pt-2.5 md:pt-0 border-slate-200 w-full md:w-auto">
                      <button
                        onClick={() => handleWhatsAppReminder(client)}
                        className={`min-h-[40px] sm:min-h-0 flex-1 md:flex-none justify-center px-2.5 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border whitespace-nowrap ${
                          client.phone && client.phone.trim() !== ''
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200'
                            : 'bg-slate-50 text-slate-400 hover:bg-slate-100 border-slate-200'
                        }`}
                        title={
                          client.phone && client.phone.trim() !== ''
                            ? 'Enviar Recordatorio por WhatsApp'
                            : 'Sin teléfono registrado'
                        }
                      >
                        <span className="material-symbols-outlined text-[16px]">chat</span>
                        <span>WhatsApp</span>
                      </button>

                      <button
                        onClick={() => {
                          onClose();
                          onPayClient(client);
                        }}
                        className="min-h-[40px] sm:min-h-0 flex-1 md:flex-none justify-center px-3 py-2 sm:py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-[16px]">payments</span>
                        <span>Cobrar</span>
                      </button>

                      <button
                        onClick={() => {
                          onClose();
                          onAddDebtClient(client);
                        }}
                        className="min-h-[40px] sm:min-h-0 flex-1 md:flex-none justify-center px-2.5 py-2 sm:py-1.5 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        title="Añadir más deuda o cargo"
                      >
                        <span className="material-symbols-outlined text-[16px]">post_add</span>
                        <span>+ Deuda</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-slate-100 bg-slate-50 flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-2 text-xs shrink-0">
          <span className="text-slate-500 font-medium text-center sm:text-left">
            CrediManage POS &bull; Módulo de Gestión de Cobranzas
          </span>
          <button
            onClick={onClose}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-900 transition-colors cursor-pointer"
          >
            Cerrar Ventana
          </button>
        </div>
      </div>

      {/* Confirmation & Edit Before Send Modal (Overlaid at z-[60]) */}
      {clientForWhatsApp && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[60] p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto flex flex-col space-y-4 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
                  <span className="material-symbols-outlined text-[20px]">chat</span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    Enviar Recordatorio por WhatsApp
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Verifica o personaliza el mensaje antes de abrir WhatsApp.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClientForWhatsApp(null)}
                className="min-w-[36px] min-h-[36px] text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                title="Cerrar ventana"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Client summary box */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 flex flex-wrap justify-between items-center gap-2 text-xs">
              <div className="min-w-0">
                <span className="font-mono text-[10px] text-slate-400 font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">
                  {clientForWhatsApp.clientNumber}
                </span>
                <p className="font-bold text-slate-900 mt-1 break-words">{clientForWhatsApp.name}</p>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Teléfono Destino</span>
                <span className="font-mono font-bold text-slate-700">{clientForWhatsApp.phone}</span>
              </div>
            </div>

            {/* Editable Textarea */}
            <div className="space-y-1.5">
              <label htmlFor="sendWhatsAppText" className="block text-xs font-bold text-slate-700">
                Mensaje a enviar por WhatsApp (editable para este envío):
              </label>
              <textarea
                id="sendWhatsAppText"
                rows={6}
                value={sendWhatsAppMessage}
                onChange={(e) => setSendWhatsAppMessage(e.target.value)}
                className="w-full p-3 border border-slate-200 rounded-xl bg-white font-sans text-xs md:text-sm text-slate-800 leading-relaxed outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all resize-y"
              />
              <p className="text-[10px] text-slate-400 italic">
                * La edición en esta ventana aplica únicamente a este envío y no modifica la plantilla global del sistema.
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setClientForWhatsApp(null)}
                className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleanPhone = (clientForWhatsApp.phone || '').replace(/[^0-9]/g, '');
                  window.open(
                    `https://wa.me/${cleanPhone}?text=${encodeURIComponent(sendWhatsAppMessage)}`,
                    '_blank'
                  );
                  setClientForWhatsApp(null);
                }}
                className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">send</span>
                Abrir WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
