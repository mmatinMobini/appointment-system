import { toJalaali, toGregorian, jalaaliMonthLength } from 'jalaali-js';
import type { DateKey, ISODateTime } from '@/types';
import { JALALI_MONTHS, WEEKDAY_NAMES } from '@/constants';
import {
  addDaysKey,
  dateKeyFromInstant,
  parseDateKey,
  todayKey,
  weekdayOfKey,
} from './time';
import { toPersianDigits } from './normalize';

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export interface JalaliCell {
  key: DateKey;
  jy: number;
  jm: number;
  jd: number;
  inMonth: boolean;
  isToday: boolean;
}

export function keyToJalali(key: DateKey): JalaliDate {
  const { y, m, d } = parseDateKey(key);
  const result = toJalaali(y, m, d);
  return { jy: result.jy, jm: result.jm, jd: result.jd };
}

export function jalaliToKey(jy: number, jm: number, jd: number): DateKey {
  const result = toGregorian(jy, jm, jd);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${result.gy}-${pad(result.gm)}-${pad(result.gd)}`;
}

export function currentJalaliMonth(now: Date = new Date()): { jy: number; jm: number } {
  const { jy, jm } = keyToJalali(todayKey(now));
  return { jy, jm };
}

export function shiftJalaliMonth(
  jy: number,
  jm: number,
  delta: number,
): { jy: number; jm: number } {
  const total = jy * 12 + (jm - 1) + delta;
  return { jy: Math.floor(total / 12), jm: (total % 12) + 1 };
}

export function daysInJalaliMonth(jy: number, jm: number): number {
  return jalaaliMonthLength(jy, jm);
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalaaliMonthLength(jy, 12) === 30;
}

export function getJalaliMonthCells(
  jy: number,
  jm: number,
  today: DateKey = todayKey(),
): JalaliCell[] {
  const firstKey = jalaliToKey(jy, jm, 1);
  const offset = weekdayOfKey(firstKey);
  const start = addDaysKey(firstKey, -offset);
  const cells: JalaliCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const key = addDaysKey(start, index);
    const j = keyToJalali(key);
    cells.push({
      key,
      jy: j.jy,
      jm: j.jm,
      jd: j.jd,
      inMonth: j.jy === jy && j.jm === jm,
      isToday: key === today,
    });
  }
  return cells;
}

export function formatJalaliKey(
  key: DateKey,
  options: { weekday?: boolean; year?: boolean; shortMonth?: boolean } = {},
): string {
  const { jy, jm, jd } = keyToJalali(key);
  const { weekday = false, year = true, shortMonth = false } = options;
  const month = shortMonth ? JALALI_MONTHS[jm - 1].slice(0, 4) : JALALI_MONTHS[jm - 1];
  const prefix = weekday ? `${WEEKDAY_NAMES[weekdayOfKey(key)]} ` : '';
  return `${prefix}${toPersianDigits(jd)} ${month}${year ? ` ${toPersianDigits(jy)}` : ''}`;
}

export function formatJalaliInstant(
  iso: ISODateTime,
  options: { weekday?: boolean; year?: boolean; time?: boolean } = {},
): string {
  const key = dateKeyFromInstant(iso);
  const date = formatJalaliKey(key, options);
  if (!options.time) return date;
  const instant = new Date(iso);
  const local = new Date(instant.getTime() + 210 * 60_000);
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mm = String(local.getUTCMinutes()).padStart(2, '0');
  return `${date}، ساعت ${toPersianDigits(`${hh}:${mm}`)}`;
}

export function formatJalaliMonthTitle(jy: number, jm: number): string {
  return `${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
}

export function formatJalaliNumeric(key: DateKey): string {
  const { jy, jm, jd } = keyToJalali(key);
  const pad = (n: number) => String(n).padStart(2, '0');
  return toPersianDigits(`${jy}/${pad(jm)}/${pad(jd)}`);
}

export function formatJalaliDayMonth(key: DateKey): string {
  const { jm, jd } = keyToJalali(key);
  return `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]}`;
}

export function relativeDateLabel(key: DateKey, today: DateKey = todayKey()): string {
  const diff = Math.round(
    (new Date(`${key}T12:00:00Z`).getTime() - new Date(`${today}T12:00:00Z`).getTime()) /
      86_400_000,
  );
  if (diff === 0) return 'امروز';
  if (diff === 1) return 'فردا';
  if (diff === -1) return 'دیروز';
  return `${WEEKDAY_NAMES[weekdayOfKey(key)]} ${formatJalaliDayMonth(key)}`;
}
