import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClientFormModal } from '../ClientFormModal';
import { GrantLoanModal } from '../GrantLoanModal';
import { mockClients } from '../../test/mocks/apiMock';
import { api } from '../../services/api';
import { Client } from '../../types';

vi.mock('../LoanScheduleModal', () => ({
  LoanScheduleModal: ({ isOpen, onClose, title, frequency, installments }: any) =>
    isOpen ? (
      <div data-testid="mock-schedule-modal">
        <span>{title}</span>
        <span data-testid="modal-frequency">{frequency}</span>
        <span data-testid="modal-installments-count">{installments?.length}</span>
        <button onClick={onClose}>Cerrar</button>
      </div>
    ) : null,
}));

vi.mock('../../services/api', () => ({
  api: {
    createClient: vi.fn(),
  },
}));

describe('Banco: Otorgar Crédito con Intereses - Modificaciones', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Nueva Frecuencia de Pago: Cada 20 días', () => {
    it('muestra la opción "Cada 20 días" en el selector de frecuencia de GrantLoanModal', () => {
      render(
        <GrantLoanModal
          isOpen={true}
          onClose={vi.fn()}
          clients={mockClients}
          initialClientId={null}
          onSubmit={vi.fn()}
        />
      );

      const select = screen.getByRole('combobox');
      expect(select).toBeInTheDocument();

      const option = screen.getByRole('option', { name: 'Cada 20 días' });
      expect(option).toBeInTheDocument();
      expect(option).toHaveValue('Cada 20 días');
    });

    it('al seleccionar "Cada 20 días", ajusta la fecha sugerida sumando 20 días y calcula el cronograma', async () => {
      const user = userEvent.setup();
      render(
        <GrantLoanModal
          isOpen={true}
          onClose={vi.fn()}
          clients={mockClients}
          initialClientId="cli-001"
          onSubmit={vi.fn()}
        />
      );

      const select = screen.getByRole('combobox');
      await user.selectOptions(select, 'Cada 20 días');
      expect(select).toHaveValue('Cada 20 días');

      // Check preview modal passes frequency 'Cada 20 días'
      const previewBtn = screen.getByRole('button', { name: /Previsualizar Cronograma/i });
      await user.click(previewBtn);

      expect(screen.getByTestId('mock-schedule-modal')).toBeInTheDocument();
      expect(screen.getByTestId('modal-frequency')).toHaveTextContent('Cada 20 días');
    });

    it('envía la frecuencia "Cada 20 días" al someter el crédito', async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn().mockResolvedValue(undefined);

      render(
        <GrantLoanModal
          isOpen={true}
          onClose={vi.fn()}
          clients={mockClients}
          initialClientId="cli-001"
          onSubmit={handleSubmit}
        />
      );

      const select = screen.getByRole('combobox');
      await user.selectOptions(select, 'Cada 20 días');

      const submitBtn = screen.getByRole('button', { name: /Otorgar Crédito/i });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledWith(
          'cli-001',
          expect.objectContaining({
            frequency: 'Cada 20 días',
          })
        );
      });
    });
  });

  describe('2. Simplificación Contextual de ClientFormModal desde Banco (Req 17)', () => {
    it('A, B, C: Nuevo Cliente desde Banco NO muestra Límite de Crédito, Periodo de Pago ni Próxima Fecha de Cobro', () => {
      render(
        <ClientFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSubmit={vi.fn()}
          initialClient={null}
          context="bank"
        />
      );

      // A. No muestra Límite de Crédito
      expect(screen.queryByLabelText(/Límite de Crédito/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Límite de Crédito \(S\/\)/i)).not.toBeInTheDocument();

      // B. No muestra Periodo de Pago
      expect(screen.queryByText(/Periodo de Pago/i)).not.toBeInTheDocument();

      // C. No muestra Próxima Fecha de Cobro
      expect(screen.queryByText(/Próxima Fecha de Cobro/i)).not.toBeInTheDocument();
    });

    it('A, B, C (alternativo): funciona igualmente con hideCreditConfiguration={true}', () => {
      render(
        <ClientFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSubmit={vi.fn()}
          initialClient={null}
          hideCreditConfiguration={true}
        />
      );

      expect(screen.queryByLabelText(/Límite de Crédito/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Periodo de Pago/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Próxima Fecha de Cobro/i)).not.toBeInTheDocument();
    });

    it('D: Sí muestra campos generales (Nombre Completo, Código, Dirección, Teléfono)', () => {
      render(
        <ClientFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSubmit={vi.fn()}
          initialClient={null}
          context="bank"
        />
      );

      expect(screen.getByLabelText(/Nombre Completo \*/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Número \/ Código de Cliente/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Dirección/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Teléfono/i)).toBeInTheDocument();
    });

    it('E: Crear cliente en contexto Banco envía valores por defecto seguros (creditLimit=0, paymentPeriod=Mensual, nextDueDate="")', async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn().mockResolvedValue(undefined);

      render(
        <ClientFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSubmit={handleSubmit}
          initialClient={null}
          context="bank"
        />
      );

      const nameInput = screen.getByLabelText(/Nombre Completo \*/i);
      await user.type(nameInput, 'Cliente Banco Test');

      const submitBtn = screen.getByRole('button', { name: /Guardar Cliente/i });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Cliente Banco Test',
            creditLimit: 0,
            paymentPeriod: 'Mensual',
            nextDueDate: '',
            paymentDay: '',
          }),
          undefined
        );
      });
    });

    it('H: ClientFormModal desde Clientes (sin context / context="client") sigue mostrando todos los campos', () => {
      render(
        <ClientFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSubmit={vi.fn()}
          initialClient={null}
          context="client"
        />
      );

      expect(screen.getByLabelText(/Límite de Crédito/i)).toBeInTheDocument();
      expect(screen.getByText(/Periodo de Pago/i)).toBeInTheDocument();
      expect(screen.getByText(/Próxima Fecha de Cobro/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Nombre Completo \*/i)).toBeInTheDocument();
    });

    it('I: ClientFormModal desde Deuda (context="debt") conserva su comportamiento actual y muestra todos los campos', () => {
      render(
        <ClientFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSubmit={vi.fn()}
          initialClient={null}
          context="debt"
        />
      );

      expect(screen.getByLabelText(/Límite de Crédito/i)).toBeInTheDocument();
      expect(screen.getByText(/Periodo de Pago/i)).toBeInTheDocument();
      expect(screen.getByText(/Próxima Fecha de Cobro/i)).toBeInTheDocument();
    });

    it('Edición posterior de cliente: muestra todos los campos normalmente', () => {
      const clientCreatedFromBank: Client = {
        id: 'cli-bank-created',
        clientNumber: 'CLI-5555',
        name: 'Cliente Ex Banco',
        phone: '999888777',
        address: 'Calle Banco 123',
        creditLimit: 0,
        currentBalance: 0,
        paymentPeriod: 'Mensual',
        paymentDay: '',
        nextDueDate: '',
        status: 'Activo',
        createdAt: '2026-03-01T00:00:00.000Z',
        updatedAt: '2026-03-01T00:00:00.000Z',
      };

      render(
        <ClientFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSubmit={vi.fn()}
          initialClient={clientCreatedFromBank}
        />
      );

      // Editing must show all properties
      expect(screen.getByRole('heading', { name: 'Editar Cliente' })).toBeInTheDocument();
      expect(screen.getByLabelText(/Límite de Crédito/i)).toBeInTheDocument();
      expect(screen.getByText(/Periodo de Pago/i)).toBeInTheDocument();
      expect(screen.getByText(/Próxima Fecha de Cobro/i)).toBeInTheDocument();
    });
  });

  describe('3. Flujo Integrado en GrantLoanModal (Req 17 F, G)', () => {
    it('F & G: crear cliente desde GrantLoanModal preselecciona al nuevo cliente y preserva datos ingresados del préstamo', async () => {
      const user = userEvent.setup();
      const mockCreatedClient: Client = {
        id: 'cli-reciente-01',
        clientNumber: 'CLI-9999',
        name: 'Carlos Nuevocliente',
        phone: '987123456',
        address: 'Av. Las Palmas 500',
        creditLimit: 0,
        currentBalance: 0,
        status: 'Activo',
        createdAt: '2026-10-22T00:00:00.000Z',
        updatedAt: '2026-10-22T00:00:00.000Z',
      };

      (api.createClient as any).mockResolvedValue(mockCreatedClient);

      const handleClientCreated = vi.fn();

      render(
        <GrantLoanModal
          isOpen={true}
          onClose={vi.fn()}
          clients={mockClients}
          initialClientId={null}
          onSubmit={vi.fn()}
          onClientCreated={handleClientCreated}
        />
      );

      // 1. Modificar datos del préstamo
      const capitalInput = screen.getByPlaceholderText('1000.00');
      await user.clear(capitalInput);
      await user.type(capitalInput, '4500');

      const rateInput = screen.getByPlaceholderText('10');
      await user.clear(rateInput);
      await user.type(rateInput, '18');

      const installmentsInput = screen.getByPlaceholderText('5');
      await user.clear(installmentsInput);
      await user.type(installmentsInput, '7');

      const freqSelect = screen.getByRole('combobox');
      await user.selectOptions(freqSelect, 'Cada 20 días');

      // 2. Click "+ Nuevo Cliente" en ClientSelector
      const newClientBtn = screen.getByRole('button', { name: /Nuevo Cliente/i });
      await user.click(newClientBtn);

      // 3. Modal de nuevo cliente en contexto Banco abierto
      expect(screen.getByRole('heading', { name: 'Nuevo Cliente' })).toBeInTheDocument();
      // Campos de límite y periodos deben estar ocultos
      expect(screen.queryByLabelText(/Límite de Crédito/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Periodo de Pago/i)).not.toBeInTheDocument();

      // 4. Llenar nombre y guardar
      const nameInput = screen.getByLabelText(/Nombre Completo \*/i);
      await user.type(nameInput, 'Carlos Nuevocliente');

      const saveClientBtn = screen.getByRole('button', { name: /Guardar Cliente/i });
      await user.click(saveClientBtn);

      // 5. Verificar que el cliente queda seleccionado automáticamente
      await waitFor(() => {
        expect(api.createClient).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Carlos Nuevocliente',
            creditLimit: 0,
            paymentPeriod: 'Mensual',
          })
        );
        expect(handleClientCreated).toHaveBeenCalledWith(mockCreatedClient);
      });

      // 6. Verificar que los datos del préstamo NO se perdieron (G)
      expect(capitalInput).toHaveValue(4500);
      expect(rateInput).toHaveValue(18);
      expect(installmentsInput).toHaveValue(7);
      expect(freqSelect).toHaveValue('Cada 20 días');

      // Y el nuevo cliente se muestra como seleccionado
      expect(screen.getByText('Carlos Nuevocliente')).toBeInTheDocument();
    });
  });

  describe('4. Primera Fecha de Vencimiento Retroactiva (Límite 15 días, Warning, Confirmación y Bloqueo)', () => {
    const getOffsetDateStr = (daysOffset: number): string => {
      const d = new Date();
      d.setDate(d.getDate() + daysOffset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    it('N: el campo date picker tiene atributo min configurado exactamente en hoy - 15 días calendario', () => {
      render(
        <GrantLoanModal
          isOpen={true}
          onClose={vi.fn()}
          clients={mockClients}
          initialClientId="cli-001"
          onSubmit={vi.fn()}
        />
      );

      const dateInput = screen.getByLabelText(/Primera Fecha de Vencimiento \*/i);
      expect(dateInput).toBeInTheDocument();

      const expectedMin = getOffsetDateStr(-15);
      expect(dateInput).toHaveAttribute('min', expectedMin);
    });

    it('O: al seleccionar una fecha pasada válida (hasta 15 días), muestra alerta de warning visual', async () => {
      const user = userEvent.setup();
      render(
        <GrantLoanModal
          isOpen={true}
          onClose={vi.fn()}
          clients={mockClients}
          initialClientId="cli-001"
          onSubmit={vi.fn()}
        />
      );

      const dateInput = screen.getByLabelText(/Primera Fecha de Vencimiento \*/i);
      const pastValidDate = getOffsetDateStr(-5);

      await user.clear(dateInput);
      await user.type(dateInput, pastValidDate);

      // Warning text required by prompt:
      expect(
        screen.getByText('Estás registrando una primera fecha de vencimiento anterior a la fecha actual.')
      ).toBeInTheDocument();
      expect(
        screen.getByText('Solo se permite retroceder hasta 15 días durante la creación inicial del crédito.')
      ).toBeInTheDocument();
    });

    it('P: si la fecha supera los 15 días hacia atrás, muestra error y bloquea la creación', async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn();

      render(
        <GrantLoanModal
          isOpen={true}
          onClose={vi.fn()}
          clients={mockClients}
          initialClientId="cli-001"
          onSubmit={handleSubmit}
        />
      );

      const dateInput = screen.getByLabelText(/Primera Fecha de Vencimiento \*/i);
      const beyondLimitDate = getOffsetDateStr(-16);

      await user.clear(dateInput);
      await user.type(dateInput, beyondLimitDate);

      // Error banner
      expect(
        screen.getByText('La primera fecha de vencimiento no puede ser anterior a 15 días respecto a la fecha actual.')
      ).toBeInTheDocument();

      // Submit button should be disabled
      const submitBtn = screen.getByRole('button', { name: /Otorgar Crédito/i });
      expect(submitBtn).toBeDisabled();

      // Attempting to submit anyway must NOT call onSubmit
      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it('Q: fecha pasada válida muestra modal de confirmación con acciones Cancelar y Continuar', async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn().mockResolvedValue(undefined);
      const handleClose = vi.fn();

      render(
        <GrantLoanModal
          isOpen={true}
          onClose={handleClose}
          clients={mockClients}
          initialClientId="cli-001"
          onSubmit={handleSubmit}
        />
      );

      const dateInput = screen.getByLabelText(/Primera Fecha de Vencimiento \*/i);
      const pastValidDate = getOffsetDateStr(-7);

      await user.clear(dateInput);
      await user.type(dateInput, pastValidDate);

      // Click "Otorgar Crédito"
      const submitBtn = screen.getByRole('button', { name: /Otorgar Crédito/i });
      await user.click(submitBtn);

      // Confirmation modal appears
      expect(screen.getByText('Confirmar Fecha de Vencimiento')).toBeInTheDocument();
      expect(screen.getByText(/Esta fecha es anterior a hoy/i)).toBeInTheDocument();
      expect(screen.getByText(/¿Deseas continuar\?/i)).toBeInTheDocument();

      // Cancel button test inside confirmation modal
      const cancelBtns = screen.getAllByRole('button', { name: 'Cancelar' });
      await user.click(cancelBtns[cancelBtns.length - 1]);

      // Modal closed, onSubmit not called yet
      expect(screen.queryByText('Confirmar Fecha de Vencimiento')).not.toBeInTheDocument();
      expect(handleSubmit).not.toHaveBeenCalled();

      // Re-trigger submit to test Continue action
      await user.click(submitBtn);
      expect(screen.getByText('Confirmar Fecha de Vencimiento')).toBeInTheDocument();

      const continueBtn = screen.getByRole('button', { name: /Continuar y Crear Crédito/i });
      await user.click(continueBtn);

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledWith(
          'cli-001',
          expect.objectContaining({
            firstDueDate: pastValidDate,
          })
        );
        expect(handleClose).toHaveBeenCalled();
      });
    });

    it('R: fecha de hoy o futura NO muestra modal de confirmación y crea el crédito directamente', async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn().mockResolvedValue(undefined);
      const handleClose = vi.fn();

      render(
        <GrantLoanModal
          isOpen={true}
          onClose={handleClose}
          clients={mockClients}
          initialClientId="cli-001"
          onSubmit={handleSubmit}
        />
      );

      const dateInput = screen.getByLabelText(/Primera Fecha de Vencimiento \*/i);
      const futureDate = getOffsetDateStr(10);

      await user.clear(dateInput);
      await user.type(dateInput, futureDate);

      // Warning should NOT be in document
      expect(
        screen.queryByText('Estás registrando una primera fecha de vencimiento anterior a la fecha actual.')
      ).not.toBeInTheDocument();

      // Submit
      const submitBtn = screen.getByRole('button', { name: /Otorgar Crédito/i });
      await user.click(submitBtn);

      // Confirmation modal should NOT appear
      expect(screen.queryByText('Confirmar Fecha de Vencimiento')).not.toBeInTheDocument();

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledWith(
          'cli-001',
          expect.objectContaining({
            firstDueDate: futureDate,
          })
        );
        expect(handleClose).toHaveBeenCalled();
      });
    });
  });
});
