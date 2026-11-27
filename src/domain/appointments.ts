import type { Appointment, AppointmentStatus, BusinessSettings } from '@/types';

export const TERMINAL_STATUSES: AppointmentStatus[] = [
  'completed',
  'cancelled',
  'no_show',
];

export function isTerminal(status: AppointmentStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function canTransition(
  from: AppointmentStatus,
  to: AppointmentStatus,
): boolean {
  if (from === to) return false;
  if (from === 'pending') return to === 'confirmed' || to === 'cancelled';
  if (from === 'confirmed') {
    return to === 'completed' || to === 'cancelled' || to === 'no_show';
  }
  return false;
}

export function isModifiable(status: AppointmentStatus): boolean {
  return status === 'pending' || status === 'confirmed';
}

export interface PolicyResult {
  ok: boolean;
  reason?: string;
}

export function customerCancellationCheck(
  appointment: Appointment,
  settings: BusinessSettings,
  now: Date = new Date(),
): PolicyResult {
  if (!isModifiable(appointment.status)) {
    return { ok: false, reason: 'این نوبت در وضعیت فعلی قابل لغو نیست.' };
  }
  if (!settings.cancellationPolicy.allowCustomerCancel) {
    return { ok: false, reason: 'لغو نوبت توسط مشتری در حال حاضر غیرفعال است.' };
  }
  const hours = (new Date(appointment.startAt).getTime() - now.getTime()) / 3_600_000;
  if (hours < settings.cancellationPolicy.minHoursBefore) {
    return {
      ok: false,
      reason: `امکان لغو کمتر از ${settings.cancellationPolicy.minHoursBefore} ساعت قبل از نوبت وجود ندارد.`,
    };
  }
  return { ok: true };
}

export function customerRescheduleCheck(
  appointment: Appointment,
  settings: BusinessSettings,
  now: Date = new Date(),
): PolicyResult {
  if (!isModifiable(appointment.status)) {
    return { ok: false, reason: 'این نوبت در وضعیت فعلی قابل جابه‌جایی نیست.' };
  }
  const hours = (new Date(appointment.startAt).getTime() - now.getTime()) / 3_600_000;
  if (hours < settings.cancellationPolicy.minHoursBeforeReschedule) {
    return {
      ok: false,
      reason: `امکان تغییر زمان کمتر از ${settings.cancellationPolicy.minHoursBeforeReschedule} ساعت قبل از نوبت وجود ندارد.`,
    };
  }
  return { ok: true };
}
