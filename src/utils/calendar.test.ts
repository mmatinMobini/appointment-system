import { describe, expect, it } from 'vitest';
import { makeAppointment } from '@/test/fixtures';
import {
  buildAppointmentIcs,
  buildGoogleCalendarUrl,
  calendarFileName,
  toIcsUtc,
} from '@/utils/calendar';

const details = {
  businessName: 'سالن نمونه',
  address: 'تهران, خیابان ولیعصر',
  phone: '021-12345678',
  staffName: 'نرگس احمدی',
};

const now = new Date('2026-04-01T10:00:00.000Z');

describe('calendar utilities', () => {
  it('formats instants for iCalendar', () => {
    expect(toIcsUtc('2026-05-02T05:30:00.000Z')).toBe('20260502T053000Z');
  });

  it('builds a VEVENT with appointment times and details', () => {
    const ics = buildAppointmentIcs(makeAppointment(), details, now);

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('DTSTART:20260502T053000Z');
    expect(ics).toContain('DTEND:20260502T063000Z');
    expect(ics).toContain('DTSTAMP:20260401T100000Z');
    expect(ics).toContain('UID:appointment-1@nobat');
    expect(ics).toContain('SUMMARY:کوتاهی مو — سالن نمونه');
    expect(ics).toContain('LOCATION:تهران\\, خیابان ولیعصر');
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics.endsWith('\r\n')).toBe(true);
  });

  it('escapes commas, semicolons and newlines', () => {
    const appointment = makeAppointment({
      serviceNameSnapshot: 'رنگ, کراتین; تست',
      note: 'خط اول\nخط دوم',
    });
    const ics = buildAppointmentIcs(appointment, details, now);

    expect(ics).toContain('SUMMARY:رنگ\\, کراتین\\; تست — سالن نمونه');
    expect(ics).toContain('خط اول\\nخط دوم');
  });

  it('folds every line to 75 octets or fewer', () => {
    const appointment = makeAppointment({ serviceNameSnapshot: 'خ'.repeat(120) });
    const ics = buildAppointmentIcs(appointment, details, now);
    const encoder = new TextEncoder();

    for (const line of ics.split('\r\n')) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it('marks pending appointments as tentative', () => {
    const ics = buildAppointmentIcs(
      makeAppointment({ status: 'pending' }),
      details,
      now,
    );
    expect(ics).toContain('STATUS:TENTATIVE');
  });

  it('builds a Google Calendar template link', () => {
    const url = new URL(buildGoogleCalendarUrl(makeAppointment(), details));

    expect(`${url.origin}${url.pathname}`).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('dates')).toBe('20260502T053000Z/20260502T063000Z');
    expect(url.searchParams.get('text')).toBe('کوتاهی مو — سالن نمونه');
    expect(url.searchParams.get('location')).toBe(details.address);
    expect(url.searchParams.get('details')).toContain('کد نوبت: NB-1405-0001');
  });

  it('sanitizes the download filename', () => {
    expect(calendarFileName(makeAppointment({ code: 'NB 1405/0001' }))).toBe(
      'nobat-NB-1405-0001.ics',
    );
  });
});
