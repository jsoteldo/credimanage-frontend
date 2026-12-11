import React from 'react';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AdminPanel } from '../AdminPanel';
import { PaymentRemindersModal } from '../PaymentRemindersModal';
import { BalanceReportView } from '../BalanceReportView';
import { LoanScheduleModal } from '../LoanScheduleModal';
import { LocationsView } from '../LocationsView';
import { SuppliersView } from '../SuppliersView';
import { Header } from '../Header';
import { Sidebar } from '../Sidebar';
import { CheckoutModal } from '../sales/CheckoutModal';
import { Client, User, AuditLog, Location, Supplier } from '../../types';
import * as apiModule from '../../services/api';

vi.mock('../../services/api', () => ({
  api: {
    getAuditLogs: vi.fn(),
    getUsers: vi.fn(),
    getPendingPayments: vi.fn(),
    getAnnulledOperations: vi.fn(),
    getClients: vi.fn(),
    getWhatsAppReminderConfig: vi.fn(),
    getBalanceReport: vi.fn(),
  },
}));

describe('Mobile Experience Audit & Responsive Adaptation Suite', () => {
  const adminUser: User = {
    id: 'adm-01',
    name: 'Administrador General',
    email: 'admin@credimanage.pos',
    role: 'Administrador',
    active: true,
    approved: true,
  };

  const sampleClient: Client = {
    id: 'cli-mob-01',
    clientNumber: 'CLI-2048',
    name: 'Lucía Fernández de la Torre',
    phone: '999888777',
    address: 'Jr. Independencia 450',
    creditLimit: 1500,
    currentBalance: 650.5,
    dailyDebtBalance: 250.5,
    bankDebtBalance: 400,
    paymentPeriod: 'Día Fijo',
    paymentDay: '15',
    nextDueDate: '2020-01-15', // overdue
    status: 'Activo',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    document.body.style.overflow = '';
  });

  it('CASE A: AdminPanel Bitácora renders adaptive mobile cards with priority fields and expandable long details', async () => {
    const user = userEvent.setup();
    const longDetail =
      'Aprobación excepcional de relevo de caja #TRF-000045 en Tienda Principal sin arqueo previo autorizado por supervisión operativa con observación completa.';
    const mockLogs: AuditLog[] = [
      {
        id: 'log-1',
        timestamp: '2026-12-07T10:30:00.000Z',
        userId: 'adm-01',
        userName: 'Administrador General',
        userRole: 'Administrador',
        action: 'CASH_TRANSFER_APPROVED',
        details: longDetail,
      },
    ];
    (apiModule.api.getAuditLogs as any).mockResolvedValue(mockLogs);

    render(<AdminPanel currentUser={adminUser} initialTab="audit" onViewStatement={vi.fn()} />);

    const mobileContainer = await screen.findByTestId('audit-mobile-cards');
    expect(mobileContainer).toHaveClass('md:hidden');

    expect(await within(mobileContainer).findByText('CASH_TRANSFER_APPROVED')).toBeInTheDocument();
    expect(within(mobileContainer).getByText('Administrador General')).toBeInTheDocument();
    const roleBadge = within(mobileContainer).getByText('Administrador');
    expect(roleBadge).toHaveClass('shrink-0');

    // Long detail is initially clamped and exposes "Ver detalle"
    const detailPara = within(mobileContainer).getByText(longDetail);
    expect(detailPara).toHaveClass('line-clamp-3');

    const expandBtn = within(mobileContainer).getByRole('button', { name: /Ver detalle/i });
    await user.click(expandBtn);
    expect(detailPara).not.toHaveClass('line-clamp-3');
    expect(
      within(mobileContainer).getByRole('button', { name: /Ocultar detalle/i }),
    ).toBeInTheDocument();
  });

  it('CASE B: PaymentRemindersModal keeps header controls accessible, wraps "Día Fijo" filter, and exposes labeled touch actions', async () => {
    const user = userEvent.setup();
    const onOpenConfig = vi.fn();
    const onPayClient = vi.fn();
    (apiModule.api.getWhatsAppReminderConfig as any).mockResolvedValue({
      key: 'WHATSAPP_COLLECTION_REMINDER_TEMPLATE',
      template: 'Hola {cliente}',
      isDefault: true,
      allowedVariables: [],
      defaultTemplate: 'Hola {cliente}',
    });

    render(
      <PaymentRemindersModal
        isOpen={true}
        onClose={vi.fn()}
        clients={[sampleClient]}
        onPayClient={onPayClient}
        onAddDebtClient={vi.fn()}
        onViewStatement={vi.fn()}
        onOpenReminderConfig={onOpenConfig}
      />,
    );

    // Header actions remain accessible without crowding close button
    const configBtn = screen.getByRole('button', { name: /Configurar Plantilla/i });
    expect(configBtn).toHaveClass('w-full', 'sm:w-auto');
    expect(screen.getByRole('button', { name: /Cerrar modal/i })).toBeInTheDocument();

    // Period filter wraps cleanly so "Día Fijo" is never cut off
    const diaFijoBtn = screen.getByRole('button', { name: 'Día Fijo' });
    expect(diaFijoBtn.parentElement).toHaveClass('flex-wrap');
    await user.click(diaFijoBtn);

    // Client card remains visible under "Día Fijo" and exposes full action labels
    expect(screen.getByText('Lucía Fernández de la Torre')).toBeInTheDocument();
    expect(screen.getByText('¡Vencido!')).toHaveClass('shrink-0');
    expect(screen.getByRole('button', { name: /WhatsApp/i })).toHaveClass('min-h-[40px]');
    expect(screen.getByRole('button', { name: /payments\s*Cobrar/i })).toHaveClass('min-h-[40px]');
    expect(screen.getByRole('button', { name: /\+ Deuda/i })).toHaveClass('min-h-[40px]');
  });

  it('BalanceReportView and LoanScheduleModal render legible mobile card layouts alongside desktop tables', async () => {
    const user = userEvent.setup();
    const onViewStatement = vi.fn();
    (apiModule.api.getBalanceReport as any).mockResolvedValue({
      report: [sampleClient],
      summary: { totalClientsDebt: 1, totalPortfolioAmount: 650.5 },
    });

    render(<BalanceReportView onViewStatement={onViewStatement} />);

    const reportCards = await screen.findByTestId('balance-report-mobile-cards');
    expect(reportCards).toHaveClass('md:hidden');
    const clientNameInCard = await within(reportCards).findByText('Lucía Fernández de la Torre');
    await user.click(clientNameInCard);
    expect(onViewStatement).toHaveBeenCalledWith(sampleClient);

    // LoanScheduleModal mobile installment cards
    render(
      <LoanScheduleModal
        isOpen={true}
        onClose={vi.fn()}
        clientName="Lucía Fernández"
        capital={1000}
        interestRate={10}
        interestAmount={100}
        totalAmount={1100}
        installmentsCount={1}
        frequency="Mensual"
        installments={[
          {
            installmentNumber: 1,
            dueDate: '2026-08-15',
            capital: 1000,
            interest: 100,
            amount: 1100,
            status: 'Pendiente',
          },
        ]}
      />,
    );

    const scheduleCards = screen.getByTestId('loan-schedule-mobile-cards');
    expect(scheduleCards).toHaveClass('md:hidden');
    expect(within(scheduleCards).getByText('Pendiente')).toBeInTheDocument();
  });

  it('LocationsView and SuppliersView render mobile cards preserving actions and stopPropagation on Cajas', async () => {
    const user = userEvent.setup();
    const onEditLocation = vi.fn();
    const onOpenRegisters = vi.fn();
    const storeLoc: Location = {
      id: 'loc-1',
      businessId: 'biz-1',
      name: 'Tienda Principal Centro',
      code: 'TDA-01',
      address: 'Av. Grau 100',
      type: 'STORE',
      active: true,
    };

    render(
      <LocationsView
        locations={[storeLoc]}
        currentUser={adminUser}
        onNewLocation={vi.fn()}
        onEditLocation={onEditLocation}
        onDeactivateLocation={vi.fn()}
        onReactivateLocation={vi.fn()}
        onOpenStoreRegisters={onOpenRegisters}
      />,
    );

    const locCards = screen.getByTestId('locations-mobile-cards');
    const cajasBtn = within(locCards).getByRole('button', { name: /Cajas/i });
    await user.click(cajasBtn);
    expect(onOpenRegisters).toHaveBeenCalledWith(storeLoc);
    expect(onEditLocation).not.toHaveBeenCalled();

    const onEditSupplier = vi.fn();
    const supplier: Supplier = {
      id: 'sup-1',
      businessId: 'biz-1',
      name: 'Distribuidora del Norte SAC',
      taxId: '20123456789',
      contactName: 'Pedro Ruiz',
      phone: '987123456',
      email: 'ventas@norte.pe',
      active: true,
    };

    render(
      <SuppliersView
        suppliers={[supplier]}
        currentUser={adminUser}
        onNewSupplier={vi.fn()}
        onEditSupplier={onEditSupplier}
        onDeactivateSupplier={vi.fn()}
        onReactivateSupplier={vi.fn()}
        onRefreshData={vi.fn()}
      />,
    );

    const supCards = screen.getByTestId('suppliers-mobile-cards');
    await user.click(within(supCards).getByText('Distribuidora del Norte SAC'));
    expect(onEditSupplier).toHaveBeenCalledWith(supplier);
  });

  it('CheckoutModal mixed payments row wraps cleanly on mobile and sets decimal inputMode', async () => {
    const user = userEvent.setup();
    const storeLoc: Location = {
      id: 'loc-1',
      businessId: 'biz-1',
      name: 'Tienda Principal',
      code: 'TDA-01',
      type: 'STORE',
      active: true,
    };

    render(
      <CheckoutModal
        store={storeLoc}
        items={[
          {
            productId: 'prod-1',
            productName: 'Arroz Extra 5kg',
            sku: 'ARR-01',
            unitPrice: 120,
            quantity: 1,
            lineTotal: 120,
          },
        ]}
        total={120}
        selectedClient={null}
        onClose={vi.fn()}
        onConfirmSale={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const addPaymentBtn = screen.getByRole('button', { name: /Agregar otro medio/i });
    await user.click(addPaymentBtn);

    const amountInput1 = screen.getByLabelText('Monto de pago 1');
    const amountInput2 = screen.getByLabelText('Monto de pago 2');
    expect(amountInput1).toHaveAttribute('inputmode', 'decimal');
    expect(amountInput2).toHaveAttribute('inputmode', 'decimal');
    expect(amountInput1.closest('.flex-wrap')).not.toBeNull();
  });

  it('Header notifications drawer uses viewport-safe fixed positioning and Sidebar cleans up body scroll lock on close', async () => {
    const user = userEvent.setup();
    render(
      <Header
        searchQuery=""
        setSearchQuery={vi.fn()}
        user={adminUser}
        onOpenLogin={vi.fn()}
        onLogout={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Notificaciones del sistema/i }));
    const drawer = screen.getByTestId('notifications-drawer');
    expect(drawer).toHaveClass('fixed');
    expect(drawer.className).toContain('w-[calc(100vw-1.5rem)]');

    const { rerender } = render(
      <Sidebar
        currentView="dashboard"
        setCurrentView={vi.fn()}
        user={adminUser}
        onLogout={vi.fn()}
        onExportData={vi.fn()}
        onOpenLogin={vi.fn()}
        isMobileOpen={true}
        onCloseMobile={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(document.body.style.overflow).toBe('hidden');
    });

    rerender(
      <Sidebar
        currentView="dashboard"
        setCurrentView={vi.fn()}
        user={adminUser}
        onLogout={vi.fn()}
        onExportData={vi.fn()}
        onOpenLogin={vi.fn()}
        isMobileOpen={false}
        onCloseMobile={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(document.body.style.overflow).toBe('');
    });
  });
});
