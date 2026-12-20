import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { SearchableSelect, type SelectOption } from '../../components/SearchableSelect';
import { CurrencyInput } from '../../components/CurrencyInput';
import { ExportButtonGroup } from '../../components/ExportButtonGroup';
import { Pagination } from '../../components/Pagination';
import { exportToExcel, exportToPdf, formatDateIndo, formatRupiah } from '../../lib/export-utils';
import { getTodayDateString, getCurrentMonthRange } from '../../lib/date-utils';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import { useAuthStore, hasPermission } from '../../stores/auth.store';
import { canAccessTab } from '../../lib/tab-permissions';
import {
  Banknote,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  Building2,
  Wallet,
  RotateCcw,
  BookOpen,
  FileSpreadsheet,
  Plus,
  ArrowRightLeft,
  X,
  CheckCircle2,
  XCircle,
  Trash2,
} from 'lucide-react';

// 8 Akun Kas & Bank Resmi Bima Pratama
const KAS_BANK_OPTIONS = [
  { id: 64, name: 'Kas Tunai' },
  { id: 71, name: 'Kas Deby' },
  { id: 65, name: 'Bank BCA Binti Wasilah' },
  { id: 66, name: 'Bank BCA Masduki' },
  { id: 67, name: 'Bank BRI Binti Wasilah' },
  { id: 68, name: 'Bank BRI Masduki' },
  { id: 69, name: 'Bank BNI Binti Wasilah' },
  { id: 70, name: 'Bank BNI Bima Pratama' },
];

export const LaporanKasPage: React.FC = () => {
  const queryClient = useQueryClient();
  const todayStr = getTodayDateString();
  const currentMonthRange = getCurrentMonthRange();
  const currentYear = new Date().getFullYear();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'MASUK' | 'KELUAR'>('ALL');
  const [filterKasAccountId, setFilterKasAccountId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('SELESAI');
  const user = useAuthStore((s) => s.user);
  const canMutasi = canAccessTab(user, 'KAS_TAB_TUNAI') || canAccessTab(user, 'KAS_TAB_BANK');
  const canRekap = canAccessTab(user, 'KAS_TAB_SUMMARY');
  const canCatat = hasPermission(user, ['kas_transfer:create', 'kas_koreksi:create', 'kas:manage']);
  const canExport = hasPermission(user, ['kas:export', 'kas:read']);

  const [activeTab, setActiveTab] = useState<'MUTASI' | 'REKAP'>('MUTASI');

  // Auto-switch to allowed tab
  useEffect(() => {
    if (activeTab === 'MUTASI' && !canMutasi && canRekap) {
      setActiveTab('REKAP');
    } else if (activeTab === 'REKAP' && !canRekap && canMutasi) {
      setActiveTab('MUTASI');
    }
  }, [user, activeTab, canMutasi, canRekap]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalType, setModalType] = useState<'MASUK' | 'KELUAR' | 'TRANSFER'>('MASUK');
  const [modalKasId, setModalKasId] = useState<number>(64); // Default Kas Tunai
  const [modalLawanId, setModalLawanId] = useState<number>(19); // Default Penjualan Lain-Lain / Beban
  const [modalNominal, setModalNominal] = useState<number>(0);
  const [modalTanggal, setModalTanggal] = useState<string>(todayStr);
  const [modalKeterangan, setModalKeterangan] = useState<string>('');

  // 1. Query Laporan Kas & Mutasi from Backend
  const {
    data: kasResponse,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['laporanKas', startDate, endDate, search, filterKasAccountId, filterType, selectedStatus],
    queryFn: async () => {
      let url = `/reports/laporan-kas?limit=500`;
      if (startDate) url += `&startDate=${startDate}`;
      if (endDate) url += `&endDate=${endDate}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (filterKasAccountId) url += `&kasAccountId=${filterKasAccountId}`;
      if (filterType !== 'ALL') url += `&type=${filterType}`;
      if (selectedStatus) url += `&status=${selectedStatus}`;
      const res: any = await apiClient.get(url);
      return res.data;
    },
  });

  // 2. Fetch Master Categories for Modal
  const { data: kategorisData } = useQuery({
    queryKey: ['kategorisKasModal'],
    queryFn: async () => {
      const res: any = await apiClient.get('/master/kategoris?limit=250');
      const items = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.items)
        ? res.items
        : Array.isArray(res?.data?.items)
        ? res.data.items
        : [];
      return items;
    },
  });

  // Filter Kategori selain Kas dan Bank/Transfer untuk Kas Masuk & Kas Keluar
  const availableLawanKategoriList = useMemo(() => {
    if (!kategorisData || !Array.isArray(kategorisData)) return [];
    const kasBankIds = [64, 65, 66, 67, 68, 69, 70, 71];
    return kategorisData.filter((k: any) => {
      const kId = Number(k.id);
      if (kasBankIds.includes(kId)) return false;

      const kName = (k.name || '').toLowerCase().trim();
      const dtName = (k.detailKategori?.name || '').toLowerCase().trim();

      // Kecualikan jika akun/detail bertipe atau bernama kas, bank, atau transfer
      if (dtName === 'kas' || dtName.includes('bank') || dtName.includes('transfer')) return false;
      if (kName.startsWith('kas ') || kName === 'kas' || kName.startsWith('bank ') || kName.includes('transfer')) return false;

      return true;
    });
  }, [kategorisData]);

  // Options untuk SearchableSelect Kategori (dengan grouping rapi)
  const kategoriSelectOptions = useMemo<SelectOption[]>(() => {
    if (!availableLawanKategoriList || availableLawanKategoriList.length === 0) return [];

    if (modalType === 'MASUK') {
      const groupsOrder = [
        { type: 'Pendapatan', name: 'Pendapatan / Penjualan' },
        { type: 'Aset', name: 'Piutang & Aset Lainnya' },
        { type: 'Liabilitas', name: 'Liabilitas / Hutang' },
        { type: 'Ekuitas', name: 'Ekuitas / Modal' },
        { type: 'Pengeluaran', name: 'Pengeluaran / Beban' },
      ];

      const result: SelectOption[] = [];
      groupsOrder.forEach((g) => {
        const matches = availableLawanKategoriList.filter(
          (k: any) => k.detailKategori?.type === g.type,
        );
        matches.forEach((k: any) => {
          result.push({
            value: Number(k.id),
            label: k.name,
            sublabel: k.detailKategori?.name || k.detailKategori?.type,
            group: g.name,
          });
        });
      });

      const handledTypes = groupsOrder.map((g) => g.type);
      const others = availableLawanKategoriList.filter(
        (k: any) => !handledTypes.includes(k.detailKategori?.type),
      );
      others.forEach((k: any) => {
        result.push({
          value: Number(k.id),
          label: k.name,
          sublabel: k.detailKategori?.name || 'Lainnya',
          group: 'Lain-Lain',
        });
      });

      return result;
    } else {
      const groupsOrder = [
        { type: 'Pengeluaran', name: 'Pengeluaran / Beban Operasional' },
        { type: 'Liabilitas', name: 'Liabilitas / Pembayaran Hutang' },
        { type: 'Aset', name: 'Piutang & Aset Lainnya' },
        { type: 'Ekuitas', name: 'Ekuitas / Modal / Prive' },
        { type: 'Pendapatan', name: 'Pendapatan (Retur/Koreksi)' },
      ];

      const result: SelectOption[] = [];
      groupsOrder.forEach((g) => {
        const matches = availableLawanKategoriList.filter(
          (k: any) => k.detailKategori?.type === g.type,
        );
        matches.forEach((k: any) => {
          result.push({
            value: Number(k.id),
            label: k.name,
            sublabel: k.detailKategori?.name || k.detailKategori?.type,
            group: g.name,
          });
        });
      });

      const handledTypes = groupsOrder.map((g) => g.type);
      const others = availableLawanKategoriList.filter(
        (k: any) => !handledTypes.includes(k.detailKategori?.type),
      );
      others.forEach((k: any) => {
        result.push({
          value: Number(k.id),
          label: k.name,
          sublabel: k.detailKategori?.name || 'Lainnya',
          group: 'Lain-Lain',
        });
      });

      return result;
    }
  }, [availableLawanKategoriList, modalType]);

  const kasBankSelectOptions = useMemo<SelectOption[]>(() => {
    return KAS_BANK_OPTIONS.map((acc) => ({
      value: acc.id,
      label: acc.name,
    }));
  }, []);

  const transferTujuanOptions = useMemo<SelectOption[]>(() => {
    return KAS_BANK_OPTIONS.filter((acc) => acc.id !== modalKasId).map((acc) => ({
      value: acc.id,
      label: acc.name,
    }));
  }, [modalKasId]);

  // Validasi agar modalLawanId bukan akun kas/bank saat mode Kas Masuk atau Kas Keluar
  useEffect(() => {
    if (modalType !== 'TRANSFER') {
      const kasBankIds = [64, 65, 66, 67, 68, 69, 70, 71];
      if (kasBankIds.includes(Number(modalLawanId))) {
        setModalLawanId(modalType === 'MASUK' ? 19 : 25);
      }
    }
  }, [modalType, modalLawanId]);

  // Mutation: Catat Mutasi Kas Langsung
  const createKasMutasiMutation = useMutation({
    mutationFn: async (payload: any) => apiClient.post('/transaksi/kas-mutasi', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['laporanKas'] });
      setModalError(null);
      setIsModalOpen(false);
      setModalNominal(0);
      setModalKeterangan('');
    },
  });

  // Mutation: Hapus / Batalkan Mutasi Kas Manual
  const deleteKasMutasiMutation = useMutation({
    mutationFn: async (jurnalId: number) => apiClient.delete(`/transaksi/kas-mutasi/${jurnalId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['laporanKas'] });
    },
  });

  const handleDeleteMutasi = (jurnalId: number, noJurnal: string) => {
    if (window.confirm(`Yakin ingin membatalkan/menghapus mutasi kas dengan No. Jurnal ${noJurnal}? Tindakan ini akan mengembalikan saldo kas ke posisi sebelumnya.`)) {
      deleteKasMutasiMutation.reset();
      deleteKasMutasiMutation.mutate(jurnalId);
    }
  };

  const rekapAkun = kasResponse?.rekapAkun || [];
  const mutasiRinci = kasResponse?.mutasiRinci || [];
  const totalSaldoAwal = kasResponse?.totalSaldoAwal || 0;
  const totalPemasukan = kasResponse?.totalPemasukan || 0;
  const totalPengeluaran = kasResponse?.totalPengeluaran || 0;
  const totalSaldoAkhir = kasResponse?.totalSaldoAkhir || 0;
  const netCashFlow = totalPemasukan - totalPengeluaran;

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [startDate, endDate, search, filterKasAccountId, filterType, selectedStatus]);

  // Paginated mutasi list
  const paginatedMutasi = useMemo(() => {
    return mutasiRinci.slice((page - 1) * limit, page * limit);
  }, [mutasiRinci, page, limit]);

  // Date Presets
  const setPresetToday = () => {
    setStartDate(todayStr);
    setEndDate(todayStr);
  };

  const setPresetMonth = () => {
    setStartDate(currentMonthRange.startDate);
    setEndDate(currentMonthRange.endDate);
  };

  const setPresetYear = () => {
    setStartDate(`${currentYear}-01-01`);
    setEndDate(`${currentYear}-12-31`);
  };

  const setPresetAll = () => {
    setStartDate('');
    setEndDate('');
  };

  const handleClear = () => {
    setPresetAll();
    setSearch('');
    setFilterType('ALL');
    setFilterKasAccountId('');
    setSelectedStatus('SELESAI');
  };

  const handleSubmitModal = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    createKasMutasiMutation.reset();
    if (modalNominal <= 0) {
      setModalError('Nominal mutasi kas harus lebih dari 0.');
      return;
    }
    if (modalType === 'TRANSFER' && modalKasId === modalLawanId) {
      setModalError('Akun kas asal dan tujuan transfer tidak boleh sama.');
      return;
    }

    createKasMutasiMutation.mutate({
      type: modalType,
      kasAccountId: Number(modalKasId),
      lawanAccountId: Number(modalLawanId),
      nominal: Number(modalNominal),
      keterangan: modalKeterangan,
      tanggal: modalTanggal,
    });
  };

  // Export to Excel & PDF
  const handleExportExcel = () => {
    if (activeTab === 'REKAP') {
      const rows = rekapAkun.map((r: any) => ({
        nama: r.nama,
        saldoAwal: Number(r.saldoAwal) || 0,
        pemasukan: Number(r.pemasukan) || 0,
        pengeluaran: Number(r.pengeluaran) || 0,
        saldoAkhir: Number(r.saldoAkhir) || 0,
      }));

      exportToExcel({
        filename: `Rekap_Saldo_Kas_Bank_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
        sheetName: 'Rekap Kas Bank',
        title: `REKAPITULASI SALDO KAS & BANK (${startDate || 'Awal'} s/d ${endDate || 'Kini'})`,
        columns: [
          { header: 'No', key: '_index', width: 6 },
          { header: 'Akun Kas & Bank', key: 'nama', width: 30 },
          { header: 'Saldo Awal (Rp)', key: 'saldoAwal', width: 20 },
          { header: 'Pemasukan / Masuk (Rp)', key: 'pemasukan', width: 22 },
          { header: 'Pengeluaran / Keluar (Rp)', key: 'pengeluaran', width: 22 },
          { header: 'Saldo Akhir (Rp)', key: 'saldoAkhir', width: 22 },
        ],
        data: rows,
      });
    } else {
      const rows = mutasiRinci.map((m: any) => {
        const debit = Number(m.debit) || 0;
        const kredit = Number(m.kredit) || 0;
        const tipe = debit > 0 ? 'KAS MASUK' : 'KAS KELUAR';
        return {
          tanggal: formatDateIndo(m.tanggal),
          ref: m.nomor_jurnal || m.invoice || '-',
          akun: m.nama_akun || '-',
          tipe,
          keterangan: m.keterangan || '-',
          mitra: m.client_name || '-',
          debit,
          kredit,
        };
      });

      exportToExcel({
        filename: `Mutasi_Kas_Masuk_Keluar_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
        sheetName: 'Mutasi Kas',
        title: `MUTASI ARUS KAS MASUK & KELUAR (${startDate || 'Awal'} s/d ${endDate || 'Kini'})`,
        columns: [
          { header: 'No', key: '_index', width: 6 },
          { header: 'Tanggal', key: 'tanggal', width: 14 },
          { header: 'No. Jurnal / Ref', key: 'ref', width: 20 },
          { header: 'Akun Kas', key: 'akun', width: 22 },
          { header: 'Tipe Mutasi', key: 'tipe', width: 14 },
          { header: 'Keterangan', key: 'keterangan', width: 35 },
          { header: 'Mitra', key: 'mitra', width: 22 },
          { header: 'Kas Masuk (Rp)', key: 'debit', width: 18 },
          { header: 'Kas Keluar (Rp)', key: 'kredit', width: 18 },
        ],
        data: rows,
      });
    }
  };

  const handleExportPdf = () => {
    if (activeTab === 'REKAP') {
      const rows = rekapAkun.map((r: any) => ({
        nama: r.nama,
        saldoAwal: formatRupiah(r.saldoAwal),
        pemasukan: formatRupiah(r.pemasukan),
        pengeluaran: formatRupiah(r.pengeluaran),
        saldoAkhir: formatRupiah(r.saldoAkhir),
      }));

      exportToPdf({
        filename: `Rekap_Saldo_Kas_Bank_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
        title: 'REKAPITULASI SALDO KAS & BANK',
        period: `${startDate || 'Awal'} s/d ${endDate || 'Kini'}`,
        columns: [
          { header: 'No', key: '_index', width: 8, align: 'center' },
          { header: 'Akun Kas & Bank', key: 'nama', width: 55 },
          { header: 'Saldo Awal', key: 'saldoAwal', width: 32, align: 'right' },
          { header: 'Pemasukan (Debit)', key: 'pemasukan', width: 32, align: 'right' },
          { header: 'Pengeluaran (Kredit)', key: 'pengeluaran', width: 32, align: 'right' },
          { header: 'Saldo Akhir', key: 'saldoAkhir', width: 32, align: 'right' },
        ],
        data: rows,
        footers: [
          ['', 'TOTAL KESELURUHAN', formatRupiah(totalSaldoAwal), formatRupiah(totalPemasukan), formatRupiah(totalPengeluaran), formatRupiah(totalSaldoAkhir)],
        ],
      });
    } else {
      const rows = mutasiRinci.map((m: any) => {
        const debit = Number(m.debit) || 0;
        const kredit = Number(m.kredit) || 0;
        const tipe = debit > 0 ? 'MASUK' : 'KELUAR';
        return {
          tanggal: formatDateIndo(m.tanggal),
          ref: m.nomor_jurnal || m.invoice || '-',
          akun: m.nama_akun || '-',
          tipe,
          keterangan: m.keterangan || '-',
          mitra: m.client_name || '-',
          debit: debit ? formatRupiah(debit) : '-',
          kredit: kredit ? formatRupiah(kredit) : '-',
        };
      });

      exportToPdf({
        filename: `Mutasi_Kas_Masuk_Keluar_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
        title: 'LAPORAN MUTASI ARUS KAS & BANK',
        period: `${startDate || 'Awal'} s/d ${endDate || 'Kini'}`,
        orientation: 'landscape',
        columns: [
          { header: 'No', key: '_index', width: 8, align: 'center' },
          { header: 'Tanggal', key: 'tanggal', width: 22 },
          { header: 'Ref / Jurnal', key: 'ref', width: 30 },
          { header: 'Akun Kas', key: 'akun', width: 35 },
          { header: 'Tipe', key: 'tipe', width: 18, align: 'center' },
          { header: 'Keterangan', key: 'keterangan', width: 60 },
          { header: 'Mitra', key: 'mitra', width: 35 },
          { header: 'Masuk (Debit)', key: 'debit', width: 30, align: 'right' },
          { header: 'Keluar (Kredit)', key: 'kredit', width: 30, align: 'right' },
        ],
        data: rows,
        footers: [
          ['', '', '', '', '', 'TOTAL', '', formatRupiah(totalPemasukan), formatRupiah(totalPengeluaran)],
        ],
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2.5">
            <Banknote aria-hidden="true" className="w-7 h-7 text-emerald-600 shrink-0" />
            <span>Menu Kas & Bank: Monitoring Kas Masuk & Keluar</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Pantau arus penerimaan kas masuk, pengeluaran kas keluar, mutasi antar bank, dan saldo terkini 8 akun kas resmi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canCatat && (
            <button
              type="button"
              onClick={() => {
                setModalError(null);
                createKasMutasiMutation.reset();
                setModalType('MASUK');
                setModalKasId(64);
                setModalLawanId(19);
                setIsModalOpen(true);
              }}
              className="flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              <Plus aria-hidden="true" className="w-4 h-4" />
              <span>Catat Mutasi Kas</span>
            </button>
          )}

          {canExport && (
            <ExportButtonGroup
              onExportExcel={handleExportExcel}
              onExportPdf={handleExportPdf}
              disabled={isLoading || (activeTab === 'REKAP' ? rekapAkun.length === 0 : mutasiRinci.length === 0)}
            />
          )}
        </div>
      </div>

      {isError && <QueryErrorAlert error={error} onRetry={refetch} />}
      {deleteKasMutasiMutation.isError && (
        <QueryErrorAlert
          title="Gagal membatalkan mutasi kas"
          error={deleteKasMutasiMutation.error}
        />
      )}

      {/* KPI Cards (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Saldo Kas & Bank</span>
            <Building2 aria-hidden="true" className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(totalSaldoAkhir)}
          </p>
          <span className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Saldo Efektif 8 Akun
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Kas Masuk (Debit)</span>
            <ArrowDownLeft aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(totalPemasukan)}
          </p>
          <span className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
            <TrendingUp aria-hidden="true" className="w-3.5 h-3.5 shrink-0" /> Arus Penerimaan Kas Periode Ini
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Kas Keluar (Kredit)</span>
            <ArrowUpRight aria-hidden="true" className="w-4 h-4 text-rose-500 shrink-0" />
          </div>
          <p className="text-2xl font-extrabold text-rose-600 font-mono tabular-nums mt-2">
            {isLoading ? '...' : isError ? '-' : formatRupiah(totalPengeluaran)}
          </p>
          <span className="text-xs text-rose-500 font-medium mt-1 flex items-center gap-1">
            <TrendingDown aria-hidden="true" className="w-3.5 h-3.5 shrink-0" /> Arus Pengeluaran Kas Periode Ini
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Arus Kas Bersih (Net)</span>
            <Wallet aria-hidden="true" className="w-4 h-4 text-blue-500 shrink-0" />
          </div>
          <p
            className={`text-2xl font-extrabold font-mono tabular-nums mt-2 ${
              netCashFlow >= 0 ? 'text-blue-900' : 'text-rose-700'
            }`}
          >
            {isLoading ? '...' : isError ? '-' : formatRupiah(netCashFlow)}
          </p>
          <span
            className={`text-xs font-semibold mt-1 inline-block ${
              netCashFlow >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {isError ? '-' : netCashFlow >= 0 ? 'Surplus Kas Positif' : 'Defisit Pengeluaran'}
          </span>
        </div>
      </div>

      {/* Filter Bar & Controls */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        {/* Baris 1: Search, Akun Kas, Status, & Tipe Pills */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Search Box */}
          <div className="relative w-full">
            <Search aria-hidden="true" className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              aria-label="Cari keterangan, jurnal, invoice, atau mitra"
              placeholder="Cari keterangan, jurnal, invoice, mitra..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[40px]"
            />
          </div>

          {/* Dropdown Akun Kas */}
          <select
            aria-label="Filter akun kas atau bank"
            value={filterKasAccountId}
            onChange={(e) => setFilterKasAccountId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[40px]"
          >
            <option value="">Semua Akun Kas & Bank</option>
            {KAS_BANK_OPTIONS.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>

          {/* Status Filter (Aktif vs Dihapus) */}
          <select
            aria-label="Filter status transaksi"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[40px]"
          >
            <option value="SELESAI">Aktif (Tidak Dihapus)</option>
            <option value="BATAL">Hanya yang Dihapus / Batal</option>
            <option value="ALL">Semua Status (Aktif & Dihapus)</option>
          </select>

          {/* Tipe Filter Pills */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl space-x-1 overflow-x-auto scrollbar-none shrink-0 w-full min-h-[40px]">
            <button
              type="button"
              onClick={() => setFilterType('ALL')}
              className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                filterType === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setFilterType('MASUK')}
              className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors flex items-center justify-center space-x-1 cursor-pointer ${
                filterType === 'MASUK'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-emerald-700'
              }`}
            >
              <ArrowDownLeft aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterType('KELUAR')}
              className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors flex items-center justify-center space-x-1 cursor-pointer ${
                filterType === 'KELUAR'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-rose-700'
              }`}
            >
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Baris 2: Quick Dates & Custom Date Range */}
        <div className="pt-2 border-t border-slate-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          {/* Quick Dates Scrollable */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none text-[11px] font-semibold bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={setPresetToday}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === todayStr && endDate === todayStr
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={setPresetMonth}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === currentMonthRange.startDate && endDate === currentMonthRange.endDate
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={setPresetYear}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === `${currentYear}-01-01` && endDate === `${currentYear}-12-31`
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tahun Ini
            </button>
            <button
              type="button"
              onClick={setPresetAll}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                !startDate && !endDate
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua
            </button>
          </div>

          {/* Date Range Inputs */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center">
              <div className="relative">
                <input
                  type="date"
                  aria-label="Dari tanggal"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full sm:w-auto px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[38px]"
                />
              </div>
              <span className="hidden sm:inline text-slate-400 text-xs font-bold">s/d</span>
              <div className="relative">
                <input
                  type="date"
                  aria-label="Sampai tanggal"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full sm:w-auto px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[38px]"
                />
              </div>
            </div>

            {(search || filterKasAccountId || filterType !== 'ALL' || selectedStatus !== 'SELESAI' || startDate || endDate) && (
              <button
                type="button"
                onClick={handleClear}
                className="flex items-center space-x-1 text-slate-500 hover:text-emerald-600 font-semibold py-1.5 px-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs shrink-0 transition-colors cursor-pointer"
                title="Reset semua filter"
              >
                <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-1 overflow-x-auto">
        {canMutasi && (
          <button
            type="button"
            onClick={() => setActiveTab('MUTASI')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'MUTASI'
                ? 'border-emerald-600 text-emerald-700 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">Detail Mutasi Kas Masuk & Keluar ({mutasiRinci.length})</span>
          </button>
        )}

        {canRekap && (
          <button
            type="button"
            onClick={() => setActiveTab('REKAP')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'REKAP'
                ? 'border-emerald-600 text-emerald-700 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileSpreadsheet aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">Rekapitulasi 8 Akun Kas & Bank ({rekapAkun.length})</span>
          </button>
        )}
      </div>

      {/* =========================================================================
          TAB 1: DETAIL MUTASI KAS MASUK & KELUAR (BUKU KAS HARIAN)
      ========================================================================= */}
      {activeTab === 'MUTASI' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Tanggal</th>
                  <th className="py-3.5 px-4">No. Jurnal / Ref</th>
                  <th className="py-3.5 px-4">Akun Kas / Bank</th>
                  <th className="py-3.5 px-4 text-center">Tipe Mutasi</th>
                  <th className="py-3.5 px-4">Keterangan Transaksi</th>
                  <th className="py-3.5 px-4">Mitra Terkait</th>
                  <th className="py-3.5 px-4 text-right">Kas Masuk (Debit)</th>
                  <th className="py-3.5 px-4 text-right">Kas Keluar (Kredit)</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400">
                      Memuat rincian mutasi kas...
                    </td>
                  </tr>
                ) : isError ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-rose-700 font-medium">
                      Rincian mutasi kas gagal dimuat. Gunakan tombol Muat Ulang di atas.
                    </td>
                  </tr>
                ) : mutasiRinci.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400">
                      Tidak ada data mutasi kas yang cocok dengan filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  paginatedMutasi.map((m: any, idx: number) => {
                    const debit = Number(m.debit) || 0;
                    const kredit = Number(m.kredit) || 0;
                    const isMasuk = debit > 0;
                    const isBatal = m.transaksi_status === 'BATAL';

                    return (
                      <tr
                        key={m.jurnal_id ? `${m.jurnal_id}-${idx}` : idx}
                        className={`transition-colors ${
                          isBatal
                            ? 'bg-rose-50/40 text-slate-400 line-through hover:bg-rose-50/60'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3 px-4 text-center text-slate-400 font-mono tabular-nums">
                          {(page - 1) * limit + idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap tabular-nums">
                          {m.tanggal ? m.tanggal.slice(0, 10) : '-'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                            {m.nomor_jurnal || m.invoice || '-'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                          <div className="flex items-center space-x-1.5">
                            <span
                              aria-hidden="true"
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                m.coa_id === 64 ? 'bg-emerald-500' : 'bg-blue-500'
                              }`}
                            ></span>
                            <span>{m.nama_akun}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isMasuk
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {isMasuk ? 'KAS MASUK' : 'KAS KELUAR'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs truncate" title={m.keterangan}>
                          {m.keterangan || '-'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                          {m.client_name || '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-600 whitespace-nowrap">
                          {isMasuk ? formatRupiah(debit) : '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-red-600 whitespace-nowrap">
                          {!isMasuk ? formatRupiah(kredit) : '-'}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {isBatal ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                              <XCircle aria-hidden="true" className="w-3 h-3 text-rose-600" />
                              <span>Dihapus</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              <CheckCircle2 aria-hidden="true" className="w-3 h-3 text-emerald-600" />
                              <span>Aktif</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {!m.invoice && canCatat ? (
                            <button
                              type="button"
                              aria-label={`Batalkan mutasi kas ${m.nomor_jurnal || ''}`}
                              onClick={() => handleDeleteMutasi(m.jurnal_id, m.nomor_jurnal || '')}
                              disabled={deleteKasMutasiMutation.isPending}
                              title="Batalkan / Hapus Mutasi Kas Manual Ini"
                              className="inline-flex items-center justify-center p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors border border-transparent hover:border-rose-200 cursor-pointer"
                            >
                              <Trash2 aria-hidden="true" className="w-4 h-4" />
                            </button>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-xs">
                <tr>
                  <td colSpan={7} className="py-3.5 px-4 text-right uppercase tracking-wider text-slate-700">
                    TOTAL PERIODE INI:
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 text-sm whitespace-nowrap">
                    {isError ? '-' : formatRupiah(totalPemasukan)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-red-700 text-sm whitespace-nowrap">
                    {isError ? '-' : formatRupiah(totalPengeluaran)}
                  </td>
                  <td className="py-3.5 px-4"></td>
                  <td className="py-3.5 px-4"></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Pagination Bar */}
          <Pagination
            page={page}
            limit={limit}
            total={mutasiRinci.length}
            onPageChange={(p) => setPage(p)}
            onLimitChange={(l) => {
              setLimit(l);
              setPage(1);
            }}
            entityName="mutasi kas"
          />
        </div>
      )}

      {/* =========================================================================
          TAB 2: REKAPITULASI 8 AKUN KAS & BANK
      ========================================================================= */}
      {activeTab === 'REKAP' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Kategori Kas / Akun Bank</th>
                  <th className="py-3.5 px-4 text-right">Saldo Awal (Rp)</th>
                  <th className="py-3.5 px-4 text-right">Pemasukan (Rp)</th>
                  <th className="py-3.5 px-4 text-right">Pengeluaran (Rp)</th>
                  <th className="py-3.5 px-4 text-right">Saldo Akhir (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Memuat data laporan kas...
                    </td>
                  </tr>
                ) : isError ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-rose-700 font-medium">
                      Rekapitulasi akun kas gagal dimuat. Gunakan tombol Muat Ulang di atas.
                    </td>
                  </tr>
                ) : rekapAkun.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Tidak ada akun kas & bank yang ditemukan.
                    </td>
                  </tr>
                ) : (
                  rekapAkun.map((row: any, idx: number) => (
                    <tr key={row.id || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 text-center text-slate-400 font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <span
                            aria-hidden="true"
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              row.id === 64 ? 'bg-emerald-500' : 'bg-blue-500'
                            }`}
                          ></span>
                          <span>{row.nama}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-blue-700 whitespace-nowrap">
                        {formatRupiah(row.saldoAwal)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-600 whitespace-nowrap">
                        {formatRupiah(row.pemasukan)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-red-600 whitespace-nowrap">
                        {formatRupiah(row.pengeluaran)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-purple-700 whitespace-nowrap">
                        {formatRupiah(row.saldoAkhir)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-xs">
                <tr>
                  <td colSpan={2} className="py-4 px-4 text-slate-800 uppercase tracking-wider text-right">
                    TOTAL KESELURUHAN:
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-blue-800 text-sm whitespace-nowrap">
                    {isError ? '-' : formatRupiah(totalSaldoAwal)}
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-emerald-800 text-sm whitespace-nowrap">
                    {isError ? '-' : formatRupiah(totalPemasukan)}
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-red-800 text-sm whitespace-nowrap">
                    {isError ? '-' : formatRupiah(totalPengeluaran)}
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-purple-800 text-sm whitespace-nowrap">
                    {isError ? '-' : formatRupiah(totalSaldoAkhir)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: CATAT MUTASI KAS (MASUK / KELUAR / TRANSFER)
      ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 min-w-0">
                <Banknote aria-hidden="true" className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Pencatatan Mutasi Kas & Bank</span>
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => {
                  setModalError(null);
                  createKasMutasiMutation.reset();
                  setIsModalOpen(false);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            {/* Type Switcher Pills */}
            <div className="flex p-1 bg-slate-100 rounded-xl space-x-1 mt-4">
              <button
                type="button"
                onClick={() => {
                  setModalType('MASUK');
                  setModalLawanId(19);
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center space-x-1 cursor-pointer ${
                  modalType === 'MASUK'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowDownLeft aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Kas Masuk</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalType('KELUAR');
                  setModalLawanId(25);
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center space-x-1 cursor-pointer ${
                  modalType === 'KELUAR'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Kas Keluar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalType('TRANSFER');
                  setModalKasId(64); // Asal: Kas Tunai
                  setModalLawanId(65); // Tujuan: Bank BCA
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center space-x-1 cursor-pointer ${
                  modalType === 'TRANSFER'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowRightLeft aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Pindah Dana</span>
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="mt-4 space-y-3.5">
              {(modalError || createKasMutasiMutation.isError) && (
                <QueryErrorAlert
                  title="Gagal mencatat mutasi kas"
                  error={modalError || createKasMutasiMutation.error}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <SearchableSelect
                    label={modalType === 'TRANSFER' ? 'Kas/Bank Asal' : 'Akun Kas/Bank'}
                    options={kasBankSelectOptions}
                    value={modalKasId}
                    onChange={(val) => setModalKasId(Number(val))}
                    placeholder="Pilih Akun Kas/Bank"
                    threshold={10}
                  />
                </div>

                <div>
                  {modalType === 'TRANSFER' ? (
                    <SearchableSelect
                      label="Kas/Bank Tujuan"
                      options={transferTujuanOptions}
                      value={modalLawanId}
                      onChange={(val) => setModalLawanId(Number(val))}
                      placeholder="Pilih Kas/Bank Tujuan"
                      threshold={10}
                    />
                  ) : (
                    <SearchableSelect
                      label={
                        modalType === 'MASUK'
                          ? 'Kategori Sumber Penerimaan'
                          : 'Kategori Tujuan Pengeluaran'
                      }
                      options={kategoriSelectOptions}
                      value={modalLawanId}
                      onChange={(val) => setModalLawanId(Number(val))}
                      placeholder="Pilih Kategori..."
                      searchPlaceholder="Ketik nama kategori (cth: Gaji, Pakan, Kantor...)"
                      threshold={10}
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nominal Transaksi (Rp) <span className="text-rose-500">*</span>
                </label>
                <CurrencyInput
                  required
                  value={modalNominal}
                  onChange={setModalNominal}
                  placeholder="Contoh: Rp 1.000.000"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono tabular-nums font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                {modalNominal > 0 && (
                  <span className="text-[11px] text-slate-500 mt-0.5 block font-mono tabular-nums">
                    Terbilang: {formatRupiah(modalNominal)}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tanggal Transaksi
                </label>
                <input
                  type="date"
                  required
                  value={modalTanggal}
                  onChange={(e) => setModalTanggal(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Keterangan / Uraian
                </label>
                <textarea
                  rows={2}
                  required
                  value={modalKeterangan}
                  onChange={(e) => setModalKeterangan(e.target.value)}
                  placeholder="Keterangan peruntukan uang masuk/keluar..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    createKasMutasiMutation.reset();
                    setIsModalOpen(false);
                  }}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createKasMutasiMutation.isPending}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  {createKasMutasiMutation.isPending ? 'Menyimpan...' : 'Simpan Mutasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
