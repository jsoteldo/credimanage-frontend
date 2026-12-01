import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  CashOccupiedModal,
  RequestCashTransferModal,
  AuthorizeCashTransferModal,
  ConfirmCashReceptionModal,
} from '../cash/CashTransferModals';
import { SessionDetailModal } from '../cash/SessionDetailModal';
import { CashSession, CashTransfer, User } from '../../types';
import { api } from '../../services/api';

vi.mock('../../services/api', () => ({
  api: {
    getAvailableCashiers: vi.fn(),
    createCashTransfer: vi.fn(),
    getCashTransferById: vi.fn(),
    confirmCashTransferDelivery: vi.fn(),
    approveCashTransfer: vi.fn(),
    rejectCashTransfer: vi.fn(),
    cancelCashTransfer: vi.fn(),
    confirmCashTransferReception: vi.fn(),
    getCashTransfers: vi.fn(),
    getCashSessionById: vi.fn(),
    getCashMovements: vi.fn(),
  },
}));

const mockCashierA: User = {
  id: 'usr-a',
  name: 'Pedro Cajero A',
  email: 'pedro@test.com',
  role: 'Cajero',
  active: true,
};

const mockCashierB: User = {
  id: 'usr-b',
  name: 'Lucía Cajera B',
  email: 'lucia@test.com',
  role: 'Cajero',
  active: true,
};

const mockAdmin: User = {
  id: 'usr-admin',
  name: 'Carlos Admin',
  email: 'admin@test.com',
  role: 'Administrador',
  active: true,
};

const mockOccupiedSession: CashSession = {
  id: 'ses-open-01',
  businessId: 'default',
  cashRegisterId: 'reg-01',
  storeId: 'store-01',
  openedByUserId: 'usr-a',
  currentResponsibleUserId: 'usr-a',
  activeShiftId: 'shift-01',
  openedAt: '2026-11-06T08:00:00.000Z',
  openingAmount: 200,
  expectedCashAmount: 450,
  status: 'OPEN',
  cashRegister: {
    id: 'reg-01',
    businessId: 'default',
    storeId: 'store-01',
    code: 'CAJA-01',
    name: 'Caja Principal 01',
    status: 'ACTIVE',
  } as any,
  openedByUser: { id: 'usr-a', name: 'Pedro Cajero A' },
  currentResponsibleUser: { id: 'usr-a', name: 'Pedro Cajero A' },
} as any as CashSession;

const mockPendingTransfer: CashTransfer = {
  id: 'trf-01',
  requestNumber: 'TRF-000001',
  businessId: 'default',
  cashSessionId: 'ses-open-01',
  cashRegisterId: 'reg-01',
  storeId: 'store-01',
  fromShiftId: 'shift-01',
  fromUserId: 'usr-a',
  toUserId: 'usr-b',
  requestedByUserId: 'usr-b',
  modality: 'EXCEPTIONAL',
  status: 'PENDING',
  reason: 'Salida de emergencia',
  observations: 'El cajero anterior se retiró de urgencia médica',
  expectedCashAmount: 450,
  liveExpectedCashAmount: 450,
  withoutArqueo: false,
  pendingIncident: false,
  requestedAt: '2026-11-06T10:30:00.000Z',
  cashRegister: { id: 'reg-01', code: 'CAJA-01', name: 'Caja Principal 01' } as any,
  store: { id: 'store-01', name: 'Tienda Centro', code: 'TC01' },
  fromUser: { id: 'usr-a', name: 'Pedro Cajero A', role: 'Cajero' },
  toUser: { id: 'usr-b', name: 'Lucía Cajera B', role: 'Cajero' },
  requestedByUser: { id: 'usr-b', name: 'Lucía Cajera B', role: 'Cajero' },
} as any as CashTransfer;

describe('Módulo Frontend: Transferencia de Caja y Relevo de Cajeros', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.getAvailableCashiers as any).mockResolvedValue([mockCashierA, mockCashierB]);
    (api.getCashTransferById as any).mockResolvedValue(mockPendingTransfer);
    (api.getCashMovements as any).mockResolvedValue({ items: [], total: 0 });
  });

  describe('Sección 6: Pantalla Caja actualmente en uso (CashOccupiedModal)', () => {
    it('Muestra el título, mensaje oficial, datos de la caja y botones para Cajero receptor', () => {
      const onRequestTransfer = vi.fn();
      const onClose = vi.fn();

      render(
        <CashOccupiedModal
          session={mockOccupiedSession}
          currentUser={mockCashierB}
          onClose={onClose}
          onRequestTransfer={onRequestTransfer}
        />,
      );

      expect(screen.getByText('Caja actualmente en uso')).toBeInTheDocument();
      expect(
        screen.getByText(
          /La caja seleccionada se encuentra abierta y asignada a otro usuario\. Para continuar operando, debes solicitar una transferencia de caja\./i,
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(/Caja Principal 01/i)).toBeInTheDocument();
      expect(screen.getByText('Pedro Cajero A')).toBeInTheDocument();

      const btnRequest = screen.getByRole('button', {
        name: /Solicitar transferencia de caja/i,
      });
      fireEvent.click(btnRequest);
      expect(onRequestTransfer).toHaveBeenCalledTimes(1);
    });

    it('Ofrece opción adicional de gestionar relevos cuando el usuario es Administrador', async () => {
      (api.getCashTransfers as any).mockResolvedValue({ items: [], total: 0 });
      const onOpenTransfersTab = vi.fn();

      render(
        <CashOccupiedModal
          session={mockOccupiedSession}
          currentUser={mockAdmin}
          onClose={vi.fn()}
          onRequestTransfer={vi.fn()}
          onOpenTransfersTab={onOpenTransfersTab}
        />,
      );

      const adminBtn = screen.getByRole('button', {
        name: /Gestionar relevo/i,
      });
      expect(adminBtn).toBeInTheDocument();
      fireEvent.click(adminBtn);
      await waitFor(() => {
        expect(onOpenTransfersTab).toHaveBeenCalledTimes(1);
      });
    });

    it('Gestionar relevo: si existe una única solicitud PENDING de la caja, abre directamente onManageTransfer para autorizar', async () => {
      (api.getCashTransfers as any).mockResolvedValue({
        items: [mockPendingTransfer],
        total: 1,
      });
      const onManageTransferMock = vi.fn();

      render(
        <CashOccupiedModal
          session={mockOccupiedSession}
          currentUser={mockAdmin}
          onClose={vi.fn()}
          onRequestTransfer={vi.fn()}
          onManageTransfer={onManageTransferMock}
        />,
      );

      const adminBtn = screen.getByRole('button', {
        name: /Gestionar relevo/i,
      });
      fireEvent.click(adminBtn);

      await waitFor(() => {
        expect(api.getCashTransfers).toHaveBeenCalledWith(
          expect.objectContaining({
            cashRegisterId: mockOccupiedSession.cashRegisterId,
            cashSessionId: mockOccupiedSession.id,
            status: 'PENDING',
          }),
        );
        expect(onManageTransferMock).toHaveBeenCalledWith(mockPendingTransfer);
      });
    });

    it('Gestionar relevo: si existen múltiples solicitudes PENDING de la caja, muestra lista compacta para seleccionar', async () => {
      const secondTransfer: CashTransfer = {
        ...mockPendingTransfer,
        id: 'trf-02',
        requestNumber: 'TRF-000002',
        reason: 'Relevo programado',
        toUser: { id: 'usr-c', name: 'Mario Cajero C', role: 'Cajero' },
      };

      (api.getCashTransfers as any).mockResolvedValue({
        items: [mockPendingTransfer, secondTransfer],
        total: 2,
      });
      const onManageTransferMock = vi.fn();

      render(
        <CashOccupiedModal
          session={mockOccupiedSession}
          currentUser={mockAdmin}
          onClose={vi.fn()}
          onRequestTransfer={vi.fn()}
          onManageTransfer={onManageTransferMock}
        />,
      );

      const adminBtn = screen.getByRole('button', {
        name: /Gestionar relevo/i,
      });
      fireEvent.click(adminBtn);

      expect(
        await screen.findByText(/Solicitudes de relevo de esta caja \(2\)/i),
      ).toBeInTheDocument();
      expect(screen.getByText('#TRF-000001')).toBeInTheDocument();
      expect(screen.getByText('#TRF-000002')).toBeInTheDocument();

      // Click en Revisar de la segunda solicitud
      const reviewBtns = screen.getAllByRole('button', { name: /Revisar/i });
      expect(reviewBtns.length).toBe(2);
      fireEvent.click(reviewBtns[1]);

      expect(onManageTransferMock).toHaveBeenCalledWith(secondTransfer);
    });

    it('Gestionar relevo: si no existen solicitudes PENDING, muestra estado controlado', async () => {
      (api.getCashTransfers as any).mockResolvedValue({
        items: [],
        total: 0,
      });
      const onRequestTransferMock = vi.fn();

      render(
        <CashOccupiedModal
          session={mockOccupiedSession}
          currentUser={mockAdmin}
          onClose={vi.fn()}
          onRequestTransfer={onRequestTransferMock}
          onManageTransfer={vi.fn()}
        />,
      );

      const adminBtn = screen.getByRole('button', {
        name: /Gestionar relevo/i,
      });
      fireEvent.click(adminBtn);

      expect(
        await screen.findByText(
          'No hay solicitudes de relevo pendientes para esta caja.',
        ),
      ).toBeInTheDocument();

      const startReliefBtn = screen.getByRole('button', {
        name: /Iniciar solicitud de relevo/i,
      });
      fireEvent.click(startReliefBtn);
      expect(onRequestTransferMock).toHaveBeenCalled();
    });
  });

  describe('Sección 7: Pantalla Solicitar transferencia de caja (RequestCashTransferModal)', () => {
    it('Valida observaciones obligatorias en modalidad Excepcional y muestra mensaje de confirmación al enviar', async () => {
      (api.createCashTransfer as any).mockResolvedValue({
        ...mockPendingTransfer,
        id: 'trf-new-01',
      });

      const onCreated = vi.fn();

      render(
        <RequestCashTransferModal
          session={mockOccupiedSession}
          currentUser={mockCashierB}
          onClose={vi.fn()}
          onCreated={onCreated}
        />,
      );

      expect(screen.getByText('Solicitar transferencia de caja')).toBeInTheDocument();

      const submitBtn = screen.getByRole('button', { name: /Enviar solicitud/i });
      fireEvent.click(submitBtn);

      // Sin observaciones debe mostrar error de validación
      expect(
        await screen.findByText(/Las observaciones son obligatorias/i),
      ).toBeInTheDocument();
      expect(api.createCashTransfer).not.toHaveBeenCalled();

      // Completar observaciones y enviar
      const obsInput = screen.getByPlaceholderText(
        /Describe obligatoriamente el detalle o motivo de la transferencia/i,
      );
      fireEvent.change(obsInput, {
        target: { value: 'El cajero Pedro tuvo que salir por emergencia familiar' },
      });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(api.createCashTransfer).toHaveBeenCalledWith(
          expect.objectContaining({
            cashSessionId: 'ses-open-01',
            toUserId: 'usr-b',
            modality: 'EXCEPTIONAL',
            observations: 'El cajero Pedro tuvo que salir por emergencia familiar',
          }),
        );
      });

      expect(
        await screen.findByText(
          /Tu solicitud de transferencia de caja ha sido registrada correctamente\./i,
        ),
      ).toBeInTheDocument();
    });
  });

  describe('Sección 9: Pantalla Autorizar transferencia y Arqueo de Recepción (AuthorizeCashTransferModal)', () => {
    it('Calcula diferencia automáticamente, exige observación si hay diferencia y permite Recepción sin arqueo (RN15, RN16, RN17)', async () => {
      (api.approveCashTransfer as any).mockResolvedValue({
        ...mockPendingTransfer,
        status: 'APPROVED',
      });

      render(
        <AuthorizeCashTransferModal
          transfer={mockPendingTransfer}
          onClose={vi.fn()}
          onUpdated={vi.fn()}
        />,
      );

      expect(screen.getByText('Autorizar transferencia de caja')).toBeInTheDocument();

      // Ingresar monto contado con diferencia (430 vs 450 esperado = -20)
      const countedInput = screen.getByPlaceholderText('0.00');
      fireEvent.change(countedInput, { target: { value: '430' } });

      const approveBtn = screen.getByRole('button', {
        name: /Autorizar transferencia/i,
      });
      fireEvent.click(approveBtn);

      // Debe exigir observación de diferencia (RN16)
      expect(
        await screen.findByText(
          /Existe una diferencia en el arqueo\. Debes registrar obligatoriamente una observación del arqueo/i,
        ),
      ).toBeInTheDocument();
      expect(api.approveCashTransfer).not.toHaveBeenCalled();

      // Activar "Autorizar recepción sin arqueo (Excepcional - RN17)"
      const withoutArqueoCheck = screen.getByRole('checkbox');
      fireEvent.click(withoutArqueoCheck);

      const noArqueoReasonInput = screen.getByPlaceholderText(
        /Indica por qué se autoriza la recepción sin arqueo físico inmediato/i,
      );
      fireEvent.change(noArqueoReasonInput, {
        target: { value: 'Autorizado de urgencia con incidencia pendiente de arqueo' },
      });

      fireEvent.click(approveBtn);

      await waitFor(() => {
        expect(api.approveCashTransfer).toHaveBeenCalledWith(
          'trf-01',
          expect.objectContaining({
            skipArqueo: true,
            noArqueoReason:
              'Autorizado de urgencia con incidencia pendiente de arqueo',
          }),
        );
      });
    });
  });

  describe('Sección 10: Pantalla Confirmar recepción de caja (ConfirmCashReceptionModal)', () => {
    it('Permite confirmar la recepción y muestra el mensaje final habilitando ventas al nuevo cajero', async () => {
      const approvedTransfer: CashTransfer = {
        ...mockPendingTransfer,
        status: 'APPROVED',
        countedCashAmount: 450,
        differenceAmount: 0,
        authorizedByUserId: 'usr-admin',
        authorizedByUser: { id: 'usr-admin', name: 'Carlos Admin', role: 'Administrador' },
      };

      (api.getCashTransferById as any).mockResolvedValue(approvedTransfer);
      (api.confirmCashTransferReception as any).mockResolvedValue({
        ...approvedTransfer,
        status: 'COMPLETED',
      });

      render(
        <ConfirmCashReceptionModal
          transfer={approvedTransfer}
          currentUser={mockCashierB}
          onClose={vi.fn()}
          onCompleted={vi.fn()}
        />,
      );

      expect(screen.getByText('Confirmar recepción de caja')).toBeInTheDocument();

      const confirmBtn = screen.getByRole('button', {
        name: /Confirmar recepción/i,
      });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(api.confirmCashTransferReception).toHaveBeenCalledWith(
          'trf-01',
          expect.objectContaining({ countedCashAmount: 450 }),
        );
      });

      expect(
        await screen.findByText(
          /Transferencia completada correctamente\. Ahora eres el responsable de la caja y puedes continuar registrando ventas\./i,
        ),
      ).toBeInTheDocument();
    });

    it('Muestra el modal en modo SOLO CONSULTA si la transferencia ya fue completada (RN30)', async () => {
      const completedTransfer: CashTransfer = {
        ...mockPendingTransfer,
        status: 'COMPLETED',
        countedCashAmount: 450,
        differenceAmount: 0,
        authorizedByUserId: 'usr-admin',
        authorizedByUser: { id: 'usr-admin', name: 'Carlos Admin', role: 'Administrador' },
        completedAt: '2026-11-06T12:00:00.000Z',
      };

      (api.getCashTransferById as any).mockResolvedValue(completedTransfer);
      const onCloseMock = vi.fn();

      render(
        <ConfirmCashReceptionModal
          transfer={completedTransfer}
          currentUser={mockCashierB}
          onClose={onCloseMock}
          onCompleted={vi.fn()}
        />,
      );

      // Título y banner en modo solo consulta
      expect(screen.getAllByText('Transferencia completada').length).toBeGreaterThanOrEqual(1);

      // Mensaje explicativo
      expect(
        screen.getByText(
          'Esta transferencia ya fue completada. La caja se encuentra asignada al nuevo responsable.',
        ),
      ).toBeInTheDocument();

      // No debe existir el botón Confirmar recepción
      expect(
        screen.queryByRole('button', { name: /Confirmar recepción/i }),
      ).not.toBeInTheDocument();

      // Debe existir el botón Cerrar
      const closeBtn = screen.getByRole('button', { name: /^Cerrar$/i });
      expect(closeBtn).toBeInTheDocument();
      fireEvent.click(closeBtn);
      expect(onCloseMock).toHaveBeenCalled();
    });

    it('Si el servidor responde RN30 (ya completada), pasa inmediatamente a modo solo consulta y elimina el botón Confirmar recepción', async () => {
      const approvedTransfer: CashTransfer = {
        ...mockPendingTransfer,
        status: 'APPROVED',
        countedCashAmount: 450,
        differenceAmount: 0,
        authorizedByUserId: 'usr-admin',
        authorizedByUser: { id: 'usr-admin', name: 'Carlos Admin', role: 'Administrador' },
      };

      (api.getCashTransferById as any).mockResolvedValue(approvedTransfer);
      (api.confirmCashTransferReception as any).mockRejectedValue(
        new Error('Esta transferencia de caja ya fue completada anteriormente (RN30).'),
      );

      render(
        <ConfirmCashReceptionModal
          transfer={approvedTransfer}
          currentUser={mockCashierB}
          onClose={vi.fn()}
          onCompleted={vi.fn()}
        />,
      );

      const confirmBtn = screen.getByRole('button', {
        name: /Confirmar recepción/i,
      });
      fireEvent.click(confirmBtn);

      // Al recibir el error RN30, debe mutar a modo solo consulta
      expect(
        await screen.findByText(
          'Esta transferencia ya fue completada. La caja se encuentra asignada al nuevo responsable.',
        ),
      ).toBeInTheDocument();

      // El botón Confirmar recepción desaparece
      expect(
        screen.queryByRole('button', { name: /Confirmar recepción/i }),
      ).not.toBeInTheDocument();

      // Aparece botón Cerrar
      expect(screen.getByRole('button', { name: /^Cerrar$/i })).toBeInTheDocument();
    });
  });

  describe('Sección 15 y 16: Consolidación de Turnos y Transferencias en Cierre / Detalle de Sesión', () => {
    it('Muestra todos los turnos de cajeros y transferencias ejecutadas en el detalle de la sesión', async () => {
      (api.getCashSessionById as any).mockResolvedValue({
        ...mockOccupiedSession,
        status: 'CLOSED',
        closedByUser: { id: 'usr-b', name: 'Lucía Cajera B', role: 'Cajero' },
        closedAt: '2026-11-06T18:00:00.000Z',
        countedCashAmount: 650,
        differenceAmount: 0,
        movements: [],
        sales: [],
        shifts: [
          {
            id: 'shift-01',
            shiftNumber: 1,
            userId: 'usr-a',
            user: { id: 'usr-a', name: 'Pedro Cajero A', role: 'Cajero' },
            startedAt: '2026-11-06T08:00:00.000Z',
            endedAt: '2026-11-06T11:00:00.000Z',
            initialAmount: 200,
            expectedEndAmount: 450,
            countedEndAmount: 450,
            differenceAmount: 0,
            salesCount: 3,
            salesTotal: 250,
            status: 'TRANSFERRED',
          },
          {
            id: 'shift-02',
            shiftNumber: 2,
            userId: 'usr-b',
            user: { id: 'usr-b', name: 'Lucía Cajera B', role: 'Cajero' },
            startedAt: '2026-11-06T11:00:00.000Z',
            endedAt: '2026-11-06T18:00:00.000Z',
            initialAmount: 450,
            expectedEndAmount: 650,
            countedEndAmount: 650,
            differenceAmount: 0,
            salesCount: 2,
            salesTotal: 200,
            status: 'CLOSED',
          },
        ],
        transfers: [
          {
            ...mockPendingTransfer,
            status: 'COMPLETED',
            countedCashAmount: 450,
            differenceAmount: 0,
            completedAt: '2026-11-06T11:00:00.000Z',
          },
        ],
      });

      render(
        <SessionDetailModal
          isOpen={true}
          sessionId="ses-open-01"
          onClose={vi.fn()}
        />,
      );

      expect(
        await screen.findByText(/Turnos de cajeros en esta sesión:/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Transferencias y Arqueos Intermedios:/i),
      ).toBeInTheDocument();
      expect(screen.getAllByText(/Pedro Cajero A/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Lucía Cajera B/i).length).toBeGreaterThan(0);
    });
  });
});
