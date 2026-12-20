import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  DollarSign,
  Package,
  ShoppingCart,
  ArrowUpRight,
  Banknote,
  CreditCard,
  WalletCards,
  PieChart,
  Layers,
  Activity,
  BookOpen,
  FileSpreadsheet,
} from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { formatRupiah, formatDateIndo } from '../../lib/export-utils';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import { IncomeExpenseLineChart } from './IncomeExpenseLineChart';

export const DashboardPage: React.FC = () => {
  const {
    data: analyticsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboardAnalytics'],
    queryFn: async () => {
      const res: any = await apiClient.get('/reports/dashboard-analytics');
      return res.data;
    },
    staleTime: 60000,
  });

  const hasData = !isLoading && !isError && Boolean(analyticsData);
  const fin = analyticsData?.financials;
  const perKomoditas = analyticsData?.perKomoditas ?? [];
  const monthlyTrends = analyticsData?.monthlyTrends ?? [];
  const topDebitur = analyticsData?.topDebitur ?? [];
  const topKreditur = analyticsData?.topKreditur ?? [];
  const stokPerJenis = analyticsData?.stokPerJenis ?? [];
  const recentTransactions = analyticsData?.recentTransactions ?? [];

  const renderAmount = (value: number | undefined | null) => {
    if (isLoading) return 'Memuat...';
    if (!hasData) return '—';
    return formatRupiah(value);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Ringkasan Manajemen & Keuangan
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Dashboard Manajemen & Analisis Bisnis
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Ringkasan omzet penjualan, laba kotor per komoditas (Telur, Pakan, Obat, Tray), posisi kas dan bank, valuasi stok FIFO, serta piutang dan hutang mitra.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to="/penjualan"
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition-colors text-xs inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              <ShoppingCart aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>Transaksi Penjualan</span>
            </Link>
            <Link
              to="/jurnal-umum"
              className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl border border-slate-200 transition-colors text-xs inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              <BookOpen aria-hidden="true" className="w-4 h-4 text-slate-600 shrink-0" />
              <span>Jurnal Umum</span>
            </Link>
            <Link
              to="/laporan"
              className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl border border-slate-200 transition-colors text-xs inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              <FileSpreadsheet aria-hidden="true" className="w-4 h-4 text-slate-600 shrink-0" />
              <span>Laporan Laba Rugi</span>
            </Link>
          </div>
        </div>
      </div>

      {isError && (
        <QueryErrorAlert
          title="Gagal memuat data analitik dashboard"
          error={error}
          onRetry={() => refetch()}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Omzet Penjualan Usaha
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
              <DollarSign aria-hidden="true" className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight break-words">
            {renderAmount(fin?.totalOmzet)}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">Laba Kotor:</span>
            <span
              className={`font-bold font-mono tabular-nums text-right ${
                hasData && Number(fin?.labaKotor) < 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {hasData
                ? `${formatRupiah(fin?.labaKotor)} (${fin?.marginKotorPersen ?? 0}%)`
                : isLoading
                ? 'Memuat...'
                : '—'}
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-emerald-300 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Laba Bersih Usaha
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
              <TrendingUp aria-hidden="true" className="w-5 h-5" />
            </div>
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums tracking-tight break-words ${
              hasData && Number(fin?.labaBersih) < 0 ? 'text-rose-700' : 'text-emerald-800'
            }`}
          >
            {renderAmount(fin?.labaBersih)}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">Beban Operasional:</span>
            <span className="font-bold text-rose-700 font-mono tabular-nums text-right">
              {hasData ? formatRupiah(fin?.bebanOperasional) : isLoading ? 'Memuat...' : '—'}
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Saldo Kas & Bank
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center shrink-0">
              <Banknote aria-hidden="true" className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight break-words">
            {renderAmount(fin?.totalKasBank)}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">Mutasi & Rekening:</span>
            <Link
              to="/kas"
              className="font-semibold text-teal-700 hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              <span>Lihat Kas & Bank</span>
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Valuasi Stok Fisik FIFO
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
              <Package aria-hidden="true" className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight break-words">
            {renderAmount(fin?.totalNilaiStok)}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">Batas Minimum:</span>
            <span
              className={`font-bold font-mono tabular-nums text-right ${
                hasData && Number(fin?.itemsDibawahMinimum) > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {hasData
                ? `${fin?.itemsDibawahMinimum ?? 0} item perlu restock`
                : isLoading
                ? 'Memuat...'
                : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <WalletCards aria-hidden="true" className="w-5 h-5 text-blue-700 shrink-0" />
                <h2 className="font-bold text-slate-900 text-sm">Piutang Usaha & Bon Pedagang</h2>
              </div>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {isLoading
                  ? 'Memuat total hak tagih penjualan tempo...'
                  : hasData
                  ? `Total hak tagih penjualan tempo: ${formatRupiah(fin?.totalPiutang)}`
                  : 'Total piutang tidak dapat dimuat.'}
              </p>
            </div>
            <Link
              to="/piutang"
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline inline-flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              <span>Kelola Semua</span>
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Top 5 Mitra Piutang Terbesar
            </p>
            {isLoading ? (
              <p className="text-xs text-slate-500 py-3 text-center">Memuat daftar mitra piutang...</p>
            ) : isError ? (
              <p className="text-xs text-rose-700 py-3 text-center">Gagal memuat data piutang mitra.</p>
            ) : topDebitur.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">Tidak ada saldo piutang aktif.</p>
            ) : (
              topDebitur.map((d: any, idx: number) => (
                <div
                  key={d.id ?? idx}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-[10px] tabular-nums shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{d.name}</p>
                      <span className="text-[11px] text-slate-500 block truncate">
                        {d.type}
                        {d.phone ? ` · ${d.phone}` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums font-bold text-blue-800 shrink-0">
                    {formatRupiah(d.saldoPiutang)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <CreditCard aria-hidden="true" className="w-5 h-5 text-rose-700 shrink-0" />
                <h2 className="font-bold text-slate-900 text-sm">Hutang Usaha & Bon Peternak</h2>
              </div>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {isLoading
                  ? 'Memuat total kewajiban pembayaran tempo...'
                  : hasData
                  ? `Total kewajiban pembayaran tempo: ${formatRupiah(fin?.totalHutang)}`
                  : 'Total hutang tidak dapat dimuat.'}
              </p>
            </div>
            <Link
              to="/hutang"
              className="text-xs font-semibold text-rose-700 hover:text-rose-800 hover:underline inline-flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              <span>Kelola Semua</span>
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Top 5 Mitra Hutang Terbesar
            </p>
            {isLoading ? (
              <p className="text-xs text-slate-500 py-3 text-center">Memuat daftar mitra hutang...</p>
            ) : isError ? (
              <p className="text-xs text-rose-700 py-3 text-center">Gagal memuat data hutang mitra.</p>
            ) : topKreditur.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">Tidak ada saldo hutang aktif.</p>
            ) : (
              topKreditur.map((k: any, idx: number) => (
                <div
                  key={k.id ?? idx}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center font-bold text-[10px] tabular-nums shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{k.name}</p>
                      <span className="text-[11px] text-slate-500 block truncate">
                        {k.type}
                        {k.phone ? ` · ${k.phone}` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums font-bold text-rose-800 shrink-0">
                    {formatRupiah(k.saldoHutang)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Layers aria-hidden="true" className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>Analisis Laba Kotor Per Komoditas (Penjualan - HPP FIFO)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Perbandingan penjualan bruto, HPP FIFO, dan margin kotor untuk telur, pakan sentrat, obat ternak, dan tray.
            </p>
          </div>
          <Link
            to="/laporan"
            className="px-3.5 py-1.5 bg-emerald-50 text-emerald-800 text-xs font-semibold rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors inline-flex items-center gap-1 self-start sm:self-auto shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <span>Laporan Lengkap</span>
            <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700 uppercase">
              <tr>
                <th className="p-4 w-12 text-center">No</th>
                <th className="p-4">Komoditas Usaha</th>
                <th className="p-4 text-right whitespace-nowrap">Penjualan Bruto</th>
                <th className="p-4 text-right whitespace-nowrap">Beban Pokok (HPP)</th>
                <th className="p-4 text-right whitespace-nowrap">Laba Kotor</th>
                <th className="p-4 text-center w-36 whitespace-nowrap">Gross Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 font-sans">
                    Memuat ringkasan komoditas...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-rose-700 font-sans">
                    Gagal memuat ringkasan komoditas.
                  </td>
                </tr>
              ) : perKomoditas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 font-sans">
                    Belum ada data transaksi komoditas pada periode berjalan.
                  </td>
                </tr>
              ) : (
                perKomoditas.map((row: any, i: number) => {
                  const isPositive = Number(row.labaKotor) >= 0;
                  return (
                    <tr key={row.key ?? i} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 text-center text-slate-500">{i + 1}</td>
                      <td className="p-4 font-semibold font-sans text-slate-900 text-sm whitespace-nowrap">
                        {row.komoditas}
                      </td>
                      <td className="p-4 text-right text-slate-900 font-semibold whitespace-nowrap">
                        {formatRupiah(row.penjualan)}
                      </td>
                      <td className="p-4 text-right text-amber-800 whitespace-nowrap">
                        {formatRupiah(row.hpp)}
                      </td>
                      <td
                        className={`p-4 text-right font-bold whitespace-nowrap ${
                          isPositive ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatRupiah(row.labaKotor)}
                      </td>
                      <td className="p-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                            isPositive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {row.marginPersen}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <IncomeExpenseLineChart
        data={monthlyTrends}
        isLoading={isLoading}
        isError={isError}
        error={error}
        onRetry={() => refetch()}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <PieChart aria-hidden="true" className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Distribusi Stok Per Jenis</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Komposisi nilai persediaan gudang</p>
              </div>
              <Link
                to="/stok"
                className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
              >
                <span>Semua</span>
                <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3 pt-3">
              {isLoading ? (
                <p className="text-xs text-slate-500 py-6 text-center">Memuat kategori gudang...</p>
              ) : isError ? (
                <p className="text-xs text-rose-700 py-6 text-center">Gagal memuat data stok gudang.</p>
              ) : stokPerJenis.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">Belum ada data stok barang aktif.</p>
              ) : (
                stokPerJenis.map((sj: any, idx: number) => (
                  <div
                    key={sj.jenis ?? idx}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 text-xs min-w-0"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{sj.jenis}</p>
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {Number.isFinite(Number(sj.totalQty))
                          ? `${Number(sj.totalQty).toLocaleString('id-ID')} unit fisik`
                          : '—'}
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums font-bold text-emerald-800 shrink-0">
                      {formatRupiah(sj.totalNilai)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-center">
            <Link
              to="/stok"
              className="text-xs font-semibold text-slate-700 hover:text-emerald-700 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              <span>Buka Manajemen Inventori & FIFO</span>
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-w-0">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Activity aria-hidden="true" className="w-5 h-5 text-blue-700 shrink-0" />
                <span>Aktivitas Transaksi Terbaru</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Daftar transaksi operasional dan pembukuan komoditas terbaru yang tercatat di sistem.
              </p>
            </div>
            <Link
              to="/logs"
              className="px-3 py-1.5 bg-blue-50 text-blue-800 text-xs font-semibold rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors inline-flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <span>Riwayat Lengkap</span>
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700 uppercase">
                <tr>
                  <th className="p-3.5 whitespace-nowrap">Invoice</th>
                  <th className="p-3.5 whitespace-nowrap">Tanggal</th>
                  <th className="p-3.5 whitespace-nowrap">Jenis Transaksi</th>
                  <th className="p-3.5 whitespace-nowrap">Pelanggan / Mitra</th>
                  <th className="p-3.5 whitespace-nowrap">Metode Bayar</th>
                  <th className="p-3.5 text-right whitespace-nowrap">Nominal Transaksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 font-sans">
                      Memuat transaksi terbaru...
                    </td>
                  </tr>
                ) : isError ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-rose-700 font-sans">
                      Gagal memuat daftar transaksi terbaru.
                    </td>
                  </tr>
                ) : recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 font-sans">
                      Belum ada transaksi tercatat.
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((tx: any) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-bold text-slate-900 font-sans whitespace-nowrap">
                        {tx.invoice}
                      </td>
                      <td className="p-3.5 text-slate-600 whitespace-nowrap">
                        {formatDateIndo(tx.tanggal)}
                      </td>
                      <td className="p-3.5 font-sans whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                          {tx.type}
                        </span>
                      </td>
                      <td className="p-3.5 font-sans font-semibold text-slate-800">
                        {tx.clientName}
                      </td>
                      <td className="p-3.5 font-sans whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            tx.paymentMethod === 'TUNAI'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : tx.paymentMethod === 'TRANSFER'
                              ? 'bg-blue-50 text-blue-800 border border-blue-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {tx.paymentMethod === 'KREDIT_BON' ? 'HUTANG/BON' : tx.paymentMethod}
                        </span>
                      </td>
                      <td className="p-3.5 text-right font-bold text-slate-900 font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(tx.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
