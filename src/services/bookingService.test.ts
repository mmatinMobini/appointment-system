import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '@/types';
import { getDaySlots } from '@/domain/booking';
import { loadDatabase, saveDatabase } from '@/repositories/databaseRepository';
import { seedDatabase } from '@/storage/seed';
import { createBooking } from '@/services/bookingService';
import {
  cancelAppointment,
  changeAppointmentStatus,
} from '@/services/appointmentService';
import { addDaysKey, todayKey } from '@/utils/time';

let db: Database;

interface Bookable {
  dateKey: string;
  serviceId: string;
  staffId: string;
  time: string;
}

function findBookable(database: Database): Bookable {
  const today = todayKey();
  for (let offset = 2; offset <= 12; offset += 1) {
    const dateKey = addDaysKey(today, offset);
    for (const service of database.services.filter((item) => item.isActive)) {
      const eligible = database.staff.filter(
        (member) => member.isActive && member.serviceIds.includes(service.id),
      );
      if (!eligible.length) continue;
      const slots = getDaySlots(dateKey, service, eligible, {
        settings: database.settings,
        staff: database.staff,
        appointments: database.appointments,
      });
      if (slots.length) {
        return {
          dateKey,
          serviceId: service.id,
          staffId: slots[0].staffIds[0],
          time: slots[0].start,
        };
      }
    }
  }
  throw new Error('No bookable demo slot found.');
}

function actor(database: Database, role: 'admin' | 'customer' | 'staff') {
  const user = database.users.find((item) => item.role === role && item.isActive);
  if (!user) throw new Error(`Missing ${role} demo user.`);
  return user;
}

beforeEach(async () => {
  db = seedDatabase();
  await saveDatabase(db);
});

describe('booking service', () => {
  it('persists a customer booking with snapshots and pending status', async () => {
    const bookable = findBookable(db);
    const customer = actor(db, 'customer');
    const { appointment } = await createBooking({
      ...bookable,
      fullName: '',
      mobile: '',
      actorUserId: customer.id,
      note: 'تست رزرو',
    });

    expect(appointment.status).toBe('pending');
    expect(appointment.code).toMatch(/^NB-\d{4}-\d{4}$/);
    expect(appointment.customerId).toBe(customer.customerId);
    expect(appointment.serviceNameSnapshot).toBeTruthy();
    expect(appointment.durationSnapshot).toBeGreaterThan(0);
    expect(appointment.history[0].type).toBe('created');

    const { db: reloaded } = await loadDatabase();
    expect(reloaded?.appointments.some((item) => item.id === appointment.id)).toBe(true);
    expect(reloaded?.meta.appointmentSequence).toBe(db.meta.appointmentSequence + 1);
  });

  it('auto-confirms admin bookings', async () => {
    const bookable = findBookable(db);
    const admin = actor(db, 'admin');
    const { appointment } = await createBooking({
      ...bookable,
      fullName: '',
      mobile: '',
      customerId: db.customers[0].id,
      actorUserId: admin.id,
    });
    expect(appointment.status).toBe('confirmed');
    expect(appointment.customerId).toBe(db.customers[0].id);
  });

  it('rejects a slot that was just booked by the same specialist', async () => {
    const bookable = findBookable(db);
    const customer = actor(db, 'customer');
    await createBooking({ ...bookable, fullName: '', mobile: '', actorUserId: customer.id });

    await expect(
      createBooking({ ...bookable, fullName: '', mobile: '', actorUserId: customer.id }),
    ).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
  });

  it('serializes concurrent submissions', async () => {
    const bookable = findBookable(db);
    const customer = actor(db, 'customer');
    const results = await Promise.allSettled([
      createBooking({ ...bookable, fullName: '', mobile: '', actorUserId: customer.id }),
      createBooking({ ...bookable, fullName: '', mobile: '', actorUserId: customer.id }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected && rejected.status === 'rejected' ? rejected.reason.code : null).toBe('BUSY');
  });

  it('creates a customer record for a guest booking', async () => {
    const before = db.customers.length;
    const { appointment } = await createBooking({
      ...findBookable(db),
      fullName: 'کاربر جدید',
      mobile: '09129999999',
    });
    const { db: reloaded } = await loadDatabase();
    expect(reloaded?.customers).toHaveLength(before + 1);
    const created = reloaded?.customers.find((customer) => customer.mobile === '09129999999');
    expect(created?.fullName).toBe('کاربر جدید');
    expect(appointment.customerId).toBe(created?.id);
    expect(appointment.status).toBe('pending');
  });
});

describe('appointment service', () => {
  it('enforces ownership before cancelling', async () => {
    const bookable = findBookable(db);
    const owner = actor(db, 'customer');
    const other = db.users.find(
      (user) => user.role === 'customer' && user.customerId !== owner.customerId,
    );
    const { appointment } = await createBooking({
      ...bookable,
      fullName: '',
      mobile: '',
      actorUserId: owner.id,
    });

    await expect(cancelAppointment(appointment.id, other!.id)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    const { appointment: cancelled } = await cancelAppointment(
      appointment.id,
      owner.id,
      'تغییر برنامه',
    );
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancellationReason).toBe('تغییر برنامه');
    expect(cancelled.history.at(-1)?.type).toBe('cancelled');
  });

  it('applies the workflow rules for status changes', async () => {
    const bookable = findBookable(db);
    const customer = actor(db, 'customer');
    const admin = actor(db, 'admin');
    const { appointment } = await createBooking({
      ...bookable,
      fullName: '',
      mobile: '',
      actorUserId: customer.id,
    });

    await expect(
      changeAppointmentStatus(appointment.id, 'completed', admin.id),
    ).rejects.toMatchObject({ code: 'POLICY' });

    const { appointment: confirmed } = await changeAppointmentStatus(
      appointment.id,
      'confirmed',
      admin.id,
    );
    expect(confirmed.status).toBe('confirmed');

    const { appointment: completed } = await changeAppointmentStatus(
      appointment.id,
      'completed',
      admin.id,
    );
    expect(completed.status).toBe('completed');
    expect(completed.history.filter((event) => event.type === 'status_changed')).toHaveLength(2);
  });

  it('prevents a customer from cancelling inside the policy window', async () => {
    const bookable = findBookable(db);
    const customer = actor(db, 'customer');
    const admin = actor(db, 'admin');
    const { appointment } = await createBooking({
      ...bookable,
      fullName: '',
      mobile: '',
      actorUserId: customer.id,
    });

    const stored = (await loadDatabase()).db!;
    stored.settings.cancellationPolicy = {
      ...stored.settings.cancellationPolicy,
      minHoursBefore: 10_000,
      minHoursBeforeReschedule: 10_000,
    };
    await saveDatabase(stored);

    await expect(cancelAppointment(appointment.id, customer.id)).rejects.toMatchObject({
      code: 'POLICY',
    });
    const { appointment: cancelled } = await cancelAppointment(appointment.id, admin.id);
    expect(cancelled.status).toBe('cancelled');
  });
});
