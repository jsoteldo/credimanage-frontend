import React, { useState } from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CashView } from '../cash/CashView';
import { PosScreen } from '../sales/PosScreen';
import {
  CashSession,
  CashSessionSummary,
  Location,
  Product,
  User,
} from '../../types';
import { api } from '../../services/api';
import { resolveCashOperatingContext } from '../../utils/cashOperatingContext';

vi.mock('../../services/api', () => ({
  api: {
    getCurrentCashSession: vi.fn(),
    getCashSessionSummary: vi.fn(),
    getCashMovements: vi.fn(),
    getCashTransfers: vi.fn(),
    getCashRegisters: vi.fn(),
    getAvailableCashiers: vi.fn(),
    getCashSessionsHistory: vi.fn(),
    getInventoryStock: vi.fn(),
    createSale: vi.fn(),
    openCashSession: vi.fn(),
  },
}));

const STORE_CHORRILLOS: Location = {
  id: 'store-chorrillos',
  businessId: 'default',
  name: 'chrismarket chorrillos',
  code: 'CH-01',
  type: 'STORE',
  active: true,
};

const STORE_MIRAFLORES: Location = {
  id: 'store-miraflores',
  businessId: 'default',
  name: 'chrismarket miraflores',
  code: 'MF-01',
  type: 'STORE',
  active: true,
};

const storesList: Location[] = [STORE_CHORRILLOS, STORE_MIRAFLORES];

const userCarlos: User = {
  id: 'usr-carlos',
  name: 'Carlos Mendoza',
  email: 'admin@credimanage.pos',
  role: 'Administrador',
  active: true,
};

const userAlexander: User = {
  id: 'usr-alexander',
  name: 'alexander',
  email: 'lopez15@gmail.com',
  role: 'Cajero',
  active: true,
  permissions: [
    'cash.open',
    'cash.close',
    'cash.view',
    'cash.cash_in',
    'cash.cash_out',
    'sales.view',
    'sales.create',
  ],
};

const mockProducts: Product[] = [
  {
    id: 'prod-1',
    businessId: 'default',
    sku: 'P-001',
    barcode: '775001',
    name: 'Producto Prueba',
    saleType: 'UNIT',
    salePrice: 10,
    costPrice: 6,
    wholesalePrice: 9,
    tracksInventory: true,
    defaultMinStock: 2,
    active: true,
  },
];

const summaryChorrillos: CashSessionSummary = {
  openingCash: 200,
  cashSales: 50,
  yapeSales: 0,
  plinSales: 0,
  cardSales: 0,
  transferSales: 0,
  creditSales: 0,
  cashIn: 0,
  cashOut: 0,
  cashDebtPayments: 0,
  cashLoanPayments: 0,
  cashSaleReversals: 0,
  expectedCashAmount: 250,
  totalSalesAmount: 50,
  salesCount: 1,
  methodsSummary: {
    CASH: 50,
    YAPE: 0,
    PLIN: 0,
    CARD: 0,
    TRANSFER: 0,
    CREDIT: 0,
  },
};

const chorrillosSessionCarlos: CashSession = {
  id: 'sess-chorrillos-1',
  businessId: 'default',
  storeId: 'store-chorrillos',
  cashRegisterId: 'reg-ch-1',
  openedByUserId: 'usr-carlos',
  currentResponsibleUserId: 'usr-carlos',
  openedAt: '2026-12-17T09:00:00.000Z',
  openingCashAmount: 200,
  status: 'OPEN',
  createdAt: '2026-12-17T09:00:00.000Z',
  updatedAt: '2026-12-17T09:00:00.000Z',
  cashRegister: {
    id: 'reg-ch-1',
    businessId: 'default',
    storeId: 'store-chorrillos',
    name: 'caja principal',
    code: 'CAJA 001',
    status: 'ACTIVE',
    createdAt: '2026-12-17T09:00:00.000Z',
    updatedAt: '2026-12-17T09:00:00.000Z',
  },
  store: {
    id: 'store-chorrillos',
    name: 'chrismarket chorrillos',
    code: 'CH-01',
  },
  openedByUser: { id: 'usr-carlos', name: 'Carlos Mendoza' },
  currentResponsibleUser: { id: 'usr-carlos', name: 'Carlos Mendoza' },
};

describe('Resolución de Contexto de Caja y Tienda (Móvil / Web Paridad)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getCashSessionSummary).mockResolvedValue(summaryChorrillos);
    vi.mocked(api.getCashMovements).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 100, totalPages: 0 },
    } as any);
    vi.mocked(api.getCashTransfers).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 50, totalPages: 0 },
    });
    vi.mocked(api.getCashRegisters).mockResolvedValue([]);
    vi.mocked(api.getAvailableCashiers).mockResolvedValue([]);
    vi.mocked(api.getCashSessionsHistory).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 15, totalPages: 0 },
    });
    vi.mocked(api.getInventoryStock).mockResolvedValue([
      {
        productId: 'prod-1',
        productName: 'Producto Prueba',
        sku: 'P-001',
        quantity: 20,
        minimumStock: 2,
        state: 'NORMAL',
      } as any,
    ]);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('1. Normalización API: getCurrentCashSession convierte JSON null y {} en null y envía cache no-store', async () => {
    const actualMod =
      await vi.importActual<typeof import('../../services/api')>('../../services/api');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => null,
    } as any);
    globalThis.fetch = fetchMock as any;

    const resultNull = await actualMod.api.getCurrentCashSession('store-miraflores');
    expect(resultNull).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/cash/sessions/current?storeId=store-miraflores'),
      expect.objectContaining({ cache: 'no-store' }),
    );

    fetchMock.mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({}),
    } as any);
    const resultEmptyObj = await actualMod.api.getCurrentCashSession('store-miraflores');
    expect(resultEmptyObj).toBeNull();
  });

  it('2. Resuelve {} (objeto vacío legacy), null y respuesta CLOSED canónica como tienda sin turno abierto', () => {
    for (const raw of [{}, null, { cashSessionId: null, status: 'CLOSED' as const, session: null }]) {
      const ctxCarlos = resolveCashOperatingContext(raw as any, {
        selectedStoreId: 'store-miraflores',
        currentUser: userCarlos,
      });
      expect(ctxCarlos.isSessionOpen).toBe(false);
      expect(ctxCarlos.canOpenRegister).toBe(true);
      expect(ctxCarlos.blockReason).toBe('NO_OPEN_SESSION_FOR_SELECTED_STORE');

      const ctxAlex = resolveCashOperatingContext(raw as any, {
        selectedStoreId: 'store-miraflores',
        currentUser: userAlexander,
      });
      expect(ctxAlex.isSessionOpen).toBe(false);
      expect(ctxAlex.canOpenRegister).toBe(true);
      expect(ctxAlex.blockReason).toBe('NO_OPEN_SESSION_FOR_SELECTED_STORE');
    }
  });

  it('3. Cambio de tienda (abierta -> sin turno abierto) limpia estado previo y habilita Abrir Turno para ambos usuarios', async () => {
    for (const testUser of [userCarlos, userAlexander]) {
      const sessionForUser: CashSession = {
        ...chorrillosSessionCarlos,
        openedByUserId: testUser.id,
        currentResponsibleUserId: testUser.id,
        openedByUser: { id: testUser.id, name: testUser.name },
        currentResponsibleUser: { id: testUser.id, name: testUser.name },
      };

      vi.mocked(api.getCurrentCashSession).mockImplementation(async (storeId?: string) => {
        if (storeId === 'store-chorrillos') return sessionForUser as any;
        return {
          storeId: 'store-miraflores',
          cashRegisterId: 'reg-mf-1',
          cashSessionId: null,
          status: 'CLOSED',
          openedByUserId: null,
          currentOperatorId: null,
          canOperate: false,
          canSell: false,
          canCashIn: false,
          canCashOut: false,
          canClose: false,
          blockReason: 'NO_OPEN_SESSION_FOR_SELECTED_STORE',
          blockMessage: 'No existe una caja abierta para la tienda seleccionada.',
          otherStoreOpenSessions: [
            {
              cashSessionId: sessionForUser.id,
              storeId: 'store-chorrillos',
              storeName: 'chrismarket chorrillos',
              cashRegisterId: 'reg-ch-1',
              cashRegisterName: 'caja principal',
            },
          ],
          session: null,
        } as any;
      });

      const { unmount } = render(
        <CashView currentUser={testUser} stores={storesList} />,
      );

      // En Chorrillos ve TURNO EN CURSO y sus acciones habilitadas
      await waitFor(() => {
        expect(screen.getByText(/TURNO EN CURSO/i)).toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name: /ingreso/i })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /retiro/i })).not.toBeDisabled();
      expect(
        screen.getByRole('button', { name: /arqueo \/ cerrar turno/i }),
      ).not.toBeDisabled();

      // Cambiar tienda a Miraflores (sin turno abierto)
      const storeSelect = screen.getAllByRole('combobox')[0];
      fireEvent.change(storeSelect, { target: { value: 'store-miraflores' } });

      await waitFor(() => {
        expect(
          screen.getByText(/No existe una caja abierta para la tienda seleccionada/i),
        ).toBeInTheDocument();
      });

      // NO debe quedar en TURNO EN CURSO ni bloqueado; debe ofrecer Abrir Turno de Caja y botón para volver a su tienda
      expect(screen.queryByText(/TURNO EN CURSO/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Caja actualmente en uso/i)).not.toBeInTheDocument();
      const openBtn = screen.getByRole('button', { name: /abrir turno de caja/i });
      expect(openBtn).not.toBeDisabled();
      expect(
        screen.getByRole('button', { name: /cambiar a chrismarket chorrillos/i }),
      ).toBeInTheDocument();

      unmount();
    }
  });

  it('4. Cambio de tienda sin turno -> tienda ocupada por otro usuario aplica restricciones y opción de transferencia', async () => {
    vi.mocked(api.getCurrentCashSession).mockImplementation(async (storeId?: string) => {
      if (storeId === 'store-miraflores') {
        return {
          ...chorrillosSessionCarlos,
          id: 'sess-miraflores-carlos',
          storeId: 'store-miraflores',
          store: { id: 'store-miraflores', name: 'chrismarket miraflores', code: 'MF-01' },
          openedByUserId: 'usr-carlos',
          currentResponsibleUserId: 'usr-carlos',
          currentResponsibleUser: { id: 'usr-carlos', name: 'Carlos Mendoza' },
        } as any;
      }
      return null;
    });

    render(<CashView currentUser={userAlexander} stores={storesList} />);

    await waitFor(() => {
      expect(
        screen.getByText(/No existe una caja abierta para la tienda seleccionada/i),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'store-miraflores' },
    });

    await waitFor(() => {
      expect(screen.getByText(/Caja actualmente en uso/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /ingreso/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /retiro/i })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /arqueo \/ cerrar turno/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /solicitar transferencia de caja/i }),
    ).toBeInTheDocument();
  });

  it('5. Race condition: cambio rápido de tienda descarta respuesta tardía de tienda anterior', async () => {
    let resolveChorrillos!: (val: any) => void;
    let resolveMiraflores!: (val: any) => void;

    vi.mocked(api.getCurrentCashSession).mockImplementation((storeId?: string) => {
      if (storeId === 'store-chorrillos') {
        return new Promise((res) => {
          resolveChorrillos = res;
        });
      }
      return new Promise((res) => {
        resolveMiraflores = res;
      });
    });

    render(<CashView currentUser={userCarlos} stores={storesList} />);

    // Cambiamos rápidamente a Miraflores antes de que responda Chorrillos
    const storeSelect = screen.getByRole('combobox');
    fireEvent.change(storeSelect, { target: { value: 'store-miraflores' } });

    // Responde primero Miraflores (sin sesión abierta)
    await act(async () => {
      resolveMiraflores(null);
    });

    await waitFor(() => {
      expect(
        screen.getByText(/No existe una caja abierta para la tienda seleccionada/i),
      ).toBeInTheDocument();
    });

    // Ahora llega tarde la respuesta de Chorrillos con sesión abierta -> debe descartarse
    await act(async () => {
      resolveChorrillos(chorrillosSessionCarlos);
    });

    expect(screen.queryByText(/TURNO EN CURSO/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /abrir turno de caja/i }),
    ).toBeInTheDocument();
  });

  it('6. Paridad POS y Caja con selectedStoreId compartido + cambio de usuario sin caché residual', async () => {
    vi.mocked(api.getCurrentCashSession).mockImplementation(async (storeId?: string) => {
      if (storeId === 'store-chorrillos') {
        return {
          ...chorrillosSessionCarlos,
          openedByUserId: 'usr-alexander',
          currentResponsibleUserId: 'usr-alexander',
          openedByUser: { id: 'usr-alexander', name: 'alexander' },
          currentResponsibleUser: { id: 'usr-alexander', name: 'alexander' },
        } as any;
      }
      return null;
    });

    const Harness: React.FC<{ activeUser: User | null }> = ({ activeUser }) => {
      const [selectedStoreId, setSelectedStoreId] = useState('store-chorrillos');
      return (
        <div>
          <CashView
            currentUser={activeUser}
            stores={storesList}
            selectedStoreId={selectedStoreId}
            onSelectStoreId={setSelectedStoreId}
          />
          <PosScreen
            locations={storesList}
            products={mockProducts}
            clients={[]}
            currentUser={activeUser}
            selectedStoreId={selectedStoreId}
            onSelectStoreId={setSelectedStoreId}
          />
        </div>
      );
    };

    const { rerender } = render(<Harness activeUser={userAlexander} />);

    // Para Alexander en Chorrillos: tanto Caja como POS ven Turno abierto y habilitado
    await waitFor(() => {
      expect(screen.getByText(/TURNO EN CURSO/i)).toBeInTheDocument();
      expect(screen.getByText(/caja principal · Turno abierto/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /ingreso/i })).not.toBeDisabled();

    // Cambiamos de usuario autenticado a Carlos (en Chorrillos la caja es de Alexander)
    rerender(<Harness activeUser={userCarlos} />);

    await waitFor(() => {
      expect(
        screen.getAllByText(/Caja actualmente en uso/i).length,
      ).toBeGreaterThan(0);
    });
    expect(screen.getByRole('button', { name: /ingreso/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /cobrar \/ confirmar/i })).toBeDisabled();

    // Cambiamos la tienda compartida desde el selector de Caja a Miraflores (sin turno)
    const comboboxes = screen.getAllByRole('combobox');
    fireEvent.change(comboboxes[0], { target: { value: 'store-miraflores' } });

    await waitFor(() => {
      expect(
        screen.getByText(/No existe una caja abierta para la tienda seleccionada/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Sin caja abierta en chrismarket miraflores/i),
      ).toBeInTheDocument();
    });
  });

  it('7. Evento reactivo cash-session-updated tras completar transferencia habilita al nuevo operador sin recargar', async () => {
    let activeOperator = { id: 'usr-alexander', name: 'alexander' };

    vi.mocked(api.getCurrentCashSession).mockImplementation(async (storeId?: string) => {
      if (storeId !== 'store-chorrillos') return null;
      return {
        ...chorrillosSessionCarlos,
        openedByUserId: 'usr-alexander',
        currentResponsibleUserId: activeOperator.id,
        openedByUser: { id: 'usr-alexander', name: 'alexander' },
        currentResponsibleUser: activeOperator,
      } as any;
    });

    render(
      <CashView
        currentUser={userCarlos}
        stores={storesList}
        selectedStoreId="store-chorrillos"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Caja actualmente en uso/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /ingreso/i })).toBeDisabled();

    // Se completa la transferencia hacia Carlos
    activeOperator = { id: 'usr-carlos', name: 'Carlos Mendoza' };
    await act(async () => {
      window.dispatchEvent(new CustomEvent('cash-session-updated'));
    });

    await waitFor(() => {
      expect(screen.queryByText(/Caja actualmente en uso/i)).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /ingreso/i })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: /retiro/i })).not.toBeDisabled();
  });
});
