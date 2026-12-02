import type { Appointment } from '@/types';

export interface CalendarDetails {
  businessName: string;
  address?: string;
  phone?: string;
  staffName?: string;
}

/** Converts an instant to the UTC timestamp format used by iCalendar and Google Calendar. */
export function toIcsUtc(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function calendarFileName(appointment: Appointment): string {
  const safeCode = appointment.code.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  return `nobat-${safeCode || appointment.id}.ics`;
}

function calendarTitle(appointment: Appointment, details: CalendarDetails): string {
  return `${appointment.serviceNameSnapshot} — ${details.businessName}`;
}

function calendarDescription(appointment: Appointment, details: CalendarDetails): string {
  return [
    `کد نوبت: ${appointment.code}`,
    `خدمت: ${appointment.serviceNameSnapshot}`,
    details.staffName ? `متخصص: ${details.staffName}` : '',
    details.phone ? `تلفن سالن: ${details.phone}` : '',
    appointment.note ? `یادداشت: ${appointment.note}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Escapes text values according to RFC 5545 (backslash, comma, semicolon, newline). */
function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/** Folds lines to the 75-octet limit from RFC 5545 without splitting UTF-8 characters. */
function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const chunks: string[] = [];
  let chunk = '';
  let limit = 75;

  for (const char of line) {
    if (encoder.encode(chunk + char).length > limit) {
      chunks.push(chunk);
      chunk = char;
      limit = 74;
    } else {
      chunk += char;
    }
  }
  chunks.push(chunk);

  return chunks.join('\r\n ');
}

export function buildAppointmentIcs(
  appointment: Appointment,
  details: CalendarDetails,
  now: Date = new Date(),
): string {
  const description = calendarDescription(appointment, details);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nobat//Appointment//FA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${appointment.id}@nobat`,
    `DTSTAMP:${toIcsUtc(now)}`,
    `DTSTART:${toIcsUtc(appointment.startAt)}`,
    `DTEND:${toIcsUtc(appointment.endAt)}`,
    `SUMMARY:${escapeIcsText(calendarTitle(appointment, details))}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    details.address ? `LOCATION:${escapeIcsText(details.address)}` : '',
    `STATUS:${appointment.status === 'pending' ? 'TENTATIVE' : 'CONFIRMED'}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`یادآوری: ${appointment.serviceNameSnapshot}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function buildGoogleCalendarUrl(
  appointment: Appointment,
  details: CalendarDetails,
): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: calendarTitle(appointment, details),
    dates: `${toIcsUtc(appointment.startAt)}/${toIcsUtc(appointment.endAt)}`,
    details: calendarDescription(appointment, details),
    location: details.address ?? '',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
