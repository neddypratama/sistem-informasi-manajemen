import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { ExportButtonGroup } from '../../components/ExportButtonGroup';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import { exportToExcel, exportToPdf, formatDateIndo, formatRupiah } from '../../lib/export-utils';
import { Pagination } from '../../components/Pagination';
import { getTodayDateString, getCurrentMonthRange, getLastMonthRange } from '../../lib/date-utils';
import {
  BookOpen,
  Search,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Receipt,
  Layers,
  Eye,
  X,
} from 'lucide-react';

const resolveExportErrorMessage = (err: unknown, fallback: string): string => {
  if (typeof err === 'string' && err.trim()) return err;
  if (err && typeof err === 'object') {
    const errObj = err as { response?: { data?: { message?: string | string[] } }; message?: string | string[] };
    const msg = errObj.response?.data?.message ?? errObj.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
};

export const JurnalUmumPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [modalJurnal, setModalJurnal] = useState<any | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const { data: responseData, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['jurnalUmum', page, limit, search, startDate, endDate],
    queryFn: async () => {
      let url = `/reports/jurnal-umum?limit=${limit}&page=${page}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (startDate) url += `&startDate=${startDate}`;
      if (endDate) url += `&endDate=${endDate}`;
      const res: any = await apiClient.get(url);
      return res;
    },
  });

  const today = getTodayDateString();
  const currentMonth = getCurrentMonthRange();
  const lastMonth = getLastMonthRange();

  const jurnals = Array.isArray(responseData?.data?.items)
    ? responseData.data.items
    : Array.isArray(responseData?.items)
    ? responseData.items
    : Array.isArray(responseData?.data)
    ? responseData.data
    : Array.isArray(responseData)
    ? responseData
    : [];
  const meta = responseData?.data?.meta || responseData?.meta || { total: 0, page: 1, limit: 25, totalPages: 1 };

  const toggleExpand = (id: number) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const fetchAllForExport = async () => {
    setIsExporting(true);
    try {
      let url = `/reports/jurnal-umum?limit=2000&page=1`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (startDate) url += `&startDate=${startDate}`;
      if (endDate) url += `&endDate=${endDate}`;
      const res: any = await apiClient.get(url);
      const items = res?.data?.items ?? res?.items ?? res?.data ?? res;
      if (!Array.isArray(items)) {
        throw new Error('Respons server untuk ekspor jurnal umum tidak valid.');
      }
      return items;
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportExcel = async () => {
    setExportError(null);
    try {
      const dataToExport = await fetchAllForExport();
      if (dataToExport.length === 0) {
        setExportError('Tidak ada data jurnal untuk diekspor pada filter saat ini.');
        return;
      }

      const rows: any[] = [];
      dataToExport.forEach((j: any) => {
        if (j.details && j.details.length > 0) {
          j.details.forEach((d: any) => {
            rows.push({
              nomorJurnal: j.nomorJurnal,
              tanggal: formatDateIndo(j.tanggal),
              invoice: j.invoice || '-',
              keterangan: j.keterangan || '-',
              coaCode: d.coaCode || '-',
              coaName: d.coaName || '-',
              debit: Number(d.debit) || 0,
              kredit: Number(d.kredit) || 0,
            });
          });
        } else {
          rows.push({
            nomorJurnal: j.nomorJurnal,
            tanggal: formatDateIndo(j.tanggal),
            invoice: j.invoice || '-',
            keterangan: j.keterangan || '-',
            coaCode: '-',
            coaName: '-',
            debit: Number(j.totalDebit) || 0,
            kredit: Number(j.totalKredit) || 0,
          });
        }
      });

      exportToExcel({
        filename: `Jurnal_Umum_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
        sheetName: 'Jurnal Umum',
        title: `LAPORAN JURNAL UMUM & BUKU BESAR (${startDate || 'Awal'} s/d ${endDate || 'Kini'})`,
        columns: [
          { header: 'No', key: '_index', width: 6 },
          { header: 'No Jurnal', key: 'nomorJurnal', width: 18 },
          { header: 'Tanggal', key: 'tanggal', width: 14 },
          { header: 'Ref Invoice', key: 'invoice', width: 16 },
          { header: 'Keterangan', key: 'keterangan', width: 35 },
          { header: 'Kode Akun', key: 'coaCode', width: 14 },
          { header: 'Nama Akun', key: 'coaName', width: 30 },
          { header: 'Debit (Rp)', key: 'debit', width: 18 },
          { header: 'Kredit (Rp)', key: 'kredit', width: 18 },
        ],
        data: rows,
      });
    } catch (err) {
      setExportError(resolveExportErrorMessage(err, 'Gagal mengekspor data jurnal umum ke Excel.'));
    }
  };

  const handleExportPdf = async () => {
    setExportError(null);
    try {
      const dataToExport = await fetchAllForExport();
      if (dataToExport.length === 0) {
        setExportError('Tidak ada data jurnal untuk diekspor pada filter saat ini.');
        return;
      }

      const rows: any[] = [];
      let grandDebit = 0;
      let grandKredit = 0;

      dataToExport.forEach((j: any) => {
        grandDebit += Number(j.totalDebit) || 0;
        grandKredit += Number(j.totalKredit) || 0;
        if (j.details && j.details.length > 0) {
          j.details.forEach((d: any) => {
            rows.push({
              nomorJurnal: j.nomorJurnal,
              tanggal: formatDateIndo(j.tanggal),
              invoice: j.invoice || '-',
              keterangan: j.keterangan || '-',
              akun: `${d.coaCode || ''} - ${d.coaName || ''}`.trim(),
              debit: Number(d.debit) ? formatRupiah(d.debit) : '-',
              kredit: Number(d.kredit) ? formatRupiah(d.kredit) : '-',
            });
          });
        }
      });

      exportToPdf({
        filename: `Jurnal_Umum_${startDate || 'Semua'}_sd_${endDate || 'Kini'}`,
        title: 'LAPORAN JURNAL UMUM (DOUBLE-ENTRY)',
        period: startDate && endDate ? `${startDate} s/d ${endDate}` : 'Semua Periode',
        orientation: 'landscape',
        columns: [
          { header: 'No', key: '_index', width: 8, align: 'center' },
          { header: 'No Jurnal', key: 'nomorJurnal', width: 28 },
          { header: 'Tanggal', key: 'tanggal', width: 22 },
          { header: 'Ref', key: 'invoice', width: 25 },
          { header: 'Keterangan', key: 'keterangan', width: 55 },
          { header: 'Akun Perkiraan', key: 'akun', width: 60 },
          { header: 'Debit', key: 'debit', width: 30, align: 'right' },
          { header: 'Kredit', key: 'kredit', width: 30, align: 'right' },
        ],
        data: rows,
        footers: [
          ['', '', '', '', 'TOTAL', '', formatRupiah(grandDebit), formatRupiah(grandKredit)],
        ],
      });
    } catch (err) {
      setExportError(resolveExportErrorMessage(err, 'Gagal mengekspor data jurnal umum ke PDF.'));
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center space-x-2">
            <BookOpen aria-hidden="true" className="w-7 h-7 text-emerald-600 shrink-0" />
            <span>Jurnal Umum & Buku Besar Transaksi</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Daftar lengkap pembukuan double-entry (Debit & Kredit) seluruh transaksi operasional dan kas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <ExportButtonGroup
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            disabled={isLoading || isError}
            isExporting={isExporting}
          />
          <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="text-right">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Total Jurnal Tercatat</span>
              <p className="text-base font-extrabold text-slate-800 font-mono tabular-nums">
                {isLoading ? '...' : isError ? '-' : `${Number(meta.total ?? 0).toLocaleString('id-ID')} Entri`}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <FileSpreadsheet aria-hidden="true" className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle aria-hidden="true" className="w-4 h-4 text-rose-600 shrink-0" />
            <p className="text-xs font-medium text-rose-800 break-words">{exportError}</p>
          </div>
          <button
            type="button"
            onClick={() => setExportError(null)}
            aria-label="Tutup pesan error ekspor"
            className="p-1 rounded-lg text-rose-500 hover:text-rose-800 hover:bg-rose-100 cursor-pointer shrink-0"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm min-w-0">
        <div className="relative flex-1 w-full md:max-w-md min-w-0">
          <Search aria-hidden="true" className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            aria-label="Cari nomor jurnal, nomor invoice, atau keterangan"
            placeholder="Cari nomor jurnal (JUR-...), nomor invoice, atau keterangan..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus:bg-white min-h-[40px]"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs w-full md:w-auto min-w-0">
          {/* Quick Date Presets Scrollable */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-[11px] font-semibold bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => {
                setStartDate(today);
                setEndDate(today);
                setPage(1);
              }}
              className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === today && endDate === today
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate(currentMonth.startDate);
                setEndDate(currentMonth.endDate);
                setPage(1);
              }}
              className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === currentMonth.startDate && endDate === currentMonth.endDate
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate(lastMonth.startDate);
                setEndDate(lastMonth.endDate);
                setPage(1);
              }}
              className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                startDate === lastMonth.startDate && endDate === lastMonth.endDate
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
              className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                !startDate && !endDate
                  ? 'bg-white text-emerald-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center">
            <input
              type="date"
              aria-label="Tanggal Mulai"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 min-h-[38px]"
            />
            <span className="hidden sm:inline text-slate-400 text-xs font-bold">s/d</span>
            <input
              type="date"
              aria-label="Tanggal Akhir"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 font-semibold text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 min-h-[38px]"
            />
          </div>
        </div>
      </div>

      {isError ? (
        <QueryErrorAlert
          title="Gagal memuat data Jurnal Umum"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : (
        /* Jurnal Table */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="p-4 w-12 text-center">No</th>
                  <th className="p-4">Nomor Jurnal & Tanggal</th>
                  <th className="p-4">Ref Transaksi</th>
                  <th className="p-4">Keterangan</th>
                  <th className="p-4 text-right">Total Debit</th>
                  <th className="p-4 text-right">Total Kredit</th>
                  <th className="p-4 text-center w-28">Status</th>
                  <th className="p-4 text-center w-24">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-slate-400">
                      Memuat daftar jurnal umum...
                    </td>
                  </tr>
                ) : jurnals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada data jurnal untuk filter yang dipilih.</p>
                      {(startDate || endDate) && (
                        <div className="mt-3 flex flex-col sm:flex-row items-center justify-center gap-2">
                          <span className="text-xs text-slate-400">Ubah rentang tanggal atau pilih opsi cepat:</span>
                          <button
                            type="button"
                            onClick={() => {
                              setStartDate(lastMonth.startDate);
                              setEndDate(lastMonth.endDate);
                              setPage(1);
                            }}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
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
                  jurnals.map((j: any, idx: number) => {
                    const isExpanded = expandedId === j.id;
                    return (
                      <React.Fragment key={j.id}>
                        <tr
                          className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                            isExpanded ? 'bg-emerald-50/30' : ''
                          }`}
                          onClick={() => toggleExpand(j.id)}
                        >
                          <td className="p-4 text-center font-mono tabular-nums text-slate-400 text-xs">
                            {(page - 1) * meta.limit + idx + 1}
                          </td>
                          <td className="p-4">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleExpand(j.id);
                              }}
                              aria-expanded={isExpanded}
                              className="font-bold text-slate-800 hover:text-emerald-700 font-mono tabular-nums text-xs text-left cursor-pointer"
                            >
                              {j.nomorJurnal}
                            </button>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 tabular-nums">
                              <Calendar aria-hidden="true" className="w-3 h-3 shrink-0" /> {formatDateIndo(j.tanggal)}
                            </span>
                          </td>
                          <td className="p-4">
                            {j.invoice ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono tabular-nums font-bold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                                <Receipt aria-hidden="true" className="w-3 h-3 text-slate-400 shrink-0" />
                                {j.invoice}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs italic">Manual / Opname</span>
                            )}
                          </td>
                          <td className="p-4 text-slate-700 text-xs max-w-xs truncate">
                            {j.keterangan || '-'}
                          </td>
                          <td className="p-4 text-right font-mono tabular-nums font-bold text-emerald-700 text-xs whitespace-nowrap">
                            {formatRupiah(j.totalDebit)}
                          </td>
                          <td className="p-4 text-right font-mono tabular-nums font-bold text-blue-700 text-xs whitespace-nowrap">
                            {formatRupiah(j.totalKredit)}
                          </td>
                          <td className="p-4 text-center">
                            {j.isBalanced ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                <CheckCircle2 aria-hidden="true" className="w-3 h-3 text-emerald-600 shrink-0" />
                                Seimbang
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                                <AlertCircle aria-hidden="true" className="w-3 h-3 text-rose-600 shrink-0" />
                                Selisih
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setModalJurnal(j);
                              }}
                              aria-label={`Lihat detail jurnal ${j.nomorJurnal}`}
                              className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                              title="Lihat Detail Jurnal Lengkap"
                            >
                              <Eye aria-hidden="true" className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>

                        {/* Expandable Double-Entry Leg Details */}
                        {isExpanded && (
                          <tr className="bg-slate-50/70 border-b border-slate-200">
                            <td colSpan={8} className="p-3 sm:p-4 sm:pl-14">
                              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-2">
                                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <Layers aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
                                    <span>Rincian Akun Double-Entry ({j.details?.length || 0} Akun)</span>
                                  </h4>
                                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                                    Nomor: {j.nomorJurnal}
                                  </span>
                                </div>

                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
                                      <tr>
                                        <th className="p-2 w-28">Kode Akun</th>
                                        <th className="p-2">Nama Akun (COA)</th>
                                        <th className="p-2">Kategori</th>
                                        <th className="p-2 text-center w-24">Tipe Akun</th>
                                        <th className="p-2 text-right w-36">Debit (Rp)</th>
                                        <th className="p-2 text-right w-36">Kredit (Rp)</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-mono">
                                      {j.details?.map((d: any, dIdx: number) => (
                                        <tr key={d.id || dIdx} className="hover:bg-slate-50/50">
                                          <td className="p-2 font-bold text-slate-700 tabular-nums whitespace-nowrap">{d.coaCode}</td>
                                          <td className="p-2 font-semibold font-sans text-slate-800">
                                            {d.debit > 0 ? (
                                              d.coaName
                                            ) : (
                                              <span className="pl-4 text-slate-600">↳ {d.coaName}</span>
                                            )}
                                          </td>
                                          <td className="p-2 font-sans text-slate-500">{d.kategoriName || '-'}</td>
                                          <td className="p-2 text-center font-sans">
                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                                              {d.coaType}
                                            </span>
                                          </td>
                                          <td className="p-2 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                                            {d.debit > 0 ? formatRupiah(d.debit) : '—'}
                                          </td>
                                          <td className="p-2 text-right font-bold text-blue-700 tabular-nums whitespace-nowrap">
                                            {d.kredit > 0 ? formatRupiah(d.kredit) : '—'}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                    <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-800">
                                      <tr>
                                        <td colSpan={4} className="p-2 text-right font-sans uppercase text-[11px]">
                                          Total Keseimbangan Jurnal
                                        </td>
                                        <td className="p-2 text-right text-emerald-700 tabular-nums whitespace-nowrap">
                                          {formatRupiah(j.totalDebit)}
                                        </td>
                                        <td className="p-2 text-right text-blue-700 tabular-nums whitespace-nowrap">
                                          {formatRupiah(j.totalKredit)}
                                        </td>
                                      </tr>
                                    </tfoot>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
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
            entityName="jurnal umum"
          />
        </div>
      )}

      {/* Modal Detail Jurnal Pop-up */}
      {modalJurnal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="jurnal-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 min-w-0">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <BookOpen aria-hidden="true" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 id="jurnal-modal-title" className="text-base font-bold text-slate-900 truncate">
                    Detail Jurnal: {modalJurnal.nomorJurnal}
                  </h3>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {formatDateIndo(modalJurnal.tanggal)} | Ref: {modalJurnal.invoice || 'Manual'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalJurnal(null)}
                aria-label="Tutup detail jurnal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1">
              <p className="text-slate-500 font-medium break-words">
                <span className="font-bold text-slate-700">Keterangan:</span> {modalJurnal.keterangan || '-'}
              </p>
              {modalJurnal.transaksiType && (
                <p className="text-slate-500 font-medium">
                  <span className="font-bold text-slate-700">Jenis Transaksi:</span> {modalJurnal.transaksiType} ({modalJurnal.paymentMethod || 'TUNAI'})
                </p>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl overflow-auto max-h-72">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 font-bold sticky top-0">
                  <tr>
                    <th className="p-2.5">Kode</th>
                    <th className="p-2.5">Nama Akun (COA)</th>
                    <th className="p-2.5 text-right">Debit (Rp)</th>
                    <th className="p-2.5 text-right">Kredit (Rp)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {modalJurnal.details?.map((d: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-600 tabular-nums whitespace-nowrap">{d.coaCode}</td>
                      <td className="p-2.5 font-sans font-semibold text-slate-800">
                        {d.debit > 0 ? d.coaName : <span className="pl-4 text-slate-500">↳ {d.coaName}</span>}
                      </td>
                      <td className="p-2.5 text-right text-emerald-700 font-bold tabular-nums whitespace-nowrap">
                        {d.debit > 0 ? formatRupiah(d.debit) : '—'}
                      </td>
                      <td className="p-2.5 text-right text-blue-700 font-bold tabular-nums whitespace-nowrap">
                        {d.kredit > 0 ? formatRupiah(d.kredit) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold text-xs sticky bottom-0">
                  <tr>
                    <td colSpan={2} className="p-2.5 text-right font-sans uppercase">
                      Total
                    </td>
                    <td className="p-2.5 text-right text-emerald-700 font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(modalJurnal.totalDebit)}
                    </td>
                    <td className="p-2.5 text-right text-blue-700 font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(modalJurnal.totalKredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setModalJurnal(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default JurnalUmumPage;
