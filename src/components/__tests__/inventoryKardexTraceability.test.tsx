import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InventoryProductDetailModal } from '../InventoryProductDetailModal';
import { InventoryMovementsTable } from '../InventoryMovementsTable';
import { formatMovementReasonAndRef } from '../../utils/inventoryMovementFormat';
import { api } from '../../services/api';
import { Product, Location, User, ProductStockDetail, InventoryMovement } from '../../types';

vi.mock('../../services/api', () => ({
  api: {
    getProductStockDetails: vi.fn(),
    getInventoryMovements: vi.fn(),
  },
}));

const mockLocations: Location[] = [
  {
    id: 'loc-tienda-1',
    businessId: 'default',
    name: 'Tienda Principal',
    code: 'T01',
    type: 'STORE',
    active: true,
  },
];

const mockAdminUser: User = {
  id: 'u-admin',
  name: 'Administrador',
  email: 'admin@credimanage.com',
  role: 'Administrador',
  active: true,
  permissions: ['inventory.view', 'inventory.adjust'],
};

const mockProduct: Product = {
  id: 'prod-galletas',
  businessId: 'default',
  sku: 'PRD-9698',
  name: 'Galletas de Vainilla',
  saleType: 'UNIT',
  costPrice: 1.5,
  salePrice: 2.5,
  wholesalePrice: null,
  tracksInventory: true,
  defaultMinStock: 10,
  active: true,
};

describe('Trazabilidad de Ajustes de Inventario en Kardex (Casos A a E)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // A. Kardex muestra motivo del ajuste
  it('A. Kardex en InventoryProductDetailModal muestra motivo del ajuste escrito por el usuario', async () => {
    const mockDetail: ProductStockDetail = {
      product: {
        id: 'prod-galletas',
        name: 'Galletas de Vainilla',
        sku: 'PRD-9698',
        saleType: 'UNIT',
        salePrice: 2.5,
        costPrice: 1.5,
        defaultMinStock: 10,
        isKit: false,
      },
      isKit: false,
      recentMovements: [
        {
          id: 'mov-adj-1',
          locationId: 'loc-tienda-1',
          locationName: 'Tienda Principal',
          locationType: 'STORE',
          type: 'ADJUSTMENT_POSITIVE',
          quantity: 80,
          previousStock: 0,
          newStock: 80,
          referenceType: 'MANUAL_ADJUSTMENT',
          referenceId: 'ADJ-102938',
          reason: 'Conteo físico mensual',
          notes: 'Inventario encontrado en depósito posterior.',
          createdBy: 'Administrador',
          createdAt: new Date().toISOString(),
        },
      ],
    };

    (api.getProductStockDetails as any).mockResolvedValue(mockDetail);

    render(
      <InventoryProductDetailModal
        isOpen={true}
        onClose={vi.fn()}
        productId="prod-galletas"
        locations={mockLocations}
        currentUser={mockAdminUser}
        onOpenAddInventory={vi.fn()}
        onOpenAdjustInventory={vi.fn()}
        onOpenTransferInventory={vi.fn()}
        onOpenSetMinStock={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Últimos Movimientos del Producto (Kardex)')).toBeInTheDocument();
    });

    // Debe mostrar claramente el motivo ingresado
    expect(screen.getByText('Conteo físico mensual')).toBeInTheDocument();
    // Y la referencia automática como información secundaria
    expect(screen.getByText('Ref: ADJ-102938')).toBeInTheDocument();
  });

  // B. No muestra texto automático en lugar del motivo manual
  it('B. No sobreescribe el motivo explícito con textos automáticos genéricos', () => {
    const formatted = formatMovementReasonAndRef({
      type: 'ADJUSTMENT_POSITIVE',
      reason: 'Conteo físico mensual',
      notes: 'Inventario encontrado en depósito posterior.',
      referenceType: 'MANUAL_ADJUSTMENT',
      referenceId: 'ADJ-102938',
    });

    // Prioriza el motivo escrito por el usuario
    expect(formatted.primaryReason).toBe('Conteo físico mensual');
    expect(formatted.primaryReason).not.toBe('sin producto en stock');
    expect(formatted.primaryReason).not.toBe('ADJ-102938');
    expect(formatted.primaryReason).not.toBe('MANUAL_ADJUSTMENT');
    expect(formatted.referenceLabel).toBe('Ref: ADJ-102938');
  });

  // C. Notas pueden consultarse a través del modal de detalle
  it('C. Notas adicionales pueden consultarse abriendo el detalle del movimiento', async () => {
    const user = userEvent.setup();
    const mockDetail: ProductStockDetail = {
      product: {
        id: 'prod-galletas',
        name: 'Galletas de Vainilla',
        sku: 'PRD-9698',
        saleType: 'UNIT',
        salePrice: 2.5,
        costPrice: 1.5,
        defaultMinStock: 10,
        isKit: false,
      },
      isKit: false,
      recentMovements: [
        {
          id: 'mov-adj-1',
          locationId: 'loc-tienda-1',
          locationName: 'Tienda Principal',
          locationType: 'STORE',
          type: 'ADJUSTMENT_POSITIVE',
          quantity: 80,
          previousStock: 0,
          newStock: 80,
          referenceType: 'MANUAL_ADJUSTMENT',
          referenceId: 'ADJ-102938',
          reason: 'Conteo físico mensual',
          notes: 'Inventario encontrado en depósito posterior.',
          createdBy: 'Administrador',
          createdAt: new Date().toISOString(),
        },
      ],
    };

    (api.getProductStockDetails as any).mockResolvedValue(mockDetail);

    render(
      <InventoryProductDetailModal
        isOpen={true}
        onClose={vi.fn()}
        productId="prod-galletas"
        locations={mockLocations}
        currentUser={mockAdminUser}
        onOpenAddInventory={vi.fn()}
        onOpenAdjustInventory={vi.fn()}
        onOpenTransferInventory={vi.fn()}
        onOpenSetMinStock={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Conteo físico mensual')).toBeInTheDocument();
    });

    // Abrir el detalle haciendo clic en la fila del movimiento (tr)
    const rowEl = screen.getByTitle('Clic para ver detalle completo del movimiento');
    await user.click(rowEl);

    // Modal de detalle abierto
    expect(screen.getByText('Detalle del Movimiento (Kardex)')).toBeInTheDocument();
    const noteInstances = screen.getAllByText('Inventario encontrado en depósito posterior.');
    expect(noteInstances.length).toBeGreaterThanOrEqual(1);
    const refInstances = screen.getAllByText('Ref: ADJ-102938');
    expect(refInstances.length).toBeGreaterThanOrEqual(1);
  });

  // D. Movimiento sin motivo utiliza fallback controlado
  it('D. Movimiento histórico sin motivo utiliza fallback controlado y no muestra undefined ni guión', () => {
    const formatted = formatMovementReasonAndRef({
      type: 'ADJUSTMENT_NEGATIVE',
      reason: null,
      notes: null,
      referenceType: 'MANUAL_ADJUSTMENT',
      referenceId: 'ADJ-999',
    });

    expect(formatted.primaryReason).toBe('Ajuste (ADJ-999)');
    expect(formatted.primaryReason).not.toBe('-');
    expect(formatted.primaryReason).not.toBe('undefined');
    expect(formatted.primaryReason).not.toBe('null');

    // Movimiento sin ninguna referencia ni nota
    const emptyMov = formatMovementReasonAndRef({
      type: 'ADJUSTMENT_POSITIVE',
      reason: '',
      notes: '',
    });
    expect(emptyMov.primaryReason).toBe('Sin motivo registrado');
  });

  // E. Tabla no se rompe con notas largas
  it('E. Tabla de Kardex no se rompe con notas largas y las mantiene truncadas con tooltip', async () => {
    const longNote =
      'Esta es una nota extremadamente larga de prueba de inventario con más de doscientas cincuenta palabras describiendo el hallazgo en el almacén posterior detrás de la estantería número 4 bloque C sin alterar el layout.';

    const mockMovement: InventoryMovement = {
      id: 'mov-long-1',
      createdAt: new Date().toISOString(),
      productId: 'prod-galletas',
      productName: 'Galletas de Vainilla',
      sku: 'PRD-9698',
      saleType: 'UNIT',
      locationId: 'loc-tienda-1',
      locationName: 'Tienda Principal',
      locationType: 'STORE',
      type: 'ADJUSTMENT_POSITIVE',
      quantity: 80,
      previousStock: 0,
      newStock: 80,
      referenceType: 'MANUAL_ADJUSTMENT',
      referenceId: 'ADJ-102938',
      reason: 'Conteo físico mensual',
      notes: longNote,
      createdBy: 'Administrador',
    };

    (api.getInventoryMovements as any).mockResolvedValue({
      total: 1,
      page: 1,
      limit: 30,
      totalPages: 1,
      movements: [mockMovement],
    });

    render(
      <InventoryMovementsTable
        locations={mockLocations}
        products={[mockProduct]}
        selectedLocationId="loc-tienda-1"
      />
    );

    await waitFor(() => {
      const elements = screen.getAllByText('Conteo físico mensual');
      expect(elements.length).toBeGreaterThanOrEqual(1);
    });

    // La celda contiene el motivo con clase truncate
    const motiveElements = screen.getAllByText('Conteo físico mensual');
    const desktopMotiveEl = motiveElements.find((el) => el.className.includes('truncate'));
    expect(desktopMotiveEl).toBeDefined();

    // La nota larga está disponible como title/tooltip sin desbordar la tabla
    const noteIcon = screen.getByTitle(longNote);
    expect(noteIcon).toBeInTheDocument();
  });

  // F. Secciones Existencias y Kardex tienen contenedores de scroll independientes con headers sticky
  it('F. Existencias y Kardex tienen scrolls independientes con scrollbar propio y headers sticky', async () => {
    const mockDetail: ProductStockDetail = {
      product: {
        id: 'prod-galletas',
        name: 'Galletas de Vainilla',
        sku: 'PRD-9698',
        saleType: 'UNIT',
        salePrice: 2.5,
        costPrice: 1.5,
        defaultMinStock: 10,
        isKit: false,
      },
      isKit: false,
      locationStocks: [
        {
          locationId: 'loc-tienda-1',
          locationName: 'Tienda Principal',
          locationType: 'STORE',
          quantity: 25,
          minimumStock: 10,
          state: 'NORMAL',
        },
      ],
      recentMovements: [
        {
          id: 'mov-adj-1',
          locationId: 'loc-tienda-1',
          locationName: 'Tienda Principal',
          locationType: 'STORE',
          type: 'ADJUSTMENT_POSITIVE',
          quantity: 25,
          previousStock: 0,
          newStock: 25,
          referenceType: 'MANUAL_ADJUSTMENT',
          referenceId: 'ADJ-102938',
          reason: 'Conteo físico mensual',
          notes: 'Inventario verificado.',
          createdBy: 'Administrador',
          createdAt: new Date().toISOString(),
        },
      ],
    };

    (api.getProductStockDetails as any).mockResolvedValue(mockDetail);

    const { container } = render(
      <InventoryProductDetailModal
        isOpen={true}
        onClose={vi.fn()}
        productId="prod-galletas"
        locations={mockLocations}
        currentUser={mockAdminUser}
        onOpenAddInventory={vi.fn()}
        onOpenAdjustInventory={vi.fn()}
        onOpenTransferInventory={vi.fn()}
        onOpenSetMinStock={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
      expect(screen.getByText('Últimos Movimientos del Producto (Kardex)')).toBeInTheDocument();
    });

    // Buscar los contenedores de scroll con clase table-scrollbar
    const scrollContainers = container.querySelectorAll('.table-scrollbar');
    expect(scrollContainers.length).toBe(2);

    // Contenedor 1: Existencias
    const existenciasContainer = scrollContainers[0];
    expect(existenciasContainer.className).toContain('overflow-y-auto');
    expect(existenciasContainer.className).toContain('table-scrollbar');
    expect(existenciasContainer.className).toContain('max-h-none');
    expect(existenciasContainer.className).toMatch(/md:max-h-\[\d+px\]/);

    // Header sticky de Existencias
    const theadExistencias = existenciasContainer.querySelector('thead');
    expect(theadExistencias).toBeInTheDocument();
    expect(theadExistencias?.className).toContain('sticky');
    expect(theadExistencias?.className).toContain('top-0');

    // Contenedor 2: Kardex
    const kardexContainer = scrollContainers[1];
    expect(kardexContainer.className).toContain('overflow-y-auto');
    expect(kardexContainer.className).toContain('table-scrollbar');
    expect(kardexContainer.className).toContain('max-h-none');
    expect(kardexContainer.className).toMatch(/md:max-h-\[\d+px\]/);

    // Header sticky de Kardex
    const theadKardex = kardexContainer.querySelector('thead');
    expect(theadKardex).toBeInTheDocument();
    expect(theadKardex?.className).toContain('sticky');
    expect(theadKardex?.className).toContain('top-0');
  });

  // G. Tabla de Movimientos Kardex no tiene columna redundante de Detalle/ojo y click en <tr> abre el modal
  it('G. Tabla de Movimientos Kardex no muestra columna de acción Detalle y al hacer clic en la fila se abre el modal', async () => {
    const mockMovement: InventoryMovement = {
      id: 'mov-test-g',
      productId: 'prod-galletas',
      productName: 'Galletas de Vainilla',
      sku: 'PRD-9698',
      saleType: 'UNIT',
      locationId: 'loc-tienda-1',
      locationName: 'Tienda Principal',
      locationType: 'STORE',
      type: 'ADJUSTMENT_POSITIVE',
      quantity: 5,
      previousStock: 10,
      newStock: 15,
      referenceType: 'MANUAL_ADJUSTMENT',
      referenceId: 'ADJ-999',
      reason: 'Ajuste inventario',
      notes: 'Notas de prueba',
      createdBy: 'Administrador',
      createdAt: '2026-10-27T10:00:00.000Z',
    };

    (api.getInventoryMovements as any).mockResolvedValue({
      total: 1,
      page: 1,
      limit: 30,
      totalPages: 1,
      movements: [mockMovement],
    });

    render(
      <InventoryMovementsTable
        locations={mockLocations}
        products={[mockProduct]}
        selectedLocationId="loc-tienda-1"
      />
    );

    await waitFor(() => {
      const elements = screen.getAllByText('Ajuste inventario');
      expect(elements.length).toBeGreaterThanOrEqual(1);
    });

    // Verificar que no existe cabecera de columna "Detalle"
    expect(screen.queryByRole('columnheader', { name: /^detalle$/i })).not.toBeInTheDocument();
    // Verificar que no hay botones con title "Ver detalle del movimiento"
    expect(screen.queryByTitle('Ver detalle del movimiento')).not.toBeInTheDocument();

    // Al hacer click en el <tr> se abre el modal de Detalle del Movimiento (Kardex)
    const motiveElements = screen.getAllByText('Ajuste inventario');
    const row = motiveElements[0].closest('tr');
    expect(row).toBeInTheDocument();
    fireEvent.click(row!);

    await waitFor(() => {
      expect(screen.getByText('Detalle del Movimiento (Kardex)')).toBeInTheDocument();
    });
  });
});


