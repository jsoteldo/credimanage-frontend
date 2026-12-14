import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { User, Client, LoanCredit, DashboardMetrics, CurrentView, CashTransfer } from './types';
import { canApproveCashTransfers } from './utils/permissions';
import { getActiveStoreLocations } from './utils/cashOperatingContext';
import { api, getAuthToken, removeAuthToken, setAuthToken } from './services/api';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardKPIs } from './components/DashboardKPIs';
import { ClientsTable } from './components/ClientsTable';
import { ClientFormModal } from './components/ClientFormModal';
import { StatementOfAccountModal } from './components/StatementOfAccountModal';
import { PaymentModal } from './components/PaymentModal';
import { AddDebtModal } from './components/AddDebtModal';
import { PaymentRemindersModal } from './components/PaymentRemindersModal';
import { BalanceReportView } from './components/BalanceReportView';
import { AdminPanel } from './components/AdminPanel';
import { LoginModal } from './components/LoginModal';
import { PaymentsHistoryModal } from './components/PaymentsHistoryModal';
import { PurchasesHistoryModal } from './components/PurchasesHistoryModal';
import { LoginPage } from './components/LoginPage';
import { RegisterPage } from './components/RegisterPage';
import { DebtView } from './components/DebtView';
import { BankView } from './components/BankView';
import { Product, Department, Supplier, Location } from './types';
import { ProductsView } from './components/ProductsView';
import { ProductFormModal } from './components/ProductFormModal';
import { ImportProductsModal } from './components/ImportProductsModal';
import { DepartmentsView } from './components/DepartmentsView';
import { DepartmentFormModal } from './components/DepartmentFormModal';
import { SuppliersView } from './components/SuppliersView';
import { SupplierFormModal } from './components/SupplierFormModal';
import { LocationsView } from './components/LocationsView';
import { LocationFormModal } from './components/LocationFormModal';
import { KitsView } from './components/KitsView';
import { InventoryView } from './components/InventoryView';
import { SalesView } from './components/sales/SalesView';
import { CashView } from './components/cash/CashView';
import { ReceiptConfigView } from './components/cash/ReceiptConfigView';

export default function App() {
  // Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Navigation State
  const [currentView, setCurrentView] = useState<CurrentView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [pathname, setPathname] = useState(window.location.pathname);

  // listen to navigation changes
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      setPathname(path);
      const viewName = path.replace('/', '') || 'dashboard';
      if (['dashboard', 'sales', 'cash', 'receipt-config', 'clients', 'debt', 'bank', 'reports', 'admin', 'settings', 'inventory', 'products', 'departments', 'kits', 'suppliers', 'locations'].includes(viewName)) {
        if ((viewName === 'admin' || viewName === 'receipt-config') && currentUser && currentUser.role !== 'Administrador') {
          window.history.replaceState({}, '', '/clients');
          setPathname('/clients');
          setCurrentView('clients');
        } else {
          setCurrentView(viewName as CurrentView);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser]);

  const navigate = (toPath: string) => {
    window.history.pushState({}, '', toPath);
    setPathname(toPath);
  };

  // Data State
  const [clients, setClients] = useState<Client[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalClients: 0,
    clientsWithDebt: 0,
    totalPendingDebt: 0,
    clientsWithBalanceInFavor: 0,
    todayPaymentsTotal: 0,
    todayPaymentsCount: 0,
  });

  // Filter & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  // Modal Control States
  const [showClientFormModal, setShowClientFormModal] = useState(false);
  const [selectedClientForEdit, setSelectedClientForEdit] = useState<Client | null>(null);

  const [showStatementModal, setShowStatementModal] = useState(false);
  const [selectedClientForStatement, setSelectedClientForStatement] = useState<Client | null>(null);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedClientForPayment, setSelectedClientForPayment] = useState<Client | null>(null);
  const [isFullPayoffPayment, setIsFullPayoffPayment] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'dailyDebt' | 'bankLoan'>('dailyDebt');
  const [targetLoanForPayment, setTargetLoanForPayment] = useState<LoanCredit | null>(null);

  const [showAddDebtModal, setShowAddDebtModal] = useState(false);
  const [selectedClientForDebt, setSelectedClientForDebt] = useState<Client | null>(null);

  const [showRemindersModal, setShowRemindersModal] = useState(false);
  const [showPaymentsHistoryModal, setShowPaymentsHistoryModal] = useState(false);
  const [showPurchasesHistoryModal, setShowPurchasesHistoryModal] = useState(false);

  // Products & Inventory Domain State
  const [products, setProducts] = useState<Product[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  // Fuente única de verdad para la tienda seleccionada entre POS y Caja (Secciones 3, 4, 11, 14)
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const activeStores = useMemo(() => getActiveStoreLocations(locations), [locations]);

  useEffect(() => {
    if (
      activeStores.length > 0 &&
      (!selectedStoreId || !activeStores.some((s) => s.id === selectedStoreId))
    ) {
      setSelectedStoreId(activeStores[0].id);
    }
  }, [activeStores, selectedStoreId]);

  // Inventory Modals
  const [showProductFormModal, setShowProductFormModal] = useState(false);
  const [selectedProductForEdit, setSelectedProductForEdit] = useState<Product | null>(null);
  const [showImportProductsModal, setShowImportProductsModal] = useState(false);

  const [showDepartmentFormModal, setShowDepartmentFormModal] = useState(false);
  const [selectedDepartmentForEdit, setSelectedDepartmentForEdit] = useState<Department | null>(null);

  const [showSupplierFormModal, setShowSupplierFormModal] = useState(false);
  const [selectedSupplierForEdit, setSelectedSupplierForEdit] = useState<Supplier | null>(null);

  const [showLocationFormModal, setShowLocationFormModal] = useState(false);
  const [selectedLocationForEdit, setSelectedLocationForEdit] = useState<Location | null>(null);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<
    'audit' | 'users' | 'annulled' | 'portfolio' | 'pending_payments' | 'messages'
  >('audit');

  const handleOpenReminderConfig = () => {
    setAdminInitialTab('messages');
    setShowRemindersModal(false);
    navigate('/admin');
    setCurrentView('admin');
  };

  // Alert Modal for Deletion / Deactivation Business Rules
  const [alertData, setAlertData] = useState<{
    title: string;
    message: string;
    type: 'error' | 'info' | 'warning' | 'success';
    suggestDeactivate?: boolean;
    clientToDeactivate?: Client;
  } | null>(null);

  // Cash transfer notifications state (Secciones 9, 10, 11, 20)
  const [pendingTransfers, setPendingTransfers] = useState<CashTransfer[]>([]);
  const [myLatestTransferNotification, setMyLatestTransferNotification] = useState<{
    status: 'APPROVED' | 'REJECTED';
    transferNumber: string;
  } | null>(null);

  const loadTransferNotifications = useCallback(async () => {
    if (!currentUser) {
      setPendingTransfers([]);
      setMyLatestTransferNotification(null);
      return;
    }
    try {
      const isAdmin = canApproveCashTransfers(currentUser);
      const relevantTransfersMap = new Map<string, CashTransfer>();

      // 1. Cargar transferencias donde este usuario participa directamente (solicitante, emisor o receptor)
      const myRes = await api.getCashTransfers({ userId: currentUser.id, limit: 15 });
      const myTransfers: CashTransfer[] = Array.isArray(myRes) ? myRes : myRes?.items || [];

      // A) Notificaciones operativas para el usuario:
      myTransfers.forEach((t) => {
        // - Si es el receptor y está PENDING o APPROVED (debe ver estado o confirmar recepción)
        if (t.toUserId === currentUser.id && (t.status === 'PENDING' || t.status === 'APPROVED')) {
          relevantTransfersMap.set(t.id, t);
        }
        // - Si es el cajero saliente y está PENDING (debe confirmar entrega o estar al tanto)
        else if (t.fromUserId === currentUser.id && t.status === 'PENDING') {
          relevantTransfersMap.set(t.id, t);
        }
      });

      // 2. Si el usuario es Administrador o Supervisor con permiso de aprobación:
      if (isAdmin) {
        const adminRes = await api.getCashTransfers({ status: 'PENDING', limit: 20 });
        const allPending: CashTransfer[] = Array.isArray(adminRes) ? adminRes : adminRes?.items || [];
        allPending.forEach((t) => {
          // Si el Admin es el solicitante o receptor, ya fue clasificado en su bandeja personal
          if (t.toUserId === currentUser.id || t.requestedByUserId === currentUser.id) return;
          // Solo mostrar solicitudes excepcionales o transferencias con incidencias que requieren decisión administrativa
          if (t.modality === 'EXCEPTIONAL' || t.pendingIncident === true) {
            relevantTransfersMap.set(t.id, t);
          }
        });
      }

      const filteredList = Array.from(relevantTransfersMap.values());
      setPendingTransfers(filteredList);

      // 3. Notificación de resolución para el solicitante
      const recent = myTransfers.find(
        (t) =>
          (t.toUserId === currentUser.id || t.requestedByUserId === currentUser.id) &&
          (t.status === 'APPROVED' || t.status === 'REJECTED'),
      );
      if (recent) {
        setMyLatestTransferNotification({
          status: recent.status as 'APPROVED' | 'REJECTED',
          transferNumber: recent.requestNumber || (recent as any).transferNumber || '',
        });
      } else {
        setMyLatestTransferNotification(null);
      }
    } catch {
      // ignore
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      loadTransferNotifications();
      const interval = setInterval(loadTransferNotifications, 30000);
      const handleUpdate = () => {
        loadTransferNotifications();
      };
      window.addEventListener('cash-session-updated', handleUpdate);
      return () => {
        clearInterval(interval);
        window.removeEventListener('cash-session-updated', handleUpdate);
      };
    }
  }, [currentUser, loadTransferNotifications]);

  // Initialize auth check on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = getAuthToken();
      if (token) {
        try {
          const { user } = await api.getMe();
          setCurrentUser(user);
          if (window.location.pathname === '/login' || window.location.pathname === '/register') {
            navigate('/dashboard');
            setCurrentView('dashboard');
          } else {
            // sync view name based on path
            const viewName = window.location.pathname.replace('/', '') || 'dashboard';
            if (['dashboard', 'sales', 'cash', 'receipt-config', 'clients', 'debt', 'bank', 'reports', 'admin', 'settings', 'inventory', 'products', 'departments', 'kits', 'suppliers', 'locations'].includes(viewName)) {
              if ((viewName === 'admin' || viewName === 'receipt-config') && user.role !== 'Administrador') {
                window.history.replaceState({}, '', '/clients');
                setPathname('/clients');
                setCurrentView('clients');
              } else {
                setCurrentView(viewName as CurrentView);
              }
            }
          }
        } catch (err) {
          removeAuthToken();
          setCurrentUser(null);
          if (window.location.pathname !== '/register') {
            navigate('/login');
          }
        }
      } else {
        setCurrentUser(null);
        if (window.location.pathname !== '/register') {
          navigate('/login');
        }
      }
    };
    initAuth();
  }, []);

  // Defense-in-depth: frontend route guard for /admin
  // Note: This is an additional UX guard and layer of defense-in-depth.
  // The backend remains the authority for actual operational security and authorization.
  useEffect(() => {
    if (currentUser && currentUser.role !== 'Administrador') {
      if (currentView === 'admin' || pathname === '/admin' || window.location.pathname === '/admin') {
        window.history.replaceState({}, '', '/clients');
        setPathname('/clients');
        setCurrentView('clients');
      }
    }
  }, [currentView, pathname, currentUser]);

  // Capacitor Android Hardware / Gesture Back Button Handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const backListenerPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      // 1. Close alert dialog if open
      if (alertData) {
        setAlertData(null);
        return;
      }
      // 2. Close mobile drawer if open
      if (mobileSidebarOpen) {
        setMobileSidebarOpen(false);
        return;
      }
      // 3. Close open modals in top-down hierarchy
      if (showSettingsModal) {
        setShowSettingsModal(false);
        return;
      }
      if (showProductFormModal) {
        setShowProductFormModal(false);
        return;
      }
      if (showImportProductsModal) {
        setShowImportProductsModal(false);
        return;
      }
      if (showDepartmentFormModal) {
        setShowDepartmentFormModal(false);
        return;
      }
      if (showSupplierFormModal) {
        setShowSupplierFormModal(false);
        return;
      }
      if (showLocationFormModal) {
        setShowLocationFormModal(false);
        return;
      }
      if (showPurchasesHistoryModal) {
        setShowPurchasesHistoryModal(false);
        return;
      }
      if (showPaymentsHistoryModal) {
        setShowPaymentsHistoryModal(false);
        return;
      }
      if (showRemindersModal) {
        setShowRemindersModal(false);
        return;
      }
      if (showPaymentModal) {
        setShowPaymentModal(false);
        return;
      }
      if (showAddDebtModal) {
        setShowAddDebtModal(false);
        return;
      }
      if (showStatementModal) {
        setShowStatementModal(false);
        return;
      }
      if (showClientFormModal) {
        setShowClientFormModal(false);
        return;
      }
      if (showLoginModal) {
        setShowLoginModal(false);
        return;
      }

      // 4. If no modal is open, navigate back or return to dashboard
      if (currentView !== 'dashboard') {
        if (canGoBack && window.history.length > 1) {
          window.history.back();
        } else {
          navigate('/dashboard');
          setCurrentView('dashboard');
        }
        return;
      }

      // 5. If already on dashboard, minimize the app
      CapApp.minimizeApp();
    });

    return () => {
      backListenerPromise.then((handle) => handle.remove());
    };
  }, [
    alertData,
    mobileSidebarOpen,
    showSettingsModal,
    showProductFormModal,
    showImportProductsModal,
    showDepartmentFormModal,
    showSupplierFormModal,
    showLocationFormModal,
    showPurchasesHistoryModal,
    showPaymentsHistoryModal,
    showRemindersModal,
    showPaymentModal,
    showAddDebtModal,
    showStatementModal,
    showClientFormModal,
    showLoginModal,
    currentView,
  ]);

  // Load clients and dashboard metrics
  const loadData = async () => {
    try {
      const clientsData = await api.getClients(searchQuery, 'todos');
      setClients(clientsData);

      // Keep open modal references fresh from backend data
      setSelectedClientForPayment((prev) => (prev ? clientsData.find((c) => c.id === prev.id) || prev : null));
      setSelectedClientForStatement((prev) => (prev ? clientsData.find((c) => c.id === prev.id) || prev : null));
      setSelectedClientForDebt((prev) => (prev ? clientsData.find((c) => c.id === prev.id) || prev : null));

      const kpis = await api.getDashboardKPIs();
      setMetrics(kpis);
    } catch (err) {
      console.error('Error cargando datos:', err);
    }
  };

  // Load products & inventory domain data
  const loadProductDomainData = async () => {
    if (typeof api.getProducts !== 'function') return;
    try {
      const [prodsRes, deptsRes, supsRes, locsRes] = await Promise.allSettled([
        api.getProducts(),
        api.getDepartments(),
        api.getSuppliers(),
        api.getLocations(),
      ]);
      if (prodsRes.status === 'fulfilled') setProducts(prodsRes.value);
      if (deptsRes.status === 'fulfilled') setDepartments(deptsRes.value);
      if (supsRes.status === 'fulfilled') setSuppliers(supsRes.value);
      if (locsRes.status === 'fulfilled') setLocations(locsRes.value);
    } catch (err) {
      console.error('Error cargando datos de inventario:', err);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadData();
      loadProductDomainData();
    }
  }, [currentUser, searchQuery]);

  // Inventory Handlers
  const handleOpenNewProduct = () => {
    setSelectedProductForEdit(null);
    setShowProductFormModal(true);
  };

  const handleOpenEditProduct = (product: Product) => {
    setSelectedProductForEdit(product);
    setShowProductFormModal(true);
  };

  const handleSaveProduct = async (productData: Partial<Product>) => {
    if (selectedProductForEdit) {
      await api.updateProduct(selectedProductForEdit.id, productData);
    } else {
      await api.createProduct(productData);
    }
    await loadProductDomainData();
  };

  const handleDeactivateProduct = async (id: string) => {
    await api.deactivateProduct(id);
    await loadProductDomainData();
  };

  const handleReactivateProduct = async (id: string) => {
    await api.reactivateProduct(id);
    await loadProductDomainData();
  };

  // Departments Handlers
  const handleOpenNewDepartment = () => {
    setSelectedDepartmentForEdit(null);
    setShowDepartmentFormModal(true);
  };

  const handleOpenEditDepartment = (dept: Department) => {
    setSelectedDepartmentForEdit(dept);
    setShowDepartmentFormModal(true);
  };

  const handleSaveDepartment = async (deptData: { name: string; description?: string }) => {
    if (selectedDepartmentForEdit) {
      await api.updateDepartment(selectedDepartmentForEdit.id, deptData);
    } else {
      await api.createDepartment(deptData);
    }
    await loadProductDomainData();
  };

  const handleDeactivateDepartment = async (id: string) => {
    await api.deactivateDepartment(id);
    await loadProductDomainData();
  };

  const handleReactivateDepartment = async (id: string) => {
    await api.reactivateDepartment(id);
    await loadProductDomainData();
  };

  const handleDeleteDepartment = async (id: string) => {
    await api.deleteDepartment(id);
    await loadProductDomainData();
  };

  // Suppliers Handlers
  const handleOpenNewSupplier = () => {
    setSelectedSupplierForEdit(null);
    setShowSupplierFormModal(true);
  };

  const handleOpenEditSupplier = (supplier: Supplier) => {
    setSelectedSupplierForEdit(supplier);
    setShowSupplierFormModal(true);
  };

  const handleSaveSupplier = async (supplierData: Partial<Supplier>) => {
    if (selectedSupplierForEdit) {
      await api.updateSupplier(selectedSupplierForEdit.id, supplierData);
    } else {
      await api.createSupplier(supplierData);
    }
    await loadProductDomainData();
  };

  const handleDeactivateSupplier = async (id: string) => {
    await api.deactivateSupplier(id);
    await loadProductDomainData();
  };

  const handleReactivateSupplier = async (id: string) => {
    await api.reactivateSupplier(id);
    await loadProductDomainData();
  };

  // Locations Handlers
  const [locationModalInitialTab, setLocationModalInitialTab] = useState<'details' | 'registers'>('details');

  const handleOpenNewLocation = () => {
    setSelectedLocationForEdit(null);
    setLocationModalInitialTab('details');
    setShowLocationFormModal(true);
  };

  const handleOpenEditLocation = (location: Location, tab: 'details' | 'registers' = 'details') => {
    setSelectedLocationForEdit(location);
    setLocationModalInitialTab(tab);
    setShowLocationFormModal(true);
  };

  const handleNavigateToStoreRegisters = (storeId: string) => {
    const store = locations.find((l) => l.id === storeId);
    if (store) {
      setSelectedLocationForEdit(store);
      setLocationModalInitialTab('registers');
      setShowLocationFormModal(true);
      setCurrentView('locations');
    }
  };

  const handleSaveLocation = async (locationData: Partial<Location>) => {
    if (selectedLocationForEdit) {
      await api.updateLocation(selectedLocationForEdit.id, locationData);
    } else {
      await api.createLocation(locationData);
    }
    await loadProductDomainData();
  };

  const handleDeactivateLocation = async (id: string) => {
    await api.deactivateLocation(id);
    await loadProductDomainData();
  };

  const handleReactivateLocation = async (id: string) => {
    await api.reactivateLocation(id);
    await loadProductDomainData();
  };

  // Handlers
  const handleOpenNewClient = () => {
    setSelectedClientForEdit(null);
    setShowClientFormModal(true);
  };

  const handleOpenEditClient = (client: Client) => {
    setSelectedClientForEdit(client);
    setShowClientFormModal(true);
  };

  const handleSaveClient = async (
    clientData: Partial<Client>,
    initialCredit?: {
      debtType: 'none' | 'simple' | 'credit';
      simpleAmount?: number;
      simpleConcept?: string;
      capital?: number;
      interestRate?: number;
      interestAmount?: number;
      totalAmount?: number;
      installmentsCount?: number;
      installmentAmount?: number;
      frequency?: string;
      firstDueDate?: string;
    }
  ) => {
    if (selectedClientForEdit) {
      await api.updateClient(selectedClientForEdit.id, clientData);
    } else {
      const createdClient = await api.createClient(clientData);
      if (initialCredit && createdClient && createdClient.id) {
        if (initialCredit.debtType === 'credit' && initialCredit.capital && initialCredit.installmentsCount) {
          await api.createLoanCredit(createdClient.id, {
            capital: initialCredit.capital,
            interestRate: initialCredit.interestRate || 0,
            interestAmount: initialCredit.interestAmount || 0,
            totalAmount: initialCredit.totalAmount || initialCredit.capital,
            installmentsCount: initialCredit.installmentsCount,
            installmentAmount: initialCredit.installmentAmount || 0,
            frequency: initialCredit.frequency || 'Mensual',
            firstDueDate: initialCredit.firstDueDate || new Date().toISOString().split('T')[0],
            notes: 'Crédito inicial otorgado al registrar cliente',
          });
        } else if (initialCredit.debtType === 'simple' && initialCredit.simpleAmount) {
          await api.addCreditPurchase(createdClient.id, {
            product: initialCredit.simpleConcept || 'Saldo inicial de apertura',
            unitPrice: initialCredit.simpleAmount,
            quantity: 1,
          });
        }
      }
    }
    await loadData();
  };

  const handleOpenStatement = (client: Client) => {
    setSelectedClientForStatement(client);
    setShowStatementModal(true);
  };

  const handleOpenPayment = (
    client: Client,
    isFullPayoff: boolean = false,
    options?: { mode?: 'dailyDebt' | 'bankLoan'; targetLoan?: LoanCredit | null }
  ) => {
    setSelectedClientForPayment(client);
    setIsFullPayoffPayment(isFullPayoff);
    setPaymentMode(options?.mode || (options?.targetLoan ? 'bankLoan' : 'dailyDebt'));
    setTargetLoanForPayment(options?.targetLoan || null);
    setShowPaymentModal(true);
  };

  const handleOpenAddDebt = (client: Client | null) => {
    setSelectedClientForDebt(client);
    setShowAddDebtModal(true);
  };

  const handleConfirmAddDebt = async (
    clientId: string,
    debtData: {
      product: string;
      unitPrice: number;
      quantity: number;
      ticketNumber?: string;
      date?: string;
      debtType?: 'simple' | 'credit';
      capital?: number;
      interestRate?: number;
      interestAmount?: number;
      totalAmount?: number;
      installmentsCount?: number;
      installmentAmount?: number;
      frequency?: string;
      firstDueDate?: string;
      notes?: string;
    }
  ) => {
    let freshClient: Client | null = null;
    if (debtData.debtType === 'credit' && debtData.capital && debtData.installmentsCount) {
      const res = await api.createLoanCredit(clientId, {
        capital: debtData.capital,
        interestRate: debtData.interestRate || 0,
        interestAmount: debtData.interestAmount || 0,
        totalAmount: debtData.totalAmount || debtData.unitPrice,
        installmentsCount: debtData.installmentsCount,
        installmentAmount: debtData.installmentAmount || 0,
        frequency: debtData.frequency || 'Mensual',
        firstDueDate: debtData.firstDueDate || new Date().toISOString().split('T')[0],
        product: debtData.product,
        ticketNumber: debtData.ticketNumber,
        notes: debtData.notes,
        date: debtData.date,
      });
      freshClient = res.client;
    } else {
      const res = await api.addCreditPurchase(clientId, {
        product: debtData.product,
        unitPrice: debtData.unitPrice,
        quantity: debtData.quantity || 1,
        ticketNumber: debtData.ticketNumber,
        date: debtData.date,
      });
      freshClient = res.client;
    }
    await loadData();
    if (freshClient) {
      if (selectedClientForStatement && selectedClientForStatement.id === clientId) {
        setSelectedClientForStatement(freshClient);
      }
      if (selectedClientForPayment && selectedClientForPayment.id === clientId) {
        setSelectedClientForPayment(freshClient);
      }
    }
  };

  const handleConfirmPayment = async (
    paymentData: {
      amount: number;
      paymentMethod: 'Efectivo' | 'Tarjeta' | 'Transferencia';
      notes?: string;
      isFullPayoff?: boolean;
    },
    context?: {
      mode: 'dailyDebt' | 'bankLoan';
      targetLoanId?: string;
    }
  ) => {
    if (!selectedClientForPayment) return;
    const mode = context?.mode || paymentMode;
    let freshClient: Client | null = null;

    if (mode === 'bankLoan') {
      const loanId = context?.targetLoanId || targetLoanForPayment?.id;
      if (!loanId) {
        throw new Error('Debe especificar un préstamo para registrar un abono bancario.');
      }
      const res = await api.payLoan(loanId, paymentData);
      freshClient = res.client;
    } else {
      const res = await api.payDailyDebt(selectedClientForPayment.id, paymentData);
      freshClient = res.client;
    }

    await loadData();

    if (freshClient) {
      setSelectedClientForPayment(freshClient);
      if (selectedClientForStatement && selectedClientForStatement.id === freshClient.id) {
        setSelectedClientForStatement(freshClient);
      }
    }
  };

  // Business Rules for Deactivation
  const handleDeactivateClient = async (client: Client) => {
    try {
      await api.deactivateClient(client.id);
      setAlertData({
        title: 'Cliente Desactivado',
        message: `El cliente ${client.name} fue desactivado con éxito. Su historial contable y trazabilidad de operaciones se han conservado intactos.`,
        type: 'success',
      });
      await loadData();
    } catch (err: any) {
      setAlertData({
        title: 'No se puede Desactivar',
        message: err.message || 'Error al desactivar cliente',
        type: 'error',
      });
    }
  };

  const handleReactivateClient = async (client: Client) => {
    try {
      await api.reactivateClient(client.id);
      setAlertData({
        title: 'Cliente Reactivado',
        message: `El cliente ${client.name} ha sido reactivado para operaciones normales en POS.`,
        type: 'success',
      });
      await loadData();
    } catch (err: any) {
      setAlertData({
        title: 'Error',
        message: err.message || 'Error al reactivar cliente',
        type: 'error',
      });
    }
  };

  // Business Rules for Physical Deletion
  const handleDeleteClient = async (client: Client) => {
    // Frontend Pre-Validation
    if (Math.abs(client.currentBalance) > 0.01) {
      if (client.currentBalance > 0) {
        setAlertData({
          title: 'Regla de Negocio: Saldo Pendiente',
          message: `No se permite eliminar al cliente "${client.name}" porque tiene un saldo pendiente de S/ ${client.currentBalance.toFixed(2)} PEN. La cuenta debe estar exactamente en S/ 0.00 para proceder.`,
          type: 'error',
        });
      } else {
        setAlertData({
          title: 'Regla de Negocio: Saldo a Favor',
          message: `No se permite eliminar al cliente "${client.name}" porque tiene un saldo a favor de S/ ${Math.abs(client.currentBalance).toFixed(2)} PEN. La cuenta debe estar exactamente en S/ 0.00 para proceder.`,
          type: 'error',
        });
      }
      return;
    }

    try {
      await api.deleteClient(client.id);
      setAlertData({
        title: 'Cliente Eliminado',
        message: `El cliente ${client.name} no tenía movimientos ni saldo pendiente y fue eliminado físicamente del sistema.`,
        type: 'success',
      });
      await loadData();
    } catch (err: any) {
      if (err.message?.includes('trazabilidad') || err.message?.includes('auditoría') || err.message?.includes('Desactivar')) {
        setAlertData({
          title: 'Conservación de Trazabilidad Histórica',
          message: err.message,
          type: 'warning',
          suggestDeactivate: true,
          clientToDeactivate: client,
        });
      } else {
        setAlertData({
          title: 'Validación de Borrado Fallida',
          message: err.message || 'Error al eliminar cliente',
          type: 'error',
        });
      }
    }
  };

  const handleLogout = () => {
    removeAuthToken();
    setCurrentUser(null);
    setPendingTransfers([]);
    setMyLatestTransferNotification(null);
    setClients([]);
    setMetrics({
      totalClients: 0,
      clientsWithDebt: 0,
      totalPendingDebt: 0,
      clientsWithBalanceInFavor: 0,
      todayPaymentsTotal: 0,
      todayPaymentsCount: 0,
      clientsAtLimitCount: 0,
      clientsAtLimitNames: [],
    });
    try {
      window.dispatchEvent(new CustomEvent('cash-session-updated'));
    } catch {}
    navigate('/login');
  };

  const handleExportDataCSV = () => {
    const csvHeader = 'Codigo,Nombre,Telefono,Direccion,LimiteCredito,SaldoActual,Estado\n';
    const csvRows = clients
      .map(
        (c) =>
          `"${c.clientNumber}","${c.name}","${c.phone}","${c.address}",${c.creditLimit},${c.currentBalance},"${c.status}"`
      )
      .join('\n');
    const blob = new Blob([csvHeader + csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `credimanage_clientes_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  if (!currentUser) {
    if (pathname === '/register') {
      return (
        <RegisterPage
          onRegisterSuccess={(msg) => {
            alert(msg);
            navigate('/login');
          }}
          onNavigateToLogin={() => navigate('/login')}
        />
      );
    }
    return (
      <LoginPage
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          try {
            window.dispatchEvent(new CustomEvent('cash-session-updated'));
          } catch {}
          navigate('/dashboard');
          setCurrentView('dashboard');
        }}
        onNavigateToRegister={() => navigate('/register')}
      />
    );
  }

  return (
    <div className="bg-background text-on-background min-h-screen w-full max-w-full overflow-x-clip flex font-body-md">
      {/* Desktop SideNavBar */}
      <Sidebar
        currentView={currentView}
        setCurrentView={(view) => {
          if (view === 'settings') {
            setShowSettingsModal(true);
          } else if (view === 'admin' && currentUser?.role !== 'Administrador') {
            navigate('/clients');
            setCurrentView('clients');
          } else {
            navigate(`/${view}`);
            setCurrentView(view);
          }
        }}
        adminTab={adminInitialTab}
        onSelectAdminTab={(tab) => {
          setAdminInitialTab(tab);
          navigate('/admin');
          setCurrentView('admin');
        }}
        user={currentUser}
        onLogout={handleLogout}
        onExportData={handleExportDataCSV}
        onOpenLogin={() => setShowLoginModal(true)}
        onOpenImportModal={() => setShowImportProductsModal(true)}
        onOpenMessagesConfig={handleOpenReminderConfig}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        isMobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 ${sidebarCollapsed ? 'md:ml-20' : 'md:ml-64'} min-h-screen pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-0 transition-all duration-300 ease-in-out`}>
        {/* Top Header Bar */}
        <Header
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onNewClient={handleOpenNewClient}
          user={currentUser}
          onOpenLogin={() => setShowLoginModal(true)}
          onLogout={handleLogout}
          onNavigateToAdminSecret={() => {
            if (currentUser?.role === 'Administrador') {
              navigate('/admin');
              setCurrentView('admin');
            }
          }}
          onFilterClientsWithDebt={() => {
            setStatusFilter('con_deuda');
            navigate('/clients');
            setCurrentView('clients');
          }}
          onViewPaymentsHistory={() => setShowPaymentsHistoryModal(true)}
          todayPaymentsCount={metrics.todayPaymentsCount}
          todayPaymentsTotal={metrics.todayPaymentsTotal}
          clientsAtLimitCount={metrics.clientsAtLimitCount}
          clientsAtLimitNames={metrics.clientsAtLimitNames}
          pendingTransfersCount={pendingTransfers.length}
          pendingTransfersList={pendingTransfers}
          myLatestTransferNotification={myLatestTransferNotification}
          onRefreshNotifications={loadTransferNotifications}
          onNavigateToPendingTransfers={() => {
            navigate('/cash');
            setCurrentView('cash');
          }}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        {/* Main View Router */}
        <main className="flex-1 p-margin-mobile md:p-margin-desktop max-w-[1440px] mx-auto w-full min-w-0">
          {/* VIEW 1: Dashboard */}
          {currentView === 'dashboard' && (
            <>
              {/* Page Title Header */}
              <div className="mb-5 sm:mb-6 flex flex-col md:flex-row justify-between items-start md:items-end gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-on-surface mb-1 tracking-tight">
                    Gestión de Clientes
                  </h2>
                  <p className="font-body-md text-body-md text-secondary">
                    Monitoreo de crédito, abonos y cartera de deudores en punto de venta.
                  </p>
                </div>
              </div>

              {/* KPI Cards Grid */}
              <DashboardKPIs
                metrics={metrics}
                onFilterClick={(filterKey) => {
                  setStatusFilter(filterKey);
                  navigate('/clients');
                  setCurrentView('clients');
                }}
                onViewPaymentsHistory={() => setShowPaymentsHistoryModal(true)}
                onViewPurchasesHistory={() => setShowPurchasesHistoryModal(true)}
              />
            </>
          )}

          {/* VIEW 1.5: Clients List */}
          {currentView === 'clients' && (
            <ClientsTable
              clients={clients}
              onNewClient={handleOpenNewClient}
              onViewStatement={handleOpenStatement}
              onEditClient={handleOpenEditClient}
              onPayClient={(c) => handleOpenPayment(c, false)}
              onAddDebtClient={handleOpenAddDebt}
              onDeactivateClient={handleDeactivateClient}
              onReactivateClient={handleReactivateClient}
              onDeleteClient={handleDeleteClient}
              onOpenRemindersModal={() => setShowRemindersModal(true)}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
            />
          )}

          {/* VIEW: Deuda (Consumos y compras) */}
          {currentView === 'debt' && (
            <DebtView
              clients={clients}
              currentUser={currentUser}
              onViewStatement={handleOpenStatement}
              onPayClient={(c) => handleOpenPayment(c, false)}
              onAddDebtClient={handleOpenAddDebt}
              onRefreshData={loadData}
            />
          )}

          {/* VIEW: Banco (Créditos con intereses) */}
          {currentView === 'bank' && (
            <BankView
              clients={clients}
              currentUser={currentUser}
              onPayClient={(c, options) => handleOpenPayment(c, false, options)}
              onRefreshData={loadData}
            />
          )}

          {/* VIEW 2: Reporte de Saldos */}
          {currentView === 'reports' && (
            <BalanceReportView
              onViewStatement={handleOpenStatement}
              onEditClient={handleOpenEditClient}
              onPayClient={(c) => handleOpenPayment(c, false)}
            />
          )}

          {/* VIEW 3: Protected Admin Panel (Admin-only role guard) */}
          {currentView === 'admin' && currentUser.role === 'Administrador' && (
            <AdminPanel
              currentUser={currentUser}
              initialTab={adminInitialTab}
              onNavigateToClients={() => {
                navigate('/clients');
                setCurrentView('clients');
              }}
              onNavigateToReports={() => {
                navigate('/reports');
                setCurrentView('reports');
              }}
              onViewStatement={handleOpenStatement}
            />
          )}

          {/* VIEW: Ventas / POS (Etapa 2) */}
          {currentView === 'sales' && (
            <SalesView
              locations={locations}
              products={products}
              clients={clients}
              currentUser={currentUser}
              selectedStoreId={selectedStoreId}
              onSelectStoreId={setSelectedStoreId}
              onRefreshData={() => {
                loadData();
                loadProductDomainData();
              }}
              onNavigateToStoreRegisters={handleNavigateToStoreRegisters}
            />
          )}

          {/* VIEW: Caja y Turnos (Etapa 3) */}
          {currentView === 'cash' && (
            <CashView
              currentUser={currentUser}
              stores={activeStores}
              selectedStoreId={selectedStoreId}
              onSelectStoreId={setSelectedStoreId}
              onNavigateToStoreRegisters={handleNavigateToStoreRegisters}
            />
          )}

          {/* VIEW: Configuración de Boleta Simple (Etapa 3) */}
          {currentView === 'receipt-config' && (
            <ReceiptConfigView currentUser={currentUser} />
          )}

          {/* VIEW: Inventory Multi-Store (Etapa 1) */}
          {currentView === 'inventory' && (
            <InventoryView
              locations={locations}
              products={products}
              departments={departments}
              currentUser={currentUser}
              onRefreshData={loadProductDomainData}
            />
          )}

          {/* VIEW: Products Catalog */}
          {currentView === 'products' && (
            <ProductsView
              products={products}
              departments={departments}
              currentUser={currentUser}
              onNewProduct={handleOpenNewProduct}
              onEditProduct={handleOpenEditProduct}
              onDeactivateProduct={(p) => handleDeactivateProduct(p.id)}
              onReactivateProduct={(p) => handleReactivateProduct(p.id)}
              onOpenImportModal={() => setShowImportProductsModal(true)}
              onRefreshData={loadProductDomainData}
            />
          )}

          {/* VIEW: Kits / Combos */}
          {currentView === 'kits' && (
            <KitsView
              products={products}
              currentUser={currentUser}
              onNewKit={handleOpenNewProduct}
              onEditKit={handleOpenEditProduct}
              onDeactivateKit={(k) => handleDeactivateProduct(k.id)}
              onReactivateKit={(k) => handleReactivateProduct(k.id)}
              onRefreshData={loadProductDomainData}
            />
          )}

          {/* VIEW: Departments */}
          {currentView === 'departments' && (
            <DepartmentsView
              departments={departments}
              products={products}
              currentUser={currentUser}
              onNewDepartment={handleOpenNewDepartment}
              onEditDepartment={handleOpenEditDepartment}
              onDeactivateDepartment={(d) => handleDeactivateDepartment(d.id)}
              onReactivateDepartment={(d) => handleReactivateDepartment(d.id)}
              onRefreshData={loadProductDomainData}
              onEditProduct={handleOpenEditProduct}
              onNewProduct={handleOpenNewProduct}
              onNavigateToProducts={() => {
                navigate('/products');
                setCurrentView('products');
              }}
            />
          )}

          {/* VIEW: Suppliers */}
          {currentView === 'suppliers' && (
            <SuppliersView
              suppliers={suppliers}
              currentUser={currentUser}
              onNewSupplier={handleOpenNewSupplier}
              onEditSupplier={handleOpenEditSupplier}
              onDeactivateSupplier={(s) => handleDeactivateSupplier(s.id)}
              onReactivateSupplier={(s) => handleReactivateSupplier(s.id)}
              onRefreshData={loadProductDomainData}
            />
          )}

          {/* VIEW: Locations */}
          {currentView === 'locations' && (
            <LocationsView
              locations={locations}
              currentUser={currentUser}
              onNewLocation={handleOpenNewLocation}
              onEditLocation={handleOpenEditLocation}
              onDeactivateLocation={(l) => handleDeactivateLocation(l.id)}
              onReactivateLocation={(l) => handleReactivateLocation(l.id)}
              onRefreshData={loadProductDomainData}
              onOpenStoreRegisters={(loc) => handleOpenEditLocation(loc, 'registers')}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Bar Navigation */}
      <nav
        aria-label="Navegación inferior móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around items-stretch pt-1.5 z-40 shadow-lg pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))]"
      >
        <button
          onClick={() => {
            navigate('/dashboard');
            setCurrentView('dashboard');
          }}
          className={`flex-1 min-h-[48px] flex flex-col items-center justify-center px-1 cursor-pointer transition-colors ${
            currentView === 'dashboard' ? 'text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">dashboard</span>
          <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full">Inicio</span>
        </button>

        <button
          onClick={() => {
            navigate('/clients');
            setCurrentView('clients');
          }}
          className={`flex-1 min-h-[48px] flex flex-col items-center justify-center px-1 cursor-pointer transition-colors ${
            currentView === 'clients' ? 'text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">group</span>
          <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full">Clientes</span>
        </button>

        <button
          onClick={() => {
            navigate('/debt');
            setCurrentView('debt');
          }}
          className={`flex-1 min-h-[48px] flex flex-col items-center justify-center px-1 cursor-pointer transition-colors ${
            currentView === 'debt' ? 'text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">shopping_bag</span>
          <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full">Deuda</span>
        </button>

        <button
          onClick={() => {
            navigate('/bank');
            setCurrentView('bank');
          }}
          className={`flex-1 min-h-[48px] flex flex-col items-center justify-center px-1 cursor-pointer transition-colors ${
            currentView === 'bank' ? 'text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">account_balance</span>
          <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full">Banco</span>
        </button>

        <button
          onClick={() => {
            navigate('/reports');
            setCurrentView('reports');
          }}
          className={`flex-1 min-h-[48px] flex flex-col items-center justify-center px-1 cursor-pointer transition-colors ${
            currentView === 'reports' ? 'text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">analytics</span>
          <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full">Reportes</span>
        </button>
      </nav>

      {/* --- MODALS --- */}

      {/* Client Form Modal */}
      <ClientFormModal
        isOpen={showClientFormModal}
        onClose={() => setShowClientFormModal(false)}
        onSubmit={handleSaveClient}
        initialClient={selectedClientForEdit}
        onDeactivateClient={handleDeactivateClient}
        onReactivateClient={handleReactivateClient}
        onOpenAddDebt={(client) => {
          setShowClientFormModal(false);
          handleOpenAddDebt(client);
        }}
      />

      {/* Statement of Account Modal */}
      <StatementOfAccountModal
        isOpen={showStatementModal}
        onClose={() => setShowStatementModal(false)}
        client={selectedClientForStatement}
        currentUser={currentUser}
        onOpenPaymentModal={(client, isFullPayoff, options) => {
          handleOpenPayment(client, isFullPayoff, options);
        }}
        onOpenAddDebtModal={handleOpenAddDebt}
        onRefreshData={loadData}
      />

      {/* Payment / Abono Modal */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setTargetLoanForPayment(null);
        }}
        client={selectedClientForPayment}
        mode={paymentMode}
        targetLoan={targetLoanForPayment}
        onConfirmPayment={handleConfirmPayment}
        isFullPayoffDefault={isFullPayoffPayment}
      />

      {/* Add Debt / Cargo Modal */}
      <AddDebtModal
        isOpen={showAddDebtModal}
        onClose={() => setShowAddDebtModal(false)}
        client={selectedClientForDebt}
        clients={clients}
        onSubmit={handleConfirmAddDebt}
        onClientCreated={() => loadData()}
      />

      {/* Payment Reminders / Cobranzas Modal */}
      <PaymentRemindersModal
        isOpen={showRemindersModal}
        onClose={() => setShowRemindersModal(false)}
        clients={clients}
        onPayClient={(c) => handleOpenPayment(c, false)}
        onAddDebtClient={handleOpenAddDebt}
        onViewStatement={handleOpenStatement}
        onOpenReminderConfig={currentUser?.role === 'Administrador' ? handleOpenReminderConfig : undefined}
      />

      {/* JWT Login Modal */}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          loadData();
          loadProductDomainData();
          try {
            window.dispatchEvent(new CustomEvent('cash-session-updated'));
          } catch {}
        }}
      />

      {/* Business Rules Alert Modal */}
      {alertData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center gap-3 mb-3">
              <span
                className={`material-symbols-outlined text-[28px] shrink-0 ${alertData.type === 'error'
                  ? 'text-rose-600'
                  : alertData.type === 'warning'
                    ? 'text-amber-600'
                    : alertData.type === 'success'
                      ? 'text-emerald-600'
                      : 'text-indigo-600'
                  }`}
              >
                {alertData.type === 'error'
                  ? 'cancel'
                  : alertData.type === 'warning'
                    ? 'warning'
                    : alertData.type === 'success'
                      ? 'check_circle'
                      : 'info'}
              </span>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">{alertData.title}</h3>
            </div>

            <p className="text-xs font-medium text-slate-600 mb-5 leading-relaxed break-words">{alertData.message}</p>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-100">
              {alertData.suggestDeactivate && alertData.clientToDeactivate && (
                <button
                  onClick={async () => {
                    const client = alertData.clientToDeactivate!;
                    setAlertData(null);
                    await handleDeactivateClient(client);
                  }}
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  Desactivar Cliente
                </button>
              )}
              <button
                onClick={() => setAlertData(null)}
                className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payments History Modal */}
      {showPaymentsHistoryModal && (
        <PaymentsHistoryModal
          isOpen={showPaymentsHistoryModal}
          onClose={() => setShowPaymentsHistoryModal(false)}
          onViewClientStatement={(clientId) => {
            const foundClient = clients.find((c) => c.id === clientId);
            if (foundClient) {
              setShowPaymentsHistoryModal(false);
              handleOpenStatement(foundClient);
            }
          }}
          clients={clients}
        />
      )}

      {/* Purchases / Account Debts History Modal */}
      {showPurchasesHistoryModal && (
        <PurchasesHistoryModal
          isOpen={showPurchasesHistoryModal}
          onClose={() => setShowPurchasesHistoryModal(false)}
          onViewClientStatement={(clientId) => {
            const foundClient = clients.find((c) => c.id === clientId);
            if (foundClient) {
              setShowPurchasesHistoryModal(false);
              handleOpenStatement(foundClient);
            }
          }}
          clients={clients}
        />
      )}

      {/* Product Form Modal (both Create & Edit use this exact same component) */}
      <ProductFormModal
        isOpen={showProductFormModal}
        onClose={() => setShowProductFormModal(false)}
        onSave={handleSaveProduct}
        initialProduct={selectedProductForEdit}
        departments={departments}
        availableComponentProducts={products}
        onDeactivateProduct={(p) => handleDeactivateProduct(p.id)}
        onReactivateProduct={(p) => handleReactivateProduct(p.id)}
      />

      {/* Import Products Modal (Excel / CSV) */}
      <ImportProductsModal
        isOpen={showImportProductsModal}
        onClose={() => setShowImportProductsModal(false)}
        onSuccess={async () => {
          await loadProductDomainData();
        }}
      />

      {/* Department Form Modal */}
      <DepartmentFormModal
        isOpen={showDepartmentFormModal}
        onClose={() => setShowDepartmentFormModal(false)}
        onSave={handleSaveDepartment}
        initialDepartment={selectedDepartmentForEdit}
        onDeactivateDepartment={(d) => handleDeactivateDepartment(d.id)}
        onReactivateDepartment={(d) => handleReactivateDepartment(d.id)}
        onDeleteDepartment={(d) => handleDeleteDepartment(d.id)}
      />

      {/* Supplier Form Modal */}
      <SupplierFormModal
        isOpen={showSupplierFormModal}
        onClose={() => setShowSupplierFormModal(false)}
        onSave={handleSaveSupplier}
        initialSupplier={selectedSupplierForEdit}
        onDeactivateSupplier={(s) => handleDeactivateSupplier(s.id)}
        onReactivateSupplier={(s) => handleReactivateSupplier(s.id)}
      />

      {/* Location Form Modal */}
      <LocationFormModal
        isOpen={showLocationFormModal}
        onClose={() => {
          setShowLocationFormModal(false);
          loadProductDomainData();
        }}
        onSave={handleSaveLocation}
        initialLocation={selectedLocationForEdit}
        onDeactivateLocation={(l) => handleDeactivateLocation(l.id)}
        onReactivateLocation={(l) => handleReactivateLocation(l.id)}
        currentUser={currentUser}
        initialTab={locationModalInitialTab}
      />

      {/* Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-600 text-[22px]">settings</span>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">Configuración POS</h3>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="min-w-[36px] min-h-[36px] text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg hover:bg-slate-100 transition-colors flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100">
                <p className="font-bold text-slate-900 text-sm">Módulo de Crédito CrediManage</p>
                <p className="text-indigo-700 font-medium text-[11px] mt-0.5">Versión 2.4.0 • Producción POS</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Moneda del Sistema</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                    payments
                  </span>
                  <input
                    type="text"
                    disabled
                    value="PEN (S/ Soles Peruanos)"
                    className="w-full h-10 pl-9 pr-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 font-mono font-bold text-xs"
                  />
                </div>
                <p className="text-[11px] text-slate-400 font-medium mt-1">
                  Moneda predeterminada para todos los cálculos de saldo y reportes de crédito.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Servicio Backend API</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                    dns
                  </span>
                  <input
                    type="text"
                    disabled
                    value="Express REST API con Tokens JWT"
                    className="w-full h-10 pl-9 pr-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 font-mono text-xs font-medium"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <label className="block text-xs font-bold text-slate-700">Cuenta activa</label>
                {currentUser ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5 text-slate-800">
                    <div className="flex flex-wrap justify-between gap-1">
                      <span className="text-slate-400 font-medium">Nombre:</span>
                      <span className="font-bold text-slate-900 break-words">{currentUser.name}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1">
                      <span className="text-slate-400 font-medium">Correo electrónico:</span>
                      <span className="font-mono font-semibold text-slate-900 break-all">{currentUser.email}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1">
                      <span className="text-slate-400 font-medium">Rol:</span>
                      <span className="inline-block px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                        {currentUser.role}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center text-slate-400 font-medium">
                    Sin iniciar sesión
                  </div>
                )}

                <button
                  onClick={() => {
                    setShowSettingsModal(false);
                    handleLogout();
                    setShowLoginModal(true);
                  }}
                  className="w-full min-h-[40px] py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs cursor-pointer text-center mt-2"
                >
                  Cambiar Cuenta
                </button>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Guardar y Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
