export interface NormalizedDateRange {
    start?: Date;
    end?: Date;
    prismaFilter?: {
        gte?: Date;
        lte?: Date;
    };
}
export declare function normalizeDateRange(startDate?: string | null, endDate?: string | null): NormalizedDateRange;
