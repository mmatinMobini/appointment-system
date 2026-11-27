import type {
  Appointment,
  BusinessSettings,
  Database,
  Service,
  Staff,
  TimeRange,
  Weekday,
  WeeklySchedule,
} from '@/types';
import { hasOverlap } from '@/domain/booking';
import { dateKeyFromInstant, timeFromInstant, timeToMinutes } from '@/utils/time';
import { normalizeMobile } from '@/utils/normalize';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateSchedule(value: unknown, label: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${label}: برنامه هفتگی نامعتبر است.`);
    return;
  }
  for (let day = 0; day <= 6; day += 1) {
    const ranges = value[String(day)] as unknown;
    if (!Array.isArray(ranges)) {
      errors.push(`${label}: ساعات روز ${day} نامعتبر است.`);
      continue;
    }
    let lastEnd = -1;
    for (const range of ranges) {
      if (!isRecord(range) || !isString(range.start) || !isString(range.end)) {
        errors.push(`${label}: بازه زمانی نامعتبر است.`);
        continue;
      }
      const start = timeToMinutes(range.start);
      const end = timeToMinutes(range.end);
      if (start >= end) errors.push(`${label}: شروع بازه باید قبل از پایان باشد.`);
      if (start < lastEnd) errors.push(`${label}: بازه‌های زمانی هم‌پوشانی دارند.`);
      lastEnd = end;
    }
  }
}

function validateSettings(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push('تنظیمات کسب‌وکار یافت نشد.');
    return;
  }
  if (!isString(value.businessName) || !value.businessName.trim()) {
    errors.push('نام کسب‌وکار الزامی است.');
  }
  validateSchedule(value.workingHours, 'ساعات کاری', errors);
  if (!isRecord(value.cancellationPolicy)) {
    errors.push('سیاست لغو نامعتبر است.');
  }
  if (!Array.isArray(value.holidays)) errors.push('فهرست تعطیلات نامعتبر است.');
  if (!Array.isArray(value.faq)) errors.push('فهرست سوالات متداول نامعتبر است.');
  if (!isNumber(value.bufferMinutes)) errors.push('زمان بافر نامعتبر است.');
  if (!isNumber(value.slotStepMinutes)) errors.push('گام زمانی نامعتبر است.');
}

export function validateDatabase(value: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(value)) return ['ساختار داده نامعتبر است.'];
  if (value.schemaVersion !== 1) errors.push('نسخه داده پشتیبانی نمی‌شود.');

  for (const key of ['users', 'customers', 'categories', 'services', 'staff', 'appointments']) {
    if (!Array.isArray(value[key])) errors.push(`فهرست ${key} نامعتبر است.`);
  }
  if (errors.length) return errors;

  const db = value as unknown as Database;
  validateSettings(db.settings, errors);

  const serviceIds = new Set(db.services.map((service) => service.id));
  const staffIds = new Set(db.staff.map((member) => member.id));
  const customerIds = new Set(db.customers.map((customer) => customer.id));
  const categoryIds = new Set(db.categories.map((category) => category.id));

  for (const service of db.services) {
    if (!categoryIds.has(service.categoryId)) errors.push(`دسته خدمت «${service.title}» یافت نشد.`);
    if (service.price < 0) errors.push(`قیمت خدمت «${service.title}» نامعتبر است.`);
    if (service.durationMinutes <= 0) errors.push(`مدت خدمت «${service.title}» نامعتبر است.`);
  }
  for (const member of db.staff) {
    for (const serviceId of member.serviceIds) {
      if (!serviceIds.has(serviceId)) errors.push(`خدمت متخصص «${member.fullName}» یافت نشد.`);
    }
    validateSchedule(member.workingHours, `ساعات کاری ${member.fullName}`, errors);
  }

  const mobiles = new Set<string>();
  for (const customer of db.customers) {
    if (mobiles.has(customer.mobile)) errors.push(`شماره موبایل تکراری: ${customer.mobile}`);
    mobiles.add(customer.mobile);
  }

  const active = db.appointments.filter(
    (appointment) => appointment.status === 'pending' || appointment.status === 'confirmed',
  );
  for (const appointment of db.appointments) {
    if (!customerIds.has(appointment.customerId)) errors.push('مشتری نوبت یافت نشد.');
    if (!staffIds.has(appointment.staffId)) errors.push('متخصص نوبت یافت نشد.');
    if (!serviceIds.has(appointment.serviceId)) errors.push('خدمت نوبت یافت نشد.');
    const expected = new Date(appointment.startAt).getTime() + appointment.durationSnapshot * 60_000;
    if (Math.abs(new Date(appointment.endAt).getTime() - expected) > 1000) {
      errors.push(`مدت نوبت ${appointment.code} با زمان پایان هم‌خوانی ندارد.`);
    }
  }

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (a.staffId !== b.staffId) continue;
      if (dateKeyFromInstant(a.startAt) !== dateKeyFromInstant(b.startAt)) continue;
      const gap = Math.max(a.bufferSnapshot, b.bufferSnapshot);
      if (
        hasOverlap(
          timeToMinutes(timeFromInstant(a.startAt)),
          timeToMinutes(timeFromInstant(a.endAt)),
          timeToMinutes(timeFromInstant(b.startAt)),
          timeToMinutes(timeFromInstant(b.endAt)),
          gap,
        )
      ) {
        errors.push(`نوبت‌های ${a.code} و ${b.code} با هم تداخل دارند.`);
      }
    }
  }

  return [...new Set(errors)];
}

export function isBusinessSettings(value: unknown): value is BusinessSettings {
  return isRecord(value) && isString(value.businessName) && isRecord(value.workingHours);
}

export function isService(value: unknown): value is Service {
  return isRecord(value) && isString(value.id) && isNumber(value.price);
}

export function isStaff(value: unknown): value is Staff {
  return isRecord(value) && isString(value.id) && Array.isArray(value.serviceIds);
}

export function emptyWeeklySchedule(): WeeklySchedule {
  return {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  };
}

export function scheduleFrom(
  entries: Partial<Record<Weekday, TimeRange[]>>,
): WeeklySchedule {
  return {
    0: entries[0] ?? [],
    1: entries[1] ?? [],
    2: entries[2] ?? [],
    3: entries[3] ?? [],
    4: entries[4] ?? [],
    5: entries[5] ?? [],
    6: entries[6] ?? [],
  };
}

export function isValidAppointmentShape(value: unknown): value is Appointment {
  return isRecord(value) && isString(value.id) && isString(value.startAt);
}

export function normalizedMobileSet(customers: { mobile: string }[]): Set<string> {
  return new Set(customers.map((customer) => normalizeMobile(customer.mobile)));
}
