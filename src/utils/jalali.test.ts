import { describe, expect, it } from 'vitest';
import {
  daysInJalaliMonth,
  formatJalaliKey,
  formatJalaliMonthTitle,
  formatJalaliNumeric,
  getJalaliMonthCells,
  isJalaliLeapYear,
  jalaliToKey,
  keyToJalali,
  relativeDateLabel,
  shiftJalaliMonth,
} from '@/utils/jalali';

describe('Jalali calendar utilities', () => {
  it('converts known dates in both directions', () => {
    expect(keyToJalali('2026-03-21')).toEqual({ jy: 1405, jm: 1, jd: 1 });
    expect(jalaliToKey(1405, 1, 1)).toBe('2026-03-21');
    expect(keyToJalali(jalaliToKey(1404, 12, 29))).toEqual({ jy: 1404, jm: 12, jd: 29 });
  });

  it('knows month lengths and leap years', () => {
    expect(daysInJalaliMonth(1405, 1)).toBe(31);
    expect(daysInJalaliMonth(1405, 7)).toBe(30);
    expect(daysInJalaliMonth(1405, 12)).toBe(29);
    expect(isJalaliLeapYear(1403)).toBe(true);
    expect(isJalaliLeapYear(1405)).toBe(false);
  });

  it('shifts months across the year boundary', () => {
    expect(shiftJalaliMonth(1405, 1, -1)).toEqual({ jy: 1404, jm: 12 });
    expect(shiftJalaliMonth(1404, 12, 1)).toEqual({ jy: 1405, jm: 1 });
    expect(shiftJalaliMonth(1405, 6, 6)).toEqual({ jy: 1405, jm: 12 });
  });

  it('builds a six-week grid starting on Saturday', () => {
    const cells = getJalaliMonthCells(1405, 1, '2026-03-21');
    expect(cells).toHaveLength(42);
    expect(cells[0].key).toBe('2026-03-21');
    expect(cells[0].inMonth).toBe(true);
    expect(cells[0].isToday).toBe(true);
    expect(cells.filter((cell) => cell.inMonth)).toHaveLength(31);
    expect(cells.filter((cell) => cell.inMonth)[30].key).toBe('2026-04-20');
  });

  it('formats Jalali dates with Persian digits', () => {
    expect(formatJalaliKey('2026-03-21')).toBe('۱ فروردین ۱۴۰۵');
    expect(formatJalaliKey('2026-03-21', { weekday: true, year: false })).toBe(
      'شنبه ۱ فروردین',
    );
    expect(formatJalaliNumeric('2026-03-21')).toBe('۱۴۰۵/۰۱/۰۱');
    expect(formatJalaliMonthTitle(1405, 1)).toBe('فروردین ۱۴۰۵');
  });

  it('labels relative dates', () => {
    expect(relativeDateLabel('2026-03-21', '2026-03-21')).toBe('امروز');
    expect(relativeDateLabel('2026-03-22', '2026-03-21')).toBe('فردا');
    expect(relativeDateLabel('2026-03-20', '2026-03-21')).toBe('دیروز');
    expect(relativeDateLabel('2026-03-23', '2026-03-21')).toContain('دوشنبه');
  });
});
