import type {
  Appointment,
  BusinessSettings,
  DateKey,
  Service,
  Slot,
  Staff,
  TimeRange,
} from '@/types';
import {
  dateKeyFromInstant,
  instantFrom,
  minutesToTime,
  timeFromInstant,
  timeToMinutes,
  todayKey,
  weekdayOfKey,
} from '@/utils/time';
import { getJalaliMonthCells } from '@/utils/jalali';

export interface AvailabilityContext {
  settings: BusinessSettings;
  staff: Staff[];
  appointments: Appointment[];
  now?: Date;
}

interface MinuteRange {
  start: number;
  end: number;
}

function intersectRanges(a: TimeRange[], b: TimeRange[]): MinuteRange[] {
  const result: MinuteRange[] = [];
  for (const left of a) {
    const lStart = timeToMinutes(left.start);
    const lEnd = timeToMinutes(left.end);
    for (const right of b) {
      const rStart = timeToMinutes(right.start);
      const rEnd = timeToMinutes(right.end);
      const start = Math.max(lStart, rStart);
      const end = Math.min(lEnd, rEnd);
      if (start < end) result.push({ start, end });
    }
  }
  return result;
}

/** Required gap between two appointments: the larger of the two buffers. */
export function hasOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
  gapMinutes: number,
): boolean {
  return aStart < bEnd + gapMinutes && aEnd + gapMinutes > bStart;
}

export function isStaffEligible(staff: Staff, service: Service, dateKey: DateKey): boolean {
  return (
    staff.isActive &&
    service.isActive &&
    staff.serviceIds.includes(service.id) &&
    !staff.daysOff.includes(dateKey)
  );
}

export function getStaffSlots(
  dateKey: DateKey,
  service: Service,
  staff: Staff,
  ctx: AvailabilityContext,
): Slot[] {
  const now = ctx.now ?? new Date();
  if (!isStaffEligible(staff, service, dateKey)) return [];
  if (dateKey < todayKey(now)) return [];
  if (ctx.settings.holidays.some((holiday) => holiday.date === dateKey)) return [];

  const weekday = weekdayOfKey(dateKey);
  const ranges = intersectRanges(
    staff.workingHours[weekday] ?? [],
    ctx.settings.workingHours[weekday] ?? [],
  );
  if (!ranges.length) return [];

  const breaks = staff.breaks
    .filter((item) => item.weekday === weekday)
    .map((item) => ({ start: timeToMinutes(item.start), end: timeToMinutes(item.end) }));

  const occupied = ctx.appointments
    .filter(
      (appointment) =>
        appointment.staffId === staff.id &&
        (appointment.status === 'pending' || appointment.status === 'confirmed') &&
        dateKeyFromInstant(appointment.startAt) === dateKey,
    )
    .map((appointment) => ({
      start: timeToMinutes(timeFromInstant(appointment.startAt)),
      end: timeToMinutes(timeFromInstant(appointment.endAt)),
      buffer: appointment.bufferSnapshot,
    }));

  const step = Math.max(5, ctx.settings.slotStepMinutes);
  const duration = service.durationMinutes;
  const leadThreshold = now.getTime() + ctx.settings.minLeadTimeMinutes * 60_000;
  const slots: Slot[] = [];

  for (const range of ranges) {
    for (let start = range.start; start + duration <= range.end; start += step) {
      const end = start + duration;

      if (breaks.some((item) => start < item.end && end > item.start)) continue;

      const conflict = occupied.some((item) => {
        const gap = Math.max(
          service.bufferMinutes ?? ctx.settings.bufferMinutes,
          item.buffer,
        );
        return hasOverlap(start, end, item.start, item.end, gap);
      });
      if (conflict) continue;

      const startTime = minutesToTime(start);
      const startAt = instantFrom(dateKey, startTime);
      if (startAt.getTime() < leadThreshold) continue;

      const endTime = minutesToTime(end);
      slots.push({
        start: startTime,
        end: endTime,
        startAt: startAt.toISOString(),
        endAt: instantFrom(dateKey, endTime).toISOString(),
        staffIds: [staff.id],
      });
    }
  }

  return slots.sort((a, b) => a.start.localeCompare(b.start));
}

/** Union of slots across eligible staff. A slot is available if at least one staff is free. */
export function getDaySlots(
  dateKey: DateKey,
  service: Service,
  staffList: Staff[],
  ctx: AvailabilityContext,
): Slot[] {
  const byStart = new Map<string, Slot>();
  for (const staff of staffList) {
    for (const slot of getStaffSlots(dateKey, service, staff, ctx)) {
      const existing = byStart.get(slot.start);
      if (existing) {
        if (!existing.staffIds.includes(staff.id)) existing.staffIds.push(staff.id);
      } else {
        byStart.set(slot.start, { ...slot, staffIds: [...slot.staffIds] });
      }
    }
  }
  return [...byStart.values()].sort((a, b) => a.start.localeCompare(b.start));
}

export function getAvailableDatesInMonth(
  jy: number,
  jm: number,
  service: Service,
  staffList: Staff[],
  ctx: AvailabilityContext,
): Set<DateKey> {
  const now = ctx.now ?? new Date();
  const today = todayKey(now);
  const available = new Set<DateKey>();
  const cells = getJalaliMonthCells(jy, jm, today);
  for (const cell of cells) {
    if (!cell.inMonth || cell.key < today) continue;
    if (getDaySlots(cell.key, service, staffList, ctx).length > 0) {
      available.add(cell.key);
    }
  }
  return available;
}

export function findAvailableSlot(
  dateKey: DateKey,
  service: Service,
  staffList: Staff[],
  start: string,
  ctx: AvailabilityContext,
): Slot | undefined {
  return getDaySlots(dateKey, service, staffList, ctx).find((slot) => slot.start === start);
}

export function isSlotStillAvailable(
  appointment: Appointment,
  service: Service,
  staff: Staff,
  ctx: AvailabilityContext,
): boolean {
  const dateKey = dateKeyFromInstant(appointment.startAt);
  const slots = getStaffSlots(dateKey, service, staff, {
    ...ctx,
    appointments: ctx.appointments.filter((item) => item.id !== appointment.id),
  });
  return slots.some((slot) => slot.start === timeFromInstant(appointment.startAt));
}
