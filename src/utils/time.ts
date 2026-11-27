import type { DateKey, ISODateTime, TimeOfDay, Weekday } from '@/types';
import { toPersianDigits } from './normalize';

/** Iran abolished DST in 2022; Asia/Tehran is UTC+03:30 year-round. */
export const TEHRAN_OFFSET_MINUTES = 210;
const OFFSET_MS = TEHRAN_OFFSET_MINUTES * 60_000;

const pad2 = (value: number) => String(value).padStart(2, '0');

/** A Date whose UTC fields represent the current Tehran wall clock. */
export function tehranNow(now: Date = new Date()): Date {
  return new Date(now.getTime() + OFFSET_MS);
}

export function tehranParts(now: Date = new Date()): {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
  weekday: Weekday;
} {
  const local = tehranNow(now);
  return {
    y: local.getUTCFullYear(),
    m: local.getUTCMonth() + 1,
    d: local.getUTCDate(),
    h: local.getUTCHours(),
    min: local.getUTCMinutes(),
    weekday: ((local.getUTCDay() + 1) % 7) as Weekday,
  };
}

export function makeDateKey(y: number, m: number, d: number): DateKey {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function parseDateKey(key: DateKey): { y: number; m: number; d: number } {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
}

export function todayKey(now: Date = new Date()): DateKey {
  const { y, m, d } = tehranParts(now);
  return makeDateKey(y, m, d);
}

export function dateKeyFromInstant(value: string | Date): DateKey {
  const instant = typeof value === 'string' ? new Date(value) : value;
  const local = new Date(instant.getTime() + OFFSET_MS);
  return makeDateKey(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate());
}

export function timeFromInstant(value: string | Date): TimeOfDay {
  const instant = typeof value === 'string' ? new Date(value) : value;
  const local = new Date(instant.getTime() + OFFSET_MS);
  return `${pad2(local.getUTCHours())}:${pad2(local.getUTCMinutes())}`;
}

export function instantFrom(dateKey: DateKey, time: TimeOfDay): Date {
  const { y, m, d } = parseDateKey(dateKey);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - OFFSET_MS);
}

export function toISO(instant: Date): ISODateTime {
  return instant.toISOString();
}

export function nowIso(now: Date = new Date()): ISODateTime {
  return now.toISOString();
}

export function addDaysKey(key: DateKey, days: number): DateKey {
  const { y, m, d } = parseDateKey(key);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return makeDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function weekdayOfKey(key: DateKey): Weekday {
  const { y, m, d } = parseDateKey(key);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1) % 7) as Weekday;
}

export function timeToMinutes(time: TimeOfDay): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(minutes: number): TimeOfDay {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(normalized / 60))}:${pad2(normalized % 60)}`;
}

export function formatTime(time: TimeOfDay, persian = true): string {
  return persian ? toPersianDigits(time) : time;
}

export function formatInstantTime(iso: ISODateTime, persian = true): string {
  return formatTime(timeFromInstant(iso), persian);
}

export function isPastInstant(iso: ISODateTime, now: Date = new Date()): boolean {
  return new Date(iso).getTime() < now.getTime();
}

export function compareInstants(a: ISODateTime, b: ISODateTime): number {
  return new Date(a).getTime() - new Date(b).getTime();
}

export function dateKeysBetween(start: DateKey, end: DateKey): DateKey[] {
  const keys: DateKey[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 400) {
    keys.push(cursor);
    cursor = addDaysKey(cursor, 1);
    guard += 1;
  }
  return keys;
}

export function isSameDateKey(a: DateKey, b: DateKey): boolean {
  return a === b;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${toPersianDigits(minutes)} دقیقه`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest
    ? `${toPersianDigits(hours)} ساعت و ${toPersianDigits(rest)} دقیقه`
    : `${toPersianDigits(hours)} ساعت`;
}

export function jalaliYearFromInstant(iso: ISODateTime): number {
  return Number(new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric' }).format(new Date(iso)).replace(/\D/g, ''));
}
