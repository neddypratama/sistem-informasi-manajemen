import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiClient } from '../../lib/api-client';
import { ExportButtonGroup } from '../../components/ExportButtonGroup';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import { formatDateIndo, formatRupiah } from '../../lib/export-utils';
import {
  formatLocalDate,
  getCurrentMonthRange,
  getCurrentYearRange,
  getLastMonthRange,
} from '../../lib/date-utils';
import {
  Wheat,
  Calendar,
  TrendingUp,
  TrendingDown,
  Boxes,
  Scale,
  Coins,
  Wallet,
  ReceiptText,
  CheckCircle2,
  AlertTriangle,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  AlertCircle,
  X,
} from 'lucide-react';

interface RincianBarangCurah {
  barang: string;
  qtyKg: number;
  penjualan: number;
  hpp: number;
  labaKotor: number;
  marginPersen: number;
}

interface AsetCurahSummary {
  saldoAwal: number;
  jualKotor: number;
  jualKotorKg: number;
  gantiRugi: number;
  jualBersih: number;
  total1: number;
  pengeluaran: number;
  total2: number;
  penjualanDocPullet: number;
  qtyDocPulletKg: number;
  kasMasukPakPri: number;
  pemasukanTambahan: number;
  saldoAkhir: number;
  saldoAkhirRumus: number;
  selisihRekonsiliasi: number;
  laba: number;
}

interface PakPriKasRincianItem {
  id: string;
  invoice: string;
  tanggal: string;
  paymentMethod: string;
  nominal: number;
  keterangan: string;
  kategori: string;
  sumber: 'KAS_MASUK' | 'KAS_KELUAR' | 'PENJUALAN_DOC';
}

interface LabaRugiCurahResponse {
  periode?: { startDate?: string; endDate?: string };
  penjualanCurah: number;
  hppCurah: number;
  labaKotorCurah: number;
  marginCurah: number;
  qtyTerjualKg: number;
  stokFisikTotalCurah: {
    totalQtyKg: number;
    totalNilaiRupiah: number;
  };
  rincianBarang: RincianBarangCurah[];
  asetCurah?: AsetCurahSummary;
  rincianPemasukan?: PakPriKasRincianItem[];
  rincianPengeluaran?: PakPriKasRincianItem[];
  rincianGantiRugi?: PakPriKasRincianItem[];
}

type AuditTab = 'ALL' | 'PEMASUKAN' | 'PENGELUARAN' | 'GANTI_RUGI';

function getPreviousDateStr(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2] - 1);
  return formatLocalDate(d);
}

function getHalfMonthRange(half: 'FIRST' | 'SECOND'): { startDate: string; endDate: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  if (half === 'FIRST') {
    return {
      startDate: formatLocalDate(new Date(year, month, 1)),
      endDate: formatLocalDate(new Date(year, month, 15)),
    };
  }
  return {
    startDate: formatLocalDate(new Date(year, month, 16)),
    endDate: formatLocalDate(new Date(year, month + 1, 0)),
  };
}

export const LabaRugiCurahPage: React.FC = () => {
  const defaultMonth = getCurrentMonthRange();
  const [startDate, setStartDate] = useState(defaultMonth.startDate);
  const [endDate, setEndDate] = useState(defaultMonth.endDate);
  const [auditTab, setAuditTab] = useState<AuditTab>('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);

  const { data: curahData, isLoading, isError, error, refetch } = useQuery<LabaRugiCurahResponse>({
    queryKey: ['labaRugiCurah', startDate, endDate],
    queryFn: async () => {
      const res: any = await apiClient.get(
        `/reports/laba-rugi/curah?startDate=${startDate}&endDate=${endDate}`,
      );
      return res.data;
    },
  });

  const formatNumber = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: 2,
    }).format(val || 0);
  };

  const penjualan = curahData?.penjualanCurah || 0;
  const hpp = curahData?.hppCurah || 0;
  const labaKotor = curahData?.labaKotorCurah || 0;
  const marginCurah = curahData?.marginCurah || 0;
  const qtyTerjual = curahData?.qtyTerjualKg || 0;
  const stokFisik = curahData?.stokFisikTotalCurah || { totalQtyKg: 0, totalNilaiRupiah: 0 };
  const rincian = curahData?.rincianBarang || [];

  const asetCurah: AsetCurahSummary = curahData?.asetCurah || {
    saldoAwal: 0,
    jualKotor: penjualan,
    jualKotorKg: qtyTerjual,
    gantiRugi: 0,
    jualBersih: penjualan,
    total1: penjualan,
    pengeluaran: 0,
    total2: penjualan,
    penjualanDocPullet: 0,
    qtyDocPulletKg: 0,
    kasMasukPakPri: 0,
    pemasukanTambahan: 0,
    saldoAkhir: 0,
    saldoAkhirRumus: 0,
    selisihRekonsiliasi: 0,
    laba: 0,
  };

  const rincianPemasukan = curahData?.rincianPemasukan || [];
  const rincianPengeluaran = curahData?.rincianPengeluaran || [];
  const rincianGantiRugi = curahData?.rincianGantiRugi || [];

  const prevDateStr = getPreviousDateStr(startDate);
  const currentMonth = getCurrentMonthRange();
  const lastMonth = getLastMonthRange();
  const currentYear = getCurrentYearRange();
  const firstHalf = getHalfMonthRange('FIRST');
  const secondHalf = getHalfMonthRange('SECOND');

  const taggedAuditRows = useMemo(() => {
    const tagged = [
      ...rincianPemasukan.map((item) => ({
        ...item,
        group: 'PEMASUKAN' as const,
        groupLabel: item.sumber === 'PENJUALAN_DOC' ? 'Penjualan DOC/Pullet' : 'Pemasukan Pak Pri',
      })),
      ...rincianPengeluaran.map((item) => ({
        ...item,
        group: 'PENGELUARAN' as const,
        groupLabel: 'Pengeluaran Pak Pri',
      })),
      ...rincianGantiRugi.map((item) => ({
        ...item,
        group: 'GANTI_RUGI' as const,
        groupLabel: 'Ganti Rugi / Ijol',
      })),
    ].sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    const q = auditSearch.trim().toLowerCase();
    return tagged.filter((row) => {
      if (auditTab !== 'ALL' && row.group !== auditTab) return false;
      if (!q) return true;
      return (
        row.invoice.toLowerCase().includes(q) ||
        row.keterangan.toLowerCase().includes(q) ||
        row.kategori.toLowerCase().includes(q) ||
        row.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [rincianPemasukan, rincianPengeluaran, rincianGantiRugi, auditTab, auditSearch]);

  const activeAuditTotal = useMemo(() => {
    return taggedAuditRows.reduce((sum, row) => {
      const sign = row.group === 'PEMASUKAN' ? 1 : -1;
      return sum + sign * Number(row.nominal || 0);
    }, 0);
  }, [taggedAuditRows]);

  const handleExportExcel = () => {
    setExportError(null);
    if (!curahData) {
      setExportError('Data laporan belum siap untuk diekspor.');
      return;
    }

    try {
      const wb = XLSX.utils.book_new();

      // Sheet 1: Rekapan Aset Curah & Ringkasan Laba Rugi
      const rekapanSheetRows = [
        ['LAPORAN ASET CURAH & REKAPAN PAK PRI (REKAPAN BELI PAKAN)'],
        [`Periode: ${startDate} s/d ${endDate} (Saldo Awal s/d ${prevDateStr})`],
        [],
        ['RINGKASAN PENJUALAN & MARGIN CURAH (NON DOC/PULLET)', 'Berat / Keterangan', 'Nominal (Rp)'],
        ['Jual Kotor Pakan Curah', `${formatNumber(asetCurah.jualKotorKg)} Kg`, asetCurah.jualKotor],
        ['Ganti Rugi / Ijol', `${rincianGantiRugi.length} transaksi`, asetCurah.gantiRugi],
        ['Jual Bersih (Pakan Jual)', '', asetCurah.jualBersih],
        ['HPP Pakan Curah (non DOC/Pullet)', '', hpp],
        ['Laba Kotor Pakan Curah', `Margin ${marginCurah.toFixed(2)}%`, labaKotor],
        [],
        ['REKAPAN ASET CURAH (PAK PRI)', 'Rumus / Sumber', 'Nominal (Rp)'],
        ['Saldo Awal', `Saldo Hutang Kredit - Debit s/d ${prevDateStr}`, asetCurah.saldoAwal],
        ['Pakan Jual (Jual Bersih)', 'Jual Kotor - Ganti Rugi (Ijol)', asetCurah.jualBersih],
        ['Total 1', 'Saldo Awal + Pakan Jual', asetCurah.total1],
        ['Pengeluaran Pak Pri', `${rincianPengeluaran.length} transaksi non-Ijol`, asetCurah.pengeluaran],
        ['Total 2', 'Total 1 - Pengeluaran', asetCurah.total2],
        ['Penjualan DOC/Pullet', `${formatNumber(asetCurah.qtyDocPulletKg)} Kg`, asetCurah.penjualanDocPullet],
        ['Kas Masuk Pak Pri', `${rincianPemasukan.filter((i) => i.sumber === 'KAS_MASUK').length} transaksi`, asetCurah.kasMasukPakPri],
        ['DOC / Pemasukan Tambahan', 'DOC/Pullet + Kas Masuk Pak Pri', asetCurah.pemasukanTambahan],
        ['Saldo Akhir', `Posisi s/d ${endDate}`, asetCurah.saldoAkhir],
        ['Laba / Selisih Periode', 'Saldo Akhir - Saldo Awal', asetCurah.laba],
        ['Selisih Rekonsiliasi', 'Saldo Akhir DB - Saldo Rumus', asetCurah.selisihRekonsiliasi],
      ];
      const wsRekap = XLSX.utils.aoa_to_sheet(rekapanSheetRows);
      wsRekap['!cols'] = [{ wch: 36 }, { wch: 36 }, { wch: 22 }];
      XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekapan Aset Curah');

      // Sheet 2: Rincian Laba Rugi Per Barang Curah
      const barangHeaders = [
        'No',
        'Nama Barang Curah',
        'Volume Terjual (Kg)',
        'Penjualan (Rp)',
        'HPP Bahan (Rp)',
        'Laba Bruto (Rp)',
        'Margin (%)',
      ];
      const barangRows = rincian.map((item, idx) => [
        idx + 1,
        item.barang,
        Number(item.qtyKg || 0),
        Number(item.penjualan || 0),
        Number(item.hpp || 0),
        Number(item.labaKotor || 0),
        `${Number(item.marginPersen || 0).toFixed(2)}%`,
      ]);
      barangRows.push([
        '',
        'TOTAL CURAH (NON DOC/PULLET)',
        qtyTerjual,
        penjualan,
        hpp,
        labaKotor,
        `${marginCurah.toFixed(2)}%`,
      ]);
      const wsBarang = XLSX.utils.aoa_to_sheet([
        [`RINCIAN LABA RUGI PER BARANG CURAH (${startDate} s/d ${endDate})`],
        [],
        barangHeaders,
        ...barangRows,
      ]);
      wsBarang['!cols'] = [
        { wch: 6 },
        { wch: 30 },
        { wch: 18 },
        { wch: 20 },
        { wch: 20 },
        { wch: 20 },
        { wch: 14 },
      ];
      XLSX.utils.book_append_sheet(wb, wsBarang, 'Laba Rugi Per Barang');

      // Sheet 3: Rincian Transaksi Akun Pak Pri (INV)
      const invHeaders = [
        'No',
        'Tanggal',
        'Kode INV',
        'Jenis',
        'Kategori',
        'Metode Bayar',
        'Keterangan',
        'Nominal (Rp)',
      ];
      const invAll = [
        ...rincianPemasukan.map((r) => ({
          ...r,
          jenis: r.sumber === 'PENJUALAN_DOC' ? 'Penjualan DOC/Pullet' : 'Pemasukan Pak Pri',
        })),
        ...rincianPengeluaran.map((r) => ({ ...r, jenis: 'Pengeluaran Pak Pri' })),
        ...rincianGantiRugi.map((r) => ({ ...r, jenis: 'Ganti Rugi / Ijol' })),
      ].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      const invRows = invAll.map((item, idx) => [
        idx + 1,
        formatDateIndo(item.tanggal),
        item.invoice,
        item.jenis,
        item.kategori,
        item.paymentMethod,
        item.keterangan,
        item.nominal,
      ]);
      const wsInv = XLSX.utils.aoa_to_sheet([
        [`RINCIAN TRANSAKSI PAK PRI / INV (${startDate} s/d ${endDate})`],
        [],
        invHeaders,
        ...invRows,
      ]);
      wsInv['!cols'] = [
        { wch: 6 },
        { wch: 16 },
        { wch: 24 },
        { wch: 22 },
        { wch: 22 },
        { wch: 14 },
        { wch: 42 },
        { wch: 20 },
      ];
      XLSX.utils.book_append_sheet(wb, wsInv, 'Rincian INV Pak Pri');

      XLSX.writeFile(wb, `Laporan_Curah_Aset_${startDate}_sd_${endDate}.xlsx`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengekspor laporan curah ke Excel.');
    }
  };

  const handleExportPdf = () => {
    setExportError(null);
    if (!curahData) {
      setExportError('Data laporan belum siap untuk diekspor.');
      return;
    }

    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('BIMA PRATAMA ERP', 14, 14);

      doc.setFontSize(10.5);
      doc.setTextColor(51, 65, 85);
      doc.text('LAPORAN LABA RUGI & ASET CURAH (REKAPAN PAK PRI)', 14, 20);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(`Periode: ${startDate} s/d ${endDate} (Saldo Awal s/d ${prevDateStr})`, 14, 25);
      doc.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`, 14, 29.5);

      doc.setDrawColor(226, 232, 240);
      doc.line(14, 32.5, pageWidth - 14, 32.5);

      // Tabel 1: Rekapan Aset Curah
      autoTable(doc, {
        startY: 36,
        head: [['Komponen Rekapan Aset Curah', 'Keterangan / Volume', 'Nominal (Rp)']],
        body: [
          ['Saldo Awal', `Saldo Hutang Kredit - Debit s/d ${prevDateStr}`, formatRupiah(asetCurah.saldoAwal)],
          ['Jual Kotor Pakan Curah (non DOC/Pullet)', `${formatNumber(asetCurah.jualKotorKg)} Kg`, formatRupiah(asetCurah.jualKotor)],
          ['Ganti Rugi / Ijol', `${rincianGantiRugi.length} transaksi`, `- ${formatRupiah(asetCurah.gantiRugi)}`],
          ['Pakan Jual (Jual Bersih)', 'Jual Kotor - Ganti Rugi', formatRupiah(asetCurah.jualBersih)],
          ['Total 1', 'Saldo Awal + Pakan Jual', formatRupiah(asetCurah.total1)],
          ['Pengeluaran Pak Pri (non-Ijol)', `${rincianPengeluaran.length} transaksi`, `- ${formatRupiah(asetCurah.pengeluaran)}`],
          ['Total 2', 'Total 1 - Pengeluaran', formatRupiah(asetCurah.total2)],
          [
            'DOC / Pemasukan Tambahan',
            `DOC: ${formatRupiah(asetCurah.penjualanDocPullet)} | Kas Masuk: ${formatRupiah(asetCurah.kasMasukPakPri)}`,
            formatRupiah(asetCurah.pemasukanTambahan),
          ],
          ['Saldo Akhir', `Posisi s/d ${endDate}`, formatRupiah(asetCurah.saldoAkhir)],
          ['Laba (Selisih Saldo Periode)', 'Saldo Akhir - Saldo Awal', formatRupiah(asetCurah.laba)],
          ['HPP Pakan Curah (non DOC/Pullet)', `Laba Kotor: ${formatRupiah(labaKotor)} (${marginCurah}%)`, formatRupiah(hpp)],
        ],
        theme: 'grid',
        headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
        bodyStyles: { fontSize: 7.8 },
        columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
        margin: { left: 14, right: 14 },
      });

      const afterRekapY = (doc as any).lastAutoTable?.finalY || 110;

      // Tabel 2: Rincian Per Barang Curah
      autoTable(doc, {
        startY: afterRekapY + 8,
        head: [['No', 'Komoditas Curah (non DOC/Pullet)', 'Vol Terjual (Kg)', 'Penjualan (Rp)', 'HPP (Rp)', 'Laba Kotor (Rp)', 'Margin']],
        body: rincian.map((item, idx) => [
          idx + 1,
          item.barang,
          `${formatNumber(item.qtyKg || 0)} Kg`,
          formatRupiah(item.penjualan || 0),
          formatRupiah(item.hpp || 0),
          formatRupiah(item.labaKotor || 0),
          `${Number(item.marginPersen || 0).toFixed(2)}%`,
        ]),
        foot: [[
          '',
          'TOTAL CURAH (NON DOC/PULLET)',
          `${formatNumber(qtyTerjual)} Kg`,
          formatRupiah(penjualan),
          formatRupiah(hpp),
          formatRupiah(labaKotor),
          `${marginCurah.toFixed(2)}%`,
        ]],
        theme: 'striped',
        headStyles: { fillColor: [180, 83, 9], fontSize: 8 },
        bodyStyles: { fontSize: 7.8 },
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 },
        columnStyles: {
          0: { halign: 'center' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'center' },
        },
        margin: { left: 14, right: 14 },
      });

      doc.save(`Laporan_Curah_Aset_${startDate}_sd_${endDate}.pdf`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengekspor laporan curah ke PDF.');
    }
  };

  const applyRange = (range: { startDate: string; endDate: string }) => {
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const isSameRange = (r: { startDate: string; endDate: string }) =>
    startDate === r.startDate && endDate === r.endDate;

  const kasMasukCount = rincianPemasukan.filter((i) => i.sumber === 'KAS_MASUK').length;
  const totalAuditCount =
    rincianPemasukan.length + rincianPengeluaran.length + rincianGantiRugi.length;

  return (
    <div className="space-y-6 min-w-0">
      {/* Header & Date Range Picker */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2.5">
            <Wheat aria-hidden="true" className="w-7 h-7 text-amber-600 shrink-0" />
            <span>Laporan Laba Rugi & Aset Curah</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Rekapan Aset Curah Pak Pri (Saldo Awal, Jual Bersih, Pengeluaran, DOC/Pemasukan) & margin bruto curah tanpa DOC/Pullet
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {/* Date Presets & Filter */}
          <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-2 text-xs min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px] font-semibold">
              {[
                { label: '1–15 Bln Ini', range: firstHalf },
                { label: '16–Akhir Bln Ini', range: secondHalf },
                { label: 'Bulan Ini', range: currentMonth },
                { label: 'Bulan Lalu', range: lastMonth },
                { label: 'Tahun Ini', range: currentYear },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyRange(preset.range)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    isSameRange(preset.range)
                      ? 'bg-white text-amber-700 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Calendar aria-hidden="true" className="w-4 h-4 text-amber-600 ml-1 shrink-0" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Tanggal Mulai"
                className="px-2 py-1 border border-slate-200 rounded-lg font-medium text-slate-700 bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              />
              <span className="text-slate-400 font-bold">s/d</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="Tanggal Akhir"
                className="px-2 py-1 border border-slate-200 rounded-lg font-medium text-slate-700 bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              />
            </div>
          </div>

          <ExportButtonGroup
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            disabled={isLoading || isError || !curahData}
          />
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

      {isError ? (
        <QueryErrorAlert
          title="Gagal memuat laporan Laba Rugi & Aset Curah"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 transition-colors min-w-0">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase tracking-wider">Saldo Awal Pak Pri</span>
                <Wallet aria-hidden="true" className="w-4 h-4 text-indigo-500 shrink-0" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
                {isLoading ? '...' : formatRupiah(asetCurah.saldoAwal)}
              </p>
              <span className="text-xs text-slate-500 mt-1 block">
                Hutang Kredit − Debit s/d {prevDateStr}
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 transition-colors min-w-0">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase tracking-wider">Hasil Jual Curah</span>
                <TrendingUp aria-hidden="true" className="w-4 h-4 text-amber-500 shrink-0" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
                {isLoading ? '...' : formatRupiah(penjualan)}
              </p>
              <span className="text-xs text-slate-500 mt-1 flex items-center gap-1 tabular-nums">
                <Scale aria-hidden="true" className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  {isLoading ? '...' : `${formatNumber(qtyTerjual)} Kg`} | Non DOC/Pullet
                </span>
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 transition-colors min-w-0">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase tracking-wider">HPP & Laba Kotor Curah</span>
                <Coins aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <p className="text-2xl font-extrabold text-slate-800 font-mono tabular-nums mt-2">
                {isLoading ? '...' : formatRupiah(hpp)}
              </p>
              <span className="text-xs font-semibold text-emerald-700 tabular-nums mt-1 block">
                Laba Kotor: {isLoading ? '...' : `${formatRupiah(labaKotor)} (${marginCurah}%)`}
              </span>
            </div>

            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 text-white shadow-sm min-w-0">
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-xs font-bold uppercase tracking-wider">Saldo Akhir</span>
                <Boxes aria-hidden="true" className="w-4 h-4 text-amber-400 shrink-0" />
              </div>
              <p className="text-2xl font-black font-mono tabular-nums mt-2">
                {isLoading ? '...' : formatRupiah(asetCurah.saldoAkhir)}
              </p>
              <div className="flex items-center justify-between gap-2 text-xs mt-1.5 tabular-nums">
                <span
                  className={`font-semibold ${
                    asetCurah.laba >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  Penambahan: {isLoading ? '...' : formatRupiah(asetCurah.laba)}
                </span>
                <span className="text-slate-300">
                  Stok: {isLoading ? '...' : `${formatNumber(stokFisik.totalQtyKg)} Kg`}
                </span>
              </div>
            </div>
          </div>

          {/* Section Laporan Aset Curah (Rekapan Beli Pakan 2) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Jual Bersih & Ringkasan Margin Curah */}
            <div className="lg:col-span-5 space-y-5 min-w-0">
              {/* Tabel Jual Kotor / Ganti Rugi / Jual Bersih */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                <div className="px-5 py-4 bg-cyan-50/70 border-b border-cyan-100 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wide">
                      Perhitungan Jual Bersih Pakan Curah
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Penjualan pakan curah (kecuali DOC/Pullet) dikurangi Ganti Rugi / Ijol
                    </p>
                  </div>
                  <span className="px-2.5 py-1 bg-white text-cyan-800 text-[11px] font-bold rounded-full border border-cyan-200 shrink-0">
                    Non DOC/Pullet
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3 text-left">Keterangan</th>
                        <th className="px-4 py-3 text-right">Berat (Kg)</th>
                        <th className="px-5 py-3 text-right">Uang (Rp)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-medium text-slate-800">Jual Kotor</td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {isLoading ? '...' : formatNumber(asetCurah.jualKotorKg)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {isLoading ? '...' : formatRupiah(asetCurah.jualKotor)}
                        </td>
                      </tr>
                      <tr
                        onClick={() => setAuditTab('GANTI_RUGI')}
                        className="hover:bg-rose-50/40 cursor-pointer transition-colors"
                        title="Klik untuk melihat daftar INV Ganti Rugi / Ijol"
                      >
                        <td className="px-5 py-3.5 font-medium text-slate-700">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAuditTab('GANTI_RUGI');
                            }}
                            className="text-left font-medium text-slate-700 hover:text-rose-700 cursor-pointer"
                          >
                            Ganti Rugi <span className="text-xs text-slate-400">(Ijol)</span>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {rincianGantiRugi.length} INV
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-rose-600 whitespace-nowrap">
                          {isLoading ? '...' : formatRupiah(asetCurah.gantiRugi)}
                        </td>
                      </tr>
                      <tr className="bg-amber-50/60 font-bold">
                        <td className="px-5 py-3.5 text-slate-900">Jual Bersih (Pakan Jual)</td>
                        <td className="px-4 py-3.5 text-right text-slate-400">-</td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-amber-900 whitespace-nowrap">
                          {isLoading ? '...' : formatRupiah(asetCurah.jualBersih)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Ringkasan Laba Kotor & Stok Gudang (non DOC/Pullet) */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <TrendingDown aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
                    <h3 className="font-bold text-slate-900 text-sm">
                      Margin & Stok Fisik Pakan Curah
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 tabular-nums shrink-0">
                    Margin {isLoading ? '...' : `${marginCurah}%`}
                  </span>
                </div>
                <div className="p-5 space-y-3 text-sm">
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-slate-600 min-w-0">Hasil Jual Pakan Curah (non DOC)</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap shrink-0">
                      {isLoading ? '...' : formatRupiah(penjualan)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-slate-600 min-w-0">HPP Pakan Curah (non DOC)</span>
                    <span className="font-mono tabular-nums font-medium text-rose-600 whitespace-nowrap shrink-0">
                      {isLoading ? '...' : `- ${formatRupiah(hpp)}`}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 flex justify-between items-center gap-3 font-bold">
                    <span className="text-slate-900 min-w-0">Laba Kotor Curah</span>
                    <span className="font-mono tabular-nums text-emerald-700 whitespace-nowrap shrink-0">
                      {isLoading ? '...' : formatRupiah(labaKotor)}
                    </span>
                  </div>
                  <div className="mt-3 p-3.5 bg-amber-50/80 border border-amber-200/80 rounded-xl flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-amber-900 uppercase tracking-wide block">
                        Stok Fisik Saat Ini (non DOC)
                      </span>
                      <span className="text-xs text-amber-700 tabular-nums">
                        Estimasi Nilai: {isLoading ? '...' : formatRupiah(stokFisik.totalNilaiRupiah)}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums font-extrabold text-amber-900 text-base whitespace-nowrap shrink-0">
                      {isLoading ? '...' : `${formatNumber(stokFisik.totalQtyKg)} Kg`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Rekapan Beli Pakan 2 (Laporan Aset Curah Pak Pri) */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-bold text-rose-700 text-base flex items-center gap-2">
                    <Wallet aria-hidden="true" className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>Rekapan Aset Curah (Saldo Pak Pri)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mutasi khusus akun Client Bp.Supriyadi periode {startDate} s/d {endDate} (terpisah dari kas operasional BP)
                  </p>
                </div>

                {!isLoading && (
                  Math.abs(asetCurah.selisihRekonsiliasi) < 1 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums shrink-0">
                      <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                      Cocok (Selisih Rp 0)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 tabular-nums shrink-0">
                      <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                      Selisih Rumus: {formatRupiah(asetCurah.selisihRekonsiliasi)}
                    </span>
                  )
                )}
              </div>

              <div className="divide-y divide-slate-100 text-sm">
                {/* Saldo Awal */}
                <div className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800">Saldo Awal</p>
                    <p className="text-xs text-slate-500">
                      Total hutang Pak Pri (kredit − debit) s/d {prevDateStr}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-base whitespace-nowrap shrink-0">
                    {isLoading ? '...' : formatRupiah(asetCurah.saldoAwal)}
                  </span>
                </div>

                {/* Pakan Jual */}
                <div className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800">Pakan Jual</p>
                    <p className="text-xs text-slate-500">
                      Jual Bersih pakan curah non DOC/Pullet (setelah dikurangi Ganti Rugi/Ijol)
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                    {isLoading ? '...' : `+ ${formatRupiah(asetCurah.jualBersih)}`}
                  </span>
                </div>

                {/* Total 1 */}
                <div className="px-5 py-3 bg-slate-50 flex items-center justify-between gap-4">
                  <span className="font-bold text-slate-800">Total 1</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap shrink-0">
                    {isLoading ? '...' : formatRupiah(asetCurah.total1)}
                  </span>
                </div>

                {/* Pengeluaran Pak Pri */}
                <button
                  type="button"
                  onClick={() => setAuditTab('PENGELUARAN')}
                  className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-rose-50/40 cursor-pointer transition-colors"
                  title="Klik untuk memfilter tab Rincian Pengeluaran Pak Pri"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 flex items-center gap-1.5 flex-wrap">
                      <span>Pengeluaran</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
                        {rincianPengeluaran.length} INV
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Kas Keluar khusus akun Pak Pri selain Ganti Rugi/Ijol (bayar kuli, transfer, dll.)
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-rose-600 whitespace-nowrap shrink-0">
                    {isLoading ? '...' : `- ${formatRupiah(asetCurah.pengeluaran)}`}
                  </span>
                </button>

                {/* Total 2 */}
                <div className="px-5 py-3 bg-slate-50 flex items-center justify-between gap-4">
                  <span className="font-bold text-slate-800">Total 2</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap shrink-0">
                    {isLoading ? '...' : formatRupiah(asetCurah.total2)}
                  </span>
                </div>

                {/* DOC / Pemasukan Tambahan */}
                <button
                  type="button"
                  onClick={() => setAuditTab('PEMASUKAN')}
                  className="w-full text-left px-5 py-3.5 hover:bg-emerald-50/30 cursor-pointer transition-colors"
                  title="Klik untuk memfilter tab Rincian Pemasukan / DOC"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 flex items-center gap-1.5 flex-wrap">
                        <span>DOC / Pemasukan Tambahan</span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                          {rincianPemasukan.length} INV
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Hasil penjualan barang DOC/Pullet + Kas Masuk langsung akun Pak Pri
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                      {isLoading ? '...' : `+ ${formatRupiah(asetCurah.pemasukanTambahan)}`}
                    </span>
                  </div>
                  <div className="mt-2 ml-3 pl-3 border-l-2 border-slate-200 space-y-1 text-xs text-slate-600">
                    <div className="flex justify-between gap-3">
                      <span className="min-w-0">
                        Penjualan Barang DOC/Pullet ({isLoading ? '...' : `${formatNumber(asetCurah.qtyDocPulletKg)} Kg`})
                      </span>
                      <span className="font-mono tabular-nums font-medium whitespace-nowrap shrink-0">
                        {isLoading ? '...' : formatRupiah(asetCurah.penjualanDocPullet)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="min-w-0">Kas Masuk Pak Pri ({kasMasukCount} transaksi)</span>
                      <span className="font-mono tabular-nums font-medium whitespace-nowrap shrink-0">
                        {isLoading ? '...' : formatRupiah(asetCurah.kasMasukPakPri)}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Saldo Akhir */}
                <div className="px-5 py-4 bg-rose-50/80 border-t border-rose-100 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900">Saldo Akhir</p>
                    <p className="text-xs text-slate-600">Posisi akhir akun Pak Pri per {endDate}</p>
                  </div>
                  <span className="font-mono tabular-nums font-black text-lg text-slate-900 whitespace-nowrap shrink-0">
                    {isLoading ? '...' : formatRupiah(asetCurah.saldoAkhir)}
                  </span>
                </div>

                {/* Laba */}
                <div className="px-5 py-3.5 bg-white flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">Penambahan Hutang BP</p>
                    <p className="text-xs text-slate-500">Saldo Akhir − Saldo Awal periode</p>
                  </div>
                  <span
                    className={`font-mono tabular-nums font-extrabold text-base whitespace-nowrap shrink-0 ${
                      asetCurah.laba >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {isLoading ? '...' : formatRupiah(asetCurah.laba)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section Rincian Transaksi Pak Pri (INV Audit List) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
            <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <ReceiptText aria-hidden="true" className="w-5 h-5 text-indigo-600 shrink-0" />
                  <span>Rincian Transaksi Akun Pak Pri (Kode INV)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dipisahkan khusus dari kas operasional Bima Pratama untuk memudahkan pencocokan manual
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold tabular-nums">
                  {[
                    { key: 'ALL' as const, label: `Semua (${totalAuditCount})` },
                    { key: 'PEMASUKAN' as const, label: `Pemasukan / DOC (${rincianPemasukan.length})` },
                    { key: 'PENGELUARAN' as const, label: `Pengeluaran (${rincianPengeluaran.length})` },
                    { key: 'GANTI_RUGI' as const, label: `Ganti Rugi / Ijol (${rincianGantiRugi.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setAuditTab(tab.key)}
                      className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                        auditTab === tab.key
                          ? 'bg-white text-slate-900 shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search aria-hidden="true" className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label="Cari kode INV atau keterangan"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Cari kode INV / keterangan..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 w-full"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 w-12 text-center">No</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Kode INV</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3">Keterangan</th>
                    <th className="px-4 py-3 text-right">Nominal (Rp)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        Memuat rincian transaksi Pak Pri...
                      </td>
                    </tr>
                  ) : taggedAuditRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        Tidak ada transaksi Pak Pri pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    taggedAuditRows.map((item, idx) => {
                      const isIn = item.group === 'PEMASUKAN';
                      const isIjol = item.group === 'GANTI_RUGI';
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-3 text-center font-mono tabular-nums text-xs text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                            {formatDateIndo(item.tanggal)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-xs font-bold text-slate-800 whitespace-nowrap">
                            {item.invoice}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                isIn
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : isIjol
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {isIn ? (
                                <ArrowUpRight aria-hidden="true" className="w-3 h-3" />
                              ) : (
                                <ArrowDownRight aria-hidden="true" className="w-3 h-3" />
                              )}
                              {item.groupLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-slate-600">
                            {item.paymentMethod}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 max-w-md">
                            {item.keterangan}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                              isIn ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {isIn ? '+' : '-'} {formatRupiah(item.nominal)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {taggedAuditRows.length > 0 && (
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-xs text-slate-800">
                    <tr>
                      <td colSpan={6} className="px-4 py-3 text-right uppercase tracking-wider tabular-nums">
                        Netto Transaksi Ditampilkan ({taggedAuditRows.length} INV):
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums text-sm whitespace-nowrap ${
                          activeAuditTotal >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatRupiah(activeAuditTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Rincian Per Barang Curah Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
            <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Wheat aria-hidden="true" className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>Rincian Laba Kotor Per Jenis Barang Curah</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tabel detail Jagung Giling, Jagung OC, Katul A1, Katul A2, Kebi, Karak, dll. (kecuali DOC/Pullet)
                </p>
              </div>
              <span className="px-3 py-1 bg-amber-50 text-amber-800 font-semibold text-xs rounded-full border border-amber-200 shrink-0">
                Non DOC/Pullet
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="p-4 w-12 text-center">No</th>
                    <th className="p-4">Nama Barang Curah</th>
                    <th className="p-4 text-right">Volume Jual (Kg)</th>
                    <th className="p-4 text-right">Penjualan (Rp)</th>
                    <th className="p-4 text-right">HPP Bahan (Rp)</th>
                    <th className="p-4 text-right">Laba Bruto (Rp)</th>
                    <th className="p-4 text-center w-28">Margin (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="p-10 text-center text-slate-400">
                        Menghitung kalkulasi data bahan curah...
                      </td>
                    </tr>
                  ) : rincian.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-10 text-center text-slate-400">
                        Tidak ada transaksi curah pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    rincian.map((item, i) => (
                      <tr key={item.barang} className="hover:bg-amber-50/30 transition-colors">
                        <td className="p-4 text-center font-mono tabular-nums text-slate-400 text-xs">{i + 1}</td>
                        <td className="p-4 font-bold text-slate-800">{item.barang}</td>
                        <td className="p-4 text-right font-mono tabular-nums font-medium text-slate-600 whitespace-nowrap">
                          {formatNumber(item.qtyKg)}
                        </td>
                        <td className="p-4 text-right font-mono tabular-nums font-medium text-slate-800 whitespace-nowrap">
                          {formatRupiah(item.penjualan)}
                        </td>
                        <td className="p-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatRupiah(item.hpp)}
                        </td>
                        <td className="p-4 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                          {formatRupiah(item.labaKotor)}
                        </td>
                        <td className="p-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                              item.marginPersen >= 8
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.marginPersen > 0
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {item.marginPersen}%
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-sm text-slate-900">
                  <tr>
                    <td className="p-4 text-center">Σ</td>
                    <td className="p-4">TOTAL CURAH (NON DOC/PULLET)</td>
                    <td className="p-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {isLoading ? '...' : `${formatNumber(qtyTerjual)} Kg`}
                    </td>
                    <td className="p-4 text-right font-mono tabular-nums text-amber-800 whitespace-nowrap">
                      {isLoading ? '...' : formatRupiah(penjualan)}
                    </td>
                    <td className="p-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {isLoading ? '...' : formatRupiah(hpp)}
                    </td>
                    <td className="p-4 text-right font-mono tabular-nums text-emerald-800 whitespace-nowrap">
                      {isLoading ? '...' : formatRupiah(labaKotor)}
                    </td>
                    <td className="p-4 text-center font-mono tabular-nums font-bold text-emerald-700">
                      {isLoading ? '...' : `${marginCurah}%`}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
export default LabaRugiCurahPage;
