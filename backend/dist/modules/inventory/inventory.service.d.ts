import { PrismaService } from '../../database/prisma.service.js';
export declare class CreateKonversiDto {
    tanggal?: string;
    barangAwalId: number;
    qtyAwal: number;
    barangAkhirId: number;
    qtyAkhir?: number;
    totalNominal?: number;
    hppAkhir?: number;
    keterangan?: string;
}
export declare class CreateOpnameDto {
    barangId: number;
    tanggal?: string;
    keterangan?: string;
    stokFisik?: number;
    selisihStok?: number;
    bentes?: number;
    ceplok?: number;
    prok?: number;
    kotor?: number;
    jumbo?: number;
    barangPakai?: number;
    pemakaianTray?: number;
    customHpp?: number;
}
export declare class CreatePenyesuaianNonJurnalDto {
    barangId: number;
    stokFisikBaru: number;
    selisihStok?: number;
    keterangan?: string;
    tanggal?: string;
}
export declare class RollbackOpnameDto {
    revertStock?: boolean;
}
export declare class InventoryService {
    private prisma;
    constructor(prisma: PrismaService);
    getStockSummary(jenisIdOrParams?: number | {
        jenisId?: number;
        jenisIds?: number[];
        search?: string;
        page?: number;
        limit?: number;
    }): Promise<{
        id: number;
        barangId: number;
        code: string | null;
        name: string;
        jenisId: number;
        jenis: string;
        jenisName: string;
        satuan: string;
        satuanName: string;
        totalStok: number;
        totalQty: number;
        qtySisa: number;
        totalSisa: number;
        nilaiStok: number;
        hargaRataRata: number;
        hpp: number;
        lastHargaJual: number;
        lastHargaBeli: number;
        stokMinimum: number;
        isDibawahMinimum: boolean;
        batches: {
            id: number;
            tanggal: Date;
            qtyMasuk: number;
            qtySisa: number;
            hargaBeli: number;
        }[];
    }[] | {
        items: {
            id: number;
            barangId: number;
            code: string | null;
            name: string;
            jenisId: number;
            jenis: string;
            jenisName: string;
            satuan: string;
            satuanName: string;
            totalStok: number;
            totalQty: number;
            qtySisa: number;
            totalSisa: number;
            nilaiStok: number;
            hargaRataRata: number;
            hpp: number;
            lastHargaJual: number;
            lastHargaBeli: number;
            stokMinimum: number;
            isDibawahMinimum: boolean;
            batches: {
                id: number;
                tanggal: Date;
                qtyMasuk: number;
                qtySisa: number;
                hargaBeli: number;
            }[];
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    getBatches(barangId?: number): Promise<({
        barang: {
            satuan: {
                id: bigint;
                createdAt: Date;
                name: string;
            } | null;
            jenis: {
                id: bigint;
                createdAt: Date;
                name: string;
            };
        } & {
            id: bigint;
            createdAt: Date;
            name: string;
            isActive: boolean;
            updatedAt: Date;
            jenisId: bigint;
            code: string | null;
            satuanId: bigint | null;
            stokMinimum: import("@prisma/client/runtime/library").Decimal;
        };
    } & {
        id: bigint;
        createdAt: Date;
        userId: bigint;
        updatedAt: Date;
        barangId: bigint;
        detailTransaksiId: bigint | null;
        tanggal: Date;
        qtyMasuk: import("@prisma/client/runtime/library").Decimal;
        qtySisa: import("@prisma/client/runtime/library").Decimal;
        hargaBeli: import("@prisma/client/runtime/library").Decimal;
    })[]>;
    findAllOpname(query: {
        jenisOpname?: string;
        barangId?: number;
        startDate?: string;
        endDate?: string;
        search?: string;
        page?: number;
        limit?: number;
        tipe?: string;
    }): Promise<{
        items: {
            id: number;
            nomorOpname: string;
            tanggal: Date;
            jenisOpname: string;
            barangId: number;
            barangName: string;
            satuan: string;
            userName: string;
            stokSistem: number;
            stokFisik: number;
            selisih: number;
            hpp: number;
            totalNilai: number;
            keterangan: string | null;
            selisihStok: number;
            bentes: number;
            ceplok: number;
            prok: number;
            kotor: number;
            jumbo: number;
            barangPakai: number;
            pemakaianTray: number;
            nomorJurnal: string | null;
            jurnalDetails: {
                kategoriName: string;
                debit: number;
                kredit: number;
            }[];
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    createOpname(dto: CreateOpnameDto, userId: number): Promise<{
        id: number;
        nomorOpname: string;
        tanggal: Date;
        jenisOpname: string;
        stokSistem: number;
        stokFisik: number;
        selisih: number;
        selisihStok: number;
        totalNilai: number;
        jurnalId: number | null;
    }>;
    updateOpname(id: number, dto: Partial<CreateOpnameDto>, userId?: number): Promise<{
        id: number;
        nomorOpname: string;
        tanggal: Date;
        jenisOpname: string;
        stokSistem: number;
        stokFisik: number;
        selisih: number;
        selisihStok: number;
        totalNilai: number;
        jurnalId: number | null;
    }>;
    deleteOpname(id: number): Promise<{
        success: boolean;
        message: string;
    }>;
    createPenyesuaianNonJurnal(dto: CreatePenyesuaianNonJurnalDto, userId?: number): Promise<{
        success: boolean;
        message: string;
        data: {
            id: bigint;
            createdAt: Date;
            userId: bigint;
            keterangan: string | null;
            barangId: bigint;
            tanggal: Date;
            stokFisik: import("@prisma/client/runtime/library").Decimal;
            selisihStok: import("@prisma/client/runtime/library").Decimal;
            bentes: import("@prisma/client/runtime/library").Decimal;
            ceplok: import("@prisma/client/runtime/library").Decimal;
            prok: import("@prisma/client/runtime/library").Decimal;
            kotor: import("@prisma/client/runtime/library").Decimal;
            jumbo: import("@prisma/client/runtime/library").Decimal;
            barangPakai: import("@prisma/client/runtime/library").Decimal;
            pemakaianTray: import("@prisma/client/runtime/library").Decimal;
            nomorOpname: string;
            jurnalId: bigint | null;
            jenisOpname: string;
            stokSistem: import("@prisma/client/runtime/library").Decimal;
            selisih: import("@prisma/client/runtime/library").Decimal;
            hpp: import("@prisma/client/runtime/library").Decimal;
            totalNilai: import("@prisma/client/runtime/library").Decimal;
        };
    }>;
    rollbackOpname(id: number, revertStock?: boolean, userId?: number): Promise<{
        success: boolean;
        message: string;
    }>;
    findAllKonversi(query: {
        startDate?: string;
        endDate?: string;
        search?: string;
        page?: number;
        limit?: number;
    }): Promise<{
        items: {
            id: number;
            nomorKonversi: string;
            tanggal: Date;
            barangAwalId: number;
            barangAwal: {
                satuan: {
                    id: bigint;
                    createdAt: Date;
                    name: string;
                } | null;
                jenis: {
                    id: bigint;
                    createdAt: Date;
                    name: string;
                };
            } & {
                id: bigint;
                createdAt: Date;
                name: string;
                isActive: boolean;
                updatedAt: Date;
                jenisId: bigint;
                code: string | null;
                satuanId: bigint | null;
                stokMinimum: import("@prisma/client/runtime/library").Decimal;
            };
            qtyAwal: number;
            hppAwal: number;
            barangAkhirId: number;
            barangAkhir: {
                satuan: {
                    id: bigint;
                    createdAt: Date;
                    name: string;
                } | null;
                jenis: {
                    id: bigint;
                    createdAt: Date;
                    name: string;
                };
            } & {
                id: bigint;
                createdAt: Date;
                name: string;
                isActive: boolean;
                updatedAt: Date;
                jenisId: bigint;
                code: string | null;
                satuanId: bigint | null;
                stokMinimum: import("@prisma/client/runtime/library").Decimal;
            };
            qtyAkhir: number;
            hppAkhir: number;
            totalNominal: number;
            keterangan: string | null;
            jurnalId: number | null;
            stokBatchId: number | null;
            user: {
                id: bigint;
                name: string;
                username: string;
            };
            batchAllocations: import("@prisma/client/runtime/library").JsonValue;
            createdAt: Date;
        }[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    createKonversi(dto: CreateKonversiDto, userId?: number): Promise<{
        id: number;
        barangAwalId: number;
        barangAkhirId: number;
        qtyAwal: number;
        hppAwal: number;
        qtyAkhir: number;
        hppAkhir: number;
        totalNominal: number;
        jurnalId: number;
        stokBatchId: number;
        user: {
            id: bigint;
            name: string;
            username: string;
        };
        barangAkhir: {
            satuan: {
                id: bigint;
                createdAt: Date;
                name: string;
            } | null;
            jenis: {
                id: bigint;
                createdAt: Date;
                name: string;
            };
        } & {
            id: bigint;
            createdAt: Date;
            name: string;
            isActive: boolean;
            updatedAt: Date;
            jenisId: bigint;
            code: string | null;
            satuanId: bigint | null;
            stokMinimum: import("@prisma/client/runtime/library").Decimal;
        };
        barangAwal: {
            satuan: {
                id: bigint;
                createdAt: Date;
                name: string;
            } | null;
            jenis: {
                id: bigint;
                createdAt: Date;
                name: string;
            };
        } & {
            id: bigint;
            createdAt: Date;
            name: string;
            isActive: boolean;
            updatedAt: Date;
            jenisId: bigint;
            code: string | null;
            satuanId: bigint | null;
            stokMinimum: import("@prisma/client/runtime/library").Decimal;
        };
        createdAt: Date;
        userId: bigint;
        updatedAt: Date;
        keterangan: string | null;
        tanggal: Date;
        nomorKonversi: string;
        batchAllocations: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    updateKonversi(id: number, dto: Partial<CreateKonversiDto>, userId?: number): Promise<{
        id: number;
        barangAwalId: number;
        barangAkhirId: number;
        qtyAwal: number;
        hppAwal: number;
        qtyAkhir: number;
        hppAkhir: number;
        totalNominal: number;
        jurnalId: number | null;
        stokBatchId: number | null;
        user: {
            id: bigint;
            name: string;
            username: string;
        };
        barangAkhir: {
            satuan: {
                id: bigint;
                createdAt: Date;
                name: string;
            } | null;
            jenis: {
                id: bigint;
                createdAt: Date;
                name: string;
            };
        } & {
            id: bigint;
            createdAt: Date;
            name: string;
            isActive: boolean;
            updatedAt: Date;
            jenisId: bigint;
            code: string | null;
            satuanId: bigint | null;
            stokMinimum: import("@prisma/client/runtime/library").Decimal;
        };
        barangAwal: {
            satuan: {
                id: bigint;
                createdAt: Date;
                name: string;
            } | null;
            jenis: {
                id: bigint;
                createdAt: Date;
                name: string;
            };
        } & {
            id: bigint;
            createdAt: Date;
            name: string;
            isActive: boolean;
            updatedAt: Date;
            jenisId: bigint;
            code: string | null;
            satuanId: bigint | null;
            stokMinimum: import("@prisma/client/runtime/library").Decimal;
        };
        createdAt: Date;
        userId: bigint;
        updatedAt: Date;
        keterangan: string | null;
        tanggal: Date;
        nomorKonversi: string;
        batchAllocations: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    deleteKonversi(id: number, _userId?: number): Promise<{
        success: boolean;
        message: string;
    }>;
}
