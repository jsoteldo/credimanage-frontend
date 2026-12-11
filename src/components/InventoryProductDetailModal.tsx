import React, { useState, useEffect, useRef } from 'react';
import { Product, ProductStockDetail, Location, User } from '../types';
import { api } from '../services/api';
import {
  canAddInventory,
  canAdjustInventory,
  canTransferInventory,
  canManageMinStock,
} from '../utils/permissions';
import { formatMovementReasonAndRef } from '../utils/inventoryMovementFormat';
import {
  InventoryMovementDetailModal,
  MovementDetailData,
} from './InventoryMovementDetailModal';

interface InventoryProductDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: string | null;
  locations: Location[];
  currentUser: User | null;
  onOpenAddInventory: (product: Product, locationId?: string) => void;
  onOpenAdjustInventory: (product: Product, locationId?: string) => void;
  onOpenTransferInventory: (product: Product, fromLocationId?: string) => void;
  onOpenSetMinStock: (product: Product, locationId: string, currentMin: number, currentStock: number) => void;
  refreshTrigger?: number;
  isNestedActive?: boolean;
  zIndexClass?: string;
}

export const InventoryProductDetailModal: React.FC<InventoryProductDetailModalProps> = ({
  isOpen,
  onClose,
  productId,
  locations,
  currentUser,
  onOpenAddInventory,
  onOpenAdjustInventory,
  onOpenTransferInventory,
  onOpenSetMinStock,
  refreshTrigger,
  isNestedActive = false,
  zIndexClass = 'z-50',
}) => {
  const [detail, setDetail] = useState<ProductStockDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMovementForDetail, setSelectedMovementForDetail] =
    useState<MovementDetailData | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const savedScrollTopRef = useRef<number>(0);
  const triggerButtonRef = useRef<HTMLElement | null>(null);
  const prevNestedActiveRef = useRef<boolean>(false);

  const allowAdd = canAddInventory(currentUser);
  const allowAdjust = canAdjustInventory(currentUser);
  const allowTransfer = canTransferInventory(currentUser);
  const allowMinStock = canManageMinStock(currentUser);

  useEffect(() => {
    if (isOpen && productId) {
      setLoading(true);
      setError(null);
      api
        .getProductStockDetails(productId)
        .then((data) => {
          setDetail(data);
        })
        .catch((err) => {
          setError(err?.message || 'Error al cargar detalle de inventario');
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isOpen, productId, refreshTrigger]);

  // Handle scroll preservation and focus restoration when nested modal toggles
  useEffect(() => {
    if (isNestedActive && !prevNestedActiveRef.current) {
      if (scrollContainerRef.current) {
        savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
      }
    } else if (!isNestedActive && prevNestedActiveRef.current) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = savedScrollTopRef.current;
      }
      setTimeout(() => {
        triggerButtonRef.current?.focus();
      }, 50);
    }
    prevNestedActiveRef.current = !!isNestedActive;
  }, [isNestedActive]);

  // Handle ESC key: close only when no nested modal is active
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isNestedActive || selectedMovementForDetail) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isNestedActive, selectedMovementForDetail, onClose]);

  if (!isOpen || !productId) return null;

  const productForAction: Product | null = detail
    ? ({
        id: detail.product.id,
        name: detail.product.name,
        sku: detail.product.sku,
        barcode: detail.product.barcode,
        saleType: detail.product.saleType,
        tracksInventory: true,
        costPrice: detail.product.costPrice || 0,
        salePrice: detail.product.salePrice,
        defaultMinStock: detail.product.defaultMinStock || 0,
        active: true,
        businessId: 'default',
      } as Product)
    : null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4`}
      onClick={(e) => {
        if (isNestedActive || selectedMovementForDetail) return;
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl lg:max-w-5xl overflow-hidden flex flex-col max-h-[92vh] md:max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
        aria-hidden={isNestedActive ? 'true' : undefined}
        inert={isNestedActive}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-start sm:items-center justify-between gap-2 bg-slate-50/50 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/20 shrink-0">
              <span className="material-symbols-outlined text-[20px] sm:text-[22px]">inventory</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base leading-tight break-words">
                  {detail?.product.name || 'Detalle de Inventario'}
                </h3>
                {detail?.isKit && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                    Kit / Combo
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-mono break-all">
                SKU: {detail?.product.sku || '...'} | Barcode:{' '}
                {detail?.product.barcode || 'Sin código de barra'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div
          ref={scrollContainerRef}
          className={`p-5 sm:p-6 space-y-4 md:space-y-4 ${
            isNestedActive ? 'overflow-y-hidden' : 'overflow-y-auto'
          } flex-1 min-h-0 custom-scrollbar`}
        >
          {loading && (
            <div className="py-12 text-center text-slate-500 flex flex-col items-center gap-2">
              <span className="material-symbols-outlined animate-spin text-[28px] text-indigo-600">
                progress_activity
              </span>
              <p className="text-xs font-medium">Cargando inventario del producto...</p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
              <span>{error}</span>
            </div>
          )}

          {!loading && detail && (
            <>
              {/* Quick Action Buttons for Physical Products */}
              {!detail.isKit && productForAction && (
                <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200/80 shrink-0">
                  <span className="text-xs font-bold text-slate-500 mr-2">Acciones Rápidas:</span>
                  {allowAdd && (
                    <button
                      onClick={(e) => {
                        triggerButtonRef.current = e.currentTarget;
                        onOpenAddInventory(productForAction);
                      }}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">add_box</span>
                      <span>+ Agregar</span>
                    </button>
                  )}

                  {allowAdjust && (
                    <button
                      onClick={(e) => {
                        triggerButtonRef.current = e.currentTarget;
                        onOpenAdjustInventory(productForAction);
                      }}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">tune</span>
                      <span>Ajustar</span>
                    </button>
                  )}

                  {allowTransfer && (
                    <button
                      onClick={(e) => {
                        triggerButtonRef.current = e.currentTarget;
                        onOpenTransferInventory(productForAction);
                      }}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                      <span>Transferir</span>
                    </button>
                  )}
                </div>
              )}

              {/* Kit View Mode: Derivation and Component Explosion */}
              {detail.isKit && (
                <div className="space-y-4">
                  <div className="p-4 bg-indigo-50/60 border border-indigo-200 rounded-2xl text-xs text-indigo-950">
                    <p className="font-bold flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-indigo-600">info</span>
                      Regla de negocio de Kits / Combos:
                    </p>
                    <p className="text-slate-600 mt-1">
                      Los combos no manejan inventario físico directo. Su disponibilidad se calcula en
                      tiempo real basada en el stock disponible de sus componentes en cada ubicación.
                    </p>
                  </div>

                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Disponibilidad de Combo por Ubicación
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detail.locationsAvailability?.map((loc) => (
                      <div
                        key={loc.locationId}
                        className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900">{loc.locationName}</span>
                          <span className="text-[10px] font-bold uppercase text-slate-400">
                            {loc.locationType === 'STORE' ? 'Tienda' : 'Almacén'}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-black font-mono text-indigo-600">
                            {loc.availableKits}
                          </span>
                          <span className="text-xs text-slate-500">combos armables</span>
                        </div>
                        <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                          {loc.components.map((c) => (
                            <div key={c.componentProductId} className="flex justify-between">
                              <span className="truncate pr-2">
                                {c.name} ({c.quantityPerKit} un/kit)
                              </span>
                              <span className="font-mono text-slate-700 shrink-0">
                                Stock: {c.availableStock} ({c.kitsPossible} kits)
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Standard Physical Product: Stock Per Location Table */}
              {!detail.isKit && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Existencias Físicas por Tienda / Almacén
                    </h4>
                    {detail.locationStocks && detail.locationStocks.length > 0 && (
                      <span className="text-[11px] font-medium text-slate-400">
                        {detail.locationStocks.length}{' '}
                        {detail.locationStocks.length === 1 ? 'ubicación' : 'ubicaciones'}
                      </span>
                    )}
                  </div>
                  <div className="border border-slate-200/80 rounded-2xl bg-white shadow-xs overflow-y-auto table-scrollbar max-h-none md:max-h-[190px] lg:max-h-[220px] overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[620px]">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase border-b border-slate-200/80 shadow-2xs">
                        <tr>
                          <th className="px-4 py-2.5 bg-slate-50">Ubicación</th>
                          <th className="px-4 py-2.5 bg-slate-50">Tipo</th>
                          <th className="px-4 py-2.5 text-right bg-slate-50">Stock Actual</th>
                          <th className="px-4 py-2.5 text-right bg-slate-50">Stock Mínimo</th>
                          <th className="px-4 py-2.5 text-center bg-slate-50">Estado</th>
                          {allowMinStock && <th className="px-4 py-2.5 text-right bg-slate-50 pr-4">Configurar</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detail.locationStocks?.map((loc) => {
                          const isNegative = loc.quantity < 0;
                          const isOutOfStock = loc.quantity === 0;
                          const isLow = loc.quantity > 0 && loc.quantity <= loc.minimumStock;

                          return (
                            <tr key={loc.locationId} className="hover:bg-slate-50/70 transition-colors">
                              <td className="px-4 py-2.5 font-bold text-slate-900">{loc.locationName}</td>
                              <td className="px-4 py-2.5 text-slate-500 text-[11px]">
                                {loc.locationType === 'STORE' ? 'Tienda' : 'Almacén'}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono font-bold">
                                <span
                                  className={
                                    isNegative
                                      ? 'text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200'
                                      : 'text-slate-900'
                                  }
                                >
                                  {loc.quantity}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                                {loc.minimumStock}
                              </td>
                              <td className="px-4 py-2.5 text-center">
                                {isNegative ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-300 ring-1 ring-rose-200">
                                    Stock Negativo
                                  </span>
                                ) : isOutOfStock ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                    Sin Stock
                                  </span>
                                ) : isLow ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                    Stock Bajo
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Stock Normal
                                  </span>
                                )}
                              </td>
                              {allowMinStock && (
                                <td className="px-4 py-2.5 text-right pr-4">
                                  <button
                                    onClick={(e) => {
                                      triggerButtonRef.current = e.currentTarget;
                                      if (productForAction) {
                                        onOpenSetMinStock(
                                          productForAction,
                                          loc.locationId,
                                          loc.minimumStock,
                                          loc.quantity,
                                        );
                                      }
                                    }}
                                    className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                    title="Modificar stock mínimo en esta tienda"
                                  >
                                    <span className="material-symbols-outlined text-[18px]">
                                      edit_note
                                    </span>
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Recent Movements / Kardex */}
              {!detail.isKit && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Últimos Movimientos del Producto (Kardex)
                    </h4>
                    {detail.recentMovements && detail.recentMovements.length > 0 && (
                      <span className="text-[11px] font-medium text-slate-400">
                        {detail.recentMovements.length}{' '}
                        {detail.recentMovements.length === 1 ? 'movimiento' : 'movimientos'}
                      </span>
                    )}
                  </div>
                  {detail.recentMovements.length === 0 ? (
                    <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center text-xs text-slate-400">
                      No se registran movimientos históricos aún para este producto.
                    </div>
                  ) : (
                    <div className="border border-slate-200/80 rounded-2xl bg-white shadow-xs overflow-y-auto table-scrollbar max-h-none md:max-h-[240px] lg:max-h-[280px] overflow-x-auto">
                      <table className="w-full text-left text-xs min-w-[780px]">
                        <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase border-b border-slate-200/80 shadow-2xs">
                          <tr>
                            <th className="px-3 py-2.5 bg-slate-50 whitespace-nowrap w-[115px]">Fecha</th>
                            <th className="px-3 py-2.5 bg-slate-50 whitespace-nowrap min-w-[125px]">Ubicación</th>
                            <th className="px-3 py-2.5 bg-slate-50 whitespace-nowrap w-[100px]">Tipo</th>
                            <th className="px-3 py-2.5 text-right bg-slate-50 whitespace-nowrap w-[75px]">Cantidad</th>
                            <th className="px-3 py-2.5 text-right bg-slate-50 whitespace-nowrap w-[90px]">Stock Resultante</th>
                            <th className="px-3 py-2.5 bg-slate-50 min-w-[180px]">Motivo / Ref</th>
                            <th className="px-3 py-2.5 bg-slate-50 whitespace-nowrap min-w-[130px] pr-4">Usuario</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detail.recentMovements.map((mov) => {
                            const isPositive = mov.quantity > 0;
                            const { primaryReason, referenceLabel, hasNotes, notes } =
                              formatMovementReasonAndRef(mov);

                            const handleOpenMovementDetail = () => {
                              setSelectedMovementForDetail({
                                id: mov.id,
                                createdAt: mov.createdAt,
                                productName: detail.product.name,
                                sku: detail.product.sku,
                                barcode: detail.product.barcode,
                                locationName: mov.locationName,
                                locationType: mov.locationType,
                                type: mov.type,
                                quantity: mov.quantity,
                                previousStock: mov.previousStock,
                                newStock: mov.newStock,
                                reason: mov.reason,
                                notes: mov.notes,
                                referenceType: mov.referenceType,
                                referenceId: mov.referenceId,
                                createdBy: mov.createdBy,
                              });
                            };

                            return (
                              <tr
                                key={mov.id}
                                onClick={handleOpenMovementDetail}
                                className="hover:bg-slate-50/70 transition-colors cursor-pointer select-none"
                                title="Clic para ver detalle completo del movimiento"
                              >
                                <td className="px-3 py-2 text-slate-500 whitespace-nowrap text-[11px] w-[115px]">
                                  {new Date(mov.createdAt).toLocaleDateString('es-PE', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="px-3 py-2 font-medium text-slate-800 min-w-[125px]">
                                  {mov.locationName}
                                </td>
                                <td className="px-3 py-2 w-[100px]">
                                  <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 whitespace-nowrap">
                                    {mov.type.replace(/_/g, ' ')}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-bold w-[75px]">
                                  <span
                                    className={
                                      isPositive
                                        ? 'text-emerald-600'
                                        : 'text-rose-600'
                                    }
                                  >
                                    {isPositive ? `+${mov.quantity}` : mov.quantity}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 w-[90px]">
                                  <span
                                    className={
                                      mov.newStock < 0
                                        ? 'text-rose-600 bg-rose-50 px-1 py-0.5 rounded border border-rose-200'
                                        : 'text-slate-900'
                                    }
                                  >
                                    {mov.newStock}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-slate-600 text-[11px] min-w-[180px] max-w-[240px]">
                                  <span
                                    className="font-semibold text-slate-800 block truncate"
                                    title={primaryReason}
                                  >
                                    {primaryReason}
                                  </span>
                                  {referenceLabel && (
                                    <span className="text-[10px] font-mono text-indigo-600 block truncate">
                                      {referenceLabel}
                                    </span>
                                  )}
                                  {hasNotes && (
                                    <span
                                      className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 hover:text-indigo-600 mt-0.5"
                                      title={notes || undefined}
                                    >
                                      <span className="material-symbols-outlined text-[13px]">notes</span>
                                      <span className="truncate max-w-[140px]">{notes}</span>
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-slate-700 text-xs whitespace-nowrap min-w-[130px] pr-4">
                                  <div className="flex items-center gap-1.5" title={mov.createdBy || 'Usuario'}>
                                    <span className="w-5 h-5 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center text-[10px] font-bold text-slate-600 shrink-0 uppercase">
                                      {mov.createdBy?.trim().charAt(0) || 'U'}
                                    </span>
                                    <span className="truncate max-w-[125px] font-medium text-slate-700">
                                      {mov.createdBy || 'Usuario'}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-100 flex items-center justify-end bg-slate-50/50 shrink-0">
          <button
            onClick={onClose}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>

      {selectedMovementForDetail && (
        <InventoryMovementDetailModal
          isOpen={true}
          onClose={() => setSelectedMovementForDetail(null)}
          movement={selectedMovementForDetail}
          zIndexClass="z-[60]"
        />
      )}
    </div>
  );
};
