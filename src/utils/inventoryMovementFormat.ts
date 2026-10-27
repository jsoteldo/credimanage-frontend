import { InventoryMovementType } from '../types';

export interface MovementDisplayInfo {
  primaryReason: string;
  referenceLabel: string | null;
  hasNotes: boolean;
  notes: string | null;
}

/**
 * Returns user-facing primary motive, secondary reference label and clean notes.
 * Prioritizes user-entered motive over automatic references, avoiding generic fallbacks
 * like undefined, null or '-' when descriptive context is available.
 */
export function formatMovementReasonAndRef(mov: {
  type: InventoryMovementType | string;
  reason?: string | null;
  notes?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
}): MovementDisplayInfo {
  const cleanReason = mov.reason?.trim() || null;
  const cleanNotes = mov.notes?.trim() || null;
  const cleanRefId = mov.referenceId?.trim() || null;
  const cleanRefType = mov.referenceType?.trim() || null;

  let primaryReason: string;

  if (cleanReason) {
    primaryReason = cleanReason;
  } else {
    // Intelligent contextual fallback when historical movement lacks explicit reason
    switch (mov.type) {
      case 'ADJUSTMENT_POSITIVE':
      case 'ADJUSTMENT_NEGATIVE':
        if (cleanNotes) {
          primaryReason = cleanNotes;
        } else if (cleanRefId) {
          primaryReason = `Ajuste (${cleanRefId})`;
        } else {
          primaryReason = 'Sin motivo registrado';
        }
        break;

      case 'ENTRY':
        primaryReason = cleanNotes || 'Entrada de inventario';
        break;

      case 'SALE':
        primaryReason = cleanNotes || 'Venta directa';
        break;

      case 'SALE_REVERSAL':
        primaryReason = cleanNotes || 'Anulación de venta';
        break;

      case 'TRANSFER_OUT':
        primaryReason = cleanNotes || (cleanRefId ? `Transferencia salida (${cleanRefId})` : 'Transferencia de salida');
        break;

      case 'TRANSFER_IN':
        primaryReason = cleanNotes || (cleanRefId ? `Transferencia entrada (${cleanRefId})` : 'Transferencia de entrada');
        break;

      case 'INITIAL':
        primaryReason = cleanNotes || 'Inventario inicial';
        break;

      case 'RETURN':
        primaryReason = cleanNotes || 'Devolución de mercancía';
        break;

      default:
        if (cleanNotes) {
          primaryReason = cleanNotes;
        } else if (cleanRefId) {
          primaryReason = `Ref: ${cleanRefId}`;
        } else {
          primaryReason = 'Sin motivo registrado';
        }
        break;
    }
  }

  // Secondary reference label
  let referenceLabel: string | null = null;
  if (cleanRefId) {
    referenceLabel = `Ref: ${cleanRefId}`;
  } else if (cleanRefType && cleanRefType !== 'MANUAL_ADJUSTMENT' && cleanRefType !== 'MANUAL_ENTRY') {
    referenceLabel = `Ref: ${cleanRefType}`;
  }

  // Notes are distinct if they provide extra details not identical to primaryReason
  const hasNotes = Boolean(cleanNotes && cleanNotes !== primaryReason);

  return {
    primaryReason,
    referenceLabel,
    hasNotes,
    notes: cleanNotes,
  };
}

export const MOVEMENT_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  INITIAL: { label: 'Inventario Inicial', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  ENTRY: { label: 'Entrada (+)', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ADJUSTMENT_POSITIVE: { label: 'Ajuste Positivo (+)', color: 'bg-teal-50 text-teal-700 border-teal-200' },
  ADJUSTMENT_NEGATIVE: { label: 'Ajuste Negativo (-)', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  TRANSFER_OUT: { label: 'Transf. Salida (-)', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  TRANSFER_IN: { label: 'Transf. Entrada (+)', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  SALE: { label: 'Venta (-)', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  SALE_REVERSAL: { label: 'Anulación Venta (+)', color: 'bg-pink-50 text-pink-700 border-pink-200' },
  RETURN: { label: 'Devolución (+)', color: 'bg-rose-50 text-rose-700 border-rose-200' },
};
