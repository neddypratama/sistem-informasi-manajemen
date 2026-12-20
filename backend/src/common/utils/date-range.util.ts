import { BadRequestException } from '@nestjs/common';

export interface NormalizedDateRange {
  start?: Date;
  end?: Date;
  prismaFilter?: { gte?: Date; lte?: Date };
}

function parseBoundary(dateStr: string, timeBoundary: '00:00:00' | '23:59:59'): Date {
  const parsed = new Date(`${dateStr} ${timeBoundary}`);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Format tanggal tidak valid: "${dateStr}"`);
  }
  return parsed;
}

/**
 * Normalizes optional YYYY-MM-DD bounds to inclusive local-day boundaries and swaps inverted ranges.
 */
export function normalizeDateRange(
  startDate?: string | null,
  endDate?: string | null,
): NormalizedDateRange {
  const sStr = startDate?.trim() || null;
  const eStr = endDate?.trim() || null;

  if (sStr && eStr) {
    let start = parseBoundary(sStr, '00:00:00');
    let end = parseBoundary(eStr, '23:59:59');
    if (start > end) {
      start = parseBoundary(eStr, '00:00:00');
      end = parseBoundary(sStr, '23:59:59');
    }
    return { start, end, prismaFilter: { gte: start, lte: end } };
  }

  if (sStr) {
    const start = parseBoundary(sStr, '00:00:00');
    return { start, prismaFilter: { gte: start } };
  }

  if (eStr) {
    const end = parseBoundary(eStr, '23:59:59');
    return { end, prismaFilter: { lte: end } };
  }

  return {};
}
