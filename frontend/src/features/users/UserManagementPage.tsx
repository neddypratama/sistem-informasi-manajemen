import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { ExportButtonGroup } from '../../components/ExportButtonGroup';
import { exportToExcel, formatDateIndo } from '../../lib/export-utils';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import {
  Users,
  UserPlus,
  Shield,
  ShieldCheck,
  Key,
  Lock,
  Search,
  Edit2,
  Check,
  X,
  Save,
  CheckCircle2,
  CheckSquare,
  Square,
} from 'lucide-react';

export const UserManagementPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Active Tab: 'USERS' | 'ROLES'
  const [activeTab, setActiveTab] = useState<'USERS' | 'ROLES'>('USERS');

  // Filters (Users)
  const [searchUser, setSearchUser] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Selected Role for Permission Matrix
  const [selectedRoleId, setSelectedRoleId] = useState<number>(1);
  const [rolePermissionsState, setRolePermissionsState] = useState<number[]>([]);

  // Modals & feedback state
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
  const [editRole, setEditRole] = useState<any | null>(null);
  const [permissionSearch, setPermissionSearch] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [editUserError, setEditUserError] = useState<string | null>(null);
  const [roleFormError, setRoleFormError] = useState<string | null>(null);
  const [editRoleError, setEditRoleError] = useState<string | null>(null);

  // User Form State (Add)
  const [formName, setFormName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRoleId, setFormRoleId] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);

  // User Form State (Edit)
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRoleId, setEditRoleId] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);

  // Role Form State
  const [roleFormName, setRoleFormName] = useState('');
  const [roleFormDesc, setRoleFormDesc] = useState('');

  // 1. Fetch Users
  const {
    data: usersData,
    isLoading: loadingUsers,
    isError: isUsersError,
    error: usersError,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ['usersList', searchUser, selectedRoleFilter, selectedStatusFilter, page],
    queryFn: async () => {
      let url = `/users?limit=25&page=${page}`;
      if (searchUser) url += `&search=${encodeURIComponent(searchUser)}`;
      if (selectedRoleFilter) url += `&roleId=${selectedRoleFilter}`;
      if (selectedStatusFilter) url += `&isActive=${selectedStatusFilter}`;
      const res: any = await apiClient.get(url);
      return res;
    },
  });

  // 2. Fetch Roles
  const {
    data: rolesData,
    isError: isRolesError,
    error: rolesError,
    refetch: refetchRoles,
  } = useQuery({
    queryKey: ['rolesList'],
    queryFn: async () => {
      const res: any = await apiClient.get('/roles');
      return res;
    },
  });

  // 3. Fetch Permissions
  const {
    data: permissionsData,
    isError: isPermsError,
    error: permsError,
    refetch: refetchPerms,
  } = useQuery({
    queryKey: ['permissionsList'],
    queryFn: async () => {
      const res: any = await apiClient.get('/permissions');
      return res;
    },
  });

  // 4. Fetch Role Detail & Permissions
  const {
    data: selectedRoleDetail,
    isError: isRoleDetailError,
    error: roleDetailError,
    refetch: refetchRoleDetail,
  } = useQuery({
    queryKey: ['roleDetail', selectedRoleId],
    queryFn: async () => {
      if (!selectedRoleId) return null;
      const res: any = await apiClient.get(`/roles/${selectedRoleId}`);
      return res?.data || res;
    },
    enabled: !!selectedRoleId,
  });

  // Sync role permissions state when selected role detail changes
  useEffect(() => {
    if (selectedRoleDetail?.permissionIds) {
      setRolePermissionsState(selectedRoleDetail.permissionIds);
    }
  }, [selectedRoleDetail]);

  // Mutations
  const createUserMutation = useMutation({
    mutationFn: async (payload: any) => apiClient.post('/users', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usersList'] });
      queryClient.invalidateQueries({ queryKey: ['rolesList'] });
      setUserFormError(null);
      setActionError(null);
      setIsAddUserOpen(false);
      setFormName('');
      setFormUsername('');
      setFormEmail('');
      setFormPassword('');
      setFormRoleId('');
      setStatusMessage('Pengguna baru berhasil dibuat.');
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) =>
      apiClient.put(`/users/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usersList'] });
      queryClient.invalidateQueries({ queryKey: ['rolesList'] });
      setEditUserError(null);
      setActionError(null);
      setEditUser(null);
      setStatusMessage('Data pengguna berhasil diperbarui.');
    },
  });

  const toggleUserMutation = useMutation({
    mutationFn: async (id: number) => apiClient.patch(`/users/${id}/toggle-active`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usersList'] });
      setActionError(null);
      setStatusMessage('Status akun pengguna berhasil diperbarui.');
    },
    onError: (err) => {
      setStatusMessage(null);
      setActionError(err);
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: async (payload: any) => apiClient.post('/roles', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rolesList'] });
      setRoleFormError(null);
      setActionError(null);
      setIsAddRoleOpen(false);
      setRoleFormName('');
      setRoleFormDesc('');
      setStatusMessage('Role baru berhasil dibuat.');
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) =>
      apiClient.put(`/roles/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rolesList'] });
      queryClient.invalidateQueries({ queryKey: ['roleDetail', selectedRoleId] });
      setEditRoleError(null);
      setActionError(null);
      setEditRole(null);
      setStatusMessage('Role berhasil diperbarui.');
    },
  });

  const updatePermissionsMutation = useMutation({
    mutationFn: async ({ roleId, permissionIds }: { roleId: number; permissionIds: number[] }) =>
      apiClient.put(`/roles/${roleId}/permissions`, { permissionIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roleDetail', selectedRoleId] });
      queryClient.invalidateQueries({ queryKey: ['rolesList'] });
      queryClient.invalidateQueries({ queryKey: ['myProfileSync'] });
      setActionError(null);
      setStatusMessage('Hak akses permission per role berhasil disimpan.');
    },
    onError: (err) => {
      setStatusMessage(null);
      setActionError(err);
    },
  });

  // Handlers
  const handleOpenAddUser = () => {
    setUserFormError(null);
    createUserMutation.reset();
    setIsAddUserOpen(true);
  };

  const handleCloseAddUser = () => {
    setUserFormError(null);
    createUserMutation.reset();
    setIsAddUserOpen(false);
  };

  const handleSubmitAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError(null);
    createUserMutation.reset();
    if (!formName.trim() || !formUsername.trim() || !formPassword || !formRoleId) {
      setUserFormError('Mohon isi nama, username, password, dan pilih role.');
      return;
    }
    createUserMutation.mutate({
      name: formName.trim(),
      username: formUsername.trim(),
      email: formEmail.trim() || undefined,
      password: formPassword,
      roleId: Number(formRoleId),
      isActive: formIsActive,
    });
  };

  const handleOpenEditUser = (user: any) => {
    setEditUserError(null);
    updateUserMutation.reset();
    setEditUser(user);
    setEditName(user.name);
    setEditEmail(user.email || '');
    setEditPassword('');
    setEditRoleId(String(user.roleId));
    setEditIsActive(user.isActive);
  };

  const handleCloseEditUser = () => {
    setEditUserError(null);
    updateUserMutation.reset();
    setEditUser(null);
  };

  const handleSubmitEditUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setEditUserError(null);
    updateUserMutation.reset();
    if (!editName.trim() || !editRoleId) {
      setEditUserError('Nama lengkap dan role jabatan wajib diisi.');
      return;
    }
    updateUserMutation.mutate({
      id: Number(editUser.id),
      data: {
        name: editName.trim(),
        email: editEmail.trim() || undefined,
        roleId: Number(editRoleId),
        isActive: editIsActive,
        ...(editPassword ? { password: editPassword } : {}),
      },
    });
  };

  const handleOpenAddRole = () => {
    setRoleFormError(null);
    createRoleMutation.reset();
    setRoleFormName('');
    setRoleFormDesc('');
    setIsAddRoleOpen(true);
  };

  const handleCloseAddRole = () => {
    setRoleFormError(null);
    createRoleMutation.reset();
    setIsAddRoleOpen(false);
  };

  const handleOpenEditRole = (role: any) => {
    setEditRoleError(null);
    updateRoleMutation.reset();
    setEditRole(role);
    setRoleFormName(role.name);
    setRoleFormDesc(role.description || '');
  };

  const handleCloseEditRole = () => {
    setEditRoleError(null);
    updateRoleMutation.reset();
    setEditRole(null);
  };

  const handleTogglePermission = (pId: number) => {
    setRolePermissionsState((prev) =>
      prev.includes(pId) ? prev.filter((id) => id !== pId) : [...prev, pId]
    );
  };

  const handleToggleGroupPermissions = (groupPermIds: number[]) => {
    const allSelected = groupPermIds.every((id) => rolePermissionsState.includes(id));
    if (allSelected) {
      // Uncheck all in group
      setRolePermissionsState((prev) => prev.filter((id) => !groupPermIds.includes(id)));
    } else {
      // Check all in group
      const newIds = new Set([...rolePermissionsState, ...groupPermIds]);
      setRolePermissionsState(Array.from(newIds));
    }
  };

  const handleGrantAll = () => {
    const allList = permissionsData?.data?.all || permissionsData?.all || [];
    if (!allList.length) return;
    const allIds = allList.map((p: any) => p.id);
    setRolePermissionsState(allIds);
  };

  const handleRevokeAll = () => {
    setRolePermissionsState([]);
  };

  const handleSavePermissions = () => {
    if (!selectedRoleId) return;
    updatePermissionsMutation.mutate({
      roleId: selectedRoleId,
      permissionIds: rolePermissionsState,
    });
  };

  const users: any[] = Array.isArray(usersData?.data)
    ? usersData.data
    : Array.isArray(usersData?.items)
    ? usersData.items
    : Array.isArray(usersData)
    ? usersData
    : [];

  const meta = usersData?.meta || {
    total: users.length,
    page: 1,
    limit: 25,
    totalPages: Math.max(1, Math.ceil(users.length / 25)),
  };

  const roles: any[] = Array.isArray(rolesData?.data)
    ? rolesData.data
    : Array.isArray(rolesData)
    ? rolesData
    : [];

  const permissionGroups: any[] = useMemo(() => {
    if (!permissionsData) return [];
    const grps = permissionsData?.data?.grouped || permissionsData?.grouped || [];
    return Array.isArray(grps) ? grps : [];
  }, [permissionsData]);

  const filteredPermissionGroups = useMemo(() => {
    if (!permissionSearch.trim()) return permissionGroups;
    const q = permissionSearch.toLowerCase();
    return permissionGroups
      .map((grp: any) => {
        const groupName = grp?.group || '';
        const matchesGroup = groupName.toLowerCase().includes(q);
        const perms = Array.isArray(grp?.permissions) ? grp.permissions : [];
        const filteredPerms = perms.filter(
          (p: any) =>
            matchesGroup ||
            (p?.name || '').toLowerCase().includes(q) ||
            (p?.description || '').toLowerCase().includes(q)
        );
        return {
          ...grp,
          permissions: filteredPerms,
        };
      })
      .filter((grp: any) => grp.permissions && grp.permissions.length > 0);
  }, [permissionGroups, permissionSearch]);

  const handleExportExcel = async () => {
    setActionError(null);
    let dataToExport = users;
    try {
      if (meta?.total && meta.total > users.length) {
        let url = `/users?limit=500&page=1`;
        if (searchUser) url += `&search=${encodeURIComponent(searchUser)}`;
        if (selectedRoleFilter) url += `&roleId=${selectedRoleFilter}`;
        if (selectedStatusFilter) url += `&isActive=${selectedStatusFilter}`;
        const res: any = await apiClient.get(url);
        if (Array.isArray(res?.data)) dataToExport = res.data;
        else if (Array.isArray(res?.data?.items)) dataToExport = res.data.items;
        else if (Array.isArray(res?.items)) dataToExport = res.items;
        else if (Array.isArray(res)) dataToExport = res;
      }
    } catch (err) {
      setActionError(err);
      return;
    }

    if (!dataToExport || dataToExport.length === 0) {
      setActionError('Tidak ada data pengguna untuk diekspor.');
      return;
    }

    const rows = dataToExport.map((u: any) => ({
      name: u.name,
      username: u.username,
      email: u.email || '-',
      roleName: u.roleName || u.role?.name || '-',
      status: u.isActive ? 'Aktif' : 'Non-Aktif',
      createdAt: formatDateIndo(u.createdAt),
    }));

    exportToExcel({
      filename: `Data_Pengguna_ERP_${new Date().toISOString().slice(0, 10)}`,
      sheetName: 'Pengguna',
      title: 'DATA PENGGUNA & HAK AKSES SISTEM ERP',
      columns: [
        { header: 'No', key: '_index', width: 6 },
        { header: 'Nama Lengkap', key: 'name', width: 28 },
        { header: 'Username', key: 'username', width: 20 },
        { header: 'Email', key: 'email', width: 26 },
        { header: 'Role / Jabatan', key: 'roleName', width: 20 },
        { header: 'Status Akun', key: 'status', width: 14 },
        { header: 'Tanggal Dibuat', key: 'createdAt', width: 18 },
      ],
      data: rows,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2.5">
            <ShieldCheck aria-hidden="true" className="w-7 h-7 text-emerald-600 shrink-0" />
            <span>Manajemen Pengguna, Role & Hak Akses (RBAC)</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Pengelolaan akun personil, penugasan peran jabatan, dan konfigurasi hak akses modul sistem
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <ExportButtonGroup onExportExcel={handleExportExcel} disabled={loadingUsers || users.length === 0} />

          <button
            type="button"
            onClick={handleOpenAddRole}
            className="flex items-center space-x-2 px-3.5 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Shield aria-hidden="true" className="w-4 h-4 text-slate-500" />
            <span>Tambah Role Baru</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddUser}
            className="flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <UserPlus aria-hidden="true" className="w-4 h-4" />
            <span>Tambah Pengguna</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
            <p className="text-xs font-semibold">{statusMessage}</p>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setStatusMessage(null)}
            className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      )}

      {Boolean(actionError) && <QueryErrorAlert title="Terjadi kesalahan aksi RBAC" error={actionError} />}
      {isUsersError && <QueryErrorAlert title="Gagal memuat daftar pengguna" error={usersError} onRetry={refetchUsers} />}
      {isRolesError && <QueryErrorAlert title="Gagal memuat daftar role" error={rolesError} onRetry={refetchRoles} />}
      {isPermsError && <QueryErrorAlert title="Gagal memuat katalog hak akses" error={permsError} onRetry={refetchPerms} />}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">Total Pengguna</span>
            <Users aria-hidden="true" className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
            {loadingUsers ? '...' : isUsersError ? '-' : meta.total}{' '}
            <span className="text-sm font-normal text-slate-400">Akun</span>
          </p>
          <span className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
            <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5 shrink-0" /> Personil Bima Pratama
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">Role Terdaftar</span>
            <Shield aria-hidden="true" className="w-4 h-4 text-blue-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-blue-900 font-mono tabular-nums mt-2">
            {isRolesError ? '-' : roles.length} <span className="text-sm font-normal text-slate-400">Peran</span>
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Tingkatan Hak Akses</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">Katalog Hak Akses</span>
            <Key aria-hidden="true" className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-amber-800 font-mono tabular-nums mt-2">
            {isPermsError
              ? '-'
              : permissionsData?.data?.total ?? permissionsData?.total ?? '...'}{' '}
            <span className="text-sm font-normal text-slate-400">Izin</span>
          </p>
          <span className="text-xs text-slate-500 mt-1 block tabular-nums">
            {permissionGroups.length > 0
              ? `${permissionGroups.length} Modul Terdaftar`
              : 'Modul Hak Akses Sistem'}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">Akses Penuh</span>
            <Lock aria-hidden="true" className="w-4 h-4 text-purple-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-purple-900 mt-2">
            Super Admin
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Proteksi Keamanan Sistem</span>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div role="tablist" aria-label="Navigasi manajemen pengguna dan role" className="flex items-center space-x-2 border-b border-slate-200 pb-1 overflow-x-auto">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'USERS'}
          onClick={() => setActiveTab('USERS')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-all border-b-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            activeTab === 'USERS'
              ? 'border-emerald-600 text-emerald-700 bg-white shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users aria-hidden="true" className="w-4 h-4" />
          <span className="tabular-nums">Daftar Pengguna ({isUsersError ? '-' : meta.total})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ROLES'}
          onClick={() => setActiveTab('ROLES')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-all border-b-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            activeTab === 'ROLES'
              ? 'border-emerald-600 text-emerald-700 bg-white shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck aria-hidden="true" className="w-4 h-4" />
          <span className="tabular-nums">Role & Matriks Hak Akses ({isRolesError ? '-' : roles.length})</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: DAFTAR PENGGUNA (USERS)
      ========================================================================= */}
      {activeTab === 'USERS' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 w-full min-w-0">
              <Search aria-hidden="true" className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                aria-label="Cari pengguna berdasarkan nama, username, atau email"
                placeholder="Cari nama personil, username, atau email..."
                value={searchUser}
                onChange={(e) => {
                  setSearchUser(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                aria-label="Filter role jabatan"
                value={selectedRoleFilter}
                onChange={(e) => {
                  setSelectedRoleFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Semua Role Jabatan</option>
                {roles.map((r: any) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter status akun"
                value={selectedStatusFilter}
                onChange={(e) => {
                  setSelectedStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Semua Status</option>
                <option value="true">Aktif</option>
                <option value="false">Nonaktif</option>
              </select>

              {(searchUser || selectedRoleFilter || selectedStatusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchUser('');
                    setSelectedRoleFilter('');
                    setSelectedStatusFilter('');
                    setPage(1);
                  }}
                  className="px-3 py-2 text-xs font-bold text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-4 w-12 text-center">No</th>
                    <th className="py-3.5 px-4">Nama Personil</th>
                    <th className="py-3.5 px-4">Username & Email</th>
                    <th className="py-3.5 px-4">Role Jabatan</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4">Terdaftar</th>
                    <th className="py-3.5 px-4 text-center w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingUsers ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        Memuat data pengguna...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        Tidak ada pengguna yang cocok dengan filter pencarian saat ini.
                      </td>
                    </tr>
                  ) : (
                    users.map((u: any, idx: number) => (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 text-center text-slate-400 font-mono tabular-nums">
                          {(meta.page - 1) * meta.limit + idx + 1}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {u.name}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-slate-800 font-semibold">{u.username}</span>
                          {u.email && (
                            <span className="text-[11px] text-slate-400 block">{u.email}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {u.roleName || u.role?.name || '-'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {u.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-[11px] tabular-nums">
                          {formatDateIndo(u.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center space-x-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditUser(u)}
                              aria-label={`Edit pengguna ${u.name}`}
                              title="Edit Pengguna / Password"
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                            >
                              <Edit2 aria-hidden="true" className="w-3.5 h-3.5" />
                            </button>
                            {u.id !== 1 && (
                              <button
                                type="button"
                                onClick={() => toggleUserMutation.mutate(u.id)}
                                disabled={toggleUserMutation.isPending}
                                aria-label={u.isActive ? `Nonaktifkan akun ${u.name}` : `Aktifkan akun ${u.name}`}
                                title={u.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 ${
                                  u.isActive
                                    ? 'text-slate-500 hover:text-red-600 hover:bg-red-50'
                                    : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
                                }`}
                              >
                                {u.isActive ? (
                                  <X aria-hidden="true" className="w-3.5 h-3.5" />
                                ) : (
                                  <Check aria-hidden="true" className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: ROLE & PERMISSION PER ROLE
      ========================================================================= */}
      {activeTab === 'ROLES' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Column: Roles List */}
          <div className="lg:col-span-1 space-y-3 min-w-0">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
              Pilih Role Jabatan
            </h3>
            <div className="space-y-1.5">
              {roles.map((r: any) => {
                const isSelected = selectedRoleId === r.id;
                return (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => setSelectedRoleId(r.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border cursor-pointer transition-colors flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-200'
                        : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-xs truncate">{r.name}</p>
                      <p
                        className={`text-[11px] truncate mt-0.5 ${
                          isSelected ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {r.description || 'Tanpa deskripsi'}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.permissionCount} Izin
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Permission Matrix for Selected Role */}
          <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-6 min-w-0">
            {isRoleDetailError && (
              <QueryErrorAlert
                title="Gagal memuat detail izin role"
                error={roleDetailError}
                onRetry={refetchRoleDetail}
              />
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900">
                    Hak Akses: {selectedRoleDetail?.name || 'Pilih Role'}
                  </h3>
                  <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200 tabular-nums">
                    {rolePermissionsState.length} Terpilih
                  </span>
                  {selectedRoleDetail && (
                    <button
                      type="button"
                      aria-label="Edit nama atau deskripsi role"
                      onClick={() => handleOpenEditRole(selectedRoleDetail)}
                      className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      title="Edit Nama / Deskripsi Role"
                    >
                      <Edit2 aria-hidden="true" className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedRoleDetail?.description || 'Konfigurasi hak akses modul untuk role ini'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleGrantAll}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={handleRevokeAll}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  Cabut Semua
                </button>
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  disabled={updatePermissionsMutation.isPending}
                  className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  <Save aria-hidden="true" className="w-3.5 h-3.5" />
                  <span>
                    {updatePermissionsMutation.isPending ? 'Menyimpan...' : 'Simpan Izin'}
                  </span>
                </button>
              </div>
            </div>

            {/* Quick Search Permissions */}
            <div className="relative mb-3">
              <Search aria-hidden="true" className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                aria-label="Cari hak akses modul"
                placeholder="Cari hak akses... (misal: telur, pakan, delete, create, kas, jurnal)"
                value={permissionSearch}
                onChange={(e) => setPermissionSearch(e.target.value)}
                className="w-full pl-10 pr-8 py-2 border border-slate-200 rounded-xl text-xs bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
              />
              {permissionSearch && (
                <button
                  type="button"
                  aria-label="Hapus pencarian hak akses"
                  onClick={() => setPermissionSearch('')}
                  className="absolute right-2.5 top-2 p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <X aria-hidden="true" className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Permission Groups */}
            <div className="space-y-4">
              {filteredPermissionGroups.map((grp: any, grpIdx: number) => {
                const perms: any[] = Array.isArray(grp?.permissions) ? grp.permissions : [];
                const groupPermIds = perms.map((p: any) => p.id);
                const allSelected =
                  groupPermIds.length > 0 &&
                  groupPermIds.every((id: number) => rolePermissionsState.includes(id));

                return (
                  <div
                    key={grp.group || grpIdx}
                    className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-200/60">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true"></span>
                        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                          {grp.group}
                        </h4>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          ({perms.length} fungsi)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleGroupPermissions(groupPermIds)}
                        className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 flex items-center space-x-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded px-1.5 py-0.5"
                      >
                        {allSelected ? (
                          <>
                            <CheckSquare aria-hidden="true" className="w-3.5 h-3.5" />
                            <span>Batalkan Modul Ini</span>
                          </>
                        ) : (
                          <>
                            <Square aria-hidden="true" className="w-3.5 h-3.5" />
                            <span>Pilih Semua Modul Ini</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {perms.map((p: any) => {
                        const checked = rolePermissionsState.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={`flex items-start space-x-2.5 p-2.5 rounded-xl border cursor-pointer select-none transition-colors ${
                              checked
                                ? 'bg-white border-emerald-400 shadow-xs'
                                : 'bg-white/60 border-slate-200/80 hover:bg-white'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleTogglePermission(p.id)}
                              className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 shrink-0"
                            />
                            <div className="text-xs min-w-0">
                              <p className="font-bold text-slate-800 leading-tight">
                                {p.description || p.name}
                              </p>
                              <span className="text-[10px] font-mono text-slate-400 break-all">
                                {p.name}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: TAMBAH PENGGUNA BARU
      ========================================================================= */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-100 gap-3">
              <h3 className="text-base font-bold text-slate-900 truncate">Tambah Pengguna Baru</h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={handleCloseAddUser}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAddUser} className="p-6 pt-4 space-y-3.5 overflow-y-auto">
              {(userFormError || createUserMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal membuat pengguna"
                  error={userFormError || createUserMutation.error}
                />
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Username <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formUsername}
                  onChange={(e) => setFormUsername(e.target.value)}
                  placeholder="Contoh: budi_staff"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Email (Opsional)
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="budi@bimapratama.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Role Jabatan <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formRoleId}
                  onChange={(e) => setFormRoleId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="">-- Pilih Role Jabatan --</option>
                  {roles.map((r: any) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.description || 'Akses Sistem'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                  />
                  <span>Status Akun Aktif</span>
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={handleCloseAddUser}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createUserMutation.isPending}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  {createUserMutation.isPending ? 'Menyimpan...' : 'Simpan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: EDIT PENGGUNA
      ========================================================================= */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-100 gap-3">
              <h3 className="text-base font-bold text-slate-900 truncate">
                Edit Pengguna: {editUser.username}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={handleCloseEditUser}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditUser} className="p-6 pt-4 space-y-3.5 overflow-y-auto">
              {(editUserError || updateUserMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal memperbarui pengguna"
                  error={editUserError || updateUserMutation.error}
                />
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Ganti Password (Kosongkan jika tidak diganti)
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Isi password baru jika ingin mengubah"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Role Jabatan
                </label>
                <select
                  required
                  value={editRoleId}
                  onChange={(e) => setEditRoleId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {roles.map((r: any) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                  />
                  <span>Status Akun Aktif</span>
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={handleCloseEditUser}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateUserMutation.isPending}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  {updateUserMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: TAMBAH ROLE BARU
      ========================================================================= */}
      {isAddRoleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-100 gap-3">
              <h3 className="text-base font-bold text-slate-900 truncate">Tambah Role Baru</h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={handleCloseAddRole}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setRoleFormError(null);
                createRoleMutation.reset();
                if (!roleFormName.trim()) {
                  setRoleFormError('Nama role jabatan wajib diisi.');
                  return;
                }
                createRoleMutation.mutate({
                  name: roleFormName.trim(),
                  description: roleFormDesc.trim(),
                });
              }}
              className="p-6 pt-4 space-y-3.5 overflow-y-auto"
            >
              {(roleFormError || createRoleMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal membuat role"
                  error={roleFormError || createRoleMutation.error}
                />
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nama Role Jabatan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={roleFormName}
                  onChange={(e) => setRoleFormName(e.target.value)}
                  placeholder="Contoh: Staff Penjualan Telur"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Deskripsi Peran
                </label>
                <textarea
                  rows={3}
                  value={roleFormDesc}
                  onChange={(e) => setRoleFormDesc(e.target.value)}
                  placeholder="Deskripsi tugas dan tanggung jawab peran ini..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={handleCloseAddRole}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createRoleMutation.isPending}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  {createRoleMutation.isPending ? 'Menyimpan...' : 'Simpan Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: EDIT ROLE
      ========================================================================= */}
      {editRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-100 gap-3">
              <h3 className="text-base font-bold text-slate-900 truncate">
                Edit Role: {editRole.name}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={handleCloseEditRole}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editRole) return;
                setEditRoleError(null);
                updateRoleMutation.reset();
                if (!roleFormName.trim()) {
                  setEditRoleError('Nama role jabatan wajib diisi.');
                  return;
                }
                updateRoleMutation.mutate({
                  id: editRole.id,
                  data: {
                    name: roleFormName.trim(),
                    description: roleFormDesc.trim(),
                  },
                });
              }}
              className="p-6 pt-4 space-y-3.5 overflow-y-auto"
            >
              {(editRoleError || updateRoleMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal memperbarui role"
                  error={editRoleError || updateRoleMutation.error}
                />
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nama Role Jabatan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={roleFormName}
                  onChange={(e) => setRoleFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Deskripsi Peran
                </label>
                <textarea
                  rows={3}
                  value={roleFormDesc}
                  onChange={(e) => setRoleFormDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={handleCloseEditRole}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateRoleMutation.isPending}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  {updateRoleMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
