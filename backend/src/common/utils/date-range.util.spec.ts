import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { normalizeDateRange } from './date-range.util.js';

describe('normalizeDateRange', () => {
  it('returns empty object when no bounds are given', () => {
    expect(normalizeDateRange()).toEqual({});
    expect(normalizeDateRange('  ', '')).toEqual({});
  });

  it('parses single startDate and single endDate bounds', () => {
    const startOnly = normalizeDateRange('2026-11-01');
    expect(startOnly.start).toEqual(new Date('2026-11-01 00:00:00'));
    expect(startOnly.end).toBeUndefined();
    expect(startOnly.prismaFilter).toEqual({ gte: new Date('2026-11-01 00:00:00') });

    const endOnly = normalizeDateRange(undefined, '2026-11-15');
    expect(endOnly.start).toBeUndefined();
    expect(endOnly.end).toEqual(new Date('2026-11-15 23:59:59'));
    expect(endOnly.prismaFilter).toEqual({ lte: new Date('2026-11-15 23:59:59') });
  });

  it('swaps inverted date bounds while preserving full-day timestamps', () => {
    const range = normalizeDateRange('2026-11-20', '2026-11-01');
    expect(range.start).toEqual(new Date('2026-11-01 00:00:00'));
    expect(range.end).toEqual(new Date('2026-11-20 23:59:59'));
    expect(range.prismaFilter).toEqual({
      gte: new Date('2026-11-01 00:00:00'),
      lte: new Date('2026-11-20 23:59:59'),
    });
  });

  it('rejects malformed date strings instead of returning Invalid Date', () => {
    expect(() => normalizeDateRange('not-a-date')).toThrow(BadRequestException);
  });
});
