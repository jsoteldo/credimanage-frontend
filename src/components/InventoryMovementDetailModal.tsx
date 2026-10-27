import React from 'react';
import { formatMovementReasonAndRef, MOVEMENT_TYPE_LABELS } from '../utils/inventoryMovementFormat';

export interface MovementDetailData {
  id: string;
  createdAt: string;
  productName?: string;
  sku?: string;
  barcode?: string | null;
  locationName: string;
  locationType?: string | null;
  type: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason?: string | null;
  notes?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  createdBy: string;
}

interface InventoryMovementDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  movement: MovementDetailData | null;
  zIndexClass?: string;
}

export const InventoryMovementDetailModal: React.FC<InventoryMovementDetailModalProps> = ({
  isOpen,
  onClose,
  movement,
  zIndexClass = 'z-50',
}) => {
  if (!isOpen || !movement) return null;

  const isPositive = movement.quantity > 0;
  const badge = MOVEMENT_TYPE_LABELS[movement.type] || {
    label: movement.type.replace(/_/g, ' '),
    color: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const { primaryReason, referenceLabel, notes } = formatMovementReasonAndRef(movement);

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4`}
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-600/20 shrink-0">
              <span className="material-symbols-outlined text-[22px]">receipt_long</span>
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base leading-tight">
                Detalle del Movimiento (Kardex)
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Trazabilidad completa, motivo y observaciones registradas.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            title="Cerrar"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Top KPI Card: Type + Qty + Transition */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Tipo de Operación
              </span>
              <span
                className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${badge.color}`}
              >
                {badge.label}
              </span>
            </div>

            <div className="flex items-center gap-4 sm:text-right">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                  Cantidad
                </span>
                <span
                  className={`font-mono text-base font-extrabold ${
                    isPositive ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {isPositive ? `+${movement.quantity}` : movement.quantity}
                </span>
              </div>

              <div className="pl-3 border-l border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                  Stock
                </span>
                <span className="font-mono text-xs font-semibold text-slate-600">
                  {movement.previousStock} ➔{' '}
                  <strong
                    className={
                      movement.newStock < 0
                        ? 'text-rose-600 font-black'
                        : 'text-slate-900 font-bold'
                    }
                  >
                    {movement.newStock}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Grid Information */}
          <div className="grid grid-cols-2 gap-3 bg-white rounded-2xl border border-slate-100 p-4 shadow-2xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Fecha y Hora
              </span>
              <span className="font-medium text-slate-800">
                {new Date(movement.createdAt).toLocaleDateString('es-PE', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Ubicación
              </span>
              <span className="font-bold text-slate-900">{movement.locationName}</span>
            </div>

            {movement.productName && (
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Producto
                </span>
                <span className="font-bold text-slate-900 block truncate" title={movement.productName}>
                  {movement.productName}
                </span>
                {movement.sku && (
                  <span className="text-[10px] font-mono text-slate-400">
                    SKU: {movement.sku}
                  </span>
                )}
              </div>
            )}

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Registrado Por
              </span>
              <span className="font-medium text-slate-800">{movement.createdBy}</span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Referencia del Sistema
              </span>
              <span className="font-mono font-semibold text-indigo-700">
                {referenceLabel || movement.referenceId || movement.referenceType || 'Ajuste manual'}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                ID Movimiento
              </span>
              <span className="font-mono text-[10px] text-slate-500 truncate block" title={movement.id}>
                {movement.id}
              </span>
            </div>
          </div>

          {/* Motivo del Ajuste */}
          <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-4 space-y-1">
            <span className="text-[10px] uppercase font-bold text-indigo-900 tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px]">comment</span>
              <span>Motivo del Ajuste / Movimiento</span>
            </span>
            <p className="text-xs font-semibold text-slate-900 whitespace-pre-wrap break-words">
              {primaryReason}
            </p>
          </div>

          {/* Notas Adicionales (Observaciones) */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-1">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px]">description</span>
              <span>Notas Adicionales (Observaciones)</span>
            </span>
            {notes ? (
              <p className="text-xs text-slate-700 whitespace-pre-wrap break-words font-medium">
                {notes}
              </p>
            ) : (
              <p className="text-xs text-slate-400 italic">
                Sin notas u observaciones adicionales registradas.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
