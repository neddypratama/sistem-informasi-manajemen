import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { ExportButtonGroup } from '../../components/ExportButtonGroup';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import { exportToExcel, formatRupiah } from '../../lib/export-utils';
import { Plus, Trash2, CheckCircle2, ShoppingCart } from 'lucide-react';

interface CartItem {
  barangId: number;
  barangName: string;
  qty: number;
  hargaSatuan: number;
}

export const PenjualanPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [clientId, setClientId] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'TUNAI' | 'TRANSFER' | 'KREDIT_BON'>('KREDIT_BON');
  const [paymentAccountId, setPaymentAccountId] = useState<number>(46);
  const [keterangan, setKeterangan] = useState('');
  const [diskon, setDiskon] = useState(0);
  const [items, setItems] = useState<CartItem[]>([]);

  // Item form inputs
  const [selectedBarangId, setSelectedBarangId] = useState<number | ''>('');
  const [qty, setQty] = useState<number>(0);
  const [hargaSatuan, setHargaSatuan] = useState<number>(0);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch clients (Pedagang)
  const {
    data: clientsData,
    isLoading: loadingClients,
    isError: isClientsError,
    error: clientsError,
    refetch: refetchClients,
  } = useQuery({
    queryKey: ['clientsList'],
    queryFn: async () => {
      const res: any = await apiClient.get('/master/clients?limit=2000');
      return res.data;
    },
  });

  // Fetch barangs
  const {
    data: barangsData,
    isLoading: loadingBarangs,
    isError: isBarangsError,
    error: barangsError,
    refetch: refetchBarangs,
  } = useQuery({
    queryKey: ['barangsList'],
    queryFn: async () => {
      const res: any = await apiClient.get('/master/barangs?limit=200');
      return res.data;
    },
  });

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBarangId || qty <= 0 || hargaSatuan <= 0) {
      setErrorMessage('Pilih barang serta isi jumlah dan harga satuan lebih dari 0.');
      return;
    }

    const b = barangsData?.find((item: any) => item.id === Number(selectedBarangId));
    const newItem: CartItem = {
      barangId: Number(selectedBarangId),
      barangName: b?.name || `Barang #${selectedBarangId}`,
      qty,
      hargaSatuan,
    };

    setItems([...items, newItem]);
    setErrorMessage(null);
    setSelectedBarangId('');
    setQty(0);
    setHargaSatuan(0);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
    setErrorMessage(null);
  };

  const subtotal = items.reduce((acc, curr) => acc + curr.qty * curr.hargaSatuan, 0);
  const grandTotal = Math.max(0, subtotal - diskon);

  const mutation = useMutation({
    mutationFn: async (payload: any) => {
      return apiClient.post('/transaksi/penjualan', payload);
    },
    onSuccess: (res: any) => {
      const invoice = res?.data?.invoice || res?.invoice;
      setSuccessMessage(
        invoice
          ? `Transaksi penjualan ${invoice} berhasil disimpan dan dicatat ke jurnal.`
          : 'Transaksi penjualan berhasil disimpan dan dicatat ke jurnal.',
      );
      setErrorMessage(null);
      setItems([]);
      setDiskon(0);
      setKeterangan('');
      queryClient.invalidateQueries({ queryKey: ['neraca'] });
      queryClient.invalidateQueries({ queryKey: ['stockSummary'] });
    },
    onError: (err: any) => {
      const raw = err?.response?.data?.message ?? err?.message ?? (typeof err === 'string' ? err : '');
      const detail = Array.isArray(raw)
        ? raw.join(', ')
        : typeof raw === 'string' && raw.trim()
        ? raw
        : 'Server gagal memproses transaksi penjualan.';
      setErrorMessage(
        `${detail} Data keranjang dan form Anda tetap tersimpan; periksa kembali stok FIFO atau input lalu coba simpan ulang.`,
      );
      setSuccessMessage(null);
    },
  });

  const handleSubmitTransaksi = () => {
    if (items.length === 0) {
      setErrorMessage('Tambahkan minimal 1 item barang ke keranjang sebelum menyimpan.');
      return;
    }
    setErrorMessage(null);

    const payload = {
      type: 'PENJUALAN',
      paymentMethod,
      paymentAccountId,
      clientId: clientId ? Number(clientId) : undefined,
      diskon,
      keterangan,
      items: items.map((it) => ({
        barangId: it.barangId,
        qty: it.qty,
        hargaSatuan: it.hargaSatuan,
      })),
    };

    mutation.mutate(payload);
  };

  const handleExportCartExcel = () => {
    if (items.length === 0) return;
    exportToExcel({
      filename: `Draft_Keranjang_Penjualan_${new Date().toISOString().slice(0, 10)}`,
      sheetName: 'Keranjang Penjualan',
      title: `DRAFT KERANJANG PENJUALAN POS`,
      columns: [
        { header: 'No', key: '_index', width: 6 },
        { header: 'Nama Barang', key: 'barangName', width: 30 },
        { header: 'Qty', key: 'qty', width: 14 },
        { header: 'Harga Satuan (Rp)', key: 'hargaSatuan', width: 18 },
        { header: 'Subtotal (Rp)', key: 'subtotal', width: 20 },
      ],
      data: items.map((it) => ({
        barangName: it.barangName,
        qty: it.qty,
        hargaSatuan: it.hargaSatuan,
        subtotal: it.qty * it.hargaSatuan,
      })),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <ShoppingCart aria-hidden="true" className="w-6 h-6 text-emerald-600 shrink-0" />
            <span>Transaksi Penjualan Telur &amp; Produk</span>
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Pencatatan nota penjualan dengan alokasi stok FIFO dan pencatatan jurnal umum.
          </p>
        </div>
      </div>

      {isClientsError && (
        <QueryErrorAlert
          title="Gagal memuat daftar pelanggan"
          error={clientsError}
          onRetry={() => void refetchClients()}
        />
      )}

      {isBarangsError && (
        <QueryErrorAlert
          title="Gagal memuat daftar barang"
          error={barangsError}
          onRetry={() => void refetchBarangs()}
        />
      )}

      {successMessage && (
        <div
          role="status"
          className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 flex items-center gap-3 text-sm"
        >
          <CheckCircle2 aria-hidden="true" className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <QueryErrorAlert title="Transaksi belum tersimpan" error={errorMessage} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Kolom Kiri: Form Input Item */}
        <div className="lg:col-span-2 min-w-0 space-y-6">
          {/* Header Data */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">1. Informasi Nota Penjualan</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="penjualan-client" className="block text-xs font-semibold text-slate-600 mb-1">
                  Pelanggan / Pedagang
                </label>
                <select
                  id="penjualan-client"
                  value={clientId}
                  disabled={loadingClients}
                  onChange={(e) => setClientId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-50"
                >
                  <option value="">
                    {loadingClients ? 'Memuat daftar pelanggan...' : '-- Pilih Pedagang / Pelanggan --'}
                  </option>
                  {clientsData?.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label htmlFor="penjualan-payment-method" className="block text-xs font-semibold text-slate-600 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  id="penjualan-payment-method"
                  value={paymentMethod}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                    const val = e.target.value as 'TUNAI' | 'TRANSFER' | 'KREDIT_BON';
                    setPaymentMethod(val);
                    if (val === 'KREDIT_BON') setPaymentAccountId(46);
                    else if (val === 'TUNAI') setPaymentAccountId(64);
                    else if (val === 'TRANSFER') setPaymentAccountId(66);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium mb-2"
                >
                  <option value="KREDIT_BON">Bon Kredit (Piutang Pedagang)</option>
                  <option value="TUNAI">Kas Tunai (Lunas)</option>
                  <option value="TRANSFER">Transfer Bank (Lunas)</option>
                </select>

                {paymentMethod === 'TUNAI' && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs">
                    <label htmlFor="penjualan-kas-account" className="text-[10px] text-slate-500 font-bold block uppercase">
                      Akun Kas Penerima:
                    </label>
                    <select
                      id="penjualan-kas-account"
                      value={paymentAccountId}
                      onChange={(e) => setPaymentAccountId(Number(e.target.value))}
                      className="w-full mt-1 border border-slate-200 rounded p-1 text-xs bg-white font-medium"
                    >
                      <option value={64}>[1-1001] Kas Tunai (Pusat)</option>
                      <option value={71}>[1-1002] Kas Deby</option>
                    </select>
                  </div>
                )}

                {paymentMethod === 'TRANSFER' && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 text-xs">
                    <label htmlFor="penjualan-bank-account" className="text-[10px] text-blue-700 font-bold block uppercase">
                      Rekening Bank Penerima:
                    </label>
                    <select
                      id="penjualan-bank-account"
                      value={paymentAccountId}
                      onChange={(e) => setPaymentAccountId(Number(e.target.value))}
                      className="w-full mt-1 border border-blue-200 rounded p-1 text-xs bg-white font-medium"
                    >
                      <option value={66}>[1-1004] Bank BCA Masduki</option>
                      <option value={65}>[1-1003] Bank BCA Binti Wasilah</option>
                      <option value={67}>[1-1005] Bank BRI Binti Wasilah</option>
                      <option value={68}>[1-1006] Bank BRI Masduki</option>
                      <option value={70}>[1-1008] Bank BNI Bima Pratama</option>
                      <option value={69}>[1-1007] Bank BNI Binti Wasilah</option>
                    </select>
                  </div>
                )}

                {paymentMethod === 'KREDIT_BON' && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-800">
                    <span className="font-bold block">Akun Piutang:</span>
                    <span>[1-1020] Piutang Pedagang (ID 46). Dicatat ke saldo piutang pelanggan saat transaksi disimpan.</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Form Tambah Item */}
          <form onSubmit={handleAddItem} className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">2. Rincian Barang &amp; Kuantitas</h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1 min-w-0">
                <label htmlFor="penjualan-barang" className="block text-xs font-semibold text-slate-600 mb-1">
                  Pilih Barang
                </label>
                <select
                  id="penjualan-barang"
                  required
                  disabled={loadingBarangs}
                  value={selectedBarangId}
                  onChange={(e) => setSelectedBarangId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-50"
                >
                  <option value="">
                    {loadingBarangs ? 'Memuat barang...' : '-- Pilih Barang --'}
                  </option>
                  {barangsData?.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.jenis?.name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label htmlFor="penjualan-qty" className="block text-xs font-semibold text-slate-600 mb-1">
                  Jumlah (Kg / Sak / Pcs)
                </label>
                <input
                  id="penjualan-qty"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={qty || ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? 0 : Number(e.target.value);
                    if (Number.isFinite(val)) setQty(val);
                  }}
                  placeholder="Contoh: 150.5"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="penjualan-harga" className="block text-xs font-semibold text-slate-600 mb-1">
                  Harga Satuan (Rp)
                </label>
                <input
                  id="penjualan-harga"
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={hargaSatuan || ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? 0 : Number(e.target.value);
                    if (Number.isFinite(val)) setHargaSatuan(val);
                  }}
                  placeholder="Contoh: 12350.5"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="py-2 px-4 bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Masukkan ke Keranjang</span>
            </button>
          </form>

          {/* Keranjang Item */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-700 tabular-nums">
                Daftar Barang yang Dikeluarkan ({items.length} item)
              </span>
              {items.length > 0 && (
                <ExportButtonGroup onExportExcel={handleExportCartExcel} excelLabel="Export Keranjang" />
              )}
            </div>
            {items.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada barang dalam keranjang. Pilih barang di atas untuk menambahkan ke daftar penjualan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="p-3">Nama Barang</th>
                      <th className="p-3 text-right">Qty</th>
                      <th className="p-3 text-right">Harga Satuan</th>
                      <th className="p-3 text-right">Subtotal</th>
                      <th className="p-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((it, idx) => (
                      <tr key={`${it.barangId}-${idx}`} className="hover:bg-slate-50">
                        <td className="p-3 font-medium text-slate-800">{it.barangName}</td>
                        <td className="p-3 text-right font-mono tabular-nums whitespace-nowrap">{it.qty}</td>
                        <td className="p-3 text-right font-mono tabular-nums whitespace-nowrap">{formatRupiah(it.hargaSatuan)}</td>
                        <td className="p-3 text-right font-bold text-slate-800 font-mono tabular-nums whitespace-nowrap">
                          {formatRupiah(it.qty * it.hargaSatuan)}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            aria-label={`Hapus ${it.barangName} dari keranjang`}
                            title="Hapus item"
                            className="text-rose-500 hover:text-rose-700 p-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 aria-hidden="true" className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan: Summary & Checkout */}
        <div className="min-w-0 space-y-6">
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">3. Ringkasan Pembayaran</h3>

            <div className="space-y-3 pt-2 text-sm">
              <div className="flex justify-between gap-2 text-slate-600">
                <span>Subtotal Barang:</span>
                <span className="font-mono font-medium tabular-nums">{formatRupiah(subtotal)}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label htmlFor="penjualan-diskon" className="text-slate-600">
                  Diskon / Potongan:
                </label>
                <input
                  id="penjualan-diskon"
                  type="number"
                  min="0"
                  value={diskon || ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? 0 : Number(e.target.value);
                    if (Number.isFinite(val)) setDiskon(Math.max(0, val));
                  }}
                  placeholder="0"
                  className="w-32 px-2 py-1 text-right border border-slate-200 rounded font-mono tabular-nums text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-between items-center gap-2">
                <span className="font-bold text-base text-slate-800">Total Akhir:</span>
                <span className="text-xl font-extrabold text-emerald-700 font-mono tabular-nums">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <label htmlFor="penjualan-keterangan" className="block text-xs font-semibold text-slate-600 mb-1">
                Catatan Tambahan
              </label>
              <textarea
                id="penjualan-keterangan"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Pengiriman via armada truk L300..."
                rows={3}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleSubmitTransaksi}
              disabled={mutation.isPending || items.length === 0}
              className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 text-sm cursor-pointer disabled:cursor-not-allowed"
            >
              <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>{mutation.isPending ? 'Menyimpan Transaksi...' : 'Selesaikan Transaksi Penjualan'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
