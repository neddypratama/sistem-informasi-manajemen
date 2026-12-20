import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { useAuthStore, hasPermission } from '../../stores/auth.store';
import { ExportButtonGroup } from '../../components/ExportButtonGroup';
import { SearchableBarangSelect } from '../../components/SearchableBarangSelect';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';
import { exportToExcel, formatDateIndo, formatRupiah } from '../../lib/export-utils';
import {
  ClipboardCheck,
  Plus,
  Search,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Boxes,
  Egg,
  Wheat,
  Pill,
  Layers,
  RefreshCw,
  FileText,
  X,
  Eye,
  ShieldCheck,
  Edit2,
  Trash2,
  BarChart3,
  Download,
  CalendarRange,
} from 'lucide-react';

interface OpnameRecord {
  id: number;
  nomorOpname: string;
  tanggal: string;
  jenisOpname: 'TELUR' | 'PAKAN' | 'OBAT' | 'TRAY';
  barangId: number;
  barangName: string;
  satuan: string;
  userName: string;
  stokSistem: number;
  stokFisik: number;
  selisih: number;
  hpp: number;
  totalNilai: number;
  keterangan?: string;
  selisihStok: number;
  bentes: number;
  ceplok: number;
  prok: number;
  kotor: number;
  jumbo: number;
  barangPakai: number;
  pemakaianTray: number;
  nomorJurnal?: string;
  jurnalDetails?: {
    kategoriName: string;
    debit: number;
    kredit: number;
  }[];
}

export const StokOpnamePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canUpdate = hasPermission(user, ['stok_opname:update', 'stok:opname']);
  const canDelete = hasPermission(user, ['stok_opname:delete', 'stok:opname']);
  const todayStr = new Date().toISOString().slice(0, 10);

  // Tab View: 'LIST', 'CREATE', or 'MONITORING'
  const [activeTab, setActiveTab] = useState<'LIST' | 'CREATE' | 'MONITORING'>('LIST');

  // Filter States (Tab Riwayat)
  const [filterKomoditas, setFilterKomoditas] = useState<string>('ALL');
  const [filterSearch, setFilterSearch] = useState<string>('');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');

  // Monitoring Susut States (Tab Monitoring Bulanan)
  const [monitoringStartDate, setMonitoringStartDate] = useState<string>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
  });
  const [monitoringEndDate, setMonitoringEndDate] = useState<string>(todayStr);
  const [monitoringKomoditas, setMonitoringKomoditas] = useState<string>('ALL');
  const [monitoringSearch, setMonitoringSearch] = useState<string>('');

  // Selected Opname for Journal Modal
  const [selectedOpnameForJournal, setSelectedOpnameForJournal] = useState<OpnameRecord | null>(null);

  // Form State for CREATE
  const [formKomoditas, setFormKomoditas] = useState<'TELUR' | 'PAKAN' | 'OBAT' | 'TRAY'>('TELUR');
  const [formBarangId, setFormBarangId] = useState<string>('');
  const [formTanggal, setFormTanggal] = useState<string>(todayStr);
  const [formKeterangan, setFormKeterangan] = useState<string>('');
  const [formCustomHpp, setFormCustomHpp] = useState<string>('');

  // Telur Susut & Selisih Inputs
  const [formSelisihStok, setFormSelisihStok] = useState<string>('');
  const [formBentes, setFormBentes] = useState<string>('');
  const [formCeplok, setFormCeplok] = useState<string>('');
  const [formProk, setFormProk] = useState<string>('');
  const [formKotor, setFormKotor] = useState<string>('');
  const [formJumbo, setFormJumbo] = useState<string>('');
  const [formStokFisikUtuh, setFormStokFisikUtuh] = useState<string>('');

  // Pakan / Obat Inputs
  const [formBarangPakai, setFormBarangPakai] = useState<string>('');
  const [formStokFisikBagus, setFormStokFisikBagus] = useState<string>('');

  // Tray Inputs
  const [formPemakaianTray, setFormPemakaianTray] = useState<string>('');

  // Edit Opname State
  const [editOpname, setEditOpname] = useState<OpnameRecord | null>(null);
  const [editTanggal, setEditTanggal] = useState<string>('');
  const [editKeterangan, setEditKeterangan] = useState<string>('');
  const [editCustomHpp, setEditCustomHpp] = useState<string>('');
  const [editSelisihStok, setEditSelisihStok] = useState<string>('');
  const [editBentes, setEditBentes] = useState<string>('');
  const [editCeplok, setEditCeplok] = useState<string>('');
  const [editProk, setEditProk] = useState<string>('');
  const [editKotor, setEditKotor] = useState<string>('');
  const [editJumbo, setEditJumbo] = useState<string>('');
  const [editBarangPakai, setEditBarangPakai] = useState<string>('');
  const [editPemakaianTray, setEditPemakaianTray] = useState<string>('');

  // Delete Opname State
  const [deleteOpname, setDeleteOpname] = useState<OpnameRecord | null>(null);

  // Toast / Alert Notification
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  // 1. Fetch All Barangs for select options
  const {
    data: barangsData,
    isError: isErrorBarangs,
    error: errorBarangs,
    refetch: refetchBarangs,
  } = useQuery({
    queryKey: ['masterBarangsAll'],
    queryFn: async () => {
      const res: any = await apiClient.get('/master/barangs?limit=500');
      return res.data || [];
    },
  });

  // Filter barangs based on selected commodity
  const filteredBarangList = useMemo(() => {
    if (!barangsData) return [];
    return barangsData.filter((b: any) => {
      const jenis = (b.jenis?.name || '').toLowerCase();
      if (formKomoditas === 'TELUR') {
        return jenis.includes('telur');
      } else if (formKomoditas === 'PAKAN') {
        return jenis.includes('pakan') || jenis.includes('sentrat') || jenis.includes('curah');
      } else if (formKomoditas === 'OBAT') {
        return jenis.includes('obat');
      } else if (formKomoditas === 'TRAY') {
        return jenis.includes('tray');
      }
      return true;
    });
  }, [barangsData, formKomoditas]);

  // 2. Fetch stock summary for current item to get stock & average HPP
  const {
    data: stockSummaryData,
    isLoading: isLoadingStock,
    isError: isErrorStock,
    error: errorStock,
    refetch: refetchStock,
  } = useQuery({
    queryKey: ['stockSummaryOpname'],
    queryFn: async () => {
      const res: any = await apiClient.get('/inventory/summary');
      return Array.isArray(res) ? res : (res?.data || []);
    },
  });

  // Active selected barang item & stock metrics
  const selectedBarangItem = useMemo(() => {
    if (!formBarangId || !stockSummaryData) return null;
    return stockSummaryData.find((s: any) => Number(s.barangId || s.id) === Number(formBarangId)) || null;
  }, [formBarangId, stockSummaryData]);

  const currentStokSistem = Number(selectedBarangItem?.totalStok ?? selectedBarangItem?.totalQty ?? 0);
  const currentHPP = Number(selectedBarangItem?.hargaRataRata || (currentStokSistem > 0 ? (selectedBarangItem?.nilaiStok || 0) / currentStokSistem : 0));
  const currentSatuan = selectedBarangItem?.satuan || 'Kg';

  // Effective HPP: custom user input if provided, otherwise fallback to current stock average HPP
  const effectiveHPP = useMemo(() => {
    if (formCustomHpp !== '' && !isNaN(Number(formCustomHpp))) {
      return Number(formCustomHpp);
    }
    return currentHPP;
  }, [formCustomHpp, currentHPP]);

  // Sync formCustomHpp when item changes
  useEffect(() => {
    if (currentHPP > 0) {
      setFormCustomHpp(String(currentHPP));
    } else {
      setFormCustomHpp('');
    }
  }, [currentHPP, formBarangId]);

  // 3. Fetch Opname History
  const {
    data: opnameHistoryResponse,
    isLoading: isLoadingHistory,
    isError: isErrorHistory,
    error: errorHistory,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['opnameHistory', filterKomoditas, filterStartDate, filterEndDate, filterSearch],
    queryFn: async () => {
      let url = '/inventory/opname?limit=100';
      if (filterKomoditas !== 'ALL') url += `&jenisOpname=${filterKomoditas}`;
      if (filterStartDate) url += `&startDate=${filterStartDate}`;
      if (filterEndDate) url += `&endDate=${filterEndDate}`;
      if (filterSearch) url += `&search=${encodeURIComponent(filterSearch)}`;
      const res: any = await apiClient.get(url);
      return res.data || [];
    },
  });

  const opnameHistoryList: OpnameRecord[] = useMemo(() => {
    const list: OpnameRecord[] = Array.isArray(opnameHistoryResponse)
      ? opnameHistoryResponse
      : Array.isArray((opnameHistoryResponse as any)?.items)
      ? (opnameHistoryResponse as any).items
      : [];
    if (!filterSearch) return list;
    const q = filterSearch.toLowerCase();
    return list.filter(
      (item) =>
        item.nomorOpname.toLowerCase().includes(q) ||
        item.barangName.toLowerCase().includes(q) ||
        (item.nomorJurnal && item.nomorJurnal.toLowerCase().includes(q))
    );
  }, [opnameHistoryResponse, filterSearch]);

  // Real-time Calculation for Create Tab
  const selisihStokNum = Number(formSelisihStok || 0);
  const bentesNum = Number(formBentes || 0);
  const ceplokNum = Number(formCeplok || 0);
  const prokNum = Number(formProk || 0);
  const kotorNum = Number(formKotor || 0);
  const jumboNum = Number(formJumbo || 0);
  const barangPakaiNum = Number(formBarangPakai || 0);
  const pemakaianTrayNum = Number(formPemakaianTray || 0);

  const totalQtyPengurangan = useMemo(() => {
    let sum = selisihStokNum < 0 ? Math.abs(selisihStokNum) : 0;
    if (formKomoditas === 'TELUR') {
      sum += (bentesNum > 0 ? bentesNum : 0) +
        (ceplokNum > 0 ? ceplokNum : 0) +
        (prokNum > 0 ? prokNum : 0) +
        (kotorNum > 0 ? kotorNum : 0) +
        (jumboNum > 0 ? jumboNum : 0);
    } else if (formKomoditas === 'PAKAN' || formKomoditas === 'OBAT') {
      sum += barangPakaiNum > 0 ? barangPakaiNum : 0;
    } else if (formKomoditas === 'TRAY') {
      sum += pemakaianTrayNum > 0 ? pemakaianTrayNum : 0;
    }
    return sum;
  }, [formKomoditas, selisihStokNum, bentesNum, ceplokNum, prokNum, kotorNum, jumboNum, barangPakaiNum, pemakaianTrayNum]);

  const totalQtyPenambahan = useMemo(() => {
    let sum = selisihStokNum > 0 ? selisihStokNum : 0;
    if (formKomoditas === 'TELUR') {
      sum += (bentesNum < 0 ? Math.abs(bentesNum) : 0) +
        (ceplokNum < 0 ? Math.abs(ceplokNum) : 0) +
        (prokNum < 0 ? Math.abs(prokNum) : 0) +
        (kotorNum < 0 ? Math.abs(kotorNum) : 0) +
        (jumboNum < 0 ? Math.abs(jumboNum) : 0);
    } else if (formKomoditas === 'PAKAN' || formKomoditas === 'OBAT') {
      sum += barangPakaiNum < 0 ? Math.abs(barangPakaiNum) : 0;
    } else if (formKomoditas === 'TRAY') {
      sum += pemakaianTrayNum < 0 ? Math.abs(pemakaianTrayNum) : 0;
    }
    return sum;
  }, [formKomoditas, selisihStokNum, bentesNum, ceplokNum, prokNum, kotorNum, jumboNum, barangPakaiNum, pemakaianTrayNum]);

  const netPerubahanStok = totalQtyPenambahan - totalQtyPengurangan;
  const estimatedStokFisik = Math.max(0, currentStokSistem + netPerubahanStok);
  const totalNilaiSusut = (totalQtyPengurangan + totalQtyPenambahan) * effectiveHPP;

  // Live Jurnal Simulation Preview
  const previewJurnalLines = useMemo(() => {
    const lines: { akun: string; debit: number; kredit: number; ref: string }[] = [];
    const currentHPP = effectiveHPP;
    const persediaanName =
      formKomoditas === 'TELUR'
        ? 'Persediaan Stok Telur (Kat. 59)'
        : formKomoditas === 'PAKAN'
        ? 'Persediaan Stok Pakan (Kat. 60)'
        : formKomoditas === 'OBAT'
        ? 'Persediaan Stok Obat-Obatan (Kat. 61)'
        : 'Persediaan Stok Tray (Kat. 62)';

    // 1. Selisih Stok Fisik vs Sistem Umum (Kat. 88 Penyesuaian Stok)
    if (selisihStokNum < 0) {
      const val = Math.abs(selisihStokNum) * currentHPP;
      lines.push({ akun: 'Beban Penyesuaian Stok (Kat. 88)', debit: val, kredit: 0, ref: `Selisih Kurang ${Math.abs(selisihStokNum)} ${currentSatuan} × HPP` });
      lines.push({ akun: persediaanName, debit: 0, kredit: val, ref: `Pengurangan Persediaan Fisik` });
    } else if (selisihStokNum > 0) {
      const val = selisihStokNum * currentHPP;
      lines.push({ akun: persediaanName, debit: val, kredit: 0, ref: `Penambahan Persediaan Fisik` });
      lines.push({ akun: 'Penyesuaian Stok (Kat. 88)', debit: 0, kredit: val, ref: `Selisih Tambah ${selisihStokNum} ${currentSatuan} × HPP` });
    }

    if (formKomoditas === 'TELUR') {
      // Bentes
      if (bentesNum > 0) {
        const val = bentesNum * currentHPP;
        lines.push({ akun: 'Beban Telur Bentes (Kat. 27)', debit: val, kredit: 0, ref: `${bentesNum} ${currentSatuan} × HPP` });
        lines.push({ akun: persediaanName, debit: 0, kredit: val, ref: `Susut Telur Bentes` });
      } else if (bentesNum < 0) {
        const val = Math.abs(bentesNum) * currentHPP;
        lines.push({ akun: persediaanName, debit: val, kredit: 0, ref: `Koreksi Pembalikan Bentes` });
        lines.push({ akun: 'Beban Telur Bentes (Kat. 27)', debit: 0, kredit: val, ref: `Pembalikan ${Math.abs(bentesNum)} ${currentSatuan} × HPP` });
      }

      // Ceplok
      if (ceplokNum > 0) {
        const val = ceplokNum * currentHPP;
        lines.push({ akun: 'Beban Telur Ceplok (Kat. 28)', debit: val, kredit: 0, ref: `${ceplokNum} ${currentSatuan} × HPP` });
        lines.push({ akun: persediaanName, debit: 0, kredit: val, ref: `Susut Telur Ceplok` });
      } else if (ceplokNum < 0) {
        const val = Math.abs(ceplokNum) * currentHPP;
        lines.push({ akun: persediaanName, debit: val, kredit: 0, ref: `Koreksi Pembalikan Ceplok` });
        lines.push({ akun: 'Beban Telur Ceplok (Kat. 28)', debit: 0, kredit: val, ref: `Pembalikan ${Math.abs(ceplokNum)} ${currentSatuan} × HPP` });
      }

      // Prok
      if (prokNum > 0) {
        const val = prokNum * currentHPP;
        lines.push({ akun: 'Beban Telur Prok (Kat. 29)', debit: val, kredit: 0, ref: `${prokNum} ${currentSatuan} × HPP` });
        lines.push({ akun: persediaanName, debit: 0, kredit: val, ref: `Susut Telur Prok` });
      } else if (prokNum < 0) {
        const val = Math.abs(prokNum) * currentHPP;
        lines.push({ akun: persediaanName, debit: val, kredit: 0, ref: `Koreksi Pembalikan Prok` });
        lines.push({ akun: 'Beban Telur Prok (Kat. 29)', debit: 0, kredit: val, ref: `Pembalikan ${Math.abs(prokNum)} ${currentSatuan} × HPP` });
      }

      // Kotor
      if (kotorNum > 0) {
        const val = kotorNum * currentHPP;
        lines.push({ akun: 'Beban Telur Kotor (Kat. 40)', debit: val, kredit: 0, ref: `${kotorNum} ${currentSatuan} × HPP` });
        lines.push({ akun: persediaanName, debit: 0, kredit: val, ref: `Susut Telur Kotor` });
      } else if (kotorNum < 0) {
        const val = Math.abs(kotorNum) * currentHPP;
        lines.push({ akun: persediaanName, debit: val, kredit: 0, ref: `Koreksi Pembalikan Kotor (Dibersihkan)` });
        lines.push({ akun: 'Beban Telur Kotor (Kat. 40)', debit: 0, kredit: val, ref: `Pembalikan ${Math.abs(kotorNum)} ${currentSatuan} × HPP` });
      }

      // Jumbo
      if (jumboNum > 0) {
        const val = jumboNum * currentHPP;
        lines.push({ akun: 'Beban Telur Jumbo (Kat. 45)', debit: val, kredit: 0, ref: `${jumboNum} ${currentSatuan} × HPP` });
        lines.push({ akun: persediaanName, debit: 0, kredit: val, ref: `Susut Telur Jumbo` });
      } else if (jumboNum < 0) {
        const val = Math.abs(jumboNum) * currentHPP;
        lines.push({ akun: persediaanName, debit: val, kredit: 0, ref: `Koreksi Pembalikan Jumbo` });
        lines.push({ akun: 'Beban Telur Jumbo (Kat. 45)', debit: 0, kredit: val, ref: `Pembalikan ${Math.abs(jumboNum)} ${currentSatuan} × HPP` });
      }
    } else if (formKomoditas === 'PAKAN' || formKomoditas === 'OBAT') {
      if (barangPakaiNum > 0) {
        const val = barangPakaiNum * currentHPP;
        lines.push({ akun: 'Beban Barang Kadaluarsa / Rusak (Kat. 30)', debit: val, kredit: 0, ref: `${barangPakaiNum} ${currentSatuan} × HPP` });
        lines.push({ akun: persediaanName, debit: 0, kredit: val, ref: `Pemakaian/Susut Fisik` });
      } else if (barangPakaiNum < 0) {
        const val = Math.abs(barangPakaiNum) * currentHPP;
        lines.push({ akun: persediaanName, debit: val, kredit: 0, ref: `Koreksi Pembalikan Barang Pakai` });
        lines.push({ akun: 'Beban Barang Kadaluarsa / Rusak (Kat. 30)', debit: 0, kredit: val, ref: `Pembalikan ${Math.abs(barangPakaiNum)} ${currentSatuan} × HPP` });
      }
    } else if (formKomoditas === 'TRAY') {
      if (pemakaianTrayNum > 0) {
        const val = pemakaianTrayNum * currentHPP;
        lines.push({ akun: 'Beban Tray Terpakai (Kat. 42)', debit: val, kredit: 0, ref: `${pemakaianTrayNum} ${currentSatuan} × HPP` });
        lines.push({ akun: 'Persediaan Stok Tray (Kat. 62)', debit: 0, kredit: val, ref: `Pemakaian Tray` });
      } else if (pemakaianTrayNum < 0) {
        const val = Math.abs(pemakaianTrayNum) * currentHPP;
        lines.push({ akun: 'Persediaan Stok Tray (Kat. 62)', debit: val, kredit: 0, ref: `Koreksi Pembalikan Tray` });
        lines.push({ akun: 'Beban Tray Terpakai (Kat. 42)', debit: 0, kredit: val, ref: `Pembalikan ${Math.abs(pemakaianTrayNum)} ${currentSatuan} × HPP` });
      }
    }
    return lines;
  }, [formKomoditas, selisihStokNum, bentesNum, ceplokNum, prokNum, kotorNum, jumboNum, barangPakaiNum, pemakaianTrayNum, effectiveHPP, currentSatuan]);

  // 4. Mutation to Save Opname
  const createOpnameMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res: any = await apiClient.post('/inventory/opname', payload);
      return res.data;
    },
    onSuccess: (data) => {
      showNotification('success', `Stok Opname ${data?.nomorOpname || ''} berhasil disimpan dan jurnal penyesuaian dicatat.`);
      queryClient.invalidateQueries({ queryKey: ['opnameHistory'] });
      queryClient.invalidateQueries({ queryKey: ['stockSummaryOpname'] });
      queryClient.invalidateQueries({ queryKey: ['stockGrid'] });
      // Reset form
      setFormBarangId('');
      setFormSelisihStok('');
      setFormBentes('');
      setFormCeplok('');
      setFormProk('');
      setFormKotor('');
      setFormJumbo('');
      setFormStokFisikUtuh('');
      setFormBarangPakai('');
      setFormStokFisikBagus('');
      setFormPemakaianTray('');
      setFormKeterangan('');
      // Switch back to list tab
      setActiveTab('LIST');
    },
    onError: (err: any) => {
      showNotification('error', err?.response?.data?.message || err.message || 'Gagal menyimpan stok opname.');
    },
  });

  const handleSubmitOpname = (e: React.FormEvent) => {
    e.preventDefault();
    if (isErrorStock || isLoadingStock) {
      showNotification('error', 'Data stok sistem belum siap. Muat ulang ringkasan stok sebelum menyimpan opname.');
      return;
    }
    if (!formBarangId) {
      showNotification('error', 'Silakan pilih barang yang akan di-opname!');
      return;
    }
    let finalStokFisik = estimatedStokFisik;
    if (formKomoditas === 'TELUR' && formStokFisikUtuh) {
      finalStokFisik = Number(formStokFisikUtuh);
    } else if ((formKomoditas === 'PAKAN' || formKomoditas === 'OBAT') && formStokFisikBagus) {
      finalStokFisik = Number(formStokFisikBagus);
    } else if (formKomoditas === 'TRAY' && formStokFisikBagus) {
      finalStokFisik = Number(formStokFisikBagus);
    }

    if (finalStokFisik < 0) {
      showNotification('error', `Kuantitas stok fisik (${finalStokFisik} ${currentSatuan}) tidak boleh bernilai negatif. Mohon periksa kembali inputan fisik Anda.`);
      return;
    }

    const payload: any = {
      barangId: Number(formBarangId),
      tanggal: formTanggal,
      keterangan: formKeterangan || undefined,
      stokFisik: finalStokFisik,
      customHpp: effectiveHPP > 0 ? effectiveHPP : undefined,
    };

    if (formKomoditas === 'TELUR') {
      payload.selisihStok = selisihStokNum;
      payload.bentes = bentesNum;
      payload.ceplok = ceplokNum;
      payload.prok = prokNum;
      payload.kotor = kotorNum;
      payload.jumbo = jumboNum;
    } else if (formKomoditas === 'PAKAN' || formKomoditas === 'OBAT') {
      payload.selisihStok = selisihStokNum;
      payload.barangPakai = barangPakaiNum;
    } else if (formKomoditas === 'TRAY') {
      payload.selisihStok = selisihStokNum;
      payload.pemakaianTray = pemakaianTrayNum;
    }

    createOpnameMutation.mutate(payload);
  };

  const updateOpnameMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: any }) => {
      const res: any = await apiClient.put(`/inventory/opname/${id}`, payload);
      return res.data;
    },
    onSuccess: (data) => {
      showNotification(
        'success',
        `Stok Opname ${data?.nomorOpname || ''} berhasil diperbarui dan jurnal penyesuaian disinkronkan!`
      );
      queryClient.invalidateQueries({ queryKey: ['opnameHistory'] });
      queryClient.invalidateQueries({ queryKey: ['opnameMonitoring'] });
      queryClient.invalidateQueries({ queryKey: ['stockSummaryOpname'] });
      queryClient.invalidateQueries({ queryKey: ['stockGrid'] });
      setEditOpname(null);
    },
    onError: (err: any) => {
      showNotification(
        'error',
        err?.response?.data?.message || err.message || 'Gagal mengubah stok opname.'
      );
    },
  });

  const deleteOpnameMutation = useMutation({
    mutationFn: async (id: number) => {
      const res: any = await apiClient.delete(`/inventory/opname/${id}`);
      return res.data;
    },
    onSuccess: () => {
      showNotification(
        'success',
        'Stok Opname berhasil dibatalkan/dihapus dan persediaan/jurnal telah dipulihkan!'
      );
      queryClient.invalidateQueries({ queryKey: ['opnameHistory'] });
      queryClient.invalidateQueries({ queryKey: ['opnameMonitoring'] });
      queryClient.invalidateQueries({ queryKey: ['stockSummaryOpname'] });
      queryClient.invalidateQueries({ queryKey: ['stockGrid'] });
      setDeleteOpname(null);
    },
    onError: (err: any) => {
      showNotification(
        'error',
        err?.response?.data?.message || err.message || 'Gagal menghapus stok opname.'
      );
    },
  });

  const handleOpenEdit = (item: OpnameRecord) => {
    updateOpnameMutation.reset();
    setEditOpname(item);
    setEditTanggal(item.tanggal ? item.tanggal.slice(0, 10) : todayStr);
    setEditKeterangan(item.keterangan || '');
    setEditCustomHpp(item.hpp ? String(item.hpp) : '');
    setEditSelisihStok(item.selisihStok !== 0 ? String(item.selisihStok) : '');
    setEditBentes(item.bentes !== 0 ? String(item.bentes) : '');
    setEditCeplok(item.ceplok !== 0 ? String(item.ceplok) : '');
    setEditProk(item.prok !== 0 ? String(item.prok) : '');
    setEditKotor(item.kotor !== 0 ? String(item.kotor) : '');
    setEditJumbo(item.jumbo !== 0 ? String(item.jumbo) : '');
    setEditBarangPakai(item.barangPakai !== 0 ? String(item.barangPakai) : '');
    setEditPemakaianTray(item.pemakaianTray !== 0 ? String(item.pemakaianTray) : '');
  };

  const handleSubmitEditOpname = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOpname) return;

    updateOpnameMutation.mutate({
      id: editOpname.id,
      payload: {
        tanggal: editTanggal,
        keterangan: editKeterangan,
        customHpp: Number(editCustomHpp) > 0 ? Number(editCustomHpp) : undefined,
        selisihStok: Number(editSelisihStok || 0),
        bentes: Number(editBentes || 0),
        ceplok: Number(editCeplok || 0),
        prok: Number(editProk || 0),
        kotor: Number(editKotor || 0),
        jumbo: Number(editJumbo || 0),
        barangPakai: Number(editBarangPakai || 0),
        pemakaianTray: Number(editPemakaianTray || 0),
      },
    });
  };

  const handleExportExcel = () => {
    if (!opnameHistoryList || opnameHistoryList.length === 0) {
      showNotification('error', 'Tidak ada riwayat stok opname untuk diekspor.');
      return;
    }

    const rows = opnameHistoryList.map((op: any) => ({
      nomorOpname: op.nomorOpname,
      tanggal: formatDateIndo(op.tanggal),
      jenisOpname: op.jenisOpname,
      barangName: op.barangName,
      stokSistem: Number(op.stokSistem) || 0,
      stokFisik: Number(op.stokFisik) || 0,
      selisih: Number(op.selisih) || 0,
      satuan: op.satuan || '-',
      hpp: Number(op.hpp) || 0,
      totalNilai: Number(op.totalNilai) || 0,
      keterangan: op.keterangan || '-',
      nomorJurnal: op.nomorJurnal || '-',
      userName: op.userName || 'Petugas',
    }));

    exportToExcel({
      filename: `Riwayat_Stok_Opname_${new Date().toISOString().slice(0, 10)}`,
      sheetName: 'Stok Opname',
      title: `RIWAYAT PENYESUAIAN STOK OPNAME FISIK GUDANG`,
      columns: [
        { header: 'No', key: '_index', width: 6 },
        { header: 'No. Opname', key: 'nomorOpname', width: 18 },
        { header: 'Tanggal', key: 'tanggal', width: 14 },
        { header: 'Komoditas', key: 'jenisOpname', width: 14 },
        { header: 'Nama Barang', key: 'barangName', width: 28 },
        { header: 'Stok Sistem', key: 'stokSistem', width: 14 },
        { header: 'Stok Fisik', key: 'stokFisik', width: 14 },
        { header: 'Selisih', key: 'selisih', width: 14 },
        { header: 'Satuan', key: 'satuan', width: 10 },
        { header: 'HPP (Rp)', key: 'hpp', width: 16 },
        { header: 'Nilai Selisih (Rp)', key: 'totalNilai', width: 20 },
        { header: 'No. Jurnal', key: 'nomorJurnal', width: 18 },
        { header: 'Petugas', key: 'userName', width: 16 },
        { header: 'Keterangan', key: 'keterangan', width: 30 },
      ],
      data: rows,
    });
  };

  // Query Monitoring Susut Bulanan (Tab 3)
  const {
    data: monitoringResponse,
    isLoading: isLoadingMonitoring,
    isError: isErrorMonitoring,
    error: errorMonitoring,
    refetch: refetchMonitoring,
  } = useQuery({
    queryKey: ['opnameMonitoring', monitoringKomoditas, monitoringStartDate, monitoringEndDate],
    queryFn: async () => {
      let url = '/inventory/opname?limit=3000';
      if (monitoringKomoditas !== 'ALL') url += `&jenisOpname=${monitoringKomoditas}`;
      if (monitoringStartDate) url += `&startDate=${monitoringStartDate}`;
      if (monitoringEndDate) url += `&endDate=${monitoringEndDate}`;
      const res: any = await apiClient.get(url);
      return res.data || [];
    },
    enabled: activeTab === 'MONITORING',
  });

  const monitoringRawList: OpnameRecord[] = useMemo(() => {
    if (!monitoringResponse) return [];
    if (Array.isArray(monitoringResponse)) return monitoringResponse;
    if (Array.isArray((monitoringResponse as any)?.data)) return (monitoringResponse as any).data;
    if (Array.isArray((monitoringResponse as any)?.items)) return (monitoringResponse as any).items;
    return [];
  }, [monitoringResponse]);

  // Aggregated Summary per Barang & Overall KPIs
  const monitoringData = useMemo(() => {
    let filtered = monitoringRawList;
    if (monitoringSearch.trim()) {
      const q = monitoringSearch.toLowerCase().trim();
      filtered = filtered.filter(
        (it) =>
          (it.barangName || '').toLowerCase().includes(q) ||
          (it.nomorOpname || '').toLowerCase().includes(q) ||
          (it.keterangan || '').toLowerCase().includes(q)
      );
    }

    const groups: Record<
      number,
      {
        barangId: number;
        barangName: string;
        jenisOpname: string;
        satuan: string;
        totalBentes: number;
        totalCeplok: number;
        totalProk: number;
        totalKotor: number;
        totalJumbo: number;
        totalBarangPakai: number;
        totalPemakaianTray: number;
        totalSelisihStok: number;
        totalNilaiRp: number;
        opnameCount: number;
      }
    > = {};

    let kpiBentes = 0;
    let kpiCeplok = 0;
    let kpiKotor = 0;
    let kpiProkJumbo = 0;
    let kpiTray = 0;
    let kpiBarangPakai = 0;
    let kpiTotalNilai = 0;

    filtered.forEach((op) => {
      const bentes = Number(op.bentes) || 0;
      const ceplok = Number(op.ceplok) || 0;
      const prok = Number(op.prok) || 0;
      const kotor = Number(op.kotor) || 0;
      const jumbo = Number(op.jumbo) || 0;
      const barangPakai = Number(op.barangPakai) || 0;
      const pemakaianTray = Number(op.pemakaianTray) || 0;
      const selisihStok = Number(op.selisihStok) || 0;
      const totalNilai = Number(op.totalNilai) || 0;

      kpiBentes += bentes;
      kpiCeplok += ceplok;
      kpiKotor += kotor;
      kpiProkJumbo += (prok + jumbo);
      kpiTray += pemakaianTray;
      kpiBarangPakai += barangPakai;
      kpiTotalNilai += totalNilai;

      const bid = op.barangId;
      if (!groups[bid]) {
        groups[bid] = {
          barangId: bid,
          barangName: op.barangName || 'Produk',
          jenisOpname: op.jenisOpname,
          satuan: op.satuan || '',
          totalBentes: 0,
          totalCeplok: 0,
          totalProk: 0,
          totalKotor: 0,
          totalJumbo: 0,
          totalBarangPakai: 0,
          totalPemakaianTray: 0,
          totalSelisihStok: 0,
          totalNilaiRp: 0,
          opnameCount: 0,
        };
      }

      groups[bid].totalBentes += bentes;
      groups[bid].totalCeplok += ceplok;
      groups[bid].totalProk += prok;
      groups[bid].totalKotor += kotor;
      groups[bid].totalJumbo += jumbo;
      groups[bid].totalBarangPakai += barangPakai;
      groups[bid].totalPemakaianTray += pemakaianTray;
      groups[bid].totalSelisihStok += selisihStok;
      groups[bid].totalNilaiRp += totalNilai;
      groups[bid].opnameCount += 1;
    });

    const items = Object.values(groups).sort((a, b) => b.totalNilaiRp - a.totalNilaiRp);

    return {
      items,
      rawCount: filtered.length,
      kpis: {
        kpiBentes,
        kpiCeplok,
        kpiKotor,
        kpiProkJumbo,
        kpiTray,
        kpiBarangPakai,
        kpiTotalNilai,
      },
    };
  }, [monitoringRawList, monitoringSearch]);

  const setMonitoringPreset = (preset: 'TODAY' | 'LAST_7' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_YEAR') => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    if (preset === 'TODAY') {
      const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      setMonitoringStartDate(today);
      setMonitoringEndDate(today);
    } else if (preset === 'LAST_7') {
      const past = new Date(now);
      past.setDate(past.getDate() - 7);
      setMonitoringStartDate(`${past.getFullYear()}-${pad(past.getMonth() + 1)}-${pad(past.getDate())}`);
      setMonitoringEndDate(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
    } else if (preset === 'THIS_MONTH') {
      const start = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
      const end = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate())}`;
      setMonitoringStartDate(start);
      setMonitoringEndDate(end);
    } else if (preset === 'LAST_MONTH') {
      const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const start = `${lastMonthDate.getFullYear()}-${pad(lastMonthDate.getMonth() + 1)}-01`;
      const end = `${lastMonthDate.getFullYear()}-${pad(lastMonthDate.getMonth() + 1)}-${pad(new Date(lastMonthDate.getFullYear(), lastMonthDate.getMonth() + 1, 0).getDate())}`;
      setMonitoringStartDate(start);
      setMonitoringEndDate(end);
    } else if (preset === 'THIS_YEAR') {
      setMonitoringStartDate(`${now.getFullYear()}-01-01`);
      setMonitoringEndDate(`${now.getFullYear()}-12-31`);
    }
  };

  const handleExportMonitoringExcel = () => {
    if (!monitoringData.items.length) {
      showNotification('error', 'Tidak ada data monitoring susut untuk diekspor pada rentang tanggal ini.');
      return;
    }

    const rows = monitoringData.items.map((row, idx) => ({
      no: idx + 1,
      barangName: row.barangName,
      jenisOpname: row.jenisOpname,
      satuan: row.satuan,
      totalBentes: row.totalBentes,
      totalCeplok: row.totalCeplok,
      totalProk: row.totalProk,
      totalKotor: row.totalKotor,
      totalJumbo: row.totalJumbo,
      totalPakaiTray: row.totalPemakaianTray || row.totalBarangPakai,
      totalSelisihStok: row.totalSelisihStok,
      totalNilaiRp: row.totalNilaiRp,
      opnameCount: row.opnameCount,
    }));

    exportToExcel({
      filename: `Laporan_Monitoring_Susut_${monitoringStartDate}_sd_${monitoringEndDate}`,
      sheetName: 'Rekap Susut',
      title: `REKAPITULASI LAPORAN MONITORING SUSUT & KERUSAKAN BARANG (${monitoringStartDate} s/d ${monitoringEndDate})`,
      columns: [
        { header: 'No', key: 'no', width: 6 },
        { header: 'Nama Produk / Barang', key: 'barangName', width: 28 },
        { header: 'Komoditas', key: 'jenisOpname', width: 14 },
        { header: 'Satuan', key: 'satuan', width: 10 },
        { header: 'Bentes', key: 'totalBentes', width: 12 },
        { header: 'Ceplok', key: 'totalCeplok', width: 12 },
        { header: 'Prok', key: 'totalProk', width: 12 },
        { header: 'Kotor', key: 'totalKotor', width: 12 },
        { header: 'Jumbo', key: 'totalJumbo', width: 12 },
        { header: 'Pakai / Rusak', key: 'totalPakaiTray', width: 14 },
        { header: 'Selisih Fisik', key: 'totalSelisihStok', width: 14 },
        { header: 'Total Nilai Rugi (Rp)', key: 'totalNilaiRp', width: 20 },
        { header: 'Frekuensi Opname', key: 'opnameCount', width: 16 },
      ],
      data: rows,
    });
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          role={notification.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-xl flex items-center justify-between gap-3 border shadow-sm transition-colors ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {notification.type === 'success' ? (
              <CheckCircle2 aria-hidden="true" className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle aria-hidden="true" className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="text-sm font-medium break-words">{notification.message}</span>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setNotification(null)}
            className="text-slate-500 hover:text-slate-700 p-1 rounded-lg shrink-0 cursor-pointer"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold shrink-0">
              <ClipboardCheck aria-hidden="true" className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-800 tracking-tight">
                Stok Opname &amp; Penyesuaian Fisik
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pencatatan opname berkala &amp; pemisahan susut fisik (Bentes, Ceplok, Prok, Kotor, Jumbo, Barang Pakai, Pemakaian Tray) beserta pencatatan jurnal penyesuaian.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeTab === 'LIST' && (
            <ExportButtonGroup
              onExportExcel={handleExportExcel}
              disabled={isLoadingHistory || isErrorHistory || opnameHistoryList.length === 0}
            />
          )}
          <button
            type="button"
            onClick={() => setActiveTab('LIST')}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'LIST'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileText aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              Riwayat Opname
              {!isErrorHistory && opnameHistoryResponse ? ` (${opnameHistoryList.length})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('MONITORING')}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'MONITORING'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            <BarChart3 aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>Monitoring Susut Bulanan</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CREATE')}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'CREATE'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
            }`}
          >
            <Plus aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>Input Opname Fisik Baru</span>
          </button>
        </div>
      </div>

      {/* TAB 1: INPUT STOK OPNAME BARU */}
      {activeTab === 'CREATE' && (
        <form onSubmit={handleSubmitOpname} className="space-y-6">
          {isErrorBarangs && (
            <QueryErrorAlert title="Gagal memuat daftar barang" error={errorBarangs} onRetry={refetchBarangs} />
          )}
          {isErrorStock && (
            <QueryErrorAlert title="Gagal memuat ringkasan stok gudang" error={errorStock} onRetry={refetchStock} />
          )}

          {/* Step 1: Pilih Komoditas & Barang */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs shrink-0">1</span>
              <span>Pilih Komoditas &amp; Barang yang Diperiksa</span>
            </h3>

            {/* Komoditas Selector Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormKomoditas('TELUR');
                  setFormBarangId('');
                }}
                className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                  formKomoditas === 'TELUR'
                    ? 'border-emerald-500 bg-emerald-50/50 text-emerald-800 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <Egg aria-hidden="true" className="w-6 h-6 text-emerald-600" />
                <span className="text-xs font-bold">Komoditas Telur</span>
                <span className="text-[10px] text-slate-400">Horn, Bebek, Arab, Puyuh</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFormKomoditas('PAKAN');
                  setFormBarangId('');
                }}
                className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                  formKomoditas === 'PAKAN'
                    ? 'border-amber-500 bg-amber-50/50 text-amber-800 ring-2 ring-amber-500/20'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <Wheat aria-hidden="true" className="w-6 h-6 text-amber-600" />
                <span className="text-xs font-bold">Pakan Ternak</span>
                <span className="text-[10px] text-slate-400">Sentrat, Curah, Jagung</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFormKomoditas('OBAT');
                  setFormBarangId('');
                }}
                className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                  formKomoditas === 'OBAT'
                    ? 'border-indigo-500 bg-indigo-50/50 text-indigo-800 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <Pill aria-hidden="true" className="w-6 h-6 text-indigo-600" />
                <span className="text-xs font-bold">Obat &amp; Vitamin</span>
                <span className="text-[10px] text-slate-400">Vaksin, Suplemen</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFormKomoditas('TRAY');
                  setFormBarangId('');
                }}
                className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                  formKomoditas === 'TRAY'
                    ? 'border-teal-500 bg-teal-50/50 text-teal-800 ring-2 ring-teal-500/20'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <Layers aria-hidden="true" className="w-6 h-6 text-teal-600" />
                <span className="text-xs font-bold">Egg Tray &amp; Rak</span>
                <span className="text-[10px] text-slate-400">Karton, Plastik, Rak</span>
              </button>
            </div>

            {/* Select Barang & Tanggal */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="md:col-span-2 min-w-0">
                <SearchableBarangSelect
                  barangs={filteredBarangList}
                  value={formBarangId}
                  onChange={(id) => setFormBarangId(id)}
                  stockItems={stockSummaryData || []}
                  label="Pilih Nama Barang"
                  placeholder="Ketik atau cari nama / kode barang..."
                  required
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal Opname Fisik <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Calendar aria-hidden="true" className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="date"
                    value={formTanggal}
                    onChange={(e) => setFormTanggal(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Current Stock & HPP Info Card */}
            {formBarangId && (
              <div className="space-y-3">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Stok Sistem Saat Ini</p>
                    <p className="text-base font-bold text-slate-800 font-mono tabular-nums mt-0.5">
                      {isLoadingStock ? (
                        '...'
                      ) : isErrorStock ? (
                        '-'
                      ) : (
                        <>
                          {currentStokSistem.toLocaleString('id-ID')}{' '}
                          <span className="text-xs font-sans font-normal text-slate-500">{currentSatuan}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Rata-rata Biaya Perolehan (HPP)</p>
                    <p className="text-base font-bold text-emerald-700 font-mono tabular-nums mt-0.5">
                      {isLoadingStock ? (
                        '...'
                      ) : isErrorStock ? (
                        '-'
                      ) : (
                        <>
                          {formatRupiah(effectiveHPP)}{' '}
                          <span className="text-xs font-sans font-normal text-slate-500">/ {currentSatuan}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Estimasi Nilai Persediaan</p>
                    <p className="text-base font-bold text-slate-800 mt-0.5 font-mono tabular-nums">
                      {isLoadingStock ? '...' : isErrorStock ? '-' : formatRupiah(currentStokSistem * effectiveHPP)}
                    </p>
                  </div>
                </div>

                {/* Input Edit HPP Modal / Harga Perolehan */}
                <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label className="text-xs font-bold text-slate-700 flex flex-wrap items-center gap-1.5">
                      <span>Harga Satuan / HPP Modal (Rp)</span>
                      {!isLoadingStock && !isErrorStock && currentHPP === 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          HPP Dasar Rp 0 (Wajib Diisi)
                        </span>
                      )}
                    </label>
                    <span className="text-[11px] text-slate-500">
                      Bisa disesuaikan jika barang belum ada pembelian atau tray second/tutup
                    </span>
                  </div>
                  <div className="relative max-w-sm">
                    <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">Rp</span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={formCustomHpp}
                      onChange={(e) => setFormCustomHpp(e.target.value)}
                      placeholder={currentHPP > 0 ? String(currentHPP) : 'Masukkan HPP per unit...'}
                      className="w-full pl-9 pr-3 py-1.5 border border-amber-300 rounded-lg text-xs font-mono tabular-nums font-bold bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Form Input Susut / Pemakaian Dinamis */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs shrink-0">2</span>
              <span>Rincian Hasil Pemeriksaan Fisik Gudang</span>
            </h3>

            {/* A. KASUS TELUR */}
            {formKomoditas === 'TELUR' && (
              <div className="space-y-4">
                <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
                  <AlertCircle aria-hidden="true" className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="space-y-1 min-w-0">
                    <p>
                      <strong>Aturan Akuntansi Stok Opname Telur:</strong> Susut fisik telur dicatat ke akun beban: Bentes (ID 27), Ceplok (ID 28), Prok (ID 29), Kotor (ID 38), dan Jumbo (ID 43). Selisih stok dialokasikan ke Beban Penyesuaian Stok (ID 88).
                    </p>
                    <p className="text-[11px] text-amber-700">
                      <em>Mendukung input minus (-):</em> Jika Selisih minus (-) berarti stok berkurang. Jika Susut (misal Kotor dibersihkan atau salah hitung) minus (-) berarti koreksi pembalikan beban persediaan normal (D: Persediaan, K: Beban).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {/* Selisih Stok (Kat. 88) */}
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-amber-900">
                        Selisih Stok ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1 rounded bg-amber-200 text-amber-800 shrink-0">Kat. 88</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="Contoh: -2 atau +2"
                      value={formSelisihStok}
                      onChange={(e) => setFormSelisihStok(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-amber-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-amber-500 bg-white"
                    />
                    <p className="text-[10px] text-amber-800/80 font-medium truncate tabular-nums">
                      {selisihStokNum < 0
                        ? `(D) Beban: ${formatRupiah(Math.abs(selisihStokNum) * currentHPP)}`
                        : selisihStokNum > 0
                        ? `(K) Stok+: ${formatRupiah(selisihStokNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Bentes (Kat. 27) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Bentes ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 27</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formBentes}
                      onChange={(e) => setFormBentes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {bentesNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(bentesNum) * currentHPP)}`
                        : bentesNum > 0
                        ? `(D) Beban: ${formatRupiah(bentesNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Ceplok (Kat. 28) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Ceplok ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 28</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formCeplok}
                      onChange={(e) => setFormCeplok(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {ceplokNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(ceplokNum) * currentHPP)}`
                        : ceplokNum > 0
                        ? `(D) Beban: ${formatRupiah(ceplokNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Prok (Kat. 29) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Prok ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 29</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formProk}
                      onChange={(e) => setFormProk(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {prokNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(prokNum) * currentHPP)}`
                        : prokNum > 0
                        ? `(D) Beban: ${formatRupiah(prokNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Kotor (Kat. 40) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Kotor ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 40</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formKotor}
                      onChange={(e) => setFormKotor(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {kotorNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(kotorNum) * currentHPP)}`
                        : kotorNum > 0
                        ? `(D) Beban: ${formatRupiah(kotorNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Jumbo (Kat. 45) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Jumbo ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 45</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formJumbo}
                      onChange={(e) => setFormJumbo(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {jumboNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(jumboNum) * currentHPP)}`
                        : jumboNum > 0
                        ? `(D) Beban: ${formatRupiah(jumboNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Stok Fisik Bagus / Utuh ({currentSatuan}) <span className="text-slate-400 font-normal">(Opsional)</span>
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder={`Estimasi sistem: ${estimatedStokFisik.toFixed(2)}`}
                      value={formStokFisikUtuh}
                      onChange={(e) => setFormStokFisikUtuh(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      Kosongkan untuk memakai estimasi sistem (Stok Sistem - Total Susut = {estimatedStokFisik.toFixed(2)} {currentSatuan})
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Catatan / Keterangan Opname
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Opname fisik mingguan gudang kandang A"
                      value={formKeterangan}
                      onChange={(e) => setFormKeterangan(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* B. KASUS PAKAN */}
            {formKomoditas === 'PAKAN' && (
              <div className="space-y-4">
                <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
                  <AlertCircle aria-hidden="true" className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="space-y-1 min-w-0">
                    <p>
                      <strong>Aturan Akuntansi Stok Opname Pakan:</strong> Pakan rusak, kadaluarsa, atau afkir dicatat ke akun <strong>Beban Barang Kadaluarsa (ID 30)</strong>. Selisih timbangan fisik vs catatan sistem dibukukan ke <strong>Beban Penyesuaian Stok (ID 88)</strong> berpasangan dengan <strong>Persediaan Pakan (ID 60)</strong>.
                    </p>
                    <p className="text-[11px] text-amber-700">
                      <em>Mendukung input minus (-):</em> Jika Selisih minus (-) berarti stok berkurang (Debit: Beban Penyesuaian Kat. 88, Kredit: Persediaan). Jika Susut/Rusak minus (-) berarti koreksi pembalikan (Debit: Persediaan, Kredit: Beban Kat. 30).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Selisih Stok (Kat. 88) */}
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-amber-900">
                        Selisih Stok ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-800 shrink-0">Kat. 88</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="Contoh: -2 atau +2"
                      value={formSelisihStok}
                      onChange={(e) => setFormSelisihStok(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-amber-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-amber-500 bg-white"
                    />
                    <p className="text-[10px] text-amber-800/80 font-medium truncate tabular-nums">
                      {selisihStokNum < 0
                        ? `(D) Beban: ${formatRupiah(Math.abs(selisihStokNum) * currentHPP)}`
                        : selisihStokNum > 0
                        ? `(K) Stok+: ${formatRupiah(selisihStokNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Pakan Rusak / Kadaluarsa (Kat. 30) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-800">
                        Pakan Rusak / Kadaluarsa ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 30</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formBarangPakai}
                      onChange={(e) => setFormBarangPakai(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {barangPakaiNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(barangPakaiNum) * currentHPP)}`
                        : barangPakaiNum > 0
                        ? `(D) Beban: ${formatRupiah(barangPakaiNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Sisa Fisik Tersedia */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-800">
                        Stok Fisik Bagus ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-normal text-slate-400 shrink-0">Opsional</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder={`Estimasi: ${estimatedStokFisik.toFixed(2)}`}
                      value={formStokFisikBagus}
                      onChange={(e) => setFormStokFisikBagus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-400 font-medium truncate tabular-nums">
                      Estimasi: {estimatedStokFisik.toFixed(2)} {currentSatuan}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catatan / Keterangan Opname Pakan
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pembersihan gudang pakan atau pakan terkena lembap"
                    value={formKeterangan}
                    onChange={(e) => setFormKeterangan(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                </div>
              </div>
            )}

            {/* C. KASUS OBAT */}
            {formKomoditas === 'OBAT' && (
              <div className="space-y-4">
                <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
                  <AlertCircle aria-hidden="true" className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="space-y-1 min-w-0">
                    <p>
                      <strong>Aturan Akuntansi Stok Opname Obat:</strong> Obat expired, kemasan pecah/bocor, atau kadaluarsa dicatat ke akun <strong>Beban Barang Kadaluarsa (ID 30)</strong>. Selisih fisik barang tercatat ke <strong>Beban Penyesuaian Stok (ID 88)</strong> berpasangan dengan <strong>Persediaan Obat-Obatan (ID 61)</strong>.
                    </p>
                    <p className="text-[11px] text-amber-700">
                      <em>Mendukung input minus (-):</em> Jika Selisih minus (-) berarti stok berkurang (Debit: Beban Penyesuaian Kat. 88, Kredit: Persediaan). Jika Expired/Rusak minus (-) berarti koreksi pembalikan (Debit: Persediaan, Kredit: Beban Kat. 30).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Selisih Stok (Kat. 88) */}
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-amber-900">
                        Selisih Stok ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-800 shrink-0">Kat. 88</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="Contoh: -2 atau +2"
                      value={formSelisihStok}
                      onChange={(e) => setFormSelisihStok(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-amber-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-amber-500 bg-white"
                    />
                    <p className="text-[10px] text-amber-800/80 font-medium truncate tabular-nums">
                      {selisihStokNum < 0
                        ? `(D) Beban: ${formatRupiah(Math.abs(selisihStokNum) * currentHPP)}`
                        : selisihStokNum > 0
                        ? `(K) Stok+: ${formatRupiah(selisihStokNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Obat Expired / Rusak (Kat. 30) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-800">
                        Obat Expired / Rusak ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 30</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formBarangPakai}
                      onChange={(e) => setFormBarangPakai(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {barangPakaiNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(barangPakaiNum) * currentHPP)}`
                        : barangPakaiNum > 0
                        ? `(D) Beban: ${formatRupiah(barangPakaiNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Sisa Fisik Tersedia */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-800">
                        Stok Fisik Bagus ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-normal text-slate-400 shrink-0">Opsional</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder={`Estimasi: ${estimatedStokFisik.toFixed(2)}`}
                      value={formStokFisikBagus}
                      onChange={(e) => setFormStokFisikBagus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-400 font-medium truncate tabular-nums">
                      Estimasi: {estimatedStokFisik.toFixed(2)} {currentSatuan}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catatan / Keterangan Opname Obat
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pemeriksaan berkala masa expired vaksin / antibiotik"
                    value={formKeterangan}
                    onChange={(e) => setFormKeterangan(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                </div>
              </div>
            )}

            {/* D. KASUS TRAY */}
            {formKomoditas === 'TRAY' && (
              <div className="space-y-4">
                <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
                  <AlertCircle aria-hidden="true" className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="space-y-1 min-w-0">
                    <p>
                      <strong>Aturan Akuntansi Stok Opname Tray:</strong> Tray rusak atau terpakai operasional dicatat ke akun <strong>Beban Tray Terpakai (ID 42)</strong>. Selisih fisik stok dibukukan ke <strong>Beban Penyesuaian Stok (ID 88)</strong> berpasangan dengan <strong>Persediaan Tray (ID 62)</strong>.
                    </p>
                    <p className="text-[11px] text-amber-700">
                      <em>Mendukung input minus (-):</em> Jika Selisih minus (-) berarti stok berkurang (Debit: Beban Penyesuaian Kat. 88, Kredit: Persediaan). Jika Pemakaian Tray minus (-) berarti koreksi pembalikan (Debit: Persediaan, Kredit: Beban Kat. 42).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Selisih Stok (Kat. 88) */}
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-amber-900">
                        Selisih Stok ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-800 shrink-0">Kat. 88</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="Contoh: -2 atau +2"
                      value={formSelisihStok}
                      onChange={(e) => setFormSelisihStok(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-amber-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-amber-500 bg-white"
                    />
                    <p className="text-[10px] text-amber-800/80 font-medium truncate tabular-nums">
                      {selisihStokNum < 0
                        ? `(D) Beban: ${formatRupiah(Math.abs(selisihStokNum) * currentHPP)}`
                        : selisihStokNum > 0
                        ? `(K) Stok+: ${formatRupiah(selisihStokNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Pemakaian / Tray Rusak (Kat. 42) */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-800">
                        Pemakaian / Tray Rusak ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 shrink-0">Kat. 42</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formPemakaianTray}
                      onChange={(e) => setFormPemakaianTray(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-500 font-medium truncate tabular-nums">
                      {pemakaianTrayNum < 0
                        ? `(K) Koreksi: ${formatRupiah(Math.abs(pemakaianTrayNum) * currentHPP)}`
                        : pemakaianTrayNum > 0
                        ? `(D) Beban: ${formatRupiah(pemakaianTrayNum * currentHPP)}`
                        : 'Bisa (+ / -)'}
                    </p>
                  </div>

                  {/* Sisa Fisik Baik */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-800">
                        Stok Fisik Baik ({currentSatuan})
                      </label>
                      <span className="text-[9px] font-normal text-slate-400 shrink-0">Opsional</span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder={`Estimasi: ${estimatedStokFisik.toFixed(2)}`}
                      value={formStokFisikBagus}
                      onChange={(e) => setFormStokFisikBagus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                    <p className="text-[10px] text-slate-400 font-medium truncate tabular-nums">
                      Estimasi: {estimatedStokFisik.toFixed(2)} {currentSatuan}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catatan / Keterangan Opname Tray
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pemakaian tray kemasan pengiriman luar kota atau sortir tray patah"
                    value={formKeterangan}
                    onChange={(e) => setFormKeterangan(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Step 3: Preview Jurnal Akuntansi (Simulasi) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs shrink-0">3</span>
                <span>Preview Jurnal Penyesuaian Akuntansi</span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                  <ShieldCheck aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Double-Entry Balanced (Seimbang)</span>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Posisi Akun (Kategori Pembukuan)</th>
                    <th className="px-4 py-3">Formula / Perhitungan</th>
                    <th className="px-4 py-3 text-right">Debit (D)</th>
                    <th className="px-4 py-3 text-right">Kredit (K)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewJurnalLines.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400 italic">
                        Masukkan rincian kuantitas susut / pemakaian di atas untuk melihat simulasi jurnal penyesuaian.
                      </td>
                    </tr>
                  ) : (
                    previewJurnalLines.map((line, idx) => (
                      <tr key={idx} className={line.debit > 0 ? 'bg-white' : 'bg-slate-50/50'}>
                        <td className="px-4 py-2.5 font-medium text-slate-800">
                          {line.debit > 0 ? `(D) ${line.akun}` : `(K) ${line.akun}`}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500 font-mono tabular-nums text-[11px]">
                          {line.ref}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                          {line.debit > 0 ? formatRupiah(line.debit) : '-'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 font-semibold whitespace-nowrap">
                          {line.kredit > 0 ? formatRupiah(line.kredit) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {previewJurnalLines.length > 0 && (
                  <tfoot className="bg-slate-50 font-bold border-t border-slate-200 text-slate-800">
                    <tr>
                      <td colSpan={2} className="px-4 py-2.5 text-right">Total Jurnal:</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">{formatRupiah(totalNilaiSusut)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">{formatRupiah(totalNilaiSusut)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Total Summary Bar */}
            <div className="bg-slate-900 text-white p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-6 min-w-0">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Total Susut / Pengurangan (-):</p>
                  <p className="text-base font-bold text-rose-400 font-mono tabular-nums">
                    -{totalQtyPengurangan.toLocaleString('id-ID')} {currentSatuan}
                  </p>
                </div>
                {totalQtyPenambahan > 0 && (
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400">Total Tambah / Koreksi (+):</p>
                    <p className="text-base font-bold text-emerald-400 font-mono tabular-nums">
                      +{totalQtyPenambahan.toLocaleString('id-ID')} {currentSatuan}
                    </p>
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Net Penyesuaian Fisik:</p>
                  <p className={`text-base font-bold font-mono tabular-nums ${netPerubahanStok >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {netPerubahanStok >= 0 ? `+${netPerubahanStok.toLocaleString('id-ID')}` : netPerubahanStok.toLocaleString('id-ID')} {currentSatuan}
                    <span className="text-xs text-slate-400 font-sans font-normal ml-2 tabular-nums">
                      (Total Valuasi: {formatRupiah(totalNilaiSusut)})
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('LIST')}
                  className="px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createOpnameMutation.isPending || !formBarangId || isErrorStock || isLoadingStock}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-900 text-xs font-bold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {createOpnameMutation.isPending ? (
                    <>
                      <RefreshCw aria-hidden="true" className="w-4 h-4 animate-spin" />
                      <span>Memproses Opname &amp; Jurnal...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 aria-hidden="true" className="w-4 h-4" />
                      <span>Simpan Stok Opname &amp; Posting Jurnal</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: RIWAYAT STOK OPNAME */}
      {activeTab === 'LIST' && (
        <div className="space-y-4">
          {isErrorHistory && (
            <QueryErrorAlert title="Gagal memuat riwayat stok opname" error={errorHistory} onRetry={refetchHistory} />
          )}

          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterKomoditas('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  filterKomoditas === 'ALL'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Semua Komoditas
              </button>
              <button
                type="button"
                onClick={() => setFilterKomoditas('TELUR')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  filterKomoditas === 'TELUR'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Telur
              </button>
              <button
                type="button"
                onClick={() => setFilterKomoditas('PAKAN')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  filterKomoditas === 'PAKAN'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Pakan
              </button>
              <button
                type="button"
                onClick={() => setFilterKomoditas('OBAT')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  filterKomoditas === 'OBAT'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Obat
              </button>
              <button
                type="button"
                onClick={() => setFilterKomoditas('TRAY')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  filterKomoditas === 'TRAY'
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Tray
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Calendar aria-hidden="true" className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="date"
                  aria-label="Dari tanggal"
                  value={filterStartDate}
                  onChange={(e) => setFilterStartDate(e.target.value)}
                  className="bg-transparent text-xs text-slate-700 font-medium focus:outline-none"
                  title="Dari Tanggal"
                />
                <span className="text-slate-400 text-xs">-</span>
                <input
                  type="date"
                  aria-label="Sampai tanggal"
                  value={filterEndDate}
                  onChange={(e) => setFilterEndDate(e.target.value)}
                  className="bg-transparent text-xs text-slate-700 font-medium focus:outline-none"
                  title="Sampai Tanggal"
                />
              </div>

              <div className="relative flex-1 md:w-56">
                <Search aria-hidden="true" className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari No. Opname / Barang..."
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <button
                type="button"
                aria-label="Segarkan data riwayat opname"
                onClick={() => refetchHistory()}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                title="Segarkan data"
              >
                <RefreshCw aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Table History */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5">Tanggal &amp; Waktu</th>
                    <th className="px-4 py-3.5">No. Opname</th>
                    <th className="px-4 py-3.5">Barang &amp; Komoditas</th>
                    <th className="px-4 py-3.5 text-center">Stok Sistem vs Fisik</th>
                    <th className="px-4 py-3.5">Rincian Susut / Pemakaian</th>
                    <th className="px-4 py-3.5 text-right">Nilai Penyesuaian</th>
                    <th className="px-4 py-3.5 text-center">Jurnal Akuntansi</th>
                    <th className="px-4 py-3.5">Petugas</th>
                    <th className="px-4 py-3.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingHistory ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        <RefreshCw aria-hidden="true" className="w-5 h-5 animate-spin mx-auto mb-2 text-slate-400" />
                        Mengambil riwayat stok opname...
                      </td>
                    </tr>
                  ) : isErrorHistory ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-rose-700">
                        Riwayat stok opname tidak dapat dimuat. Klik Muat Ulang pada pesan error di atas.
                      </td>
                    </tr>
                  ) : opnameHistoryList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        <Boxes aria-hidden="true" className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        Belum ada catatan stok opname yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    opnameHistoryList.map((item) => {
                      const totalSusut =
                        item.jenisOpname === 'TELUR'
                          ? Number(item.bentes) + Number(item.ceplok) + Number(item.prok) + Number(item.kotor) + Number(item.jumbo) + Math.abs(Number(item.selisihStok || 0))
                          : item.jenisOpname === 'TRAY'
                          ? Math.abs(Number(item.pemakaianTray || 0)) + Math.abs(Number(item.selisihStok || 0))
                          : Math.abs(Number(item.barangPakai || 0)) + Math.abs(Number(item.selisihStok || 0));

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                            {formatDateIndo(item.tanggal)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap">
                            {item.nomorOpname}
                          </td>
                          <td className="px-4 py-3 min-w-0">
                            <div className="font-semibold text-slate-800">{item.barangName}</div>
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold mt-0.5 ${
                                item.jenisOpname === 'TELUR'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.jenisOpname === 'PAKAN'
                                  ? 'bg-amber-100 text-amber-800'
                                  : item.jenisOpname === 'OBAT'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-teal-100 text-teal-800'
                              }`}
                            >
                              {item.jenisOpname}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap tabular-nums">
                            <div className="text-slate-500">
                              Sistem: <span className="font-semibold text-slate-700">{Number(item.stokSistem).toFixed(1)}</span>
                            </div>
                            <div className="text-slate-800 font-bold">
                              Fisik: <span>{Number(item.stokFisik).toFixed(1)} {item.satuan}</span>
                            </div>
                            {Number(item.selisih) !== 0 && (
                              <div className="text-[10px] text-rose-600 font-semibold">
                                Selisih: {Number(item.selisih).toFixed(1)} {item.satuan}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {item.jenisOpname === 'TELUR' ? (
                              <div className="flex flex-wrap gap-1 max-w-xs tabular-nums">
                                {Number(item.selisihStok || 0) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                      Number(item.selisihStok) > 0
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}
                                  >
                                    Selisih: {Number(item.selisihStok) > 0 ? `+${item.selisihStok}` : item.selisihStok}
                                  </span>
                                )}
                                {Number(item.bentes) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                      Number(item.bentes) > 0
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-teal-50 text-teal-700 border-teal-200'
                                    }`}
                                  >
                                    {Number(item.bentes) > 0 ? `Bentes: ${item.bentes}` : `Bentes (Koreksi): ${item.bentes}`}
                                  </span>
                                )}
                                {Number(item.ceplok) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                      Number(item.ceplok) > 0
                                        ? 'bg-orange-50 text-orange-700 border-orange-200'
                                        : 'bg-teal-50 text-teal-700 border-teal-200'
                                    }`}
                                  >
                                    {Number(item.ceplok) > 0 ? `Ceplok: ${item.ceplok}` : `Ceplok (Koreksi): ${item.ceplok}`}
                                  </span>
                                )}
                                {Number(item.prok) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                      Number(item.prok) > 0
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-teal-50 text-teal-700 border-teal-200'
                                    }`}
                                  >
                                    {Number(item.prok) > 0 ? `Prok: ${item.prok}` : `Prok (Koreksi): ${item.prok}`}
                                  </span>
                                )}
                                {Number(item.kotor) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                      Number(item.kotor) > 0
                                        ? 'bg-yellow-50 text-yellow-800 border-yellow-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {Number(item.kotor) > 0 ? `Kotor: ${item.kotor}` : `Kotor (Bersih): ${item.kotor}`}
                                  </span>
                                )}
                                {Number(item.jumbo) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                      Number(item.jumbo) > 0
                                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                                        : 'bg-teal-50 text-teal-700 border-teal-200'
                                    }`}
                                  >
                                    {Number(item.jumbo) > 0 ? `Jumbo: ${item.jumbo}` : `Jumbo (Koreksi): ${item.jumbo}`}
                                  </span>
                                )}
                                {totalSusut === 0 && <span className="text-slate-400">-</span>}
                              </div>
                            ) : item.jenisOpname === 'TRAY' ? (
                              <div className="flex flex-wrap gap-1 max-w-xs tabular-nums">
                                {Number(item.selisihStok || 0) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                      Number(item.selisihStok) > 0
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}
                                  >
                                    Selisih: {Number(item.selisihStok) > 0 ? `+${item.selisihStok}` : item.selisihStok}
                                  </span>
                                )}
                                {Number(item.pemakaianTray || 0) !== 0 && (
                                  <span
                                    className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                                      Number(item.pemakaianTray) > 0
                                        ? 'bg-teal-50 text-teal-700 border-teal-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {Number(item.pemakaianTray) > 0 ? `Rusak/Pakai: ${item.pemakaianTray}` : `Koreksi Tray: ${item.pemakaianTray}`} {item.satuan}
                                  </span>
                                )}
                                {totalSusut === 0 && <span className="text-slate-400">-</span>}
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-1 max-w-xs tabular-nums">
                                {Number(item.selisihStok || 0) !== 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                      Number(item.selisihStok) > 0
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}
                                  >
                                    Selisih: {Number(item.selisihStok) > 0 ? `+${item.selisihStok}` : item.selisihStok}
                                  </span>
                                )}
                                {Number(item.barangPakai || 0) !== 0 && (
                                  <span
                                    className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                                      Number(item.barangPakai) > 0
                                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {Number(item.barangPakai) > 0 ? `Barang Pakai: ${item.barangPakai}` : `Koreksi Pakai: ${item.barangPakai}`} {item.satuan}
                                  </span>
                                )}
                                {totalSusut === 0 && <span className="text-slate-400">-</span>}
                              </div>
                            )}
                            {item.keterangan && (
                              <p className="text-[10px] text-slate-400 italic mt-0.5 truncate max-w-xs">
                                {item.keterangan}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap">
                            {formatRupiah(Number(item.totalNilai))}
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            {item.nomorJurnal ? (
                              <button
                                type="button"
                                onClick={() => setSelectedOpnameForJournal(item)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-mono tabular-nums font-semibold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Eye aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{item.nomorJurnal}</span>
                              </button>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">Tanpa Jurnal</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {item.userName || 'Admin'}
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              {canUpdate && (
                                <button
                                  type="button"
                                  aria-label={`Edit stok opname ${item.nomorOpname}`}
                                  onClick={() => handleOpenEdit(item)}
                                  className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                                  title="Edit Stok Opname"
                                >
                                  <Edit2 aria-hidden="true" className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  aria-label={`Hapus stok opname ${item.nomorOpname}`}
                                  onClick={() => {
                                    deleteOpnameMutation.reset();
                                    setDeleteOpname(item);
                                  }}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                  title="Hapus Stok Opname"
                                >
                                  <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!canUpdate && !canDelete && (
                                <span className="text-xs text-slate-400 italic">Lihat Saja</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MONITORING SUSUT BULANAN & REKAP KERUSAKAN */}
      {activeTab === 'MONITORING' && (
        <div className="space-y-5">
          {isErrorMonitoring && (
            <QueryErrorAlert
              title="Gagal memuat rekap monitoring susut"
              error={errorMonitoring}
              onRetry={refetchMonitoring}
            />
          )}

          {/* Filter Bar Rekap Bulanan */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-extrabold text-slate-800 text-base flex items-center gap-2">
                  <BarChart3 aria-hidden="true" className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Monitoring &amp; Rekapitulasi Susut Fisik Gudang</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Laporan akumulasi kerusakan bentes, ceplok, kotor, jumbo, pemakaian tray, dan beban penyesuaian opname.
                </p>
              </div>

              {/* Tombol Ekspor Excel */}
              <button
                type="button"
                disabled={isLoadingMonitoring || isErrorMonitoring || monitoringData.items.length === 0}
                onClick={handleExportMonitoringExcel}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer shrink-0"
              >
                <Download aria-hidden="true" className="w-4 h-4 shrink-0" />
                <span>Ekspor Excel Laporan Susut</span>
              </button>
            </div>

            {/* Quick Date Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1">
                <CalendarRange aria-hidden="true" className="w-3.5 h-3.5 text-slate-400" /> Rentang Cepat:
              </span>
              <button
                type="button"
                onClick={() => setMonitoringPreset('THIS_MONTH')}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
              >
                Bulan Ini
              </button>
              <button
                type="button"
                onClick={() => setMonitoringPreset('LAST_MONTH')}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
              >
                Bulan Lalu
              </button>
              <button
                type="button"
                onClick={() => setMonitoringPreset('LAST_7')}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
              >
                7 Hari Terakhir
              </button>
              <button
                type="button"
                onClick={() => setMonitoringPreset('TODAY')}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setMonitoringPreset('THIS_YEAR')}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
              >
                Tahun Ini
              </button>
            </div>

            {/* Date Pickers & Search Input */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Tanggal Mulai
                </label>
                <div className="relative">
                  <Calendar aria-hidden="true" className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
                  <input
                    type="date"
                    value={monitoringStartDate}
                    onChange={(e) => setMonitoringStartDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Tanggal Akhir
                </label>
                <div className="relative">
                  <Calendar aria-hidden="true" className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
                  <input
                    type="date"
                    value={monitoringEndDate}
                    onChange={(e) => setMonitoringEndDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Cari Produk / Keterangan
                </label>
                <div className="relative">
                  <Search aria-hidden="true" className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={monitoringSearch}
                    onChange={(e) => setMonitoringSearch(e.target.value)}
                    placeholder="Ketik nama telur, pakan, obat, tray..."
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Pills Filter Komoditas */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-500 mr-1">Komoditas:</span>
              {[
                { id: 'ALL', label: 'Semua Komoditas' },
                { id: 'TELUR', label: 'Telur' },
                { id: 'PAKAN', label: 'Pakan' },
                { id: 'OBAT', label: 'Obat' },
                { id: 'TRAY', label: 'Tray' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setMonitoringKomoditas(pill.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    monitoringKomoditas === pill.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* 7 KPI CARDS */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-rose-100 shadow-xs min-w-0">
              <div className="flex items-center justify-between text-rose-600 mb-1 gap-1">
                <span className="text-[11px] font-bold uppercase">Bentes</span>
                <Egg aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-xl font-extrabold text-rose-900 font-mono tabular-nums">
                {isLoadingMonitoring ? '...' : isErrorMonitoring ? '-' : monitoringData.kpis.kpiBentes.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Susut Butir / Kg</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-orange-100 shadow-xs min-w-0">
              <div className="flex items-center justify-between text-orange-600 mb-1 gap-1">
                <span className="text-[11px] font-bold uppercase">Ceplok</span>
                <AlertCircle aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-xl font-extrabold text-orange-900 font-mono tabular-nums">
                {isLoadingMonitoring ? '...' : isErrorMonitoring ? '-' : monitoringData.kpis.kpiCeplok.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Susut Pecah</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-yellow-100 shadow-xs min-w-0">
              <div className="flex items-center justify-between text-yellow-700 mb-1 gap-1">
                <span className="text-[11px] font-bold uppercase">Kotor</span>
                <Boxes aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-xl font-extrabold text-yellow-900 font-mono tabular-nums">
                {isLoadingMonitoring ? '...' : isErrorMonitoring ? '-' : monitoringData.kpis.kpiKotor.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Sortir Telur Kotor</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs min-w-0">
              <div className="flex items-center justify-between text-purple-600 mb-1 gap-1">
                <span className="text-[11px] font-bold uppercase">Prok / Jumbo</span>
                <Boxes aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-xl font-extrabold text-purple-900 font-mono tabular-nums">
                {isLoadingMonitoring ? '...' : isErrorMonitoring ? '-' : monitoringData.kpis.kpiProkJumbo.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Ukuran Khusus</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-teal-100 shadow-xs min-w-0">
              <div className="flex items-center justify-between text-teal-600 mb-1 gap-1">
                <span className="text-[11px] font-bold uppercase">Tray Rusak</span>
                <Layers aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-xl font-extrabold text-teal-900 font-mono tabular-nums">
                {isLoadingMonitoring ? '...' : isErrorMonitoring ? '-' : monitoringData.kpis.kpiTray.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Pemakaian / Afkir</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-blue-100 shadow-xs min-w-0">
              <div className="flex items-center justify-between text-blue-600 mb-1 gap-1">
                <span className="text-[11px] font-bold uppercase">Pakan / Obat</span>
                <Wheat aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-xl font-extrabold text-blue-900 font-mono tabular-nums">
                {isLoadingMonitoring ? '...' : isErrorMonitoring ? '-' : monitoringData.kpis.kpiBarangPakai.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Barang Pakai</p>
            </div>

            <div className="bg-rose-50 p-4 rounded-2xl border border-rose-200 shadow-xs col-span-2 sm:col-span-3 lg:col-span-1 min-w-0">
              <div className="flex items-center justify-between text-rose-700 mb-1 gap-1">
                <span className="text-[11px] font-bold uppercase">Total Beban Susut</span>
                <BarChart3 aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-base font-extrabold text-rose-900 font-mono tabular-nums leading-tight">
                {isLoadingMonitoring ? '...' : isErrorMonitoring ? '-' : formatRupiah(monitoringData.kpis.kpiTotalNilai)}
              </p>
              <p className="text-[10px] text-rose-700 mt-0.5">Nilai Kerugian Nominal</p>
            </div>
          </div>

          {/* TABEL REKAP AGREGASI PER BARANG */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <div className="flex items-center gap-2 min-w-0">
                <ClipboardCheck aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-bold text-slate-800 text-sm tabular-nums">
                  Daftar Rekap Kerusakan &amp; Susut per Barang ({isErrorMonitoring ? '-' : monitoringData.items.length} Produk)
                </span>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Total {isErrorMonitoring ? '-' : monitoringData.rawCount} Transaksi Opname Tercatat
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/70 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-3 w-10 text-center">No</th>
                    <th className="px-4 py-3">Nama Produk / Barang</th>
                    <th className="px-3 py-3 text-center">Komoditas</th>
                    <th className="px-3 py-3 text-center">Satuan</th>
                    <th className="px-3 py-3 text-right">Bentes</th>
                    <th className="px-3 py-3 text-right">Ceplok</th>
                    <th className="px-3 py-3 text-right">Prok</th>
                    <th className="px-3 py-3 text-right">Kotor</th>
                    <th className="px-3 py-3 text-right">Jumbo</th>
                    <th className="px-3 py-3 text-right">Pakai / Rusak</th>
                    <th className="px-3 py-3 text-right">Selisih Fisik</th>
                    <th className="px-4 py-3 text-right">Total Beban (Rp)</th>
                    <th className="px-3 py-3 text-center">Frekuensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingMonitoring ? (
                    <tr>
                      <td colSpan={13} className="px-4 py-12 text-center text-slate-500">
                        <RefreshCw aria-hidden="true" className="w-6 h-6 mx-auto animate-spin text-emerald-500 mb-2" />
                        <p>Memuat rekapitulasi data susut fisik gudang...</p>
                      </td>
                    </tr>
                  ) : isErrorMonitoring ? (
                    <tr>
                      <td colSpan={13} className="px-4 py-12 text-center text-rose-700">
                        Rekap monitoring susut tidak dapat dimuat. Klik Muat Ulang pada pesan error di atas.
                      </td>
                    </tr>
                  ) : monitoringData.items.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="px-4 py-12 text-center text-slate-500">
                        <BarChart3 aria-hidden="true" className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                        <p className="font-medium text-slate-600">Tidak ada data susut opname pada rentang tanggal ini.</p>
                        <p className="text-[11px] text-slate-400 mt-1">Ubah filter tanggal atau komoditas di atas.</p>
                      </td>
                    </tr>
                  ) : (
                    monitoringData.items.map((row, idx) => (
                      <tr key={row.barangId} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-3 text-center text-slate-400 font-mono tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-3 font-bold text-slate-800">
                          {row.barangName}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              row.jenisOpname === 'TELUR'
                                ? 'bg-amber-100 text-amber-800'
                                : row.jenisOpname === 'PAKAN'
                                ? 'bg-blue-100 text-blue-800'
                                : row.jenisOpname === 'OBAT'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-teal-100 text-teal-800'
                            }`}
                          >
                            {row.jenisOpname}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center text-slate-500 font-mono">
                          {row.satuan}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-rose-700 font-semibold">
                          {row.totalBentes !== 0 ? row.totalBentes.toLocaleString('id-ID') : '-'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-orange-700 font-semibold">
                          {row.totalCeplok !== 0 ? row.totalCeplok.toLocaleString('id-ID') : '-'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-700 font-semibold">
                          {row.totalProk !== 0 ? row.totalProk.toLocaleString('id-ID') : '-'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-yellow-800 font-semibold">
                          {row.totalKotor !== 0 ? row.totalKotor.toLocaleString('id-ID') : '-'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-purple-700 font-semibold">
                          {row.totalJumbo !== 0 ? row.totalJumbo.toLocaleString('id-ID') : '-'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-teal-700 font-semibold">
                          {(row.totalPemakaianTray || row.totalBarangPakai) !== 0
                            ? (row.totalPemakaianTray || row.totalBarangPakai).toLocaleString('id-ID')
                            : '-'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                          {row.totalSelisihStok !== 0 ? (
                            <span className={row.totalSelisihStok > 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                              {row.totalSelisihStok > 0 ? `+${row.totalSelisihStok}` : row.totalSelisihStok}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-rose-800 whitespace-nowrap">
                          {formatRupiah(row.totalNilaiRp)}
                        </td>
                        <td className="px-3 py-3 text-center text-slate-500 font-mono tabular-nums">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[10px]">
                            {row.opnameCount}×
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {!isErrorMonitoring && monitoringData.items.length > 0 && (
                  <tfoot className="bg-slate-50 font-bold text-slate-800 border-t-2 border-slate-300">
                    <tr>
                      <td colSpan={4} className="px-4 py-3 text-right uppercase text-xs tracking-wider">
                        Grand Total:
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-rose-700">
                        {monitoringData.kpis.kpiBentes.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-orange-700">
                        {monitoringData.kpis.kpiCeplok.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-700">-</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-yellow-800">
                        {monitoringData.kpis.kpiKotor.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-purple-700">-</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-teal-700">
                        {(monitoringData.kpis.kpiTray + monitoringData.kpis.kpiBarangPakai).toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">-</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-rose-800 text-sm whitespace-nowrap">
                        {formatRupiah(monitoringData.kpis.kpiTotalNilai)}
                      </td>
                      <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-600">
                        {monitoringData.rawCount} opname
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DETAIL JURNAL PENYESUAIAN */}
      {selectedOpnameForJournal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck aria-hidden="true" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-800 text-sm">
                    Detail Jurnal Penyesuaian Akuntansi
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {selectedOpnameForJournal.nomorJurnal} • Opname: {selectedOpnameForJournal.nomorOpname}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal detail jurnal"
                onClick={() => setSelectedOpnameForJournal(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200/50 shrink-0 cursor-pointer"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-xl text-xs">
                <div className="min-w-0">
                  <span className="text-slate-400">Barang:</span>
                  <p className="font-bold text-slate-800 break-words">{selectedOpnameForJournal.barangName}</p>
                </div>
                <div className="min-w-0">
                  <span className="text-slate-400">Total Nilai Susut / Valuasi:</span>
                  <p className="font-bold text-emerald-700 font-mono tabular-nums">
                    {formatRupiah(Number(selectedOpnameForJournal.totalNilai))}
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Nama Akun / Kategori</th>
                      <th className="px-4 py-2.5 text-right">Debit (D)</th>
                      <th className="px-4 py-2.5 text-right">Kredit (K)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOpnameForJournal.jurnalDetails &&
                    selectedOpnameForJournal.jurnalDetails.length > 0 ? (
                      selectedOpnameForJournal.jurnalDetails.map((jd, idx) => (
                        <tr key={idx} className={jd.debit > 0 ? 'bg-white' : 'bg-slate-50/50'}>
                          <td className="px-4 py-2.5 font-medium text-slate-800">
                            {jd.debit > 0 ? `(D) ${jd.kategoriName}` : `(K) ${jd.kategoriName}`}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                            {Number(jd.debit) > 0 ? formatRupiah(Number(jd.debit)) : '-'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 font-semibold whitespace-nowrap">
                            {Number(jd.kredit) > 0 ? formatRupiah(Number(jd.kredit)) : '-'}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-slate-400 italic">
                          Tidak ada rincian baris jurnal untuk opname ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {selectedOpnameForJournal.jurnalDetails &&
                    selectedOpnameForJournal.jurnalDetails.length > 0 && (
                      <tfoot className="bg-slate-50 font-bold border-t border-slate-200 text-slate-800">
                        <tr>
                          <td className="px-4 py-2.5">Total Saldo:</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                            {formatRupiah(
                              selectedOpnameForJournal.jurnalDetails.reduce(
                                (acc, curr) => acc + Number(curr.debit),
                                0
                              )
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {formatRupiah(
                              selectedOpnameForJournal.jurnalDetails.reduce(
                                (acc, curr) => acc + Number(curr.kredit),
                                0
                              )
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                </table>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedOpnameForJournal(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT STOK OPNAME */}
      {editOpname && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Edit2 aria-hidden="true" className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-800 text-sm">
                    Edit Catatan Stok Opname
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                    {editOpname.nomorOpname} • {editOpname.barangName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal edit opname"
                onClick={() => setEditOpname(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200/50 shrink-0 cursor-pointer"
              >
                <X aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditOpname} className="p-6 space-y-4">
              {updateOpnameMutation.isError && (
                <QueryErrorAlert title="Gagal mengubah stok opname" error={updateOpnameMutation.error} />
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Tanggal Opname
                  </label>
                  <input
                    type="date"
                    required
                    value={editTanggal}
                    onChange={(e) => setEditTanggal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:ring-2 focus:ring-amber-500 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    HPP Modal / Satuan (Rp)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={editCustomHpp}
                    onChange={(e) => setEditCustomHpp(e.target.value)}
                    placeholder="Masukkan HPP modal..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono tabular-nums font-bold bg-white focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Input Angka Susut / Selisih Sesuai Komoditas */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <p className="text-xs font-bold text-slate-700">Rincian Fisik &amp; Susut ({editOpname.satuan})</p>
                {editOpname.jenisOpname === 'TELUR' ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Selisih Fisik</label>
                      <input
                        type="number"
                        step="any"
                        value={editSelisihStok}
                        onChange={(e) => setEditSelisihStok(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-rose-600">Bentes</label>
                      <input
                        type="number"
                        step="any"
                        value={editBentes}
                        onChange={(e) => setEditBentes(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-rose-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-orange-600">Ceplok</label>
                      <input
                        type="number"
                        step="any"
                        value={editCeplok}
                        onChange={(e) => setEditCeplok(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-orange-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-amber-600">Prok</label>
                      <input
                        type="number"
                        step="any"
                        value={editProk}
                        onChange={(e) => setEditProk(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-amber-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-yellow-700">Kotor</label>
                      <input
                        type="number"
                        step="any"
                        value={editKotor}
                        onChange={(e) => setEditKotor(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-yellow-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-purple-600">Jumbo</label>
                      <input
                        type="number"
                        step="any"
                        value={editJumbo}
                        onChange={(e) => setEditJumbo(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-purple-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                  </div>
                ) : editOpname.jenisOpname === 'TRAY' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Selisih Fisik</label>
                      <input
                        type="number"
                        step="any"
                        value={editSelisihStok}
                        onChange={(e) => setEditSelisihStok(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-teal-700">Pemakaian/Rusak</label>
                      <input
                        type="number"
                        step="any"
                        value={editPemakaianTray}
                        onChange={(e) => setEditPemakaianTray(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-teal-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Selisih Fisik</label>
                      <input
                        type="number"
                        step="any"
                        value={editSelisihStok}
                        onChange={(e) => setEditSelisihStok(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-blue-700">Barang Pakai/Rusak</label>
                      <input
                        type="number"
                        step="any"
                        value={editBarangPakai}
                        onChange={(e) => setEditBarangPakai(e.target.value)}
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-blue-200 rounded-lg text-xs font-mono tabular-nums font-bold bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Keterangan / Catatan
                </label>
                <textarea
                  rows={2}
                  value={editKeterangan}
                  onChange={(e) => setEditKeterangan(e.target.value)}
                  placeholder="Catatan hasil pemeriksaan fisik..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditOpname(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateOpnameMutation.isPending}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  {updateOpnameMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DELETE CONFIRMATION */}
      {deleteOpname && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
                <AlertCircle aria-hidden="true" className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">Batalkan / Hapus Stok Opname?</h3>
                <p className="text-xs text-slate-500">Tindakan ini akan mengembalikan persediaan</p>
              </div>
            </div>

            {deleteOpnameMutation.isError && (
              <QueryErrorAlert title="Gagal menghapus stok opname" error={deleteOpnameMutation.error} />
            )}

            <p className="text-xs text-slate-600 leading-relaxed">
              Anda akan membatalkan opname nomor <strong className="font-mono tabular-nums text-slate-800">{deleteOpname.nomorOpname}</strong> untuk produk <strong className="text-slate-800">{deleteOpname.barangName}</strong> senilai <strong className="font-mono tabular-nums text-rose-700">{formatRupiah(Number(deleteOpname.totalNilai))}</strong>. Jurnal penyesuaian dan stok fisik akan dipulihkan kembali.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteOpname(null)}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={deleteOpnameMutation.isPending}
                onClick={() => deleteOpnameMutation.mutate(deleteOpname.id)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                {deleteOpnameMutation.isPending ? 'Menghapus...' : 'Ya, Hapus Catatan Opname'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StokOpnamePage;
