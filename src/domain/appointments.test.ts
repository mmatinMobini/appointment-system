import { describe, expect, it } from 'vitest';
import {
  canTransition,
  customerCancellationCheck,
  customerRescheduleCheck,
  isModifiable,
  isTerminal,
} from '@/domain/appointments';
import { makeAppointment, makeSettings } from '@/test/fixtures';

const NOW = new Date('2026-05-01T09:00:00.000Z');

function hoursFromNow(hours: number): string {
  return new Date(NOW.getTime() + hours * 3_600_000).toISOString();
}

describe('appointment status rules', () => {
  it('allows only valid workflow transitions', () => {
    expect(canTransition('pending', 'confirmed')).toBe(true);
    expect(canTransition('pending', 'cancelled')).toBe(true);
    expect(canTransition('confirmed', 'completed')).toBe(true);
    expect(canTransition('confirmed', 'cancelled')).toBe(true);
    expect(canTransition('confirmed', 'no_show')).toBe(true);
    expect(canTransition('pending', 'completed')).toBe(false);
    expect(canTransition('completed', 'cancelled')).toBe(false);
    expect(canTransition('cancelled', 'confirmed')).toBe(false);
    expect(canTransition('confirmed', 'confirmed')).toBe(false);
  });

  it('identifies terminal and modifiable statuses', () => {
    expect(isTerminal('completed')).toBe(true);
    expect(isTerminal('cancelled')).toBe(true);
    expect(isTerminal('no_show')).toBe(true);
    expect(isTerminal('pending')).toBe(false);
    expect(isModifiable('pending')).toBe(true);
    expect(isModifiable('confirmed')).toBe(true);
    expect(isModifiable('completed')).toBe(false);
  });
});

describe('customer cancellation policy', () => {
  const settings = makeSettings();

  it('allows cancellation before the policy threshold', () => {
    const appointment = makeAppointment({ startAt: hoursFromNow(24), status: 'confirmed' });
    expect(customerCancellationCheck(appointment, settings, NOW)).toEqual({ ok: true });
  });

  it('blocks cancellation inside the threshold', () => {
    const appointment = makeAppointment({ startAt: hoursFromNow(6), status: 'confirmed' });
    const result = customerCancellationCheck(appointment, settings, NOW);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('12 ساعت');
  });

  it('blocks cancellation for terminal statuses and disabled policy', () => {
    expect(
      customerCancellationCheck(
        makeAppointment({ startAt: hoursFromNow(24), status: 'completed' }),
        settings,
        NOW,
      ).ok,
    ).toBe(false);
    expect(
      customerCancellationCheck(
        makeAppointment({ startAt: hoursFromNow(24), status: 'confirmed' }),
        makeSettings({
          cancellationPolicy: { ...settings.cancellationPolicy, allowCustomerCancel: false },
        }),
        NOW,
      ).ok,
    ).toBe(false);
  });
});

describe('customer reschedule policy', () => {
  it('uses the reschedule threshold', () => {
    const settings = makeSettings({
      cancellationPolicy: {
        minHoursBefore: 2,
        minHoursBeforeReschedule: 48,
        allowCustomerCancel: true,
      },
    });
    expect(
      customerRescheduleCheck(
        makeAppointment({ startAt: hoursFromNow(24), status: 'confirmed' }),
        settings,
        NOW,
      ).ok,
    ).toBe(false);
    expect(
      customerRescheduleCheck(
        makeAppointment({ startAt: hoursFromNow(72), status: 'pending' }),
        settings,
        NOW,
      ).ok,
    ).toBe(true);
  });
});
