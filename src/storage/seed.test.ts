import { describe, expect, it } from 'vitest';
import { seedDatabase } from '@/storage/seed';
import { validateDatabase } from '@/storage/schema';
import { dateKeyFromInstant, todayKey } from '@/utils/time';

const NOW = new Date('2026-11-27T12:00:00.000Z');

describe('demo seed and database validation', () => {
  const db = seedDatabase(NOW);

  it('produces a schema-valid database', () => {
    expect(validateDatabase(db)).toEqual([]);
  });

  it('creates linked users, staff and customers', () => {
    expect(db.users.some((user) => user.role === 'admin')).toBe(true);
    expect(db.users.some((user) => user.role === 'staff' && user.staffId)).toBe(true);
    expect(db.users.some((user) => user.role === 'customer' && user.customerId)).toBe(true);
    expect(db.staff.length).toBeGreaterThanOrEqual(4);
    expect(db.customers.length).toBeGreaterThanOrEqual(8);
    expect(db.services.length).toBeGreaterThanOrEqual(6);
  });

  it('generates consistent appointment snapshots and unique codes', () => {
    expect(db.appointments.length).toBeGreaterThanOrEqual(18);
    const codes = new Set<string>();
    for (const appointment of db.appointments) {
      codes.add(appointment.code);
      expect(new Date(appointment.endAt).getTime()).toBe(
        new Date(appointment.startAt).getTime() + appointment.durationSnapshot * 60_000,
      );
      expect(appointment.priceSnapshot).toBeGreaterThan(0);
      expect(appointment.bufferSnapshot).toBeGreaterThanOrEqual(0);
    }
    expect(codes.size).toBe(db.appointments.length);
  });

  it('classifies past and future statuses using the Tehran date', () => {
    const today = todayKey(NOW);
    for (const appointment of db.appointments) {
      const key = dateKeyFromInstant(appointment.startAt);
      if (key < today) {
        expect(['completed', 'cancelled', 'no_show']).toContain(appointment.status);
      } else {
        expect(['pending', 'confirmed', 'cancelled']).toContain(appointment.status);
      }
    }
  });

  it('rejects overlapping active appointments for the same specialist', () => {
    const copy = structuredClone(db);
    const source = copy.appointments.find(
      (appointment) => appointment.status === 'pending' || appointment.status === 'confirmed',
    );
    expect(source).toBeTruthy();
    copy.appointments.push({
      ...structuredClone(source!),
      id: 'duplicate-appointment',
      code: 'NB-DUPLICATE',
    });
    expect(validateDatabase(copy).join(' ')).toContain('تداخل');
  });

  it('rejects appointments pointing at missing records', () => {
    const copy = structuredClone(db);
    const source = copy.appointments[0];
    copy.customers = copy.customers.filter((customer) => customer.id !== source.customerId);
    expect(validateDatabase(copy).join(' ')).toContain('مشتری نوبت یافت نشد');
  });

  it('rejects duplicate customer mobiles and invalid schedules', () => {
    const copy = structuredClone(db);
    copy.customers.push({ ...copy.customers[0], id: 'another-customer' });
    expect(validateDatabase(copy).join(' ')).toContain('شماره موبایل تکراری');

    const invalid = structuredClone(db);
    invalid.settings.workingHours[0] = [{ start: '18:00', end: '09:00' }];
    expect(validateDatabase(invalid).join(' ')).toContain('شروع بازه باید قبل از پایان باشد');
  });
});
