import React, { useState, useEffect } from 'react';
import { User, AuditLog, CreditPurchase, Payment, Client } from '../types';
import { api } from '../services/api';
import { WhatsAppReminderConfigView } from './WhatsAppReminderConfigView';
import { RolePermissionsModal } from './RolePermissionsModal';

interface AdminPanelProps {
  currentUser: User | null;
  initialTab?: 'audit' | 'users' | 'annulled' | 'portfolio' | 'pending_payments' | 'messages';
  onNavigateToClients?: () => void;
  onNavigateToReports?: () => void;
  onViewStatement: (client: Client) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  initialTab = 'audit',
  onViewStatement,
}) => {
  const [activeTab, setActiveTab] = useState<'audit' | 'users' | 'annulled' | 'portfolio' | 'pending_payments' | 'messages'>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  
  // Data state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const [annulledOps, setAnnulledOps] = useState<{
    annulledPurchases: CreditPurchase[];
    annulledPayments: Payment[];
  }>({ annulledPurchases: [], annulledPayments: [] });
  const [portfolioData, setPortfolioData] = useState<Client[]>([]);

  // User form modal
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showRolesModal, setShowRolesModal] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<'Administrador' | 'Cajero' | 'Generico'>('Cajero');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserApproved, setNewUserApproved] = useState(true);
  const [newUserActive, setNewUserActive] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedAuditIds, setExpandedAuditIds] = useState<Set<string>>(new Set());

  const toggleAuditDetail = (id: string) => {
    setExpandedAuditIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const loadAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'audit') {
        const logs = await api.getAuditLogs();
        setAuditLogs(logs);
      } else if (activeTab === 'users') {
        const usrList = await api.getUsers();
        setUsers(usrList);
      } else if (activeTab === 'annulled') {
        const ann = await api.getAnnulledOperations();
        setAnnulledOps(ann);
      } else if (activeTab === 'portfolio') {
        const res = await api.getClients();
        setPortfolioData(res);
      } else if (activeTab === 'pending_payments') {
        const pends = await api.getPendingPayments();
        setPendingPayments(pends);
      }
    } catch (err: any) {
      setError(err.message || 'Error al cargar datos administrativos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [activeTab]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;

    try {
      await api.createUser({
        name: newUserName.trim(),
        email: newUserEmail.trim(),
        role: newUserRole,
        password: newUserPassword ? newUserPassword : undefined,
        approved: newUserApproved,
        active: newUserActive,
      });
      setShowAddUserModal(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserRole('Cajero');
      setNewUserPassword('');
      setNewUserApproved(true);
      setNewUserActive(true);
      await loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Error al crear usuario');
    }
  };

  const handleToggleUserRole = async (userId: string, currentRole: string) => {
    const nextRole = currentRole === 'Administrador' ? 'Cajero' : 'Administrador';
    try {
      await api.updateUserPermissions(userId, { role: nextRole });
      await loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Error al actualizar rol');
    }
  };

  const handleToggleUserActive = async (userId: string, currentActive: boolean) => {
    try {
      await api.updateUserPermissions(userId, { active: !currentActive });
      await loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Error al cambiar estado de usuario');
    }
  };

  if (!currentUser || currentUser.role !== 'Administrador') {
    return (
      <div className="p-8 max-w-lg mx-auto my-12 bg-white rounded-2xl border border-rose-200 shadow-xl text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 mx-auto flex items-center justify-center font-bold">
          <span className="material-symbols-outlined text-[28px]">admin_panel_settings</span>
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">Acceso Restringido</h2>
        <p className="text-xs text-slate-500 leading-relaxed font-medium">
          Esta sección está protegida y destinada exclusivamente a usuarios con rol de <strong>Administrador</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">


      {error && (
        <div className="p-3 bg-rose-50 text-rose-700 rounded-xl border border-rose-200 text-xs font-medium flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Tab 1: Bitácora de Auditoría */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-100 flex justify-between items-start sm:items-center gap-3">
            <div className="min-w-0">
              <h3 className="font-extrabold text-slate-900 text-base leading-snug">
                Bitácora de Operaciones Sensibles (Audit Trail)
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5 leading-snug">
                Historial cronológico completo e inalterable de acciones realizadas por el personal.
              </p>
            </div>
            <button
              onClick={loadAdminData}
              className="min-w-[40px] min-h-[40px] p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-all cursor-pointer flex items-center justify-center shrink-0"
              title="Actualizar bitácora"
            >
              <span className="material-symbols-outlined text-[20px]">refresh</span>
            </button>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-100" data-testid="audit-mobile-cards">
            {auditLogs.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400 text-sm">
                No hay registros de auditoría disponibles.
              </div>
            ) : (
              auditLogs.map((log) => {
                const isExpanded = expandedAuditIds.has(log.id);
                const hasLongDetail = Boolean(log.details && log.details.length > 110);
                return (
                  <div key={log.id} className="p-4 space-y-2 hover:bg-slate-50/50 transition-colors">
                    {/* 1. Acción & 4. Rol */}
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono font-extrabold text-xs text-indigo-600 break-all min-w-0">
                        {log.action}
                      </span>
                      <span
                        className={`shrink-0 inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap ${
                          log.userRole === 'Administrador'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {log.userRole}
                      </span>
                    </div>

                    {/* 2. Usuario & 3. Fecha/Hora */}
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                      <span className="font-bold text-slate-900 break-words min-w-0">
                        {log.userName}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                        {new Date(log.timestamp).toLocaleString('es-PE')}
                      </span>
                    </div>

                    {/* 5. Detalle */}
                    <div className="pt-0.5">
                      <p
                        className={`text-xs text-slate-700 font-medium leading-relaxed break-words ${
                          !isExpanded && hasLongDetail ? 'line-clamp-3' : ''
                        }`}
                      >
                        {log.details}
                      </p>
                      {hasLongDetail && (
                        <button
                          type="button"
                          onClick={() => toggleAuditDetail(log.id)}
                          className="mt-1 min-h-[32px] text-[11px] font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <span>{isExpanded ? 'Ocultar detalle' : 'Ver detalle'}</span>
                          <span className="material-symbols-outlined text-[15px]">
                            {isExpanded ? 'expand_less' : 'expand_more'}
                          </span>
                        </button>
                      )}
                    </div>

                    {(log.targetId || log.ip) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono text-slate-400">
                        {log.targetId && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-50 border border-slate-100 break-all">
                            Ref: {log.targetId}
                          </span>
                        )}
                        {log.ip && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-50 border border-slate-100">
                            IP: {log.ip}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100">
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Fecha y Hora</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Usuario</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Rol</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Acción Registrada</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Detalle de la Operación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 text-sm">
                      No hay registros de auditoría disponibles.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString('es-PE')}
                      </td>
                      <td className="py-3 px-5 font-bold text-slate-900 whitespace-nowrap">
                        {log.userName}
                      </td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          log.userRole === 'Administrador'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}>
                          {log.userRole}
                        </span>
                      </td>
                      <td className="py-3 px-5 font-mono font-extrabold text-indigo-600 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 px-5 text-slate-700 font-medium leading-relaxed">
                        {log.details}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Operaciones de Usuarios */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">
                Administración de Usuarios y Permisos
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Configure roles de acceso al sistema POS, apruebe registros públicos y habilite/deshabilite cuentas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setShowRolesModal(true)}
                className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0 justify-center bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px] text-indigo-600">shield</span>
                Permisos por Rol
              </button>
              <button
                type="button"
                onClick={() => setShowAddUserModal(true)}
                className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0 justify-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                Nuevo Usuario
              </button>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-100">
            {users.map((usr) => (
              <div key={usr.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black border border-indigo-100 shrink-0">
                      {usr.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-slate-900 break-words">{usr.name}</p>
                      <p className="font-mono text-[11px] text-slate-500 break-all">{usr.email}</p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap ${
                      usr.role === 'Administrador'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : usr.role === 'Cajero'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-slate-100 text-slate-800 border-slate-200'
                    }`}
                  >
                    {usr.role}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${
                      usr.approved
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                  >
                    {usr.approved ? 'Aprobado' : 'Pendiente'}
                  </span>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${
                      usr.active
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                  >
                    {usr.active ? 'Habilitado' : 'Deshabilitado'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  {!usr.approved && (
                    <button
                      onClick={async () => {
                        try {
                          await api.approveUser(usr.id);
                          await loadAdminData();
                        } catch (err: any) {
                          alert(err.message || 'Error al aprobar usuario');
                        }
                      }}
                      className="min-h-[38px] px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      Aprobar
                    </button>
                  )}
                  <select
                    value={usr.role}
                    aria-label={`Rol de ${usr.name}`}
                    onChange={async (e) => {
                      try {
                        await api.updateUser(usr.id, { role: e.target.value });
                        await loadAdminData();
                      } catch (err: any) {
                        alert(err.message || 'Error al actualizar rol');
                      }
                    }}
                    className="flex-1 min-w-[120px] min-h-[38px] px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                  >
                    <option value="Administrador">Administrador</option>
                    <option value="Cajero">Cajero</option>
                    <option value="Generico">Generico</option>
                  </select>
                  <button
                    onClick={async () => {
                      try {
                        if (usr.active) {
                          await api.disableUser(usr.id);
                        } else {
                          await api.enableUser(usr.id);
                        }
                        await loadAdminData();
                      } catch (err: any) {
                        alert(err.message || 'Error al cambiar estado');
                      }
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg font-bold text-xs border transition-colors cursor-pointer ${
                      usr.active
                        ? 'text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100'
                        : 'text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100'
                    }`}
                  >
                    {usr.active ? 'Deshabilitar' : 'Habilitar'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100">
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Usuario</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Correo Electrónico</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Rol / Permisos</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-center">Aprobación</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-center">Estado</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {users.map((usr) => (
                  <tr key={usr.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black border border-indigo-100">
                          {usr.name.charAt(0)}
                        </div>
                        <span className="font-bold text-slate-900">{usr.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-5 font-mono text-slate-600">
                      {usr.email}
                    </td>
                    <td className="py-3 px-5">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        usr.role === 'Administrador'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : usr.role === 'Cajero'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-800 border-slate-200'
                      }`}>
                        {usr.role}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        usr.approved
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}>
                        {usr.approved ? 'Aprobado' : 'Pendiente'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        usr.active
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}>
                        {usr.active ? 'Habilitado' : 'Deshabilitado'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right">
                      <div className="flex justify-end gap-2">
                        {!usr.approved && (
                          <button
                            onClick={async () => {
                              try {
                                await api.approveUser(usr.id);
                                await loadAdminData();
                              } catch (err: any) {
                                alert(err.message || 'Error al aprobar usuario');
                              }
                            }}
                            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                          >
                            Aprobar
                          </button>
                        )}
                        <select
                          value={usr.role}
                          onChange={async (e) => {
                            try {
                              await api.updateUser(usr.id, { role: e.target.value });
                              await loadAdminData();
                            } catch (err: any) {
                              alert(err.message || 'Error al actualizar rol');
                            }
                          }}
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                        >
                          <option value="Administrador">Administrador</option>
                          <option value="Cajero">Cajero</option>
                          <option value="Generico">Generico</option>
                        </select>
                        <button
                          onClick={async () => {
                            try {
                              if (usr.active) {
                                await api.disableUser(usr.id);
                              } else {
                                await api.enableUser(usr.id);
                              }
                              await loadAdminData();
                            } catch (err: any) {
                              alert(err.message || 'Error al cambiar estado');
                            }
                          }}
                          className={`px-3 py-1 rounded-lg font-bold text-xs border transition-colors cursor-pointer ${
                            usr.active
                              ? 'text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100'
                              : 'text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100'
                          }`}
                        >
                          {usr.active ? 'Deshabilitar' : 'Habilitar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Operaciones Anuladas */}
      {activeTab === 'annulled' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-base">
              Historial de Abonos Anulados
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Registro de abonos revertidos con auditoría del usuario responsable y motivo.
            </p>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-100">
            {annulledOps.annulledPayments.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400 text-sm">
                No hay abonos anulados en el historial.
              </div>
            ) : (
              annulledOps.annulledPayments.map((p) => (
                <div key={p.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-black text-rose-600 whitespace-nowrap">
                      S/ {p.amount.toFixed(2)} PEN
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {p.annulledAt ? new Date(p.annulledAt).toLocaleString('es-PE') : 'N/A'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Anulado por: <strong className="text-slate-900">{p.annulledBy || 'Admin'}</strong>
                  </div>
                  <p className="text-xs text-slate-600 font-medium bg-slate-50 p-2.5 rounded-xl border border-slate-100 break-words">
                    {p.annulmentReason || 'Sin motivo'}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100">
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Fecha Anulación</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Importe Revertido</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Anulado Por</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Motivo Especificado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {annulledOps.annulledPayments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-400 text-sm">
                      No hay abonos anulados en el historial.
                    </td>
                  </tr>
                ) : (
                  annulledOps.annulledPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5 font-mono text-slate-500">
                        {p.annulledAt ? new Date(p.annulledAt).toLocaleString('es-PE') : 'N/A'}
                      </td>
                      <td className="py-3 px-5 font-mono text-right font-black text-rose-600">
                        S/ {p.amount.toFixed(2)} PEN
                      </td>
                      <td className="py-3 px-5 font-bold text-slate-800">{p.annulledBy || 'Admin'}</td>
                      <td className="py-3 px-5 text-slate-600 font-medium">{p.annulmentReason || 'Sin motivo'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Consultas de Deuda & Saldos a Favor */}
      {activeTab === 'portfolio' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-5 sm:space-y-6">
          <div>
            <h3 className="font-extrabold text-slate-900 text-base">
              Auditoría de Deudores y Clientes con Saldo a Favor
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Supervisión de balances globales de la cartera de clientes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <div className="p-4 bg-rose-50/80 rounded-2xl border border-rose-200/80">
              <h4 className="text-xs font-extrabold text-rose-700 uppercase tracking-wider mb-1">CLIENTES CON DEUDA PENDIENTE</h4>
              <p className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
                {portfolioData.filter((c) => c.currentBalance > 0).length} clientes
              </p>
              <p className="text-xs font-bold text-rose-800 mt-1">
                Total acumulado por cobrar:{' '}
                <span className="font-mono whitespace-nowrap">
                  S/ {portfolioData
                    .filter((c) => c.currentBalance > 0)
                    .reduce((sum, c) => sum + c.currentBalance, 0)
                    .toLocaleString('es-PE', { minimumFractionDigits: 2 })} PEN
                </span>
              </p>
            </div>

            <div className="p-4 bg-indigo-50/80 rounded-2xl border border-indigo-200/80">
              <h4 className="text-xs font-extrabold text-indigo-700 uppercase tracking-wider mb-1">CLIENTES CON SALDO A FAVOR</h4>
              <p className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
                {portfolioData.filter((c) => c.currentBalance < 0).length} clientes
              </p>
              <p className="text-xs font-bold text-indigo-800 mt-1">
                Total en saldo a favor (anticipos):{' '}
                <span className="font-mono whitespace-nowrap">
                  S/ {Math.abs(
                    portfolioData
                      .filter((c) => c.currentBalance < 0)
                      .reduce((sum, c) => sum + c.currentBalance, 0)
                  ).toLocaleString('es-PE', { minimumFractionDigits: 2 })} PEN
                </span>
              </p>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
            {portfolioData.map((c) => (
              <div key={c.id} className="p-3.5 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-slate-900 break-words">
                      {c.name} <span className="font-mono text-slate-400">({c.clientNumber})</span>
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 mt-0.5">{c.phone || 'N/A'}</p>
                  </div>
                  {c.currentBalance > 0 ? (
                    <span className="shrink-0 inline-block px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 font-extrabold text-[10px] border border-rose-200 whitespace-nowrap">
                      Requiere Cobro
                    </span>
                  ) : c.currentBalance < 0 ? (
                    <span className="shrink-0 inline-block px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-extrabold text-[10px] border border-indigo-200 whitespace-nowrap">
                      Saldo a Favor
                    </span>
                  ) : (
                    <span className="shrink-0 inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold text-[10px] border border-emerald-200 whitespace-nowrap">
                      Cuenta Saldada
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Saldo Actual</span>
                    <span
                      className={`font-mono font-black text-sm whitespace-nowrap ${
                        c.currentBalance > 0
                          ? 'text-rose-600'
                          : c.currentBalance < 0
                          ? 'text-indigo-600'
                          : 'text-slate-500'
                      }`}
                    >
                      S/ {c.currentBalance.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <button
                    onClick={() => onViewStatement(c)}
                    className="min-h-[38px] px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  >
                    Ver Estado
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100">
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Cliente</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Teléfono</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Saldo Actual</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-center">Condición Auditoría</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {portfolioData.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5 font-bold text-slate-900">{c.name} ({c.clientNumber})</td>
                    <td className="py-3 px-5 font-mono text-slate-500">{c.phone || 'N/A'}</td>
                    <td className={`py-3 px-5 font-mono font-black text-right ${c.currentBalance > 0 ? 'text-rose-600' : c.currentBalance < 0 ? 'text-indigo-600' : 'text-slate-500'}`}>
                      S/ {c.currentBalance.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-5 text-center">
                      {c.currentBalance > 0 ? (
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 font-extrabold text-[10px] border border-rose-200">
                          Requiere Cobro
                        </span>
                      ) : c.currentBalance < 0 ? (
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-extrabold text-[10px] border border-indigo-200">
                          Saldo a Favor
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold text-[10px] border border-emerald-200">
                          Cuenta Saldada (S/ 0.00)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        onClick={() => onViewStatement(c)}
                        className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                      >
                        Ver Estado
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: Aprobación de Abonos Pendientes */}
      {activeTab === 'pending_payments' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-100 flex justify-between items-start sm:items-center gap-3">
            <div className="min-w-0">
              <h3 className="font-extrabold text-slate-900 text-base leading-snug">
                Abonos Registrados por Cajeros Pendientes de Aprobación
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5 leading-snug">
                Revise y apruebe o rechace abonos para actualizar los saldos reales de los clientes.
              </p>
            </div>
            <button
              onClick={loadAdminData}
              className="min-w-[40px] min-h-[40px] p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-all cursor-pointer flex items-center justify-center shrink-0"
              title="Actualizar abonos pendientes"
            >
              <span className="material-symbols-outlined text-[20px]">refresh</span>
            </button>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-100">
            {pendingPayments.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400 text-sm">
                No hay abonos pendientes de aprobación en este momento.
              </div>
            ) : (
              pendingPayments.map((p) => (
                <div key={p.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-slate-900 break-words">
                        {p.client?.name || 'Cliente Desconocido'}{' '}
                        <span className="font-mono text-slate-400">({p.client?.clientNumber || 'N/A'})</span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {new Date(p.date).toLocaleString('es-PE')}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-black text-emerald-600 whitespace-nowrap shrink-0">
                      S/ {p.amount.toFixed(2)} PEN
                    </span>
                  </div>

                  <div className="text-xs text-slate-600">
                    Registrado por: <strong className="text-slate-800">{p.registeredBy}</strong>
                  </div>

                  <p className="text-xs text-slate-600 font-medium bg-slate-50 p-2.5 rounded-xl border border-slate-100 break-words">
                    {p.notes || 'Abono registrado'}
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={async () => {
                        if (window.confirm('¿Está seguro de aprobar este abono de S/ ' + p.amount.toFixed(2) + '?')) {
                          try {
                            await api.approvePayment(p.id);
                            await loadAdminData();
                          } catch (err: any) {
                            alert(err.message || 'Error al aprobar abono');
                          }
                        }
                      }}
                      className="flex-1 min-h-[40px] px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                    >
                      Aprobar
                    </button>
                    <button
                      onClick={async () => {
                        const reason = window.prompt('Ingrese el motivo del rechazo del abono:');
                        if (reason !== null) {
                          try {
                            await api.rejectPayment(p.id, reason);
                            await loadAdminData();
                          } catch (err: any) {
                            alert(err.message || 'Error al rechazar abono');
                          }
                        }
                      }}
                      className="flex-1 min-h-[40px] px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                    >
                      Rechazar
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100">
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Fecha y Hora</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Cliente</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Monto</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Registrado Por</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500">Notas / Detalles</th>
                  <th className="py-3 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pendingPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 text-sm">
                      No hay abonos pendientes de aprobación en este momento.
                    </td>
                  </tr>
                ) : (
                  pendingPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(p.date).toLocaleString('es-PE')}
                      </td>
                      <td className="py-3 px-5 font-bold text-slate-900 whitespace-nowrap">
                        {p.client?.name || 'Cliente Desconocido'} ({p.client?.clientNumber || 'N/A'})
                      </td>
                      <td className="py-3 px-5 font-mono text-right font-black text-emerald-600 whitespace-nowrap">
                        S/ {p.amount.toFixed(2)} PEN
                      </td>
                      <td className="py-3 px-5 font-medium text-slate-700 whitespace-nowrap">
                        {p.registeredBy}
                      </td>
                      <td className="py-3 px-5 text-slate-600 font-medium">
                        {p.notes || 'Abono registrado'}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={async () => {
                              if (window.confirm('¿Está seguro de aprobar este abono de S/ ' + p.amount.toFixed(2) + '?')) {
                                try {
                                  await api.approvePayment(p.id);
                                  await loadAdminData();
                                } catch (err: any) {
                                  alert(err.message || 'Error al aprobar abono');
                                }
                              }
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                          >
                            Aprobar
                          </button>
                          <button
                            onClick={async () => {
                              const reason = window.prompt('Ingrese el motivo del rechazo del abono:');
                              if (reason !== null) {
                                try {
                                  await api.rejectPayment(p.id, reason);
                                  await loadAdminData();
                                } catch (err: any) {
                                  alert(err.message || 'Error al rechazar abono');
                                }
                              }
                            }}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                          >
                            Rechazar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Mensajes • Recordatorio de Cobranza */}
      {activeTab === 'messages' && (
        <WhatsAppReminderConfigView currentUser={currentUser} />
      )}

      {/* Modal: New User */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center shrink-0">
              <h3 className="font-extrabold text-slate-900 text-base">Añadir Usuario del Sistema</h3>
              <button
                onClick={() => setShowAddUserModal(false)}
                className="min-w-[36px] min-h-[36px] text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Nombre Completo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Ana Beltrán"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Correo Electrónico *</label>
                <input
                  type="email"
                  required
                  placeholder="usuario@credimanage.pos"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Rol de Acceso *</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as any)}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-800 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all cursor-pointer"
                >
                  <option value="Cajero">Cajero / Operador POS</option>
                  <option value="Administrador">Administrador del Sistema</option>
                  <option value="Generico">Generico</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Contraseña (Por defecto '123456')</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={newUserApproved}
                    onChange={(e) => setNewUserApproved(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-slate-200 rounded focus:ring-indigo-500"
                  />
                  Aprobado
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={newUserActive}
                    onChange={(e) => setNewUserActive(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-slate-200 rounded focus:ring-indigo-500"
                  />
                  Habilitado
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  Crear Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Role Permissions Matrix Modal */}
      <RolePermissionsModal
        isOpen={showRolesModal}
        onClose={() => setShowRolesModal(false)}
        onPermissionsUpdated={() => {
          loadAdminData();
        }}
      />
    </div>
  );
};

