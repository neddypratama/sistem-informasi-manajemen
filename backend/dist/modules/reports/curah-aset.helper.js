export const PAK_PRI_DEFAULT_CLIENT_ID = '241';
export const DOC_PULLET_BARANG_ID = 135;
export function round2(value) {
    return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}
export function isDocPulletBarang(barangId, barangName) {
    if (barangId !== null && barangId !== undefined && Number(barangId) === DOC_PULLET_BARANG_ID) {
        return true;
    }
    const normalized = (barangName || '').toLowerCase().trim();
    return normalized.includes('doc/pullet');
}
export function isGantiRugiKeterangan(keterangan) {
    const normalized = (keterangan || '').toLowerCase();
    return normalized.includes('ijol') || /ganti[ _-]*rugi/.test(normalized);
}
export function isCurahDetail(detail) {
    const kId = detail.kategoriId ? Number(detail.kategoriId) : 0;
    const jId = detail.barang?.jenisId ? Number(detail.barang.jenisId) : 0;
    const jName = (detail.barang?.jenis?.name || '').toLowerCase();
    const bName = (detail.barang?.name || '').toLowerCase();
    return (kId === 8 ||
        kId === 89 ||
        jId === 9 ||
        jName.includes('curah') ||
        bName.includes('curah'));
}
function isKasHutangImpact(type, detailType, kategoriName) {
    const name = kategoriName || '';
    const isLiabilitas = detailType === 'Liabilitas' || name.includes('Hutang') || name.includes('Saldo');
    const isAset = detailType === 'Aset' || name.includes('Piutang');
    if (type === 'KAS_KELUAR') {
        return isLiabilitas || !isAset;
    }
    return !isAset && isLiabilitas;
}
export function computeClientBalanceDeltas(txsAfter, pakPriIdStr = PAK_PRI_DEFAULT_CLIENT_ID) {
    const deltaHutang = new Map();
    const deltaPiutang = new Map();
    const addHutang = (id, amount) => deltaHutang.set(id, (deltaHutang.get(id) || 0) + amount);
    const addPiutang = (id, amount) => deltaPiutang.set(id, (deltaPiutang.get(id) || 0) + amount);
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
        }
        else if (t.type === 'PENJUALAN') {
            if (t.paymentMethod === 'KREDIT_BON' && cId) {
                addPiutang(cId, tot);
            }
            if (curahNet > 0) {
                addHutang(pakPriIdStr, curahNet);
            }
        }
        else if (t.type === 'RETUR_PEMBELIAN') {
            if (t.paymentMethod === 'KREDIT_BON' && cId && nonCurahTot > 0) {
                addHutang(cId, -nonCurahTot);
            }
        }
        else if (t.type === 'RETUR_PENJUALAN') {
            if (t.paymentMethod === 'KREDIT_BON' && cId) {
                addPiutang(cId, -tot);
            }
            if (curahNet > 0) {
                addHutang(pakPriIdStr, -curahNet);
            }
        }
        else if (t.type === 'KAS_KELUAR' && cId) {
            for (const d of t.details) {
                const dType = d.kategori?.detailKategori?.type;
                const sub = Number(d.subtotal || 0);
                if (isKasHutangImpact('KAS_KELUAR', dType, d.kategori?.name)) {
                    addHutang(cId, -sub);
                }
                else {
                    addPiutang(cId, sub);
                }
            }
        }
        else if (t.type === 'KAS_MASUK' && cId) {
            for (const d of t.details) {
                const dType = d.kategori?.detailKategori?.type;
                const sub = Number(d.subtotal || 0);
                if (isKasHutangImpact('KAS_MASUK', dType, d.kategori?.name)) {
                    addHutang(cId, sub);
                }
                else {
                    addPiutang(cId, -sub);
                }
            }
        }
    }
    return { deltaHutang, deltaPiutang };
}
export function computePakPriHistoricalBalance(currentHutang, currentPiutang, txsSinceCutoff, pakPriIdStr = PAK_PRI_DEFAULT_CLIENT_ID) {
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
export function classifyPakPriKasTransactions(kasTxs) {
    let kasMasukTotal = 0;
    let pengeluaranTotal = 0;
    let gantiRugiTotal = 0;
    const rincianPemasukan = [];
    const rincianPengeluaran = [];
    const rincianGantiRugi = [];
    for (const tx of kasTxs) {
        const details = tx.details && tx.details.length > 0 ? tx.details : [];
        const kategoriNames = Array.from(new Set(details.map((d) => d.kategori?.name).filter((n) => Boolean(n)))).join(', ');
        const kategoriLabel = kategoriNames || (tx.type === 'KAS_MASUK' ? 'Pemasukan Pak Pri' : 'Pengeluaran Pak Pri');
        const detailSum = details.reduce((sum, d) => sum + Number(d.subtotal || 0), 0);
        const nominal = round2(details.length > 0 ? detailSum : Number(tx.total || 0));
        if (nominal === 0)
            continue;
        const ket = (tx.keterangan || '-').trim();
        const item = {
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
        }
        else if (tx.type === 'KAS_KELUAR') {
            if (isGantiRugiKeterangan(ket)) {
                gantiRugiTotal = round2(gantiRugiTotal + nominal);
                rincianGantiRugi.push(item);
            }
            else {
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
export function buildAsetCurahSummary(params) {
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
//# sourceMappingURL=curah-aset.helper.js.map