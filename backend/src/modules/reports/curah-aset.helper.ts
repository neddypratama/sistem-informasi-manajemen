/**
 * Pure domain helpers for Curah & Pak Pri (Rekapan Beli Pakan 2) asset calculations.
 * Shared across `getLaporanAset` and `getLabaRugiCurah` so historical rollback and
 * Pak Pri classification stay consistent.
 */

export const PAK_PRI_DEFAULT_CLIENT_ID = '241';
export const DOC_PULLET_BARANG_ID = 135;

export interface RollbackTxDetail {
  subtotal: unknown;
  kategoriId?: bigint | number | null;
  barang?: {
    id?: bigint | number | null;
    jenisId?: bigint | number | null;
    name?: string | null;
    jenis?: { name?: string | null } | null;
  } | null;
  kategori?: {
    id?: bigint | number | null;
    name?: string | null;
    detailKategori?: { name?: string | null; type?: string | null } | null;
  } | null;
}

export interface RollbackTxRecord {
  id: bigint | number;
  type: string;
  paymentMethod?: string | null;
  clientId?: bigint | number | null;
  subtotal?: unknown;
  diskon?: unknown;
  total?: unknown;
  details: RollbackTxDetail[];
}

export interface PakPriKasTxInput {
  id: bigint | number;
  invoice: string;
  tanggal: Date;
  type: 'KAS_MASUK' | 'KAS_KELUAR' | string;
  paymentMethod?: string | null;
  total?: unknown;
  keterangan?: string | null;
  details?: Array<{
    subtotal?: unknown;
    kategori?: {
      name?: string | null;
      detailKategori?: { type?: string | null } | null;
    } | null;
  }>;
}

export interface PakPriKasRincianItem {
  id: string;
  invoice: string;
  tanggal: string;
  paymentMethod: string;
  nominal: number;
  keterangan: string;
  kategori: string;
  sumber: 'KAS_MASUK' | 'KAS_KELUAR' | 'PENJUALAN_DOC';
}

export interface AsetCurahSummary {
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

/** Round Rupiah values to 2 decimal places to avoid IEEE-754 float drift. */
export function round2(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

/** Check whether a barang represents DOC/Pullet (excluded from Pakan Curah Jual Kotor & HPP). */
export function isDocPulletBarang(
  barangId?: bigint | number | null,
  barangName?: string | null,
): boolean {
  if (barangId !== null && barangId !== undefined && Number(barangId) === DOC_PULLET_BARANG_ID) {
    return true;
  }
  const normalized = (barangName || '').toLowerCase().trim();
  return normalized.includes('doc/pullet');
}

/** Check whether a Pak Pri KAS_KELUAR description represents Ganti Rugi / Ijol. */
export function isGantiRugiKeterangan(keterangan?: string | null): boolean {
  const normalized = (keterangan || '').toLowerCase();
  return normalized.includes('ijol') || /ganti[ _-]*rugi/.test(normalized);
}

/** Check whether a transaction detail item belongs to Pakan Curah (including DOC/Pullet under jenis Pakan Curah). */
export function isCurahDetail(detail: RollbackTxDetail): boolean {
  const kId = detail.kategoriId ? Number(detail.kategoriId) : 0;
  const jId = detail.barang?.jenisId ? Number(detail.barang.jenisId) : 0;
  const jName = (detail.barang?.jenis?.name || '').toLowerCase();
  const bName = (detail.barang?.name || '').toLowerCase();

  return (
    kId === 8 ||
    kId === 89 ||
    jId === 9 ||
    jName.includes('curah') ||
    bName.includes('curah')
  );
}

/** Check whether a KAS detail line impacts client Hutang/Saldo rather than Piutang. */
function isKasHutangImpact(
  type: 'KAS_KELUAR' | 'KAS_MASUK',
  detailType?: string | null,
  kategoriName?: string | null,
): boolean {
  const name = kategoriName || '';
  const isLiabilitas =
    detailType === 'Liabilitas' || name.includes('Hutang') || name.includes('Saldo');
  const isAset = detailType === 'Aset' || name.includes('Piutang');

  if (type === 'KAS_KELUAR') {
    return isLiabilitas || !isAset;
  }
  return !isAset && isLiabilitas;
}

/**
 * Accumulate Hutang and Piutang deltas across transactions after a cutoff date.
 * Used to roll back live Client balances to any historical snapshot date.
 */
export function computeClientBalanceDeltas(
  txsAfter: RollbackTxRecord[],
  pakPriIdStr: string = PAK_PRI_DEFAULT_CLIENT_ID,
): { deltaHutang: Map<string, number>; deltaPiutang: Map<string, number> } {
  const deltaHutang = new Map<string, number>();
  const deltaPiutang = new Map<string, number>();

  const addHutang = (id: string, amount: number) =>
    deltaHutang.set(id, (deltaHutang.get(id) || 0) + amount);
  const addPiutang = (id: string, amount: number) =>
    deltaPiutang.set(id, (deltaPiutang.get(id) || 0) + amount);

  for (const t of txsAfter) {
    const cId = t.clientId !== null && t.clientId !== undefined ? t.clientId.toString() : null;
    const tot = Number(t.total || 0);
    const txSub = Number(t.subtotal || 0);
    const txDisc = Number(t.diskon || 0);

    let curahNet = 0;
    for (const d of t.details) {
      if (isCurahDetail(d)) {
        const sub = Number(d.subtotal || 0);
        const itemDisc = txSub > 0 ? (sub / txSub) * txDisc : 0;
        curahNet += Math.max(0, sub - itemDisc);
      }
    }
    const nonCurahTot = Math.max(0, tot - curahNet);

    if (t.type === 'PEMBELIAN') {
      if (t.paymentMethod === 'KREDIT_BON' && cId && nonCurahTot > 0) {
        addHutang(cId, nonCurahTot);
      }
    } else if (t.type === 'PENJUALAN') {
      if (t.paymentMethod === 'KREDIT_BON' && cId) {
        addPiutang(cId, tot);
      }
      if (curahNet > 0) {
        addHutang(pakPriIdStr, curahNet);
      }
    } else if (t.type === 'RETUR_PEMBELIAN') {
      if (t.paymentMethod === 'KREDIT_BON' && cId && nonCurahTot > 0) {
        addHutang(cId, -nonCurahTot);
      }
    } else if (t.type === 'RETUR_PENJUALAN') {
      if (t.paymentMethod === 'KREDIT_BON' && cId) {
        addPiutang(cId, -tot);
      }
      if (curahNet > 0) {
        addHutang(pakPriIdStr, -curahNet);
      }
    } else if (t.type === 'KAS_KELUAR' && cId) {
      for (const d of t.details) {
        const dType = d.kategori?.detailKategori?.type;
        const sub = Number(d.subtotal || 0);
        if (isKasHutangImpact('KAS_KELUAR', dType, d.kategori?.name)) {
          addHutang(cId, -sub);
        } else {
          addPiutang(cId, sub);
        }
      }
    } else if (t.type === 'KAS_MASUK' && cId) {
      for (const d of t.details) {
        const dType = d.kategori?.detailKategori?.type;
        const sub = Number(d.subtotal || 0);
        if (isKasHutangImpact('KAS_MASUK', dType, d.kategori?.name)) {
          addHutang(cId, sub);
        } else {
          addPiutang(cId, -sub);
        }
      }
    }
  }

  return { deltaHutang, deltaPiutang };
}

/**
 * Compute Pak Pri historical net balance (`saldoHutang - saldoPiutang`) by rolling back
 * all completed transactions strictly after (or >= start) the target cutoff.
 */
export function computePakPriHistoricalBalance(
  currentHutang: number,
  currentPiutang: number,
  txsSinceCutoff: RollbackTxRecord[],
  pakPriIdStr: string = PAK_PRI_DEFAULT_CLIENT_ID,
): { saldoHutang: number; saldoPiutang: number; saldoNet: number } {
  const { deltaHutang, deltaPiutang } = computeClientBalanceDeltas(txsSinceCutoff, pakPriIdStr);
  const dH = deltaHutang.get(pakPriIdStr) || 0;
  const dP = deltaPiutang.get(pakPriIdStr) || 0;
  const saldoHutang = round2(Math.max(0, Number(currentHutang || 0) - dH));
  const saldoPiutang = round2(Math.max(0, Number(currentPiutang || 0) - dP));
  return {
    saldoHutang,
    saldoPiutang,
    saldoNet: round2(saldoHutang - saldoPiutang),
  };
}

/**
 * Separate Pak Pri KAS_MASUK and KAS_KELUAR transactions into Pemasukan, Pengeluaran,
 * and Ganti Rugi (Ijol) lists so BP operational cash flows never mix in.
 */
export function classifyPakPriKasTransactions(kasTxs: PakPriKasTxInput[]): {
  kasMasukTotal: number;
  pengeluaranTotal: number;
  gantiRugiTotal: number;
  rincianPemasukan: PakPriKasRincianItem[];
  rincianPengeluaran: PakPriKasRincianItem[];
  rincianGantiRugi: PakPriKasRincianItem[];
} {
  let kasMasukTotal = 0;
  let pengeluaranTotal = 0;
  let gantiRugiTotal = 0;
  const rincianPemasukan: PakPriKasRincianItem[] = [];
  const rincianPengeluaran: PakPriKasRincianItem[] = [];
  const rincianGantiRugi: PakPriKasRincianItem[] = [];

  for (const tx of kasTxs) {
    const details = tx.details && tx.details.length > 0 ? tx.details : [];
    const kategoriNames = Array.from(
      new Set(details.map((d) => d.kategori?.name).filter((n): n is string => Boolean(n))),
    ).join(', ');
    const kategoriLabel = kategoriNames || (tx.type === 'KAS_MASUK' ? 'Pemasukan Pak Pri' : 'Pengeluaran Pak Pri');

    const detailSum = details.reduce((sum, d) => sum + Number(d.subtotal || 0), 0);
    const nominal = round2(details.length > 0 ? detailSum : Number(tx.total || 0));
    if (nominal === 0) continue;

    const ket = (tx.keterangan || '-').trim();

    const item: PakPriKasRincianItem = {
      id: tx.id.toString(),
      invoice: tx.invoice,
      tanggal: tx.tanggal instanceof Date ? tx.tanggal.toISOString() : String(tx.tanggal),
      paymentMethod: tx.paymentMethod || 'TUNAI',
      nominal,
      keterangan: ket,
      kategori: kategoriLabel,
      sumber: tx.type === 'KAS_MASUK' ? 'KAS_MASUK' : 'KAS_KELUAR',
    };

    if (tx.type === 'KAS_MASUK') {
      kasMasukTotal = round2(kasMasukTotal + nominal);
      rincianPemasukan.push(item);
    } else if (tx.type === 'KAS_KELUAR') {
      if (isGantiRugiKeterangan(ket)) {
        gantiRugiTotal = round2(gantiRugiTotal + nominal);
        rincianGantiRugi.push(item);
      } else {
        pengeluaranTotal = round2(pengeluaranTotal + nominal);
        rincianPengeluaran.push(item);
      }
    }
  }

  return {
    kasMasukTotal,
    pengeluaranTotal,
    gantiRugiTotal,
    rincianPemasukan,
    rincianPengeluaran,
    rincianGantiRugi,
  };
}

/**
 * Build the structured Rekapan Beli Pakan 2 (Laporan Aset Curah) summary matching
 * historical start/end balances and verifying the period accounting equation.
 */
export function buildAsetCurahSummary(params: {
  saldoAwal: number;
  saldoAkhirHistorical: number;
  jualKotor: number;
  jualKotorKg: number;
  gantiRugi: number;
  pengeluaran: number;
  penjualanDocPullet: number;
  qtyDocPulletKg: number;
  kasMasukPakPri: number;
}): AsetCurahSummary {
  const saldoAwal = round2(params.saldoAwal);
  const jualKotor = round2(params.jualKotor);
  const jualKotorKg = round2(params.jualKotorKg);
  const gantiRugi = round2(params.gantiRugi);
  const pengeluaran = round2(params.pengeluaran);
  const penjualanDocPullet = round2(params.penjualanDocPullet);
  const qtyDocPulletKg = round2(params.qtyDocPulletKg);
  const kasMasukPakPri = round2(params.kasMasukPakPri);

  const jualBersih = round2(jualKotor - gantiRugi);
  const total1 = round2(saldoAwal + jualBersih);
  const total2 = round2(total1 - pengeluaran);
  const pemasukanTambahan = round2(penjualanDocPullet + kasMasukPakPri);
  const saldoAkhirRumus = round2(total2 + pemasukanTambahan);
  const saldoAkhir = round2(params.saldoAkhirHistorical);
  const selisihRekonsiliasi = round2(saldoAkhir - saldoAkhirRumus);
  const laba = round2(saldoAkhir - saldoAwal);

  return {
    saldoAwal,
    jualKotor,
    jualKotorKg,
    gantiRugi,
    jualBersih,
    total1,
    pengeluaran,
    total2,
    penjualanDocPullet,
    qtyDocPulletKg,
    kasMasukPakPri,
    pemasukanTambahan,
    saldoAkhir,
    saldoAkhirRumus,
    selisihRekonsiliasi,
    laba,
  };
}
