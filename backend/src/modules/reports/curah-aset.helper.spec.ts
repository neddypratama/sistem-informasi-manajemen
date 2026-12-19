import { describe, expect, it } from 'vitest';
import {
  buildAsetCurahSummary,
  classifyPakPriKasTransactions,
  computeClientBalanceDeltas,
  computePakPriHistoricalBalance,
  isDocPulletBarang,
  isGantiRugiKeterangan,
  type RollbackTxRecord,
} from './curah-aset.helper.js';

describe('curah-aset.helper', () => {
  describe('isDocPulletBarang', () => {
    it('identifies DOC/Pullet by ID 135 or barang name', () => {
      expect(isDocPulletBarang(135, 'DOC/Pullet')).toBe(true);
      expect(isDocPulletBarang(999, 'DOC/Pullet Super')).toBe(true);
      expect(isDocPulletBarang(200, '  doc/pullet  ')).toBe(true);
      expect(isDocPulletBarang(12, 'Jagung Curah')).toBe(false);
      expect(isDocPulletBarang(null, null)).toBe(false);
    });
  });

  describe('isGantiRugiKeterangan', () => {
    it('identifies ijol and ganti rugi descriptions case-insensitively', () => {
      expect(isGantiRugiKeterangan('Biaya ijol jagung')).toBe(true);
      expect(isGantiRugiKeterangan('IJOL')).toBe(true);
      expect(isGantiRugiKeterangan('Ganti Rugi Selisih Timbangan')).toBe(true);
      expect(isGantiRugiKeterangan('ganti_rugi susut')).toBe(true);
      expect(isGantiRugiKeterangan('Bayar Kuli Harian')).toBe(false);
      expect(isGantiRugiKeterangan('TF BCA Pak Pri')).toBe(false);
      expect(isGantiRugiKeterangan(null)).toBe(false);
    });
  });

  describe('computePakPriHistoricalBalance & computeClientBalanceDeltas', () => {
    it('accurately rolls back curah sales (including DOC/Pullet & returns), KAS_MASUK, and KAS_KELUAR', () => {
      const txsInOrAfterPeriod: RollbackTxRecord[] = [
        // 1. Curah sale Rp 10.000.000 with Rp 100.000 proportional discount -> curahNet 9.900.000
        {
          id: 1,
          type: 'PENJUALAN',
          paymentMethod: 'TUNAI',
          clientId: 50,
          subtotal: 10_000_000,
          diskon: 100_000,
          total: 9_900_000,
          details: [
            {
              subtotal: 10_000_000,
              kategoriId: 8,
              barang: { id: 12, jenisId: 9, name: 'Jagung Giling', jenis: { name: 'Pakan Curah' } },
            },
          ],
        },
        // 2. Mixed invoice: DOC/Pullet (Curah jenisId 9, Rp 5.000.000) + Non-Curah (Tray, Rp 1.000.000) on KREDIT_BON to client 50
        {
          id: 2,
          type: 'PENJUALAN',
          paymentMethod: 'KREDIT_BON',
          clientId: 50,
          subtotal: 6_000_000,
          diskon: 0,
          total: 6_000_000,
          details: [
            {
              subtotal: 5_000_000,
              kategoriId: 8,
              barang: { id: 135, jenisId: 9, name: 'DOC/Pullet', jenis: { name: 'Pakan Curah' } },
            },
            {
              subtotal: 1_000_000,
              kategoriId: 5,
              barang: { id: 88, jenisId: 3, name: 'Tray Telur', jenis: { name: 'Tray' } },
            },
          ],
        },
        // 3. Curah return Rp 900.000 -> reduces Pak Pri saldo
        {
          id: 3,
          type: 'RETUR_PENJUALAN',
          paymentMethod: 'TUNAI',
          clientId: 50,
          subtotal: 900_000,
          diskon: 0,
          total: 900_000,
          details: [
            {
              subtotal: 900_000,
              kategoriId: 8,
              barang: { id: 12, jenisId: 9, name: 'Jagung Giling', jenis: { name: 'Pakan Curah' } },
            },
          ],
        },
        // 4. Pak Pri KAS_MASUK Rp 2.000.000 (Kat 76 Saldo Bp.Supriyadi / Liabilitas)
        {
          id: 4,
          type: 'KAS_MASUK',
          clientId: 241,
          total: 2_000_000,
          details: [
            {
              subtotal: 2_000_000,
              kategori: { id: 76, name: 'Saldo Bp.Supriyadi', detailKategori: { type: 'Liabilitas' } },
            },
          ],
        },
        // 5. Pak Pri KAS_KELUAR Rp 4.000.000 (Bayar kuli + ijol)
        {
          id: 5,
          type: 'KAS_KELUAR',
          clientId: 241,
          total: 4_000_000,
          details: [
            {
              subtotal: 4_000_000,
              kategori: { id: 76, name: 'Saldo Bp.Supriyadi', detailKategori: { type: 'Liabilitas' } },
            },
          ],
        },
      ];

      // Net delta on Pak Pri = +9.900.000 + 5.000.000 - 900.000 + 2.000.000 - 4.000.000 = +12.000.000
      const deltas = computeClientBalanceDeltas(txsInOrAfterPeriod, '241');
      expect(deltas.deltaHutang.get('241')).toBe(12_000_000);
      expect(deltas.deltaPiutang.get('50')).toBe(6_000_000);

      // Suppose current live saldoHutang is 112.000.000 -> rolled back saldo is 100.000.000
      const rolled = computePakPriHistoricalBalance(112_000_000, 0, txsInOrAfterPeriod, '241');
      expect(rolled).toEqual({
        saldoHutang: 100_000_000,
        saldoPiutang: 0,
        saldoNet: 100_000_000,
      });
    });
  });

  describe('classifyPakPriKasTransactions', () => {
    it('splits KAS_MASUK, regular KAS_KELUAR, and Ganti Rugi (ijol) separately', () => {
      const result = classifyPakPriKasTransactions([
        {
          id: 101,
          invoice: 'INV-KM-01',
          tanggal: new Date('2026-11-05T10:00:00Z'),
          type: 'KAS_MASUK',
          paymentMethod: 'TRANSFER',
          total: 69_625_000,
          keterangan: 'Setoran DOC Pak Pri',
          details: [{ subtotal: 69_625_000, kategori: { name: 'Saldo Bp.Supriyadi' } }],
        },
        {
          id: 102,
          invoice: 'INV-KK-01',
          tanggal: new Date('2026-11-10T11:00:00Z'),
          type: 'KAS_KELUAR',
          paymentMethod: 'TUNAI',
          total: 2_510_060,
          keterangan: 'Ijol selisih curah',
          details: [{ subtotal: 2_510_060, kategori: { name: 'Saldo Bp.Supriyadi' } }],
        },
        {
          id: 103,
          invoice: 'INV-KK-02',
          tanggal: new Date('2026-11-11T12:00:00Z'),
          type: 'KAS_KELUAR',
          paymentMethod: 'TRANSFER',
          total: 50_000_000,
          keterangan: 'TF Supplier Jagung',
          details: [{ subtotal: 50_000_000, kategori: { name: 'Saldo Bp.Supriyadi' } }],
        },
        {
          id: 104,
          invoice: 'INV-ZERO',
          tanggal: new Date('2026-11-12T12:00:00Z'),
          type: 'KAS_KELUAR',
          paymentMethod: 'TUNAI',
          total: 0,
          keterangan: 'Nol',
          details: [],
        },
      ]);

      expect(result.kasMasukTotal).toBe(69_625_000);
      expect(result.gantiRugiTotal).toBe(2_510_060);
      expect(result.pengeluaranTotal).toBe(50_000_000);
      expect(result.rincianPemasukan.map((r) => r.invoice)).toEqual(['INV-KM-01']);
      expect(result.rincianGantiRugi.map((r) => r.invoice)).toEqual(['INV-KK-01']);
      expect(result.rincianPengeluaran.map((r) => r.invoice)).toEqual(['INV-KK-02']);
    });
  });

  describe('buildAsetCurahSummary', () => {
    it('reproduces Nov 1-15 Rekapan accounting totals with zero reconciliation discrepancy', () => {
      const summary = buildAsetCurahSummary({
        saldoAwal: 1_260_384_005,
        saldoAkhirHistorical: 995_839_601,
        jualKotor: 493_744_017,
        jualKotorKg: 71_865.99,
        gantiRugi: 2_510_060,
        pengeluaran: 825_403_361,
        penjualanDocPullet: 0,
        qtyDocPulletKg: 0,
        kasMasukPakPri: 69_625_000,
      });

      expect(summary).toEqual({
        saldoAwal: 1_260_384_005,
        jualKotor: 493_744_017,
        jualKotorKg: 71_865.99,
        gantiRugi: 2_510_060,
        jualBersih: 491_233_957,
        total1: 1_751_617_962,
        pengeluaran: 825_403_361,
        total2: 926_214_601,
        penjualanDocPullet: 0,
        qtyDocPulletKg: 0,
        kasMasukPakPri: 69_625_000,
        pemasukanTambahan: 69_625_000,
        saldoAkhir: 995_839_601,
        saldoAkhirRumus: 995_839_601,
        selisihRekonsiliasi: 0,
        laba: -264_544_404,
      });
    });

    it('includes DOC/Pullet sales in pemasukanTambahan without inflating pakan jualKotor', () => {
      const summary = buildAsetCurahSummary({
        saldoAwal: 100_000_000,
        saldoAkhirHistorical: 112_000_000,
        jualKotor: 9_000_000,
        jualKotorKg: 1_000,
        gantiRugi: 0,
        pengeluaran: 4_000_000,
        penjualanDocPullet: 5_000_000,
        qtyDocPulletKg: 500,
        kasMasukPakPri: 2_000_000,
      });

      expect(summary.jualBersih).toBe(9_000_000);
      expect(summary.pemasukanTambahan).toBe(7_000_000);
      expect(summary.saldoAkhirRumus).toBe(112_000_000);
      expect(summary.selisihRekonsiliasi).toBe(0);
      expect(summary.laba).toBe(12_000_000);
    });
  });
});
