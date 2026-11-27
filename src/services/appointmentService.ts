import type { Appointment, AppointmentStatus, Database, User } from '@/types';
import {
  canTransition,
  customerCancellationCheck,
  customerRescheduleCheck,
  isModifiable,
} from '@/domain/appointments';
import { getDaySlots } from '@/domain/booking';
import { mutateDatabase } from '@/repositories/databaseRepository';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { dateKeyFromInstant, instantFrom, timeFromInstant, toISO } from '@/utils/time';

function actorOf(db: Database, actorUserId?: string): User {
  const user = actorUserId ? db.users.find((item) => item.id === actorUserId) : undefined;
  if (!user || !user.isActive) {
    throw new AppError('FORBIDDEN', 'برای انجام این عملیات باید وارد شوید.');
  }
  return user;
}

function canAccess(user: User, appointment: Appointment): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'staff') return user.staffId === appointment.staffId;
  return user.customerId === appointment.customerId;
}

function assertAccess(user: User, appointment: Appointment): void {
  if (!canAccess(user, appointment)) {
    throw new AppError('FORBIDDEN', 'شما به این نوبت دسترسی ندارید.');
  }
}

export async function cancelAppointment(
  appointmentId: string,
  actorUserId: string,
  reason?: string,
): Promise<{ db: Database; appointment: Appointment }> {
  const { result } = await mutateDatabase((db) => {
    const user = actorOf(db, actorUserId);
    const appointment = db.appointments.find((item) => item.id === appointmentId);
    if (!appointment) throw new AppError('NOT_FOUND', 'نوبت مورد نظر یافت نشد.');
    assertAccess(user, appointment);
    if (!isModifiable(appointment.status)) {
      throw new AppError('POLICY', 'این نوبت در وضعیت فعلی قابل لغو نیست.');
    }
    if (user.role === 'customer') {
      const check = customerCancellationCheck(appointment, db.settings);
      if (!check.ok) throw new AppError('POLICY', check.reason ?? 'لغو نوبت مجاز نیست.');
    }
    const now = new Date().toISOString();
    appointment.status = 'cancelled';
    appointment.cancelledAt = now;
    appointment.cancellationReason = reason?.trim() || undefined;
    appointment.updatedAt = now;
    appointment.history.push({
      id: newId(),
      type: 'cancelled',
      at: now,
      byUserId: user.id,
      fromStatus: 'confirmed',
      toStatus: 'cancelled',
      note: reason,
    });
    return { db, result: { db, appointment } };
  });
  return result;
}

export async function rescheduleAppointment(
  appointmentId: string,
  dateKey: string,
  time: string,
  actorUserId: string,
  note?: string,
): Promise<{ db: Database; appointment: Appointment }> {
  const { result } = await mutateDatabase((db) => {
    const user = actorOf(db, actorUserId);
    const appointment = db.appointments.find((item) => item.id === appointmentId);
    if (!appointment) throw new AppError('NOT_FOUND', 'نوبت مورد نظر یافت نشد.');
    assertAccess(user, appointment);
    if (!isModifiable(appointment.status)) {
      throw new AppError('POLICY', 'این نوبت قابل جابه‌جایی نیست.');
    }
    if (user.role === 'customer') {
      const check = customerRescheduleCheck(appointment, db.settings);
      if (!check.ok) throw new AppError('POLICY', check.reason ?? 'تغییر زمان مجاز نیست.');
    }
    const service = db.services.find((item) => item.id === appointment.serviceId);
    const staff = db.staff.find((item) => item.id === appointment.staffId);
    if (!service || !staff) {
      throw new AppError('NOT_FOUND', 'اطلاعات خدمت یا متخصص نوبت یافت نشد.');
    }
    const slots = getDaySlots(dateKey, service, [staff], {
      settings: db.settings,
      staff: db.staff,
      appointments: db.appointments.filter((item) => item.id !== appointment.id),
    });
    const slot = slots.find((item) => item.start === time);
    if (!slot) {
      throw new AppError('SLOT_TAKEN', 'زمان انتخاب‌شده در دسترس نیست. لطفاً زمان دیگری انتخاب کنید.');
    }
    const oldStart = appointment.startAt;
    appointment.startAt = slot.startAt;
    appointment.endAt = slot.endAt;
    appointment.updatedAt = new Date().toISOString();
    appointment.history.push({
      id: newId(),
      type: 'rescheduled',
      at: appointment.updatedAt,
      byUserId: user.id,
      fromStart: oldStart,
      toStart: slot.startAt,
      note,
    });
    return { db, result: { db, appointment } };
  });
  return result;
}

export async function changeAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
  actorUserId: string,
  note?: string,
): Promise<{ db: Database; appointment: Appointment }> {
  const { result } = await mutateDatabase((db) => {
    const user = actorOf(db, actorUserId);
    const appointment = db.appointments.find((item) => item.id === appointmentId);
    if (!appointment) throw new AppError('NOT_FOUND', 'نوبت مورد نظر یافت نشد.');
    assertAccess(user, appointment);
    if (user.role === 'customer') {
      throw new AppError('FORBIDDEN', 'مشتری نمی‌تواند وضعیت نوبت را مستقیماً تغییر دهد.');
    }
    if (!canTransition(appointment.status, status)) {
      throw new AppError('POLICY', 'تغییر وضعیت به این حالت مجاز نیست.');
    }
    const now = new Date().toISOString();
    appointment.history.push({
      id: newId(),
      type: status === 'cancelled' ? 'cancelled' : 'status_changed',
      at: now,
      byUserId: user.id,
      fromStatus: appointment.status,
      toStatus: status,
      note,
    });
    appointment.status = status;
    appointment.updatedAt = now;
    if (status === 'cancelled') {
      appointment.cancelledAt = now;
      appointment.cancellationReason = note?.trim() || undefined;
    }
    return { db, result: { db, appointment } };
  });
  return result;
}

export interface AdminUpdateInput {
  serviceId: string;
  staffId: string;
  dateKey: string;
  time: string;
  status: AppointmentStatus;
  note?: string;
}

export async function adminUpdateAppointment(
  appointmentId: string,
  input: AdminUpdateInput,
  actorUserId: string,
): Promise<{ db: Database; appointment: Appointment }> {
  const { result } = await mutateDatabase((db) => {
    const user = actorOf(db, actorUserId);
    if (user.role !== 'admin') {
      throw new AppError('FORBIDDEN', 'فقط مدیر می‌تواند نوبت را ویرایش کند.');
    }
    const appointment = db.appointments.find((item) => item.id === appointmentId);
    if (!appointment) throw new AppError('NOT_FOUND', 'نوبت مورد نظر یافت نشد.');
    if (!isModifiable(appointment.status)) {
      throw new AppError('POLICY', 'نوبت‌های پایان‌یافته قابل ویرایش نیستند.');
    }
    const service = db.services.find((item) => item.id === input.serviceId);
    const staff = db.staff.find((item) => item.id === input.staffId);
    if (!service || !service.isActive) {
      throw new AppError('SERVICE_INACTIVE', 'خدمت انتخاب‌شده فعال نیست.');
    }
    if (!staff || !staff.isActive || !staff.serviceIds.includes(service.id)) {
      throw new AppError('STAFF_UNAVAILABLE', 'متخصص انتخاب‌شده برای این خدمت در دسترس نیست.');
    }
    const slots = getDaySlots(input.dateKey, service, [staff], {
      settings: db.settings,
      staff: db.staff,
      appointments: db.appointments.filter((item) => item.id !== appointment.id),
    });
    const slot = slots.find((item) => item.start === input.time);
    if (!slot) {
      throw new AppError('SLOT_TAKEN', 'زمان انتخاب‌شده در دسترس نیست.');
    }
    const now = new Date().toISOString();
    const oldStart = appointment.startAt;
    if (appointment.status !== input.status) {
      if (!canTransition(appointment.status, input.status)) {
        throw new AppError('POLICY', 'تغییر وضعیت انتخاب‌شده مجاز نیست.');
      }
      appointment.history.push({
        id: newId(),
        type: input.status === 'cancelled' ? 'cancelled' : 'status_changed',
        at: now,
        byUserId: user.id,
        fromStatus: appointment.status,
        toStatus: input.status,
      });
    }
    appointment.serviceId = service.id;
    appointment.staffId = staff.id;
    appointment.startAt = slot.startAt;
    appointment.endAt = slot.endAt;
    appointment.serviceNameSnapshot = service.title;
    appointment.priceSnapshot = service.price;
    appointment.durationSnapshot = service.durationMinutes;
    appointment.bufferSnapshot = service.bufferMinutes ?? db.settings.bufferMinutes;
    appointment.status = input.status;
    appointment.note = input.note?.trim() || undefined;
    appointment.updatedAt = now;
    if (oldStart !== slot.startAt) {
      appointment.history.push({
        id: newId(),
        type: 'rescheduled',
        at: now,
        byUserId: user.id,
        fromStart: oldStart,
        toStart: slot.startAt,
      });
    }
    return { db, result: { db, appointment } };
  });
  return result;
}

export function nextStatusOptions(status: AppointmentStatus): AppointmentStatus[] {
  const all: AppointmentStatus[] = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'];
  return all.filter((target) => canTransition(status, target));
}

export function appointmentCurrentTime(appointment: Appointment): string {
  return timeFromInstant(appointment.startAt);
}

export function appointmentCurrentDate(appointment: Appointment): string {
  return dateKeyFromInstant(appointment.startAt);
}

export function instantFor(dateKey: string, time: string): string {
  return toISO(instantFrom(dateKey, time));
}
