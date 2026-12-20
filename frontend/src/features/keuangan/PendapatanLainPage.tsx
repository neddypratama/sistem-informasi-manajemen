import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { SearchableSelect } from '../../components/SearchableSelect';
import { CurrencyInput } from '../../components/CurrencyInput';
import { ExportButtonGroup } from '../../components/ExportButtonGroup';
import { Pagination } from '../../components/Pagination';
import { exportToExcel, formatDateIndo, formatRupiah } from '../../lib/export-utils';
import { getTodayDateString, getCurrentMonthRange, getLastMonthRange } from '../../lib/date-utils';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import { useAuthStore, hasPermission } from '../../stores/auth.store';
import {
  Coins,
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  X,
  AlertTriangle,
  Receipt,
  ArrowUpRight,
  CreditCard,
  Banknote,
  TrendingUp,
  FileCheck2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

export const PendapatanLainPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canCreate = hasPermission(user, ['pendapatan_lain:create', 'pendapatan_lain:manage']);
  const canUpdate = hasPermission(user, ['pendapatan_lain:update', 'pendapatan_lain:manage']);
  const canDelete = hasPermission(user, ['pendapatan_lain:delete', 'pendapatan_lain:manage']);
  const canExport = hasPermission(user, ['pendapatan_lain:export', 'pendapatan_lain:read']);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedKategoriId, setSelectedKategoriId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('SELESAI');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [detailTx, setDetailTx] = useState<any | null>(null);
  const [editTx, setEditTx] = useState<any | null>(null);
  const [deleteTx, setDeleteTx] = useState<any | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Form states (Add)
  const [formTanggal, setFormTanggal] = useState(getTodayDateString());
  const [formKategoriId, setFormKategoriId] = useState('');
  const [formClientId, setFormClientId] = useState('');
  const [formKasBankKategoriId, setFormKasBankKategoriId] = useState<number>(64);
  const [formPaymentMethod, setFormPaymentMethod] = useState<'TUNAI' | 'TRANSFER'>('TUNAI');
  const [formNominal, setFormNominal] = useState<number>(0);
  const [formKeterangan, setFormKeterangan] = useState('');

  // Form states (Edit)
  const [editKeterangan, setEditKeterangan] = useState('');
  const [editTanggal, setEditTanggal] = useState('');
  const [editKategoriId, setEditKategoriId] = useState('');
  const [editClientId, setEditClientId] = useState('');
  const [editNominal, setEditNominal] = useState<number>(0);
  const [editKasBankKategoriId, setEditKasBankKategoriId] = useState<number>(64);
  const [editPaymentMethod, setEditPaymentMethod] = useState<'TUNAI' | 'TRANSFER'>('TUNAI');

  // 1. Fetch Categories for Pendapatan Lain-Lain (Excluding commodity sales 1-10)
  const { data: kategorisData } = useQuery({
    queryKey: ['kategorisPendapatanLain'],
    queryFn: async () => {
      const res: any = await apiClient.get('/master/kategoris?type=Pendapatan');
      const items = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      return items.filter((k: any) => Number(k.id) > 10);
    },
  });

  // 1b. Fetch Clients for optional penyetor
  const { data: clientsData } = useQuery({
    queryKey: ['clientsListPendapatanLain'],
    queryFn: async () => {
      const res: any = await apiClient.get('/master/clients?limit=2000');
      return Array.isArray(res.data) ? res.data : (res.data?.items || []);
    },
  });

  // 2. Fetch Transaksi Pendapatan Lain (module = PENDAPATAN_LAIN)
  const {
    data: txData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['transaksiPendapatanLain', search, startDate, endDate, selectedKategoriId, selectedStatus, page, limit],
    queryFn: async () => {
      let url = `/transaksi?module=PENDAPATAN_LAIN&limit=${limit}&page=${page}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (startDate) url += `&startDate=${startDate}`;
      if (endDate) url += `&endDate=${endDate}`;
      if (selectedKategoriId) url += `&kategoriId=${selectedKategoriId}`;
      if (selectedStatus) url += `&status=${selectedStatus}`;
      const res: any = await apiClient.get(url);
      return res;
    },
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      return apiClient.post('/transaksi/pendapatan-lain', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transaksiPendapatanLain'] });
      queryClient.invalidateQueries({ queryKey: ['labaRugi'] });
      setFormError(null);
      setIsAddOpen(false);
      setFormKategoriId('');
      setFormClientId('');
      setFormKasBankKategoriId(64);
      setFormNominal(0);
      setFormKeterangan('');
      setFormPaymentMethod('TUNAI');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiClient.put(`/transaksi/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transaksiPendapatanLain'] });
      queryClient.invalidateQueries({ queryKey: ['labaRugi'] });
      setEditError(null);
      setEditTx(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiClient.delete(`/transaksi/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transaksiPendapatanLain'] });
      queryClient.invalidateQueries({ queryKey: ['labaRugi'] });
      setDeleteTx(null);
    },
  });

  const handleOpenAdd = () => {
    setFormError(null);
    createMutation.reset();
    setIsAddOpen(true);
  };

  const handleCloseAdd = () => {
    setFormError(null);
    createMutation.reset();
    setIsAddOpen(false);
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.reset();
    if (!formKategoriId || formNominal <= 0) {
      setFormError('Pilih Kategori Pendapatan dan masukkan nominal lebih dari 0.');
      return;
    }
    createMutation.mutate({
      tanggal: formTanggal,
      kategoriId: Number(formKategoriId),
      nominal: formNominal,
      keterangan: formKeterangan,
      paymentMethod: formPaymentMethod,
      kasBankKategoriId: Number(formKasBankKategoriId),
      clientId: formClientId ? Number(formClientId) : undefined,
    });
  };

  const handleOpenEdit = (tx: any) => {
    setEditError(null);
    updateMutation.reset();
    setEditTx(tx);
    setEditKeterangan(tx.keterangan || '');
    setEditTanggal(tx.tanggal ? tx.tanggal.slice(0, 10) : '');
    setEditNominal(Number(tx.total || 0));
    setEditKategoriId(tx.details?.[0]?.kategoriId ? String(tx.details[0].kategoriId) : '');
    setEditClientId(tx.clientId ? String(tx.clientId) : '');
    const kasId = tx.jurnalUmums?.[0]?.details?.find((d: any) => [64, 65, 66, 67, 68, 69, 70, 71].includes(Number(d.kategoriId)))?.kategoriId;
    setEditKasBankKategoriId(Number(kasId || (tx.paymentMethod === 'TRANSFER' ? 66 : 64)));
    setEditPaymentMethod(tx.paymentMethod === 'TRANSFER' ? 'TRANSFER' : 'TUNAI');
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTx) return;
    setEditError(null);
    updateMutation.reset();
    if (editNominal <= 0) {
      setEditError('Nominal pendapatan harus lebih dari 0.');
      return;
    }
    updateMutation.mutate({
      id: Number(editTx.id),
      data: {
        keterangan: editKeterangan,
        tanggal: editTanggal,
        nominal: editNominal,
        kategoriId: Number(editKategoriId),
        clientId: editClientId ? Number(editClientId) : null,
        kasBankKategoriId: Number(editKasBankKategoriId),
        paymentMethod: editPaymentMethod,
      },
    });
  };

  const rawItems = Array.isArray(txData)
    ? txData
    : Array.isArray(txData?.data)
    ? txData.data
    : Array.isArray(txData?.data?.items)
    ? txData.data.items
    : Array.isArray(txData?.items)
    ? txData.items
    : [];

  const meta = txData?.meta || txData?.data?.meta || { total: rawItems.length, totalPages: 1 };

  // Calculate quick summary metrics from current dataset
  const totalNominal = rawItems.reduce((acc: number, curr: any) => {
    return curr.status === 'BATAL' ? acc : acc + Number(curr.total || 0);
  }, 0);

  const tunaiTotal = rawItems
    .filter((t: any) => t.paymentMethod === 'TUNAI' && t.status !== 'BATAL')
    .reduce((acc: number, curr: any) => acc + Number(curr.total || 0), 0);

  const transferTotal = rawItems
    .filter((t: any) => t.paymentMethod === 'TRANSFER' && t.status !== 'BATAL')
    .reduce((acc: number, curr: any) => acc + Number(curr.total || 0), 0);

  const handleExportExcel = () => {
    if (!rawItems || rawItems.length === 0) {
      alert('Tidak ada data pendapatan lain-lain untuk diekspor');
      return;
    }

    const rows = rawItems.map((tx: any) => {
      const katNames = (tx.details || [])
        .map((d: any) => d.kategori?.name || '-')
        .filter((n: string) => n !== '-')
        .join(', ');

      return {
        invoice: tx.invoice || '-',
        tanggal: formatDateIndo(tx.tanggal),
        kategori: katNames || 'Pendapatan Lain',
        mitra: tx.client?.name || '-',
        keterangan: tx.keterangan || '-',
        paymentMethod: tx.paymentMethod || 'TUNAI',
        total: Number(tx.total) || 0,
        status: tx.status || 'SELESAI',
      };
    });

    exportToExcel({
      filename: `Pendapatan_Lain_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
      sheetName: 'Pendapatan Lain',
      title: `DAFTAR PENDAPATAN LAIN-LAIN (${startDate || 'Awal'} s/d ${endDate || 'Kini'})`,
      columns: [
        { header: 'No', key: '_index', width: 6 },
        { header: 'Invoice', key: 'invoice', width: 20 },
        { header: 'Tanggal', key: 'tanggal', width: 14 },
        { header: 'Kategori Pendapatan', key: 'kategori', width: 28 },
        { header: 'Mitra / Penyetor', key: 'mitra', width: 25 },
        { header: 'Keterangan Transaksi', key: 'keterangan', width: 35 },
        { header: 'Metode Pembayaran', key: 'paymentMethod', width: 18 },
        { header: 'Nominal (Rp)', key: 'total', width: 20 },
        { header: 'Status', key: 'status', width: 14 },
      ],
      data: rows,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Coins aria-hidden="true" className="w-7 h-7 text-emerald-600 shrink-0" />
            <span>Pendapatan Lain-Lain (Non-Komoditas)</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Pencatatan & rekapitulasi arus kas masuk selain penjualan komoditas utama (Jasa Pengadaan, Transport, Telur Reject, Tali/Sak, dll.)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canExport && <ExportButtonGroup onExportExcel={handleExportExcel} disabled={isLoading || rawItems.length === 0} />}
          {canCreate && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-sm transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Plus aria-hidden="true" className="w-4 h-4" />
              <span>Catat Pendapatan Baru</span>
            </button>
          )}
        </div>
      </div>

      {isError && <QueryErrorAlert error={error} onRetry={refetch} />}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Keseluruhan Pendapatan</span>
            <TrendingUp aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-800 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(meta.totalKeseluruhan ?? totalNominal)}
          </p>
          <span className="text-xs text-emerald-700 font-semibold mt-1 flex items-center gap-1 tabular-nums">
            <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5 shrink-0" /> Akumulasi Seluruh Halaman ({isError ? '-' : meta.total.toLocaleString('id-ID')} Data)
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Kas Tunai Masuk</span>
            <Banknote aria-hidden="true" className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-800 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(tunaiTotal)}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Metode Tunai / Cash Register</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Transfer Bank Masuk</span>
            <CreditCard aria-hidden="true" className="w-4 h-4 text-blue-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-blue-900 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(transferTotal)}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Rekening Bank (BCA/BRI/BNI)</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Transaksi</span>
            <FileCheck2 aria-hidden="true" className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : meta.total.toLocaleString('id-ID')} <span className="text-sm font-normal text-slate-400">Pemasukan</span>
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Database Riwayat Transaksi</span>
        </div>
      </div>

      {/* Filter Bar Responsive Mobile & Desktop */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        {/* Baris 1: Search, Kategori, Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative w-full">
            <Search aria-hidden="true" className="w-4 h-4 absolute left-3 top-3.5 text-slate-400" />
            <input
              type="text"
              aria-label="Cari invoice atau mitra"
              placeholder="Cari invoice (misal: LNY), mitra..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[42px]"
            />
          </div>

          <div className="w-full">
            <SearchableSelect
              placeholder="Semua Kategori Pendapatan"
              searchPlaceholder="Cari kategori pendapatan..."
              value={selectedKategoriId}
              onChange={(val) => {
                setSelectedKategoriId(val ? String(val) : '');
                setPage(1);
              }}
              options={[
                { value: '', label: 'Semua Kategori Pendapatan' },
                ...(kategorisData?.map((k: any) => ({
                  value: String(k.id),
                  label: k.name,
                })) || []),
              ]}
            />
          </div>

          {/* Status Filter (Aktif vs Dihapus) */}
          <div className="w-full">
            <select
              aria-label="Filter status transaksi"
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[42px]"
            >
              <option value="SELESAI">Aktif (Tidak Dihapus)</option>
              <option value="BATAL">Hanya yang Dihapus (Batal)</option>
              <option value="ALL">Semua Status (Aktif & Dihapus)</option>
            </select>
          </div>

          {/* Reset Filter Button */}
          {(search || selectedKategoriId || (selectedStatus && selectedStatus !== 'SELESAI') || startDate || endDate) && (
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedKategoriId('');
                  setSelectedStatus('SELESAI');
                  setStartDate('');
                  setEndDate('');
                  setPage(1);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 font-bold rounded-xl transition-colors border border-rose-200/60 min-h-[42px] cursor-pointer"
                title="Reset semua filter"
              >
                <X aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            </div>
          )}
        </div>

        {/* Baris 2: Quick Dates & Custom Date Range */}
        <div className="pt-2 border-t border-slate-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          {/* Quick Date Presets: Horizontal Scroll di HP */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none text-[11px] font-semibold bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => {
                const today = getTodayDateString();
                setStartDate(today);
                setEndDate(today);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === getTodayDateString() && endDate === getTodayDateString()
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => {
                const m = getCurrentMonthRange();
                setStartDate(m.startDate);
                setEndDate(m.endDate);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === getCurrentMonthRange().startDate && endDate === getCurrentMonthRange().endDate
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => {
                const m = getLastMonthRange();
                setStartDate(m.startDate);
                setEndDate(m.endDate);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === getLastMonthRange().startDate && endDate === getLastMonthRange().endDate
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulan Lalu
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                !startDate && !endDate
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Waktu
            </button>
          </div>

          {/* Custom Date Range */}
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <input
              type="date"
              aria-label="Dari tanggal"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-36 px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              title="Dari Tanggal"
            />
            <span className="hidden sm:inline text-slate-400 text-xs font-medium">s/d</span>
            <input
              type="date"
              aria-label="Sampai tanggal"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-36 px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              title="Sampai Tanggal"
            />
          </div>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="p-4 w-12 text-center">No</th>
                <th className="p-4">Tanggal</th>
                <th className="p-4">Invoice</th>
                <th className="p-4">Kategori Pendapatan</th>
                <th className="p-4">Keterangan</th>
                <th className="p-4 text-center">Metode</th>
                <th className="p-4 text-right">Nominal (Rp)</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    Memuat data pendapatan lainnya...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-rose-700 font-medium">
                    Data pendapatan lainnya gagal dimuat. Gunakan tombol Muat Ulang di atas.
                  </td>
                </tr>
              ) : rawItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center">
                    <p className="text-slate-500 font-medium text-sm">
                      {startDate || endDate
                        ? `Tidak ada transaksi pendapatan pada filter tanggal (${startDate || 'Awal'} s/d ${endDate || 'Kini'}).`
                        : 'Tidak ada catatan pendapatan lain yang sesuai filter.'}
                    </p>
                    {(startDate || endDate) && (
                      <div className="flex items-center justify-center gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => {
                            const m = getLastMonthRange();
                            setStartDate(m.startDate);
                            setEndDate(m.endDate);
                            setPage(1);
                          }}
                          className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                        >
                          Lihat Bulan Lalu
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStartDate('');
                            setEndDate('');
                            setPage(1);
                          }}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          Tampilkan Semua Waktu
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                rawItems.map((item: any, i: number) => {
                  const kategoriName =
                    item.details?.[0]?.kategori?.name ||
                    (item.keterangan?.includes('Jasa') ? 'Pendapatan Pengadaan Jasa' : 'Pendapatan Lain-Lain');
                  const isBatal = item.status === 'BATAL';

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50 transition-colors ${
                        isBatal ? 'opacity-60 bg-rose-50/20 line-through' : ''
                      }`}
                    >
                      <td className="p-4 text-center font-mono tabular-nums text-slate-400 text-xs">
                        {(page - 1) * limit + i + 1}
                      </td>
                      <td className="p-4 font-medium text-slate-700 whitespace-nowrap tabular-nums">
                        {item.tanggal ? item.tanggal.slice(0, 10) : '-'}
                      </td>
                      <td className="p-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs">
                          {item.invoice}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
                          {kategoriName}
                        </span>
                      </td>
                      <td className="p-4 text-slate-600 max-w-xs truncate" title={item.keterangan}>
                        {item.keterangan || '-'}
                      </td>
                      <td className="p-4 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                            item.paymentMethod === 'TRANSFER'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.paymentMethod || 'TUNAI'}
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                        {formatRupiah(Number(item.total || 0))}
                      </td>
                      <td className="p-4 text-center whitespace-nowrap">
                        {isBatal ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle aria-hidden="true" className="w-3 h-3 text-rose-500" />
                            Dihapus
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 aria-hidden="true" className="w-3 h-3 text-emerald-500" />
                            Aktif
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            aria-label={`Lihat detail transaksi ${item.invoice}`}
                            onClick={() => setDetailTx(item)}
                            title="Lihat Detail Transaksi & Jurnal"
                            className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye aria-hidden="true" className="w-4 h-4 text-blue-600" />
                          </button>
                          {!isBatal && (
                            <>
                              {canUpdate && (
                                <button
                                  type="button"
                                  aria-label={`Edit transaksi ${item.invoice}`}
                                  onClick={() => handleOpenEdit(item)}
                                  title="Edit Keterangan / Tanggal"
                                  className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Edit2 aria-hidden="true" className="w-4 h-4 text-amber-600" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  aria-label={`Batalkan transaksi ${item.invoice}`}
                                  onClick={() => {
                                    deleteMutation.reset();
                                    setDeleteTx(item);
                                  }}
                                  title="Batalkan Transaksi (Soft Delete)"
                                  className="p-1.5 hover:bg-rose-100 text-slate-600 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Trash2 aria-hidden="true" className="w-4 h-4 text-rose-600" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-xs">
              <tr className="border-b border-slate-200 text-slate-600">
                <td colSpan={6} className="py-2.5 px-4 text-right tabular-nums">
                  Subtotal Halaman Ini ({isError ? '-' : rawItems.length} Transaksi):
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                  {isError ? '-' : formatRupiah(totalNominal)}
                </td>
                <td colSpan={2}></td>
              </tr>
              <tr className="bg-emerald-50/70 text-slate-900 font-extrabold text-[13px]">
                <td colSpan={6} className="py-3.5 px-4 text-right uppercase tracking-wider text-emerald-900 tabular-nums">
                  Total Keseluruhan ({isError ? '-' : meta.total.toLocaleString('id-ID')} Transaksi):
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                  {isError ? '-' : formatRupiah(meta.totalKeseluruhan ?? totalNominal)}
                </td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Pagination Bar */}
        <Pagination
          page={page}
          limit={limit}
          total={meta.total || 0}
          totalPages={meta.totalPages}
          onPageChange={(p) => setPage(p)}
          onLimitChange={(l) => {
            setLimit(l);
            setPage(1);
          }}
          entityName="transaksi pendapatan"
        />
      </div>

      {/* Modal 1: + Catat Pendapatan Baru */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
                  <Coins aria-hidden="true" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-800 text-base">Catat Pendapatan Lain-Lain</h3>
                  <p className="text-xs text-slate-500">Posting kas masuk & jurnal otomatis</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={handleCloseAdd}
                className="p-1 hover:bg-slate-100 text-slate-400 rounded-lg cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdd} className="p-5 space-y-4 text-sm overflow-y-auto">
              {(formError || createMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal mencatat pendapatan lain-lain"
                  error={formError || createMutation.error}
                />
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={formTanggal}
                  onChange={(e) => setFormTanggal(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <SearchableSelect
                  label="Kategori Pendapatan"
                  options={
                    kategorisData?.map((k: any) => ({
                      value: String(k.id),
                      label: k.name,
                      sublabel: k.code ? `[${k.code}]` : undefined,
                    })) || []
                  }
                  value={formKategoriId}
                  onChange={(val) => setFormKategoriId(String(val))}
                  placeholder="-- Pilih Kategori Pendapatan --"
                  searchPlaceholder="Ketik untuk mencari kategori pendapatan..."
                  required
                />
              </div>

              <div>
                <SearchableSelect
                  label="Pihak Penyetor / Mitra (Opsional)"
                  options={[
                    { value: '', label: '-- Tanpa Mitra / Pihak Umum --' },
                    ...(clientsData?.map((c: any) => ({
                      value: String(c.id),
                      label: c.name,
                      sublabel: c.type,
                    })) || []),
                  ]}
                  value={formClientId}
                  onChange={(val) => setFormClientId(String(val))}
                  placeholder="-- Tanpa Mitra / Pihak Umum --"
                  searchPlaceholder="Ketik nama mitra/penyetor..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Rekening Kas / Bank Penerima Setoran
                </label>
                <select
                  value={formKasBankKategoriId}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormKasBankKategoriId(val);
                    setFormPaymentMethod([64, 71].includes(val) ? 'TUNAI' : 'TRANSFER');
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-xs font-semibold"
                  required
                >
                  <option value={64}>[1-1001] Kas Tunai (Pusat)</option>
                  <option value={71}>[1-1002] Kas Deby</option>
                  <option value={66}>[1-1004] Bank BCA Masduki</option>
                  <option value={65}>[1-1003] Bank BCA Binti Wasilah</option>
                  <option value={67}>[1-1005] Bank BRI Binti Wasilah</option>
                  <option value={68}>[1-1006] Bank BRI Masduki</option>
                  <option value={70}>[1-1008] Bank BNI Bima Pratama</option>
                  <option value={69}>[1-1007] Bank BNI Binti Wasilah</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Posting otomatis ke jurnal kas/bank debit dan pendapatan kredit.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nominal Pemasukan (Rp)
                </label>
                <CurrencyInput
                  required
                  value={formNominal}
                  onChange={setFormNominal}
                  placeholder="Contoh: Rp 1.000.000"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono tabular-nums text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {formNominal > 0 && (
                  <p className="text-xs font-mono tabular-nums text-emerald-700 font-semibold mt-1">
                    Terbilang: {formatRupiah(formNominal)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Keterangan / Rincian
                </label>
                <textarea
                  rows={2}
                  value={formKeterangan}
                  onChange={(e) => setFormKeterangan(e.target.value)}
                  placeholder="Uraian transaksi (opsional)..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={handleCloseAdd}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || !formKategoriId || formNominal <= 0}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {createMutation.isPending ? 'Menyimpan...' : 'Simpan Transaksi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Detail Transaksi & Jurnal */}
      {detailTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold shrink-0">
                  <Receipt aria-hidden="true" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-800 text-base">Detail Transaksi & Jurnal</h3>
                  <p className="text-xs font-mono text-slate-500 truncate">{detailTx.invoice}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setDetailTx(null)}
                className="p-1 hover:bg-slate-100 text-slate-400 rounded-lg cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold block">Tanggal:</span>
                  <span className="font-bold text-slate-800 tabular-nums">{detailTx.tanggal ? detailTx.tanggal.slice(0, 10) : '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Status:</span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      detailTx.status === 'BATAL'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {detailTx.status}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Metode Pembayaran:</span>
                  <span className="font-bold text-slate-800">{detailTx.paymentMethod || 'TUNAI'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Total Nominal:</span>
                  <span className="font-bold font-mono tabular-nums text-emerald-700 text-sm">
                    {formatRupiah(Number(detailTx.total || 0))}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 font-semibold block">Keterangan:</span>
                  <span className="text-slate-700">{detailTx.keterangan || '-'}</span>
                </div>
              </div>

              {/* Rincian Kategori Detail */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Rincian Kategori
                </h4>
                <div className="border border-slate-100 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold">
                      <tr>
                        <th className="p-2.5">Kategori ID & Nama</th>
                        <th className="p-2.5 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detailTx.details?.map((d: any, idx: number) => (
                        <tr key={idx}>
                          <td className="p-2.5 font-medium text-slate-800">
                            {d.kategori?.name || `Kategori ID: ${d.kategoriId || '-'}`}
                          </td>
                          <td className="p-2.5 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                            {formatRupiah(Number(d.subtotal || detailTx.total || 0))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Double-Entry Journal Overview */}
              <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-100 text-xs">
                <span className="font-bold text-emerald-900 block mb-1">
                  Posting Buku Besar (Double-Entry General Ledger):
                </span>
                <p className="text-emerald-800 leading-relaxed tabular-nums">
                  • <b>Debit:</b> {detailTx.paymentMethod === 'TRANSFER' ? 'Bank (Transfer)' : 'Kas Tunai'} (+{formatRupiah(Number(detailTx.total || 0))})
                  <br />
                  • <b>Kredit:</b> {detailTx.details?.[0]?.kategori?.name || 'Pendapatan Lain-Lain'} (+{formatRupiah(Number(detailTx.total || 0))})
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailTx(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Edit Transaksi */}
      {editTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
                  <Edit2 aria-hidden="true" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-800 text-base">Edit Catatan Pendapatan Lain-Lain</h3>
                  <p className="text-xs font-mono text-slate-500 truncate">{editTx.invoice}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => {
                  setEditError(null);
                  updateMutation.reset();
                  setEditTx(null);
                }}
                className="p-1 hover:bg-slate-100 text-slate-400 rounded-lg cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEdit} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              {(editError || updateMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal memperbarui pendapatan lain-lain"
                  error={editError || updateMutation.error}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tanggal Transaksi</label>
                  <input
                    type="date"
                    required
                    value={editTanggal}
                    onChange={(e) => setEditTanggal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Kas / Bank Penerima</label>
                  <select
                    value={editKasBankKategoriId}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setEditKasBankKategoriId(val);
                      setEditPaymentMethod(val === 64 ? 'TUNAI' : 'TRANSFER');
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-bold bg-white"
                  >
                    <option value={64}>[1-1001] Kas Pusat (Tunai)</option>
                    <option value={65}>[1-1002] Bank BCA Bima Pratama</option>
                    <option value={66}>[1-1004] Bank BCA Masduki</option>
                    <option value={67}>[1-1005] Bank BRI Binti Wasilah</option>
                    <option value={68}>[1-1006] Bank BRI Masduki</option>
                    <option value={70}>[1-1008] Bank BNI Bima Pratama</option>
                    <option value={69}>[1-1007] Bank BNI Binti Wasilah</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Kategori Pendapatan
                </label>
                <SearchableSelect
                  placeholder="Pilih Kategori Pendapatan..."
                  searchPlaceholder="Cari kategori..."
                  value={editKategoriId}
                  onChange={(val) => setEditKategoriId(val ? String(val) : '')}
                  options={(kategorisData || []).map((k: any) => ({
                    value: String(k.id),
                    label: `[${k.code || k.id}] ${k.name}`,
                  }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Mitra / Pihak Penyetor (Opsional)
                </label>
                <SearchableSelect
                  placeholder="Tanpa Mitra Khusus (Umum)"
                  searchPlaceholder="Cari nama mitra..."
                  value={editClientId}
                  onChange={(val) => setEditClientId(val ? String(val) : '')}
                  options={[
                    { value: '', label: 'Tanpa Mitra Khusus (Pemasukan Bebas)' },
                    ...(clientsData || []).map((c: any) => ({
                      value: String(c.id),
                      label: `${c.name} (${c.type})`,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nominal Pemasukan (Rp)
                </label>
                <CurrencyInput
                  required
                  value={editNominal}
                  onChange={setEditNominal}
                  placeholder="Contoh: Rp 1.000.000"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono tabular-nums font-bold text-xs"
                />
                {editNominal > 0 && (
                  <p className="text-xs font-mono tabular-nums text-emerald-700 font-semibold mt-1">
                    Terbilang: {formatRupiah(editNominal)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Keterangan Transaksi
                </label>
                <textarea
                  rows={2}
                  value={editKeterangan}
                  onChange={(e) => setEditKeterangan(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditError(null);
                    updateMutation.reset();
                    setEditTx(null);
                  }}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 font-semibold text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="px-5 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 font-bold shadow-sm text-xs transition-colors cursor-pointer"
                >
                  {updateMutation.isPending ? 'Menyimpan...' : 'Perbarui Pendapatan & Jurnal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Konfirmasi Soft Delete / Batal */}
      {deleteTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm overflow-hidden">
            <div className="p-5 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle aria-hidden="true" className="w-6 h-6" />
              </div>
              <div className="text-center">
                <h3 className="font-bold text-slate-900 text-base">Batalkan Transaksi Ini?</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Status transaksi <span className="font-mono font-bold text-slate-800">{deleteTx.invoice}</span> sebesar{' '}
                  <span className="font-bold text-rose-600 tabular-nums">{formatRupiah(Number(deleteTx.total || 0))}</span> akan diubah menjadi <span className="font-bold text-rose-600">BATAL</span>.
                </p>
              </div>
              {deleteMutation.isError && (
                <QueryErrorAlert
                  title="Gagal membatalkan transaksi"
                  error={deleteMutation.error}
                />
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => {
                  deleteMutation.reset();
                  setDeleteTx(null);
                }}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl hover:bg-white font-semibold text-xs cursor-pointer"
              >
                Jangan Batalkan
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(Number(deleteTx.id))}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
              >
                {deleteMutation.isPending ? 'Memproses...' : 'Ya, Batalkan Transaksi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PendapatanLainPage;
