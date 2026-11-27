import { describe, expect, it } from 'vitest';
import type { Appointment } from '@/types';
import {
  findAvailableSlot,
  getAvailableDatesInMonth,
  getDaySlots,
  getStaffSlots,
  hasOverlap,
  isStaffEligible,
} from '@/domain/booking';
import { instantFrom, weekdayOfKey } from '@/utils/time';
import { keyToJalali } from '@/utils/jalali';
import { makeAppointment, makeService, makeSettings, makeStaff } from '@/test/fixtures';

const DATE = '2026-05-02';
const NOW = new Date('2026-05-01T06:00:00.000Z');
const WEEKDAY = weekdayOfKey(DATE);

function context(overrides: {
  appointments?: Appointment[];
  settings?: ReturnType<typeof makeSettings>;
  now?: Date;
} = {}) {
  return {
    settings: overrides.settings ?? makeSettings(),
    staff: [makeStaff(), makeStaff({ id: 'staff-2', fullName: 'مریم رضایی' })],
    appointments: overrides.appointments ?? [],
    now: overrides.now ?? NOW,
  };
}

const staffA = makeStaff({
  workingHours: {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    [WEEKDAY]: [{ start: '09:00', end: '12:00' }],
  },
});

const staffB = makeStaff({
  id: 'staff-2',
  fullName: 'مریم رضایی',
  workingHours: {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    [WEEKDAY]: [{ start: '10:00', end: '13:00' }],
  },
});

const service = makeService();

describe('availability domain', () => {
  it('computes non-overlapping slots for a single specialist', () => {
    const slots = getStaffSlots(DATE, service, staffA, {
      ...context(),
      staff: [staffA, staffB],
    });
    expect(slots.map((slot) => slot.start)).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
    ]);
    expect(slots[0].startAt).toBe(instantFrom(DATE, '09:00').toISOString());
    expect(slots[0].endAt).toBe(instantFrom(DATE, '10:00').toISOString());
    expect(slots[0].staffIds).toEqual(['staff-1']);
  });

  it('unions slots across eligible specialists and counts capacity', () => {
    const slots = getDaySlots(DATE, service, [staffA, staffB], {
      ...context(),
      staff: [staffA, staffB],
    });
    expect(slots.map((slot) => slot.start)).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
      '12:00',
    ]);
    expect(slots.find((slot) => slot.start === '10:00')?.staffIds).toEqual([
      'staff-1',
      'staff-2',
    ]);
    expect(slots.find((slot) => slot.start === '09:00')?.staffIds).toEqual(['staff-1']);
  });

  it('respects buffers around existing appointments', () => {
    const appointment = makeAppointment({
      staffId: 'staff-1',
      startAt: instantFrom(DATE, '10:00').toISOString(),
      endAt: instantFrom(DATE, '11:00').toISOString(),
      bufferSnapshot: 10,
    });
    const slots = getDaySlots(DATE, service, [staffA, staffB], {
      ...context({ appointments: [appointment] }),
      staff: [staffA, staffB],
    });
    const ten = slots.find((slot) => slot.start === '10:00');
    expect(ten?.staffIds).toEqual(['staff-2']);
    expect(slots[0].start).toBe('10:00');
    expect(slots.some((slot) => slot.start === '09:30')).toBe(false);
    expect(slots.some((slot) => slot.start === '09:00')).toBe(false);
  });

  it('subtracts breaks from specialist availability', () => {
    const withBreak = makeStaff({
      workingHours: staffA.workingHours,
      breaks: [{ id: 'break-1', weekday: WEEKDAY, start: '10:00', end: '10:30' }],
    });
    const slots = getStaffSlots(DATE, service, withBreak, context());
    expect(slots.map((slot) => slot.start)).toEqual(['09:00', '10:30', '11:00']);
  });

  it('blocks holidays, days off, inactive staff and past dates', () => {
    const holidaySettings = makeSettings({
      holidays: [{ date: DATE, title: 'تعطیل' }],
    });
    expect(
      getDaySlots(DATE, service, [staffA], {
        ...context({ settings: holidaySettings }),
        settings: holidaySettings,
      }),
    ).toEqual([]);

    expect(
      getStaffSlots(DATE, service, makeStaff({ daysOff: [DATE] }), context()),
    ).toEqual([]);
    expect(
      getStaffSlots(DATE, service, makeStaff({ isActive: false }), context()),
    ).toEqual([]);
    expect(
      getStaffSlots('2026-04-30', service, staffA, context()),
    ).toEqual([]);
  });

  it('enforces minimum lead time', () => {
    const now = instantFrom(DATE, '09:45');
    const settings = makeSettings({ minLeadTimeMinutes: 30 });
    const slots = getDaySlots(DATE, service, [staffA, staffB], {
      ...context({ now, settings }),
      settings,
      now,
    });
    expect(slots[0].start).toBe('10:30');
    expect(
      slots.every((slot) => new Date(slot.startAt).getTime() >= now.getTime() + 30 * 60_000),
    ).toBe(true);
  });

  it('finds available dates in a Jalali month', () => {
    const month = keyToJalali(DATE);
    const dates = getAvailableDatesInMonth(
      month.jy,
      month.jm,
      service,
      [staffA, staffB],
      { ...context(), staff: [staffA, staffB] },
    );
    expect(dates.has(DATE)).toBe(true);
  });

  it('finds a specific free slot', () => {
    const ctx = { ...context(), staff: [staffA, staffB] };
    expect(findAvailableSlot(DATE, service, [staffA, staffB], '10:00', ctx)?.start).toBe(
      '10:00',
    );
    expect(findAvailableSlot(DATE, service, [staffA, staffB], '09:15', ctx)).toBeUndefined();
  });

  it('detects overlaps with the required gap', () => {
    expect(hasOverlap(600, 660, 660, 720, 0)).toBe(false);
    expect(hasOverlap(600, 660, 659, 720, 0)).toBe(true);
    expect(hasOverlap(600, 660, 664, 720, 5)).toBe(true);
    expect(hasOverlap(600, 660, 665, 720, 5)).toBe(false);
    expect(hasOverlap(600, 660, 670, 720, 10)).toBe(false);
  });

  it('validates specialist eligibility', () => {
    expect(isStaffEligible(staffA, service, DATE)).toBe(true);
    expect(isStaffEligible(makeStaff({ isActive: false }), service, DATE)).toBe(false);
    expect(isStaffEligible(makeStaff({ serviceIds: [] }), service, DATE)).toBe(false);
    expect(isStaffEligible(staffA, makeService({ isActive: false }), DATE)).toBe(false);
  });
});
