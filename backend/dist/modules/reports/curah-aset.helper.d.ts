export declare const PAK_PRI_DEFAULT_CLIENT_ID = "241";
export declare const DOC_PULLET_BARANG_ID = 135;
export interface RollbackTxDetail {
    subtotal: unknown;
    kategoriId?: bigint | number | null;
    barang?: {
        id?: bigint | number | null;
        jenisId?: bigint | number | null;
        name?: string | null;
        jenis?: {
            name?: string | null;
        } | null;
    } | null;
    kategori?: {
        id?: bigint | number | null;
        name?: string | null;
        detailKategori?: {
            name?: string | null;
            type?: string | null;
        } | null;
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
            detailKategori?: {
                type?: string | null;
            } | null;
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
export declare function round2(value: number): number;
export declare function isDocPulletBarang(barangId?: bigint | number | null, barangName?: string | null): boolean;
export declare function isGantiRugiKeterangan(keterangan?: string | null): boolean;
export declare function isCurahDetail(detail: RollbackTxDetail): boolean;
export declare function computeClientBalanceDeltas(txsAfter: RollbackTxRecord[], pakPriIdStr?: string): {
    deltaHutang: Map<string, number>;
    deltaPiutang: Map<string, number>;
};
export declare function computePakPriHistoricalBalance(currentHutang: number, currentPiutang: number, txsSinceCutoff: RollbackTxRecord[], pakPriIdStr?: string): {
    saldoHutang: number;
    saldoPiutang: number;
    saldoNet: number;
};
export declare function classifyPakPriKasTransactions(kasTxs: PakPriKasTxInput[]): {
    kasMasukTotal: number;
    pengeluaranTotal: number;
    gantiRugiTotal: number;
    rincianPemasukan: PakPriKasRincianItem[];
    rincianPengeluaran: PakPriKasRincianItem[];
    rincianGantiRugi: PakPriKasRincianItem[];
};
export declare function buildAsetCurahSummary(params: {
    saldoAwal: number;
    saldoAkhirHistorical: number;
    jualKotor: number;
    jualKotorKg: number;
    gantiRugi: number;
    pengeluaran: number;
    penjualanDocPullet: number;
    qtyDocPulletKg: number;
    kasMasukPakPri: number;
}): AsetCurahSummary;
