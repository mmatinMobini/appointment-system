import { CalendarPlus, ExternalLink } from 'lucide-react';
import type { Appointment } from '@/types';
import { useDb, useSettings } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  buildAppointmentIcs,
  buildGoogleCalendarUrl,
  calendarFileName,
} from '@/utils/calendar';
import { cn } from '@/utils/cn';
import { Button } from './ui';

export function AddToCalendar({
  appointment,
  className,
  compact = false,
}: {
  appointment: Appointment;
  className?: string;
  compact?: boolean;
}) {
  const db = useDb();
  const settings = useSettings();
  const toast = useAppStore((state) => state.toast);

  const staff = db?.staff.find((member) => member.id === appointment.staffId);
  const details = {
    businessName: settings?.businessName ?? 'نوبت',
    address: settings?.address,
    phone: settings?.phone,
    staffName: staff?.fullName,
  };

  const downloadIcs = () => {
    try {
      const ics = buildAppointmentIcs(appointment, details);
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = calendarFileName(appointment);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      toast('success', 'فایل تقویم دانلود شد.');
    } catch {
      toast('error', 'ساخت فایل تقویم ممکن نشد.');
    }
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Button type="button" variant="outline" size={compact ? 'sm' : 'md'} onClick={downloadIcs}>
        <CalendarPlus className="size-4" />
        افزودن به تقویم
      </Button>
      <a
        href={buildGoogleCalendarUrl(appointment, details)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Button type="button" variant="ghost" size={compact ? 'sm' : 'md'}>
          <ExternalLink className="size-4" />
          Google Calendar
        </Button>
      </a>
    </div>
  );
}
