import { describe, expect, it } from 'vitest';
import {
  addDaysKey,
  dateKeyFromInstant,
  dateKeysBetween,
  formatDuration,
  instantFrom,
  minutesToTime,
  tehranParts,
  timeFromInstant,
  timeToMinutes,
  todayKey,
  weekdayOfKey,
} from '@/utils/time';

describe('Tehran time utilities', () => {
  it('converts between Tehran wall time and UTC instants', () => {
    expect(instantFrom('2026-03-22', '00:00').toISOString()).toBe('2026-03-21T20:30:00.000Z');
    expect(instantFrom('2026-03-22', '12:45').toISOString()).toBe('2026-03-22T09:15:00.000Z');
    expect(timeFromInstant('2026-03-21T20:30:00.000Z')).toBe('00:00');
    expect(dateKeyFromInstant('2026-03-21T20:30:00.000Z')).toBe('2026-03-22');
  });

  it('keeps the Tehran date after UTC midnight', () => {
    expect(dateKeyFromInstant('2026-11-27T21:00:00.000Z')).toBe('2026-11-28');
    expect(timeFromInstant('2026-11-27T21:00:00.000Z')).toBe('00:30');
    expect(todayKey(new Date('2026-11-27T21:00:00.000Z'))).toBe('2026-11-28');
  });

  it('derives Tehran weekday with Saturday as 0', () => {
    expect(weekdayOfKey('2026-03-21')).toBe(0);
    expect(weekdayOfKey('2026-03-22')).toBe(1);
    expect(tehranParts(new Date('2026-03-21T20:30:00.000Z')).weekday).toBe(1);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDaysKey('2026-03-21', 1)).toBe('2026-03-22');
    expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysKey('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('handles minute conversions and durations', () => {
    expect(timeToMinutes('09:45')).toBe(585);
    expect(minutesToTime(585)).toBe('09:45');
    expect(minutesToTime(0)).toBe('00:00');
    expect(minutesToTime(1440)).toBe('00:00');
    expect(formatDuration(45)).toBe('۴۵ دقیقه');
    expect(formatDuration(90)).toBe('۱ ساعت و ۳۰ دقیقه');
    expect(formatDuration(120)).toBe('۲ ساعت');
  });

  it('builds inclusive date ranges with a guard', () => {
    expect(dateKeysBetween('2026-03-21', '2026-03-24')).toEqual([
      '2026-03-21',
      '2026-03-22',
      '2026-03-23',
      '2026-03-24',
    ]);
    expect(dateKeysBetween('2026-03-24', '2026-03-21')).toEqual([]);
  });
});
