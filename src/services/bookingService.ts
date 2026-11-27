import type {
  Appointment,
  AppointmentStatus,
  Customer,
  Database,
  Staff,
} from '@/types';
import { getDaySlots } from '@/domain/booking';
import { mutateDatabase } from '@/repositories/databaseRepository';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { isValidMobile, normalizeEmail, normalizeMobile, normalizeName } from '@/utils/normalize';
import { dateKeyFromInstant, instantFrom, toISO } from '@/utils/time';
import { keyToJalali } from '@/utils/jalali';

export interface CreateBookingInput {
  serviceId: string;
  staffId: string | 'any';
  dateKey: string;
  time: string;
  fullName: string;
  mobile: string;
  email?: string;
  note?: string;
  customerId?: string;
  status?: AppointmentStatus;
  source?: 'customer' | 'admin' | 'staff';
  actorUserId?: string;
}

let bookingLock = false;

function resolveCustomer(db: Database, input: CreateBookingInput, actorCustomer?: Customer): Customer {
  if (input.customerId) {
    const customer = db.customers.find((item) => item.id === input.customerId);
    if (!customer) throw new AppError('NOT_FOUND', 'مشتری انتخاب‌شده یافت نشد.');
    return customer;
  }
  if (actorCustomer) return actorCustomer;

  const mobile = normalizeMobile(input.mobile);
  if (!isValidMobile(mobile)) {
    throw new AppError('VALIDATION', 'شماره موبایل معتبر نیست.');
  }
  const existing = db.customers.find((item) => item.mobile === mobile);
  if (existing) return existing;

  const fullName = normalizeName(input.fullName);
  if (fullName.length < 2) {
    throw new AppError('VALIDATION', 'نام و نام خانوادگی را کامل وارد کنید.');
  }
  const now = new Date().toISOString();
  const customer: Customer = {
    id: newId(),
    fullName,
    mobile,
    email: input.email ? normalizeEmail(input.email) : undefined,
    createdAt: now,
    updatedAt: now,
  };
  db.customers.push(customer);
  return customer;
}

function chooseStaff(db: Database, slotStaffIds: string[]): Staff {
  const candidates = db.staff.filter((member) => slotStaffIds.includes(member.id));
  if (!candidates.length) {
    throw new AppError('STAFF_UNAVAILABLE', 'متخصص آزادی برای این زمان وجود ندارد.');
  }
  return candidates.sort((a, b) => {
    const aCount = db.appointments.filter(
      (appointment) => appointment.staffId === a.id && appointment.status !== 'cancelled',
    ).length;
    const bCount = db.appointments.filter(
      (appointment) => appointment.staffId === b.id && appointment.status !== 'cancelled',
    ).length;
    return aCount - bCount || a.id.localeCompare(b.id);
  })[0];
}

export async function createBooking(
  input: CreateBookingInput,
): Promise<{ db: Database; appointment: Appointment }> {
  if (bookingLock) {
    throw new AppError('BUSY', 'درخواست قبلی در حال ثبت است. لطفاً چند لحظه صبر کنید.');
  }
  bookingLock = true;
  try {
    return await mutateDatabase((db) => {
      const actor = input.actorUserId
        ? db.users.find((user) => user.id === input.actorUserId)
        : undefined;
      if (actor && actor.role === 'customer') {
        input = { ...input, source: 'customer' };
      }
      const service = db.services.find((item) => item.id === input.serviceId);
      if (!service) throw new AppError('NOT_FOUND', 'خدمت انتخاب‌شده یافت نشد.');
      if (!service.isActive) throw new AppError('SERVICE_INACTIVE', 'این خدمت در حال حاضر فعال نیست.');

      const eligibleStaff = db.staff.filter(
        (member) => member.isActive && member.serviceIds.includes(service.id),
      );
      if (!eligibleStaff.length) {
        throw new AppError('STAFF_UNAVAILABLE', 'متخصص فعالی برای این خدمت وجود ندارد.');
      }

      let requestedStaff: Staff | undefined;
      if (input.staffId !== 'any') {
        requestedStaff = eligibleStaff.find((member) => member.id === input.staffId);
        if (!requestedStaff) {
          throw new AppError(
            'STAFF_UNAVAILABLE',
            'این متخصص در حال حاضر برای این خدمت در دسترس نیست.',
          );
        }
      }

      const slots = getDaySlots(
        input.dateKey,
        service,
        requestedStaff ? [requestedStaff] : eligibleStaff,
        {
          settings: db.settings,
          staff: db.staff,
          appointments: db.appointments,
        },
      );
      const slot = slots.find((item) => item.start === input.time);
      if (!slot) {
        throw new AppError(
          'SLOT_TAKEN',
          'این زمان دیگر در دسترس نیست. لطفاً زمان دیگری انتخاب کنید.',
        );
      }

      const staff = requestedStaff ?? chooseStaff(db, slot.staffIds);
      if (!slot.staffIds.includes(staff.id)) {
        throw new AppError('SLOT_TAKEN', 'این زمان برای متخصص انتخاب‌شده آزاد نیست.');
      }

      const actorCustomer = actor?.customerId
        ? db.customers.find((item) => item.id === actor.customerId)
        : undefined;
      const customer = resolveCustomer(db, input, actorCustomer);

      const status: AppointmentStatus =
        actor?.role === 'admin' || actor?.role === 'staff'
          ? input.status ?? 'confirmed'
          : db.settings.autoConfirmCustomerBookings
            ? 'confirmed'
            : 'pending';

      const startAt = instantFrom(input.dateKey, slot.start);
      const endAt = instantFrom(input.dateKey, slot.end);
      const jy = keyToJalali(input.dateKey).jy;
      const sequence = db.meta.appointmentSequence + 1;
      db.meta.appointmentSequence = sequence;
      const now = new Date().toISOString();
      const appointment: Appointment = {
        id: newId(),
        code: `NB-${jy}-${String(sequence).padStart(4, '0')}`,
        customerId: customer.id,
        staffId: staff.id,
        serviceId: service.id,
        startAt: toISO(startAt),
        endAt: toISO(endAt),
        serviceNameSnapshot: service.title,
        priceSnapshot: service.price,
        durationSnapshot: service.durationMinutes,
        bufferSnapshot: service.bufferMinutes ?? db.settings.bufferMinutes,
        status,
        note: input.note?.trim() || undefined,
        source: input.source ?? 'customer',
        createdByUserId: actor?.id,
        createdAt: now,
        updatedAt: now,
        history: [
          {
            id: newId(),
            type: 'created',
            at: now,
            byUserId: actor?.id,
            toStatus: status,
          },
        ],
      };
      db.appointments.push(appointment);
      return { db, result: { db, appointment } };
    }).then(({ result }) => result);
  } finally {
    bookingLock = false;
  }
}

export function getAppointmentDateKey(appointment: Appointment): string {
  return dateKeyFromInstant(appointment.startAt);
}
