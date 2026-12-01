import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Header } from '../Header';
import { CashView } from '../cash/CashView';
import { CashOccupiedModal } from '../cash/CashTransferModals';
import { User, CashTransfer, CashSession, Location } from '../../types';
import { api } from '../../services/api';

vi.mock('../../services/api', () => ({
  api: {
    getCurrentCashSession: vi.fn(),
    getCashSessionSummary: vi.fn(),
    getCashMovements: vi.fn(),
    getCashTransfers: vi.fn(),
    getCashRegisters: vi.fn(),
    getAvailableCashiers: vi.fn(),
    approveCashTransfer: vi.fn(),
    rejectCashTransfer: vi.fn(),
    cancelCashTransfer: vi.fn(),
    getCashTransferById: vi.fn(),
  },
}));

const mockAdminUser: User = {
  id: 'usr-admin',
  name: 'Administrador Demo',
  email: 'admin@credimanage.pos',
  role: 'Administrador',
  active: true,
};

const mockCashierUser: User = {
  id: 'usr-cashier-2',
  name: 'Alexander Solicitante',
  email: 'alexander@credimanage.pos',
  role: 'Cajero',
  active: true,
};

const mockStores: Location[] = [
  {
    id: 'store-01',
    businessId: 'biz-01',
    name: 'chrismarket chorrillos',
    code: 'CH01',
    type: 'STORE',
    active: true,
  },
];

const mockPendingTransfer: CashTransfer = {
  id: 'trf-001',
  requestNumber: 'TRF-000001',
  businessId: 'biz-01',
  cashSessionId: 'sess-001',
  cashRegisterId: 'reg-001',
  storeId: 'store-01',
  fromShiftId: 'shift-001',
  fromUserId: 'usr-carlos',
  toUserId: 'usr-cashier-2',
  requestedByUserId: 'usr-cashier-2',
  modality: 'EXCEPTIONAL',
  status: 'PENDING',
  reason: 'Relevo urgente de turno',
  expectedCashAmount: 300,
  liveExpectedCashAmount: 300,
  withoutArqueo: false,
  pendingIncident: false,
  requestedAt: '2026-11-25T10:00:00.000Z',
  cashRegister: { id: 'reg-001', code: 'CAJA-001', name: 'CAJA 001' } as any,
  store: { id: 'store-01', name: 'chrismarket chorrillos', code: 'CH01' },
  fromUser: { id: 'usr-carlos', name: 'Carlos Mendoza', role: 'Cajero' },
  toUser: { id: 'usr-cashier-2', name: 'Alexander Solicitante', role: 'Cajero' },
} as any as CashTransfer;

describe('Flujo de Aprobación de Transferencia de Caja en Frontend (Requerimientos A - G)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('A. Administrador ve contador pendiente en Header (badge 🔔)', async () => {
    render(
      <Header
        searchQuery=""
        setSearchQuery={vi.fn()}
        user={mockAdminUser}
        onOpenLogin={vi.fn()}
        onLogout={vi.fn()}
        pendingTransfersCount={1}
        pendingTransfersList={[mockPendingTransfer]}
      />,
    );

    // Badge showing pending transfer count
    const badge = screen.getByText('1');
    expect(badge).toBeInTheDocument();

    // Clicking bell opens notifications drawer with request details
    const bellBtn = screen.getByLabelText(/notificaciones del sistema/i);
    fireEvent.click(bellBtn);

    expect(
      screen.getByText(/Nueva solicitud de transferencia de caja/i),
    ).toBeInTheDocument();
    expect(screen.getByText('#TRF-000001')).toBeInTheDocument();
    expect(screen.getByText(/Alexander Solicitante/i)).toBeInTheDocument();
    expect(screen.getByText(/Ver solicitud/i)).toBeInTheDocument();
  });

  it('B. Bandeja de Transferencias Pendientes muestra solicitud con datos completos', async () => {
    vi.mocked(api.getCurrentCashSession).mockResolvedValue(null);
    vi.mocked(api.getCashRegisters).mockResolvedValue([
      { id: 'reg-001', name: 'CAJA 001', code: 'CAJA-001', businessId: 'biz-01', storeId: 'store-01', status: 'ACTIVE' } as any,
    ]);
    vi.mocked(api.getAvailableCashiers).mockResolvedValue([]);
    vi.mocked(api.getCashTransfers).mockResolvedValue({
      items: [mockPendingTransfer],
      pagination: { total: 1, page: 1, limit: 50, totalPages: 1 },
    });

    render(
      <CashView
        currentUser={mockAdminUser}
        stores={mockStores}
      />,
    );

    // Click on "Transferencias Pendientes" tab
    const pendingTabBtn = await screen.findByRole('button', {
      name: /transferencias pendientes/i,
    });
    fireEvent.click(pendingTabBtn);

    // Verify row details
    expect(await screen.findAllByText(/TRF-000001/i)).toHaveLength(2); // desktop table + mobile card
    expect(screen.getAllByText('CAJA 001').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Carlos Mendoza').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Alexander Solicitante').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Relevo urgente de turno').length).toBeGreaterThan(0);
  });

  it('C. Aprobar solicitud funciona directamente desde la bandeja', async () => {
    vi.mocked(api.getCurrentCashSession).mockResolvedValue(null);
    vi.mocked(api.getCashRegisters).mockResolvedValue([]);
    vi.mocked(api.getAvailableCashiers).mockResolvedValue([]);
    vi.mocked(api.getCashTransfers).mockResolvedValue({
      items: [mockPendingTransfer],
      pagination: { total: 1, page: 1, limit: 50, totalPages: 1 },
    });
    vi.mocked(api.approveCashTransfer).mockResolvedValue({
      ...mockPendingTransfer,
      status: 'APPROVED',
      approvedBy: mockAdminUser,
      approvedAt: '2026-11-25T10:15:00.000Z',
    });

    render(
      <CashView
        currentUser={mockAdminUser}
        stores={mockStores}
      />,
    );

    const pendingTabBtn = await screen.findByRole('button', {
      name: /transferencias pendientes/i,
    });
    fireEvent.click(pendingTabBtn);

    const approveButtons = await screen.findAllByRole('button', { name: /^aprobar$/i });
    expect(approveButtons.length).toBeGreaterThan(0);

    fireEvent.click(approveButtons[0]);

    await waitFor(() => {
      expect(api.approveCashTransfer).toHaveBeenCalledWith('trf-001', {});
    });
  });

  it('D. Rechazar solicitud abre modal de motivo y procesa el rechazo', async () => {
    vi.mocked(api.getCurrentCashSession).mockResolvedValue(null);
    vi.mocked(api.getCashRegisters).mockResolvedValue([]);
    vi.mocked(api.getAvailableCashiers).mockResolvedValue([]);
    vi.mocked(api.getCashTransfers).mockResolvedValue({
      items: [mockPendingTransfer],
      pagination: { total: 1, page: 1, limit: 50, totalPages: 1 },
    });
    vi.mocked(api.rejectCashTransfer).mockResolvedValue({
      ...mockPendingTransfer,
      status: 'REJECTED',
      rejectionReason: 'Falta validación de supervisor',
    });

    render(
      <CashView
        currentUser={mockAdminUser}
        stores={mockStores}
      />,
    );

    const pendingTabBtn = await screen.findByRole('button', {
      name: /transferencias pendientes/i,
    });
    fireEvent.click(pendingTabBtn);

    const rejectButtons = await screen.findAllByRole('button', { name: /^rechazar$/i });
    expect(rejectButtons.length).toBeGreaterThan(0);

    fireEvent.click(rejectButtons[0]);

    // Modal opens asking for optional reason
    expect(await screen.findByText(/Rechazar solicitud/i)).toBeInTheDocument();

    const reasonInput = screen.getByPlaceholderText(/Indica opcionalmente el motivo del rechazo/i);
    fireEvent.change(reasonInput, { target: { value: 'Falta validación de supervisor' } });

    const confirmRejectBtn = screen.getByRole('button', { name: /Confirmar rechazo/i });
    fireEvent.click(confirmRejectBtn);

    await waitFor(() => {
      expect(api.rejectCashTransfer).toHaveBeenCalledWith('trf-001', {
        rejectionReason: 'Falta validación de supervisor',
      });
    });
  });

  it('E. Solicitud desaparece de Pendientes al procesarse y muestra mensaje vacío', async () => {
    vi.mocked(api.getCurrentCashSession).mockResolvedValue(null);
    vi.mocked(api.getCashRegisters).mockResolvedValue([]);
    vi.mocked(api.getAvailableCashiers).mockResolvedValue([]);
    // Empty pending transfers
    vi.mocked(api.getCashTransfers).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 50, totalPages: 0 },
    });

    render(
      <CashView
        currentUser={mockAdminUser}
        stores={mockStores}
      />,
    );

    const pendingTabBtn = await screen.findByRole('button', {
      name: /transferencias pendientes/i,
    });
    fireEvent.click(pendingTabBtn);

    expect(
      await screen.findByText('No hay solicitudes de transferencia pendientes.'),
    ).toBeInTheDocument();
  });

  it('F. Solicitante ve estado actualizado en CashOccupiedModal y puede operar directamente', () => {
    const approvedSession: CashSession = {
      id: 'sess-001',
      businessId: 'biz-01',
      cashRegisterId: 'reg-001',
      storeId: 'store-01',
      openedByUserId: 'usr-carlos',
      currentResponsibleUserId: 'usr-cashier-2', // Alexander is now responsible
      activeShiftId: 'shift-002',
      openedAt: '2026-11-25T08:00:00.000Z',
      openingAmount: 100,
      expectedCashAmount: 300,
      status: 'OPEN',
      cashRegister: { id: 'reg-001', name: 'CAJA 001', code: 'CAJA-001', businessId: 'biz-01', storeId: 'store-01', status: 'ACTIVE' } as any,
      openedByUser: { id: 'usr-carlos', name: 'Carlos Mendoza' },
      currentResponsibleUser: { id: 'usr-cashier-2', name: 'Alexander Solicitante' },
      activeTransfer: {
        ...mockPendingTransfer,
        status: 'APPROVED',
      },
    } as any as CashSession;

    const onClose = vi.fn();
    const onRefresh = vi.fn();

    render(
      <CashOccupiedModal
        session={approvedSession}
        currentUser={mockCashierUser}
        onClose={onClose}
        onRefreshSession={onRefresh}
        onRequestTransfer={vi.fn()}
      />,
    );

    // Shows that transfer was approved
    expect(screen.getByText(/¡Tu solicitud fue aprobada!/i)).toBeInTheDocument();
    // It NO longer says "debes solicitar una transferencia de caja"
    expect(screen.queryByText(/debes solicitar una transferencia de caja/i)).toBeNull();

    // Contains "Comenzar a operar caja" button
    const operateBtn = screen.getByRole('button', { name: /Comenzar a operar caja/i });
    expect(operateBtn).toBeInTheDocument();

    fireEvent.click(operateBtn);
    expect(onClose).toHaveBeenCalled();
  });

  it('G. Mobile funciona correctamente mostrando tarjetas con datos estructurados y acciones', async () => {
    vi.mocked(api.getCurrentCashSession).mockResolvedValue(null);
    vi.mocked(api.getCashRegisters).mockResolvedValue([]);
    vi.mocked(api.getAvailableCashiers).mockResolvedValue([]);
    vi.mocked(api.getCashTransfers).mockResolvedValue({
      items: [mockPendingTransfer],
      pagination: { total: 1, page: 1, limit: 50, totalPages: 1 },
    });

    render(
      <CashView
        currentUser={mockAdminUser}
        stores={mockStores}
      />,
    );

    const pendingTabBtn = await screen.findByRole('button', {
      name: /transferencias pendientes/i,
    });
    fireEvent.click(pendingTabBtn);

    // Verify presence of mobile card action buttons
    const verDetalleBtns = await screen.findAllByRole('button', { name: /ver detalle/i });
    expect(verDetalleBtns.length).toBeGreaterThan(0);

    const approveBtns = screen.getAllByRole('button', { name: /^aprobar$/i });
    expect(approveBtns.length).toBe(2); // 1 desktop, 1 mobile

    const rejectBtns = screen.getAllByRole('button', { name: /^rechazar$/i });
    expect(rejectBtns.length).toBe(2); // 1 desktop, 1 mobile
  });

  describe('Notificaciones segmentadas por usuario y petición de caja', () => {
    const userAlexander: User = {
      id: 'usr-cashier-2',
      name: 'Alexander',
      email: 'alexander@credimanage.com',
      role: 'Cajero',
      active: true,
    };

    const userCarlosMendoza: User = {
      id: 'usr-carlos',
      name: 'Carlos Mendoza',
      email: 'carlos@credimanage.com',
      role: 'Cajero',
      active: true,
    };

    const userPedroAjeno: User = {
      id: 'usr-pedro',
      name: 'Pedro Cajero',
      email: 'pedro@credimanage.com',
      role: 'Cajero',
      active: true,
    };

    it('H. Cajero solicitante (Alexander) ve su petición como "Tu solicitud de transferencia" y no la alerta de administrador', () => {
      render(
        <Header
          searchQuery=""
          setSearchQuery={vi.fn()}
          user={userAlexander}
          onOpenLogin={vi.fn()}
          onLogout={vi.fn()}
          pendingTransfersCount={1}
          pendingTransfersList={[mockPendingTransfer]}
          clientsAtLimitCount={3} // Alexander no debe ver alertas de crédito
        />,
      );

      const bellBtn = screen.getByLabelText(/notificaciones del sistema/i);
      fireEvent.click(bellBtn);

      // Ve el título personalizado como solicitante
      expect(screen.getByText(/Tu solicitud de transferencia/i)).toBeInTheDocument();
      expect(screen.getByText(/Solicitaste operar CAJA 001/i)).toBeInTheDocument();
      expect(screen.getByText(/Ver estado/i)).toBeInTheDocument();

      // NO ve la advertencia de crédito para administradores
      expect(screen.queryByText(/al límite de crédito/i)).not.toBeInTheDocument();
    });

    it('I. Cajero saliente (Carlos Mendoza) ve "Solicitud de relevo en tu caja"', () => {
      render(
        <Header
          searchQuery=""
          setSearchQuery={vi.fn()}
          user={userCarlosMendoza}
          onOpenLogin={vi.fn()}
          onLogout={vi.fn()}
          pendingTransfersCount={1}
          pendingTransfersList={[mockPendingTransfer]}
        />,
      );

      const bellBtn = screen.getByLabelText(/notificaciones del sistema/i);
      fireEvent.click(bellBtn);

      expect(screen.getByText(/Solicitud de relevo en tu caja/i)).toBeInTheDocument();
      expect(screen.getByText(/Alexander Solicitante/i)).toBeInTheDocument();
    });

    it('J. Usuario ajeno sin notificaciones ve el estado vacío sin datos de transferencias de terceros', () => {
      render(
        <Header
          searchQuery=""
          setSearchQuery={vi.fn()}
          user={userPedroAjeno}
          onOpenLogin={vi.fn()}
          onLogout={vi.fn()}
          pendingTransfersCount={0}
          pendingTransfersList={[]}
        />,
      );

      const bellBtn = screen.getByLabelText(/notificaciones del sistema/i);
      fireEvent.click(bellBtn);

      expect(screen.getByText(/Sin notificaciones pendientes/i)).toBeInTheDocument();
      expect(screen.queryByText(/TRF-/i)).not.toBeInTheDocument();
    });

    it('K. Administrador ve alertas de crédito y solicitudes de autorización con botón de acción', () => {
      render(
        <Header
          searchQuery=""
          setSearchQuery={vi.fn()}
          user={mockAdminUser}
          onOpenLogin={vi.fn()}
          onLogout={vi.fn()}
          pendingTransfersCount={1}
          pendingTransfersList={[mockPendingTransfer]}
          clientsAtLimitCount={1}
          clientsAtLimitNames={['Santiago']}
        />,
      );

      const bellBtn = screen.getByLabelText(/notificaciones del sistema/i);
      fireEvent.click(bellBtn);

      // Administrador ve la solicitud para autorizar
      expect(screen.getByText(/Nueva solicitud de transferencia de caja/i)).toBeInTheDocument();
      expect(screen.getByText(/Ver solicitud/i)).toBeInTheDocument();

      // Administrador sí ve la alerta de clientes al límite
      expect(screen.getByText(/1 Cliente al límite de crédito/i)).toBeInTheDocument();
      expect(screen.getByText(/Santiago requiere\(n\) revisión de saldo/i)).toBeInTheDocument();
    });
  });

  describe('Permisos y Operatividad en Frontend de Caja (Sección 17: Tests H - L)', () => {
    const userAlexanderOperador: User = {
      id: 'usr-alexander',
      name: 'Alexander',
      email: 'alexander@credimanage.com',
      role: 'Cajero',
      active: true,
      permissions: ['cash.cash_in', 'cash.cash_out'],
    };

    const userCarlosOpener: User = {
      id: 'usr-carlos-mendoza',
      name: 'Carlos Mendoza',
      email: 'carlos@credimanage.com',
      role: 'Cajero',
      active: true,
      permissions: ['cash.cash_in', 'cash.cash_out'],
    };

    const mockSummaryObj = {
      openingCash: 100,
      cashSales: 0,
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
      expectedCashAmount: 100,
      totalSalesAmount: 0,
      salesCount: 0,
      methodsSummary: {
        CASH: 0,
        YAPE: 0,
        PLIN: 0,
        CARD: 0,
        TRANSFER: 0,
        CREDIT: 0,
      },
    };

    const sessionTransferredToAlexander: CashSession = {
      id: 'sess-001',
      storeId: 'store-01',
      cashRegisterId: 'reg-001',
      openedByUserId: 'usr-carlos-mendoza',
      currentResponsibleUserId: 'usr-alexander',
      openedAt: '2026-11-27T08:00:00.000Z',
      openingCashAmount: 100,
      status: 'OPEN',
      createdAt: '2026-11-27T08:00:00.000Z',
      updatedAt: '2026-11-27T08:00:00.000Z',
      cashRegister: {
        id: 'reg-001',
        name: 'caja principal',
        code: 'CAJA 001',
        status: 'ACTIVE',
        storeId: 'store-01',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
      store: {
        id: 'store-01',
        name: 'chrismarket chorrillos',
        code: 'CH01',
      },
      openedByUser: {
        id: 'usr-carlos-mendoza',
        name: 'Carlos Mendoza',
      },
      currentResponsibleUser: {
        id: 'usr-alexander',
        name: 'Alexander',
      },
    };

    beforeEach(() => {
      vi.clearAllMocks();
      (api.getCashSessionSummary as any).mockResolvedValue(mockSummaryObj);
      (api.getCashMovements as any).mockResolvedValue({ items: [], pagination: { total: 0 } });
      (api.getCashTransfers as any).mockResolvedValue([]);
    });

    it('H. Botón Ingreso habilitado para currentOperator (Alexander tras transferencia)', async () => {
      (api.getCurrentCashSession as any).mockResolvedValue(sessionTransferredToAlexander);

      render(
        <CashView
          currentUser={userAlexanderOperador}
          stores={mockStores}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText(/TURNO EN CURSO/i)).toBeInTheDocument();
      });

      const ingresoBtn = screen.getByRole('button', { name: /ingreso/i });
      expect(ingresoBtn).toBeInTheDocument();
      expect(ingresoBtn).not.toBeDisabled();
      expect(ingresoBtn.getAttribute('title')).toBeFalsy();
    });

    it('I. Botón Retiro habilitado para currentOperator (Alexander tras transferencia)', async () => {
      (api.getCurrentCashSession as any).mockResolvedValue(sessionTransferredToAlexander);

      render(
        <CashView
          currentUser={userAlexanderOperador}
          stores={mockStores}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText(/TURNO EN CURSO/i)).toBeInTheDocument();
      });

      const retiroBtn = screen.getByRole('button', { name: /retiro/i });
      expect(retiroBtn).toBeInTheDocument();
      expect(retiroBtn).not.toBeDisabled();
      expect(retiroBtn.getAttribute('title')).toBeFalsy();
    });

    it('J. Ambos botones deshabilitados para usuario no responsable (Carlos o usuario ajeno)', async () => {
      (api.getCurrentCashSession as any).mockResolvedValue(sessionTransferredToAlexander);

      render(
        <CashView
          currentUser={userCarlosOpener}
          stores={mockStores}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText(/TURNO EN CURSO/i)).toBeInTheDocument();
      });

      const ingresoBtn = screen.getByRole('button', { name: /ingreso/i });
      const retiroBtn = screen.getByRole('button', { name: /retiro/i });

      expect(ingresoBtn).toBeDisabled();
      expect(retiroBtn).toBeDisabled();
      expect(ingresoBtn).toHaveAttribute(
        'title',
        'No eres el responsable operativo actual de esta caja.',
      );
      expect(retiroBtn).toHaveAttribute(
        'title',
        'No eres el responsable operativo actual de esta caja.',
      );
    });

    it('K. Al completarse la transferencia se actualizan los botones de inmediato mediante evento reactivo', async () => {
      // 1. Inicialmente Carlos es el operador
      const sessionInitialWithCarlos: CashSession = {
        ...sessionTransferredToAlexander,
        currentResponsibleUserId: 'usr-carlos-mendoza',
        currentResponsibleUser: { id: 'usr-carlos-mendoza', name: 'Carlos Mendoza' },
      };

      (api.getCurrentCashSession as any).mockResolvedValue(sessionInitialWithCarlos);

      render(
        <CashView
          currentUser={userAlexanderOperador}
          stores={mockStores}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText(/TURNO EN CURSO/i)).toBeInTheDocument();
      });

      // Inicialmente para Alexander están deshabilitados
      expect(screen.getByRole('button', { name: /ingreso/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /retiro/i })).toBeDisabled();

      // 2. Se completa la transferencia a Alexander en el sistema y se dispara sincronización reactiva
      (api.getCurrentCashSession as any).mockResolvedValue(sessionTransferredToAlexander);
      window.dispatchEvent(new CustomEvent('cash-session-updated'));

      // Ahora para Alexander están habilitados de inmediato sin recargar la página
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /ingreso/i })).not.toBeDisabled();
        expect(screen.getByRole('button', { name: /retiro/i })).not.toBeDisabled();
      });
    });

    it('L. Sesión cerrada deshabilita ambos botones para cualquier usuario', async () => {
      const closedSession: CashSession = {
        ...sessionTransferredToAlexander,
        status: 'CLOSED',
        closedAt: '2026-11-27T18:00:00.000Z',
      };

      (api.getCurrentCashSession as any).mockResolvedValue(closedSession);

      render(
        <CashView
          currentUser={userAlexanderOperador}
          stores={mockStores}
        />,
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /ingreso/i })).toBeInTheDocument();
      });

      const ingresoBtn = screen.getByRole('button', { name: /ingreso/i });
      const retiroBtn = screen.getByRole('button', { name: /retiro/i });

      expect(ingresoBtn).toBeDisabled();
      expect(retiroBtn).toBeDisabled();
      expect(ingresoBtn).toHaveAttribute('title', 'La caja se encuentra cerrada.');
      expect(retiroBtn).toHaveAttribute('title', 'La caja se encuentra cerrada.');
    });
  });
});
