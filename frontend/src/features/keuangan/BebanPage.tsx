import React, { useState, useEffect } from 'react';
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
  HandCoins,
  Plus,
  Search,
  Calendar,
  Eye,
  Edit2,
  Trash2,
  X,
  AlertTriangle,
  Receipt,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

export const BebanPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canCreate = hasPermission(user, ['beban:create', 'beban:manage']);
  const canUpdate = hasPermission(user, ['beban:update', 'beban:manage']);
  const canDelete = hasPermission(user, ['beban:delete', 'beban:manage']);
  const canExport = hasPermission(user, ['beban:export', 'beban:read']);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedKategoriId, setSelectedKategoriId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('SELESAI');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  useEffect(() => {
    setPage(1);
  }, [search, startDate, endDate, selectedKategoriId]);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [detailTx, setDetailTx] = useState<any | null>(null);
  const [editTx, setEditTx] = useState<any | null>(null);
  const [deleteTx, setDeleteTx] = useState<any | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Form states
  const [formTanggal, setFormTanggal] = useState(getTodayDateString());
  const [formKategoriId, setFormKategoriId] = useState('');
  const [formNominal, setFormNominal] = useState<number>(0);
  const [formKeterangan, setFormKeterangan] = useState('');
  const [formKasBankKategoriId, setFormKasBankKategoriId] = useState<number>(64);
  const [formType, setFormType] = useState<'Debit' | 'Kredit'>('Debit');

  // Edit states
  const [editKeterangan, setEditKeterangan] = useState('');
  const [editTanggal, setEditTanggal] = useState('');
  const [editKategoriId, setEditKategoriId] = useState('');
  const [editNominal, setEditNominal] = useState<number>(0);
  const [editKasBankKategoriId, setEditKasBankKategoriId] = useState<number>(64);
  const [editType, setEditType] = useState<'Debit' | 'Kredit'>('Debit');

  // 1. Fetch Beban Categories
  const { data: kategorisData } = useQuery({
    queryKey: ['kategorisBeban'],
    queryFn: async () => {
      const res: any = await apiClient.get('/master/kategoris?type=Pengeluaran');
      const items = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      return items;
    },
  });

  // 2. Fetch Transaksi Beban (module = BEBAN -> PGN / Beban)
  const {
    data: bebanData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['transaksiBeban', search, startDate, endDate, selectedKategoriId, selectedStatus, page, limit],
    queryFn: async () => {
      let url = `/transaksi?module=BEBAN&limit=${limit}&page=${page}`;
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
  const createBebanMutation = useMutation({
    mutationFn: async (payload: any) => {
      return apiClient.post('/transaksi/beban', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transaksiBeban'] });
      queryClient.invalidateQueries({ queryKey: ['labaRugi'] });
      setFormError(null);
      setIsAddOpen(false);
      setFormKategoriId('');
      setFormNominal(0);
      setFormKeterangan('');
      setFormKasBankKategoriId(64);
      setFormType('Debit');
    },
  });

  const updateBebanMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiClient.put(`/transaksi/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transaksiBeban'] });
      queryClient.invalidateQueries({ queryKey: ['labaRugi'] });
      setEditError(null);
      setEditTx(null);
    },
  });

  const deleteBebanMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiClient.delete(`/transaksi/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transaksiBeban'] });
      queryClient.invalidateQueries({ queryKey: ['labaRugi'] });
      setDeleteTx(null);
    },
  });

  const handleOpenAdd = () => {
    setFormError(null);
    createBebanMutation.reset();
    setIsAddOpen(true);
  };

  const handleCloseAdd = () => {
    setFormError(null);
    createBebanMutation.reset();
    setIsAddOpen(false);
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createBebanMutation.reset();
    if (!formKategoriId || formNominal <= 0) {
      setFormError('Pilih Kategori Beban dan masukkan nominal lebih dari 0.');
      return;
    }
    createBebanMutation.mutate({
      tanggal: formTanggal,
      kategoriId: Number(formKategoriId),
      nominal: formNominal,
      keterangan: formKeterangan,
      kasBankKategoriId: Number(formKasBankKategoriId),
      type: formType,
    });
  };

  const handleOpenEdit = (tx: any) => {
    setEditError(null);
    updateBebanMutation.reset();
    setEditTx(tx);
    setEditKeterangan(tx.keterangan || '');
    setEditTanggal(tx.tanggal ? tx.tanggal.slice(0, 10) : '');
    setEditNominal(Number(tx.total || 0));
    setEditKategoriId(tx.details?.[0]?.kategoriId ? String(tx.details[0].kategoriId) : '');
    const kasId = tx.jurnalUmums?.[0]?.details?.find((d: any) => [64, 65, 66, 67, 68, 69, 70, 71].includes(Number(d.kategoriId)))?.kategoriId;
    setEditKasBankKategoriId(Number(kasId || (tx.paymentMethod === 'TRANSFER' ? 66 : 64)));
    setEditType(tx.type === 'KAS_MASUK' ? 'Kredit' : 'Debit');
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTx) return;
    setEditError(null);
    updateBebanMutation.reset();
    if (editNominal <= 0) {
      setEditError('Nominal pengeluaran beban harus lebih dari 0.');
      return;
    }
    updateBebanMutation.mutate({
      id: Number(editTx.id),
      data: {
        keterangan: editKeterangan,
        tanggal: editTanggal,
        nominal: editNominal,
        kategoriId: Number(editKategoriId),
        kasBankKategoriId: Number(editKasBankKategoriId),
        type: editType,
      },
    });
  };

  const rawItems = Array.isArray(bebanData)
    ? bebanData
    : Array.isArray(bebanData?.data)
    ? bebanData.data
    : Array.isArray(bebanData?.items)
    ? bebanData.items
    : [];

  const itemsList = selectedKategoriId
    ? rawItems.filter((tx: any) =>
        tx.details?.some((d: any) => Number(d.kategoriId) === Number(selectedKategoriId))
      )
    : rawItems;

  const pageTotal = itemsList
    .filter((it: any) => it.status !== 'BATAL')
    .reduce((acc: number, curr: any) => acc + (Number(curr.total) || 0), 0);
  const activeCount = itemsList.filter((it: any) => it.status !== 'BATAL').length;

  const meta = bebanData?.meta || {
    total: itemsList.length,
    totalKeseluruhan: pageTotal,
  };
  const totalBebanKeseluruhan = Number(meta.totalKeseluruhan ?? pageTotal);

  const handleExportExcel = () => {
    if (!itemsList || itemsList.length === 0) {
      alert('Tidak ada data pengeluaran beban untuk diekspor');
      return;
    }

    const rows = itemsList.map((tx: any) => {
      const katNames = (tx.details || [])
        .map((d: any) => d.kategori?.name || '-')
        .filter((n: string) => n !== '-')
        .join(', ');

      return {
        invoice: tx.invoice || '-',
        tanggal: formatDateIndo(tx.tanggal),
        kategori: katNames || 'Beban Operasional',
        keterangan: tx.keterangan || '-',
        paymentMethod: tx.paymentMethod || 'KAS',
        total: Number(tx.total) || 0,
        status: tx.status || 'SELESAI',
      };
    });

    exportToExcel({
      filename: `Beban_Operasional_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
      sheetName: 'Beban Operasional',
      title: `DAFTAR PENGELUARAN BEBAN OPERASIONAL (${startDate || 'Awal'} s/d ${endDate || 'Kini'})`,
      columns: [
        { header: 'No', key: '_index', width: 6 },
        { header: 'Invoice', key: 'invoice', width: 20 },
        { header: 'Tanggal', key: 'tanggal', width: 14 },
        { header: 'Kategori Beban', key: 'kategori', width: 28 },
        { header: 'Keterangan Pengeluaran', key: 'keterangan', width: 35 },
        { header: 'Metode Pembayaran', key: 'paymentMethod', width: 18 },
        { header: 'Nominal Beban (Rp)', key: 'total', width: 22 },
        { header: 'Status', key: 'status', width: 14 },
      ],
      data: rows,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <HandCoins aria-hidden="true" className="w-7 h-7 text-rose-600 shrink-0" />
            <span>Pengeluaran Beban Operasional Usaha</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Pencatatan beban gaji, armada transport, BBM, konsumsi, perawatan, dan penyusutan produksi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canExport && <ExportButtonGroup onExportExcel={handleExportExcel} disabled={isLoading || itemsList.length === 0} />}
          {canCreate && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Plus aria-hidden="true" className="w-4 h-4" />
              <span>Catat Pengeluaran Beban</span>
            </button>
          )}
        </div>
      </div>

      {isError && <QueryErrorAlert error={error} onRetry={refetch} />}

      {/* KPI Highlight Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Keseluruhan Beban</span>
            <HandCoins aria-hidden="true" className="w-4 h-4 text-rose-600 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-rose-800 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(totalBebanKeseluruhan)}
          </p>
          <span className="text-xs text-rose-700 font-semibold mt-1 flex items-center gap-1 tabular-nums">
            Akumulasi Seluruh Halaman ({isError ? '-' : meta.total.toLocaleString('id-ID')} Data)
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Subtotal Halaman Ini</span>
            <Receipt aria-hidden="true" className="w-4 h-4 text-slate-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(pageTotal)}
          </p>
          <span className="text-xs text-slate-500 mt-1 block tabular-nums">
            {isError ? '-' : `${itemsList.length} Transaksi Ditampilkan`}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Transaksi Beban</span>
            <Calendar aria-hidden="true" className="w-4 h-4 text-blue-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : meta.total.toLocaleString('id-ID')} <span className="text-sm font-normal text-slate-400">Invoice</span>
          </p>
          <span className="text-xs text-slate-500 mt-1 block">
            Pengeluaran Operasional Terfilter
          </span>
        </div>
      </div>

      {/* Filter Bar Responsive Mobile & Desktop */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        {/* Baris 1: Search, Kategori, Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative w-full">
            <Search aria-hidden="true" className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              aria-label="Cari nomor invoice atau rincian beban"
              placeholder="Cari no. invoice, rincian beban..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:outline-none focus:ring-1 focus:ring-rose-500 min-h-[42px]"
            />
          </div>

          <div className="w-full">
            <SearchableSelect
              placeholder="Semua Kategori Beban"
              searchPlaceholder="Cari kategori beban..."
              value={selectedKategoriId}
              onChange={(val) => setSelectedKategoriId(val ? String(val) : '')}
              options={[
                { value: '', label: 'Semua Kategori Beban' },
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
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-rose-500 min-h-[42px]"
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

        {/* Baris 2: Quick Dates & Date Range */}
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
                  ? 'bg-white text-rose-700 shadow-xs font-bold'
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
                  ? 'bg-white text-rose-700 shadow-xs font-bold'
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
                  ? 'bg-white text-rose-700 shadow-xs font-bold'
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
                  ? 'bg-white text-rose-700 shadow-xs font-bold'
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
              className="w-full sm:w-36 px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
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
              className="w-full sm:w-36 px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
              title="Sampai Tanggal"
            />
          </div>
        </div>
      </div>

      {/* Table Data */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="p-4 w-12 text-center">No</th>
                <th className="p-4">Tanggal Transaksi</th>
                <th className="p-4">No. Invoice</th>
                <th className="p-4">Kategori Beban</th>
                <th className="p-4">Keterangan</th>
                <th className="p-4 text-right">Nominal (Rp)</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    Memuat data beban operasional...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-rose-700 font-medium">
                    Data beban operasional gagal dimuat. Gunakan tombol Muat Ulang di atas.
                  </td>
                </tr>
              ) : itemsList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center">
                    <p className="text-slate-500 font-medium text-sm">
                      {startDate || endDate
                        ? `Tidak ada catatan beban operasional pada filter tanggal (${startDate || 'Awal'} s/d ${endDate || 'Kini'}).`
                        : 'Tidak ada catatan beban operasional pada filter ini.'}
                    </p>
                    {(startDate || endDate) && (
                      <div className="flex items-center justify-center gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => {
                            const m = getLastMonthRange();
                            setStartDate(m.startDate);
                            setEndDate(m.endDate);
                          }}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold rounded-lg border border-rose-200 transition-colors cursor-pointer"
                        >
                          Lihat Bulan Lalu
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStartDate('');
                            setEndDate('');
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
                itemsList.map((tx: any, idx: number) => {
                  const isBatal = tx.status === 'BATAL';
                  const katName = tx.details?.[0]?.kategori?.name || tx.keterangan || 'Beban Operasional';
                  return (
                    <tr
                      key={tx.id || idx}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isBatal ? 'opacity-40 bg-slate-50 line-through' : ''
                      }`}
                    >
                      <td className="p-4 text-center font-mono tabular-nums text-slate-400 text-xs">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="p-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateIndo(tx.tanggal)}
                      </td>
                      <td className="p-4 font-mono font-bold text-xs text-rose-700 whitespace-nowrap">
                        {tx.invoice}
                      </td>
                      <td className="p-4 font-bold text-slate-800">
                        {katName}
                      </td>
                      <td className="p-4 text-slate-600 text-xs max-w-xs truncate" title={tx.keterangan}>
                        {tx.keterangan || '-'}
                      </td>
                      <td className="p-4 text-right font-mono tabular-nums font-bold text-rose-700 whitespace-nowrap">
                        {formatRupiah(Number(tx.total))}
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
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Lihat detail beban ${tx.invoice}`}
                            onClick={() => setDetailTx(tx)}
                            title="Lihat Detail"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                          >
                            <Eye aria-hidden="true" className="w-4 h-4" />
                          </button>

                          {!isBatal && canUpdate && (
                            <button
                              type="button"
                              aria-label={`Edit beban ${tx.invoice}`}
                              onClick={() => handleOpenEdit(tx)}
                              title="Edit Beban"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                            >
                              <Edit2 aria-hidden="true" className="w-4 h-4" />
                            </button>
                          )}

                          {!isBatal && canDelete && (
                            <button
                              type="button"
                              aria-label={`Batalkan beban ${tx.invoice}`}
                              onClick={() => {
                                deleteBebanMutation.reset();
                                setDeleteTx(tx);
                              }}
                              title="Batalkan / Soft Delete"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 aria-hidden="true" className="w-4 h-4" />
                            </button>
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
                <td colSpan={5} className="py-2.5 px-4 text-right tabular-nums">
                  Subtotal Halaman Ini ({isError ? '-' : activeCount} Transaksi Aktif):
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                  {isError ? '-' : formatRupiah(pageTotal)}
                </td>
                <td colSpan={2}></td>
              </tr>
              <tr className="bg-rose-50/70 text-slate-900 font-extrabold text-[13px]">
                <td colSpan={5} className="py-3.5 px-4 text-right uppercase tracking-wider text-rose-900 tabular-nums">
                  Total Keseluruhan ({isError ? '-' : meta.total.toLocaleString('id-ID')} Pengeluaran):
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                  {isError ? '-' : formatRupiah(totalBebanKeseluruhan)}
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
          entityName="transaksi beban"
        />
      </div>

      {/* ================= MODAL TAMBAH BEBAN ================= */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2 min-w-0">
                <Receipt aria-hidden="true" className="w-5 h-5 text-rose-600 shrink-0" />
                <span>Catat Pengeluaran Beban</span>
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={handleCloseAdd}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdd} className="p-6 space-y-4 overflow-y-auto">
              {(formError || createBebanMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal mencatat pengeluaran beban"
                  error={formError || createBebanMutation.error}
                />
              )}

              {/* Pilihan Tipe: Debit (Pengeluaran) vs Kredit (Kembalian) */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Jenis Transaksi Beban
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormType('Debit')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      formType === 'Debit'
                        ? 'bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-500/20'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Pengeluaran Beban (Debit)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormType('Kredit')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      formType === 'Kredit'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Kembalian Beban / Koreksi (Kredit)
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {formType === 'Debit'
                    ? 'Beban bertambah, saldo Kas/Bank berkurang.'
                    : 'Pengembalian sisa uang operasional: saldo Kas/Bank bertambah, Beban berkurang.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Tanggal Transaksi
                </label>
                <input
                  type="date"
                  value={formTanggal}
                  onChange={(e) => setFormTanggal(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-semibold bg-white"
                  required
                />
              </div>

              <div>
                <SearchableSelect
                  label="Pilih Kategori Beban"
                  options={
                    kategorisData?.map((k: any) => ({
                      value: String(k.id),
                      label: k.name,
                      sublabel: k.detailKategori?.name || 'Beban',
                    })) || []
                  }
                  value={formKategoriId}
                  onChange={(val) => setFormKategoriId(String(val))}
                  placeholder="-- Pilih Kategori Beban --"
                  searchPlaceholder="Ketik untuk mencari kategori beban..."
                  required
                />
              </div>

              {/* Rekening Kas / Bank */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  {formType === 'Debit' ? 'Sumber Pembayaran Kas / Bank' : 'Kas / Bank Penerima Pengembalian'}
                </label>
                <select
                  value={formKasBankKategoriId}
                  onChange={(e) => setFormKasBankKategoriId(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-semibold bg-white"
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
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Nominal Pengeluaran (Rp)
                </label>
                <CurrencyInput
                  required
                  value={formNominal}
                  onChange={setFormNominal}
                  placeholder="Contoh: Rp 1.000.000"
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-mono tabular-nums font-bold bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
                {formNominal > 0 && (
                  <p className="text-[11px] font-mono tabular-nums text-amber-700 mt-1 font-semibold">
                    Terbilang: {formatRupiah(formNominal)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Keterangan / Rincian Pengeluaran
                </label>
                <textarea
                  value={formKeterangan}
                  onChange={(e) => setFormKeterangan(e.target.value)}
                  placeholder="Misal: Biaya BBM Truk B 1234 CD..."
                  rows={2}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs bg-white"
                  required
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseAdd}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createBebanMutation.isPending}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  {createBebanMutation.isPending ? 'Menyimpan...' : 'Simpan Beban'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DETAIL BEBAN ================= */}
      {detailTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-base">Detail Pengeluaran Beban</h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setDetailTx(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block">No. Invoice:</span>
                <span className="font-mono font-bold text-rose-700 text-sm">{detailTx.invoice}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Tanggal:</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {new Date(detailTx.tanggal).toLocaleString('id-ID')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Nominal Beban:</span>
                <span className="font-mono tabular-nums font-black text-rose-700 text-base">
                  {formatRupiah(Number(detailTx.total))}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Keterangan:</span>
                <span className="font-semibold text-slate-700">{detailTx.keterangan || '-'}</span>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTx(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL EDIT BEBAN ================= */}
      {editTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-base">Edit Pengeluaran Beban</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5 truncate">{editTx.invoice}</p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => {
                  setEditError(null);
                  updateBebanMutation.reset();
                  setEditTx(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitEdit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {(editError || updateBebanMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal memperbarui pengeluaran beban"
                  error={editError || updateBebanMutation.error}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Tanggal Pengeluaran
                  </label>
                  <input
                    type="date"
                    value={editTanggal}
                    onChange={(e) => setEditTanggal(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-semibold bg-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Jenis Posisi Buku Besar
                  </label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as any)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold bg-white"
                  >
                    <option value="Debit">Debit (Pengeluaran Beban Normal)</option>
                    <option value="Kredit">Kredit (Kembalian Sisa Beban)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Kategori Akun Beban
                </label>
                <SearchableSelect
                  placeholder="Pilih Kategori Beban..."
                  searchPlaceholder="Cari nama akun beban..."
                  value={editKategoriId}
                  onChange={(val) => setEditKategoriId(val ? String(val) : '')}
                  options={(kategorisData || []).map((k: any) => ({
                    value: String(k.id),
                    label: `[${k.code || k.id}] ${k.name}`,
                  }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Kas / Rekening Bank Sumber
                </label>
                <select
                  value={editKasBankKategoriId}
                  onChange={(e) => setEditKasBankKategoriId(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold bg-white"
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

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Nominal Pengeluaran (Rp)
                </label>
                <CurrencyInput
                  required
                  value={editNominal}
                  onChange={setEditNominal}
                  placeholder="Contoh: Rp 1.000.000"
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-mono tabular-nums font-bold bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
                {editNominal > 0 && (
                  <p className="text-[11px] font-mono tabular-nums text-amber-700 mt-1 font-semibold">
                    Terbilang: {formatRupiah(editNominal)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Keterangan Pengeluaran
                </label>
                <textarea
                  value={editKeterangan}
                  onChange={(e) => setEditKeterangan(e.target.value)}
                  rows={2}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs bg-white"
                  required
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditError(null);
                    updateBebanMutation.reset();
                    setEditTx(null);
                  }}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateBebanMutation.isPending}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  {updateBebanMutation.isPending ? 'Menyimpan...' : 'Perbarui Beban & Jurnal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL HAPUS BEBAN ================= */}
      {deleteTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle aria-hidden="true" className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-slate-900 text-base">Batalkan Beban Ini?</h4>
            <p className="text-xs text-slate-500 mt-1">
              Invoice beban <strong className="font-mono text-slate-800">{deleteTx.invoice}</strong> akan diubah statusnya menjadi <strong>BATAL (Soft Delete)</strong>.
            </p>
            {deleteBebanMutation.isError && (
              <QueryErrorAlert
                title="Gagal membatalkan beban"
                error={deleteBebanMutation.error}
                className="mt-4 text-left"
              />
            )}
            <div className="flex justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => {
                  deleteBebanMutation.reset();
                  setDeleteTx(null);
                }}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100 cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => deleteBebanMutation.mutate(Number(deleteTx.id))}
                disabled={deleteBebanMutation.isPending}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                {deleteBebanMutation.isPending ? 'Membatalkan...' : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default BebanPage;
