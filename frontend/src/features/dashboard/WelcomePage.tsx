import React from 'react';
import { Link } from 'react-router-dom';
import {
  Egg,
  Wheat,
  Pill,
  Layers,
  Boxes,
  Banknote,
  CreditCard,
  WalletCards,
  Receipt,
  Coins,
  FileSpreadsheet,
  BookOpen,
  Scale,
  Landmark,
  Package,
  Users,
  Tag,
  ShieldCheck,
  History,
  ArrowRight,
  ShieldAlert,
  Calendar,
} from 'lucide-react';
import { useAuthStore, hasPermission } from '../../stores/auth.store';

interface QuickModule {
  title: string;
  description: string;
  path: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  permission?: string;
  badge: string;
  hoverBorder: string;
  borderColor: string;
  iconColor: string;
  bgColor: string;
}

export const WelcomePage: React.FC = () => {
  const { user } = useAuthStore();

  const todayStr = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const allModules: QuickModule[] = [
    {
      title: 'Menu Transaksi Telur',
      description: 'Pencatatan pembelian telur peternak, penjualan DO, dan retur telur',
      path: '/telur',
      icon: Egg,
      permission: 'telur:read',
      badge: 'Komoditas Telur',
      hoverBorder: 'hover:border-emerald-500',
      borderColor: 'border-emerald-200',
      iconColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
    },
    {
      title: 'Menu Transaksi Pakan',
      description: 'Transaksi pembelian dan penjualan pakan sentrat, konsentrat, serta pakan curah',
      path: '/pakan',
      icon: Wheat,
      permission: 'pakan:read',
      badge: 'Komoditas Pakan',
      hoverBorder: 'hover:border-amber-500',
      borderColor: 'border-amber-200',
      iconColor: 'text-amber-700',
      bgColor: 'bg-amber-50',
    },
    {
      title: 'Menu Obat & Vitamin',
      description: 'Kelola inventaris dan pencatatan distribusi obat-obatan ternak',
      path: '/obat',
      icon: Pill,
      permission: 'obat:read',
      badge: 'Obat & Medis',
      hoverBorder: 'hover:border-indigo-500',
      borderColor: 'border-indigo-200',
      iconColor: 'text-indigo-700',
      bgColor: 'bg-indigo-50',
    },
    {
      title: 'Menu Egg Tray',
      description: 'Pencatatan mutasi tray karton dan plastik, masuk dari peternak dan keluar penjualan',
      path: '/tray',
      icon: Layers,
      permission: 'tray:read',
      badge: 'Egg Tray',
      hoverBorder: 'hover:border-teal-500',
      borderColor: 'border-teal-200',
      iconColor: 'text-teal-700',
      bgColor: 'bg-teal-50',
    },
    {
      title: 'Monitoring Stok Global',
      description: 'Pantau posisi stok fisik gudang untuk telur, pakan, obat, dan tray',
      path: '/stok',
      icon: Boxes,
      permission: 'stok:read',
      badge: 'Gudang & Stok',
      hoverBorder: 'hover:border-blue-500',
      borderColor: 'border-blue-200',
      iconColor: 'text-blue-700',
      bgColor: 'bg-blue-50',
    },
    {
      title: 'Stok Opname & Penyesuaian',
      description: 'Pencatatan hasil hitung fisik barang gudang dan penyesuaian selisih stok',
      path: '/stok-opname',
      icon: Boxes,
      permission: 'stok:opname',
      badge: 'Stok Opname',
      hoverBorder: 'hover:border-amber-500',
      borderColor: 'border-amber-200',
      iconColor: 'text-amber-700',
      bgColor: 'bg-amber-50',
    },
    {
      title: 'Buku Kas & Bank',
      description: 'Pencatatan arus kas operasional tunai dan mutasi rekening bank perusahaan',
      path: '/kas',
      icon: Banknote,
      permission: 'kas:read',
      badge: 'Kas & Rekening',
      hoverBorder: 'hover:border-emerald-500',
      borderColor: 'border-emerald-200',
      iconColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
    },
    {
      title: 'Hutang Usaha Mitra',
      description: 'Kelola saldo kewajiban hutang pembelian kepada peternak dan supplier',
      path: '/hutang',
      icon: CreditCard,
      permission: 'hutang:read',
      badge: 'Hutang Usaha',
      hoverBorder: 'hover:border-rose-500',
      borderColor: 'border-rose-200',
      iconColor: 'text-rose-700',
      bgColor: 'bg-rose-50',
    },
    {
      title: 'Piutang & Bon Mitra',
      description: 'Monitoring tagihan piutang penjualan dan pencatatan penerimaan pembayaran',
      path: '/piutang',
      icon: WalletCards,
      permission: 'piutang:read',
      badge: 'Piutang Usaha',
      hoverBorder: 'hover:border-amber-500',
      borderColor: 'border-amber-200',
      iconColor: 'text-amber-700',
      bgColor: 'bg-amber-50',
    },
    {
      title: 'Pengeluaran Beban (PGN)',
      description: 'Catat pengeluaran biaya operasional harian, listrik, bahan bakar, dan armada',
      path: '/beban',
      icon: Receipt,
      permission: 'beban:read',
      badge: 'Biaya Beban',
      hoverBorder: 'hover:border-red-500',
      borderColor: 'border-red-200',
      iconColor: 'text-red-700',
      bgColor: 'bg-red-50',
    },
    {
      title: 'Pendapatan Lain-lain (LNY)',
      description: 'Catat penerimaan pendapatan sampingan non-komoditas',
      path: '/pendapatan-lain',
      icon: Coins,
      permission: 'pendapatan_lain:read',
      badge: 'Pendapatan Lain',
      hoverBorder: 'hover:border-emerald-500',
      borderColor: 'border-emerald-200',
      iconColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
    },
    {
      title: 'Bon & Titipan Mitra',
      description: 'Rekapitulasi bilateral saldo titipan modal vs bon pengambilan peternak',
      path: '/bon-titipan',
      icon: WalletCards,
      permission: 'bon_titipan:read',
      badge: 'Bilateral Mitra',
      hoverBorder: 'hover:border-indigo-500',
      borderColor: 'border-indigo-200',
      iconColor: 'text-indigo-700',
      bgColor: 'bg-indigo-50',
    },
    {
      title: 'Laba Rugi Komoditas',
      description: 'Laporan margin keuntungan dan rekapitulasi laba kotor per komoditas',
      path: '/laporan',
      icon: FileSpreadsheet,
      permission: 'laporan:laba_rugi',
      badge: 'Akuntansi P&L',
      hoverBorder: 'hover:border-emerald-500',
      borderColor: 'border-emerald-200',
      iconColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
    },
    {
      title: 'Laba Rugi Pakan Curah',
      description: 'Rekap stok, susut, dan margin khusus penjualan pakan curah',
      path: '/laporan-curah',
      icon: Wheat,
      permission: 'laporan:curah',
      badge: 'Laporan Curah',
      hoverBorder: 'hover:border-orange-500',
      borderColor: 'border-orange-200',
      iconColor: 'text-orange-700',
      bgColor: 'bg-orange-50',
    },
    {
      title: 'Jurnal Umum & Detail',
      description: 'Audit pembukuan double-entry akuntansi seluruh transaksi sistem',
      path: '/jurnal-umum',
      icon: BookOpen,
      permission: 'jurnal:read',
      badge: 'Jurnal Umum',
      hoverBorder: 'hover:border-blue-500',
      borderColor: 'border-blue-200',
      iconColor: 'text-blue-700',
      bgColor: 'bg-blue-50',
    },
    {
      title: 'Neraca Saldo',
      description: 'Keseimbangan debit dan kredit seluruh akun buku besar periode berjalan',
      path: '/neraca-saldo',
      icon: Scale,
      permission: 'laporan:neraca_saldo',
      badge: 'Neraca Saldo',
      hoverBorder: 'hover:border-cyan-500',
      borderColor: 'border-cyan-200',
      iconColor: 'text-cyan-700',
      bgColor: 'bg-cyan-50',
    },
    {
      title: 'Laporan Aset & Modal',
      description: 'Posisi keuangan aset lancar, aset tetap, dan ekuitas modal perusahaan',
      path: '/laporan-aset',
      icon: Landmark,
      permission: 'laporan:aset',
      badge: 'Neraca Posisi',
      hoverBorder: 'hover:border-purple-500',
      borderColor: 'border-purple-200',
      iconColor: 'text-purple-700',
      bgColor: 'bg-purple-50',
    },
    {
      title: 'Master Barang',
      description: 'Katalog daftar komoditas, harga jual standar, dan konversi satuan',
      path: '/barangs',
      icon: Package,
      permission: 'master:barang',
      badge: 'Master Barang',
      hoverBorder: 'hover:border-emerald-500',
      borderColor: 'border-emerald-200',
      iconColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
    },
    {
      title: 'Mitra & Peternak',
      description: 'Database peternak, pedagang, pelanggan, dan supplier rekanan',
      path: '/clients',
      icon: Users,
      permission: 'master:client',
      badge: 'Klien & Mitra',
      hoverBorder: 'hover:border-indigo-500',
      borderColor: 'border-indigo-200',
      iconColor: 'text-indigo-700',
      bgColor: 'bg-indigo-50',
    },
    {
      title: 'Master Kategori',
      description: 'Bagan akun kategori keuangan dan detail sub-kategori',
      path: '/kategoris',
      icon: Tag,
      permission: 'master:kategori',
      badge: 'Akun Kategori',
      hoverBorder: 'hover:border-slate-500',
      borderColor: 'border-slate-200',
      iconColor: 'text-slate-700',
      bgColor: 'bg-slate-100',
    },
    {
      title: 'Manajemen Pengguna & Role',
      description: 'Konfigurasi akun staf dan matriks izin permission per divisi',
      path: '/users',
      icon: ShieldCheck,
      permission: 'users:read',
      badge: 'RBAC Akses',
      hoverBorder: 'hover:border-emerald-500',
      borderColor: 'border-emerald-200',
      iconColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
    },
    {
      title: 'Riwayat Audit Log',
      description: 'Rekam jejak setiap aktivitas transaksi staf untuk keamanan data',
      path: '/logs',
      icon: History,
      permission: 'logs:read',
      badge: 'Audit Trail',
      hoverBorder: 'hover:border-blue-500',
      borderColor: 'border-blue-200',
      iconColor: 'text-blue-700',
      bgColor: 'bg-blue-50',
    },
  ];

  const allowedModules = allModules.filter((mod) => hasPermission(user, mod.permission));

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Beranda Staf Operasional
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 break-words">
              Selamat Datang, {user?.name || 'Staf Operasional'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Peran aktif:{' '}
              <span className="font-semibold text-slate-900 uppercase px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs">
                {user?.role || 'Pengguna'}
              </span>
              . Pilih modul di bawah ini sesuai hak akses Anda untuk mencatat transaksi dan memantau data operasional.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0 bg-slate-50 px-4 py-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Calendar aria-hidden="true" className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{todayStr}</span>
            </div>
            <p className="text-xs font-semibold text-slate-600 tabular-nums">
              {allowedModules.length} modul tersedia untuk akun ini
            </p>
          </div>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight flex flex-wrap items-center gap-2">
              <span>Menu Operasional</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                {allowedModules.length} Modul
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Pilih modul untuk memulai pencatatan dan pengelolaan data harian.
            </p>
          </div>
        </div>

        {allowedModules.length === 0 ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-8 text-center text-amber-900 max-w-xl mx-auto space-y-3">
            <ShieldAlert aria-hidden="true" className="w-10 h-10 text-amber-700 mx-auto" />
            <h3 className="font-bold text-base">Belum Ada Izin Menu</h3>
            <p className="text-xs text-amber-800 leading-relaxed">
              Akun Anda saat ini belum memiliki izin akses ke modul transaksi. Hubungi Administrator atau Manager untuk mengaktifkan hak akses yang diperlukan.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allowedModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.path}
                  to={mod.path}
                  className={`group bg-white rounded-2xl p-5 border border-slate-200 shadow-sm transition-colors flex flex-col justify-between min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${mod.hoverBorder} hover:shadow-md`}
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${mod.bgColor} ${mod.iconColor} border ${mod.borderColor}`}
                      >
                        <Icon aria-hidden="true" className="w-5 h-5" />
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 truncate">
                        {mod.badge}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors text-sm sm:text-base">
                        {mod.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-700 group-hover:text-emerald-700">
                    <span>Buka Modul</span>
                    <ArrowRight aria-hidden="true" className="w-4 h-4 shrink-0" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-start sm:items-center gap-3 text-xs text-slate-600 shadow-sm">
        <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
          <ShieldCheck aria-hidden="true" className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="font-bold text-slate-900">Pencatatan Audit Trail</p>
          <p className="text-slate-600 text-xs mt-0.5">
            Setiap pencatatan transaksi, perubahan harga, dan mutasi stok tersimpan dalam log aktivitas sistem.
          </p>
        </div>
      </div>
    </div>
  );
};
