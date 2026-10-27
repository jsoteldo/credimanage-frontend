import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InventoryView } from '../InventoryView';
import { api } from '../../services/api';
import {
  Product,
  Location,
  Department,
  User,
  InventoryStockItem,
  InventoryKpis,
  ProductStockDetail,
} from '../../types';

vi.mock('../../services/api', () => ({
  api: {
    getInventoryStock: vi.fn(),
    getInventoryKpis: vi.fn(),
    getInventoryMovements: vi.fn(),
    getProductStockDetails: vi.fn(),
    addInventory: vi.fn(),
    adjustInventory: vi.fn(),
    transferInventory: vi.fn(),
    setMinimumStock: vi.fn(),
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
  {
    id: 'loc-almacen-1',
    businessId: 'default',
    name: 'Almacén Central',
    code: 'A01',
    type: 'WAREHOUSE',
    active: true,
  },
];

const mockDepartments: Department[] = [
  { id: 'dept-bebidas', businessId: 'default', name: 'Bebidas', active: true },
];

const mockProducts: Product[] = [
  {
    id: 'prod-coca',
    businessId: 'default',
    sku: 'COCA-500',
    barcode: '7751234567890',
    name: 'Coca Cola 500ml',
    saleType: 'UNIT',
    costPrice: 2.0,
    salePrice: 3.5,
    wholesalePrice: null,
    tracksInventory: true,
    defaultMinStock: 10,
    active: true,
    departmentId: 'dept-bebidas',
  },
];

const mockAdminUser: User = {
  id: 'u-admin',
  name: 'Administrador',
  email: 'admin@credimanage.com',
  role: 'Administrador',
  active: true,
  permissions: [
    'inventory.view',
    'inventory.entry',
    'inventory.adjust',
    'inventory.transfer',
    'inventory.min_stock',
  ],
};

const initialStockItems: InventoryStockItem[] = [
  {
    productId: 'prod-coca',
    productName: 'Coca Cola 500ml',
    sku: 'COCA-500',
    barcode: '7751234567890',
    saleType: 'UNIT',
    costPrice: 2.0,
    salePrice: 3.5,
    departmentId: 'dept-bebidas',
    departmentName: 'Bebidas',
    locationId: 'loc-tienda-1',
    locationName: 'Tienda Principal',
    locationType: 'STORE',
    quantity: 10,
    minimumStock: 5,
    state: 'NORMAL',
    lastMovement: null,
  },
];

const initialKpis: InventoryKpis = {
  totalProducts: 1,
  inStockCount: 1,
  lowStockCount: 0,
  outOfStockCount: 0,
  negativeStockCount: 0,
};

const initialDetailData: ProductStockDetail = {
  product: {
    id: 'prod-coca',
    name: 'Coca Cola 500ml',
    sku: 'COCA-500',
    barcode: '7751234567890',
    saleType: 'UNIT',
    salePrice: 3.5,
    costPrice: 2.0,
    defaultMinStock: 5,
    isKit: false,
  },
  isKit: false,
  locationStocks: [
    {
      locationId: 'loc-tienda-1',
      locationName: 'Tienda Principal',
      locationType: 'STORE',
      quantity: 10,
      minimumStock: 5,
      state: 'NORMAL',
    },
  ],
  recentMovements: [
    {
      id: 'mov-initial',
      locationId: 'loc-tienda-1',
      locationName: 'Tienda Principal',
      locationType: 'STORE',
      type: 'ENTRY',
      quantity: 10,
      previousStock: 0,
      newStock: 10,
      referenceType: 'MANUAL_ENTRY',
      referenceId: 'REF-INIT',
      reason: 'Ingreso inicial',
      notes: null,
      createdBy: 'Administrador',
      createdAt: '2026-10-25T10:00:00.000Z',
    },
  ],
};

const updatedDetailDataAfterAdjustment: ProductStockDetail = {
  ...initialDetailData,
  locationStocks: [
    {
      locationId: 'loc-tienda-1',
      locationName: 'Tienda Principal',
      locationType: 'STORE',
      quantity: 15,
      minimumStock: 5,
      state: 'NORMAL',
    },
  ],
  recentMovements: [
    {
      id: 'mov-adj-new',
      locationId: 'loc-tienda-1',
      locationName: 'Tienda Principal',
      locationType: 'STORE',
      type: 'ADJUSTMENT_POSITIVE',
      quantity: 5,
      previousStock: 10,
      newStock: 15,
      referenceType: 'MANUAL_ADJUSTMENT',
      referenceId: 'ADJ-1001',
      reason: 'Ajuste de inventario físico',
      notes: 'Conteo mensual verificado',
      createdBy: 'Administrador',
      createdAt: '2026-10-27T10:00:00.000Z',
    },
    ...initialDetailData.recentMovements,
  ],
};

describe('Jerarquía de Modales de Inventario y Actualización Reactiva (Pruebas A a J)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.getInventoryStock as any).mockResolvedValue(initialStockItems);
    (api.getInventoryKpis as any).mockResolvedValue(initialKpis);
    (api.getInventoryMovements as any).mockResolvedValue({
      total: 0,
      page: 1,
      limit: 30,
      totalPages: 1,
      movements: [],
    });
    (api.getProductStockDetails as any).mockResolvedValue(initialDetailData);
    (api.adjustInventory as any).mockResolvedValue({ success: true });
    (api.addInventory as any).mockResolvedValue({ success: true });
    (api.transferInventory as any).mockResolvedValue({ success: true });
    (api.setMinimumStock as any).mockResolvedValue({ success: true });
  });

  const openProductDetail = async () => {
    render(
      <InventoryView
        locations={mockLocations}
        products={mockProducts}
        departments={mockDepartments}
        currentUser={mockAdminUser}
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Coca Cola 500ml').length).toBeGreaterThan(0);
    });

    // Click product row in desktop table to open detail modal
    const productRows = screen.getAllByText('Coca Cola 500ml');
    const tableRow = productRows[0].closest('tr');
    expect(tableRow).toBeInTheDocument();
    fireEvent.click(tableRow!);

    await waitFor(() => {
      expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
    });
  };

  const getDetailOverlay = () => {
    const detailSection = screen.getByText('Existencias Físicas por Tienda / Almacén');
    return detailSection.closest('.fixed.inset-0') as HTMLElement;
  };

  // A. Abrir Detalle Producto
  it('A. Abre el modal de Detalle del Producto al hacer clic en la fila del producto', async () => {
    await openProductDetail();
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
    expect(api.getProductStockDetails).toHaveBeenCalledWith('prod-coca');
  });

  // B. Click Ajustar abre AdjustInventoryModal
  it('B. Click "Ajustar" desde el detalle abre AdjustInventoryModal', async () => {
    await openProductDetail();

    const adjustBtn = within(getDetailOverlay()).getByRole('button', { name: /Ajustar/i });
    fireEvent.click(adjustBtn);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ajustar Inventario' })).toBeInTheDocument();
    });
  });

  // C. AdjustInventoryModal aparece sobre DetailModal (z-[60] sobre z-50)
  it('C. AdjustInventoryModal utiliza z-[60] posicionándose por encima de DetailModal (z-50)', async () => {
    await openProductDetail();

    // Check detail modal container has z-50
    const detailOverlay = getDetailOverlay();
    expect(detailOverlay).toHaveClass('z-50');

    // Click Ajustar from detail modal
    const adjustBtn = within(detailOverlay).getByRole('button', { name: /Ajustar/i });
    fireEvent.click(adjustBtn);

    await waitFor(() => {
      const adjustHeading = screen.getByRole('heading', { name: 'Ajustar Inventario' });
      const adjustOverlay = adjustHeading.closest('.fixed.inset-0');
      expect(adjustOverlay).toHaveClass('z-[60]');
    });

    // Both remain in document, with adjust modal having higher z-index
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ajustar Inventario' })).toBeInTheDocument();
  });

  // D. Cancelar cierra solo Ajustar
  it('D. Cancelar cierra únicamente AdjustInventoryModal y regresa a Detalle Producto', async () => {
    await openProductDetail();

    const adjustBtn = within(getDetailOverlay()).getByRole('button', { name: /Ajustar/i });
    fireEvent.click(adjustBtn);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ajustar Inventario' })).toBeInTheDocument();
    });

    // Click Cancelar in adjust modal
    const cancelBtn = screen.getByRole('button', { name: /Cancelar/i });
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Ajustar Inventario' })).not.toBeInTheDocument();
    });

    // Detail modal remains open!
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
  });

  // E. Detalle continúa abierto sin perder el producto seleccionado
  it('E. Detalle continúa abierto con el producto seleccionado tras cancelar el ajuste', async () => {
    await openProductDetail();

    const adjustBtn = within(getDetailOverlay()).getByRole('button', { name: /Ajustar/i });
    fireEvent.click(adjustBtn);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ajustar Inventario' })).toBeInTheDocument();
    });

    // Close via (X) button of Adjust modal
    const closeButtons = screen.getAllByRole('button', { name: /close/i });
    // The top close button belongs to the secondary modal
    fireEvent.click(closeButtons[closeButtons.length - 1]);

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Ajustar Inventario' })).not.toBeInTheDocument();
    });

    // Detail modal is still open displaying Coca Cola 500ml and SKU
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
    expect(within(getDetailOverlay()).getByText(/SKU: COCA-500/)).toBeInTheDocument();
  });

  // F & G. Confirmar ajuste actualiza stock y Kardex en tiempo real sin stale data
  it('F & G. Confirmar ajuste cierra Ajustar, mantiene abierto Detalle y refresca stock y Kardex inmediatamente', async () => {
    await openProductDetail();

    const adjustBtn = within(getDetailOverlay()).getByRole('button', { name: /Ajustar/i });
    fireEvent.click(adjustBtn);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ajustar Inventario' })).toBeInTheDocument();
    });

    // Prepare mock resolution for the refresh
    (api.getProductStockDetails as any).mockResolvedValue(updatedDetailDataAfterAdjustment);
    (api.getInventoryStock as any).mockResolvedValue([
      { ...initialStockItems[0], quantity: 15 },
    ]);

    // Fill adjustment form (use '5' as HTML5 number input accepts standard integer)
    const qtyInput = screen.getByPlaceholderText('Ej. +5 o -3');
    fireEvent.change(qtyInput, { target: { value: '5' } });

    const reasonInput = screen.getByPlaceholderText(/Ej\. Conteo físico mensual/);
    fireEvent.change(reasonInput, { target: { value: 'Ajuste de inventario físico' } });

    // Submit adjustment
    const confirmBtn = screen.getByRole('button', { name: /Confirmar Ajuste/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      // Adjust modal is closed
      expect(screen.queryByRole('heading', { name: 'Ajustar Inventario' })).not.toBeInTheDocument();
      // Detail modal remains open
      expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
    });

    // Verify API called and detail reloaded
    expect(api.adjustInventory).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 'prod-coca',
        adjustmentQuantity: 5,
        reason: 'Ajuste de inventario físico',
      }),
    );

    await waitFor(() => {
      expect(api.getProductStockDetails).toHaveBeenCalledTimes(2);
    });

    // Detail modal reloaded and now displays 15 stock in both locations table and Kardex!
    await waitFor(() => {
      expect(within(getDetailOverlay()).getAllByText('15').length).toBeGreaterThanOrEqual(2);
      expect(within(getDetailOverlay()).getByText('Ajuste de inventario físico')).toBeInTheDocument();
    });
  });

  // H. ESC cierra únicamente modal superior
  it('H. Presionar ESC cierra únicamente el modal superior (Ajustar) y un segundo ESC cierra el Detalle', async () => {
    await openProductDetail();

    const adjustBtn = within(getDetailOverlay()).getByRole('button', { name: /Ajustar/i });
    fireEvent.click(adjustBtn);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ajustar Inventario' })).toBeInTheDocument();
    });

    // First ESC: should close only Adjust modal
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    });

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Ajustar Inventario' })).not.toBeInTheDocument();
    });

    // Detail is still open
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();

    // Second ESC: closes Detail modal
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    });

    await waitFor(() => {
      expect(screen.queryByText('Existencias Físicas por Tienda / Almacén')).not.toBeInTheDocument();
    });
  });

  // I. Click overlay no cierra ambos modales
  it('I. Clic en el overlay del modal secundario cierra únicamente el modal secundario', async () => {
    await openProductDetail();

    const adjustBtn = within(getDetailOverlay()).getByRole('button', { name: /Ajustar/i });
    fireEvent.click(adjustBtn);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ajustar Inventario' })).toBeInTheDocument();
    });

    const adjustHeading = screen.getByRole('heading', { name: 'Ajustar Inventario' });
    const adjustOverlay = adjustHeading.closest('.fixed.inset-0');
    expect(adjustOverlay).toBeInTheDocument();

    // Click directly on adjust overlay
    fireEvent.click(adjustOverlay!);

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Ajustar Inventario' })).not.toBeInTheDocument();
    });

    // Detail remains open
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
  });

  // J. Agregar, Transferir y Configurar stock mínimo usan el mismo patrón superpuesto
  it('J. + Agregar, Transferir y Configurar stock mínimo se abren en capa z-[60] sobre el Detalle', async () => {
    await openProductDetail();

    // 1. Test + Agregar
    const addBtn = within(getDetailOverlay()).getByRole('button', { name: /\+ Agregar/i });
    fireEvent.click(addBtn);

    await waitFor(() => {
      const addHeading = screen.getByRole('heading', { name: 'Agregar Inventario' });
      const addOverlay = addHeading.closest('.fixed.inset-0');
      expect(addOverlay).toHaveClass('z-[60]');
    });

    // Cancel Add
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Agregar Inventario' })).not.toBeInTheDocument();
    });
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();

    // 2. Test Transferir
    const transferBtn = within(getDetailOverlay()).getByRole('button', { name: /Transferir/i });
    fireEvent.click(transferBtn);

    await waitFor(() => {
      const transferHeading = screen.getByRole('heading', { name: 'Transferir Inventario' });
      const transferOverlay = transferHeading.closest('.fixed.inset-0');
      expect(transferOverlay).toHaveClass('z-[60]');
    });

    // Cancel Transfer
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Transferir Inventario' })).not.toBeInTheDocument();
    });
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();

    // 3. Test Configurar stock mínimo
    const configMinBtn = screen.getByTitle('Modificar stock mínimo en esta tienda');
    fireEvent.click(configMinBtn);

    await waitFor(() => {
      const minHeading = screen.getByRole('heading', { name: 'Stock Mínimo por Ubicación' });
      const minOverlay = minHeading.closest('.fixed.inset-0');
      expect(minOverlay).toHaveClass('z-[60]');
    });

    // Cancel Config Min Stock
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Stock Mínimo por Ubicación' })).not.toBeInTheDocument();
    });
    expect(screen.getByText('Existencias Físicas por Tienda / Almacén')).toBeInTheDocument();
  });
});
