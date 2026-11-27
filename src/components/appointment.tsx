import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  History,
  MapPin,
  Phone,
  RotateCcw,
  UserRound,
  UserX,
  XCircle,
} from 'lucide-react';
import type { Appointment, Customer, Service, Staff } from '@/types';
import { getAvailableDatesInMonth, getDaySlots } from '@/domain/booking';
import { customerRescheduleCheck } from '@/domain/appointments';
import { useAppStore } from '@/store/useAppStore';
import { useCurrentUser, useDb, useSettings } from '@/store/selectors';
import {
  changeAppointmentStatus,
  nextStatusOptions,
  rescheduleAppointment,
} from '@/services/appointmentService';
import { errorMessage } from '@/utils/errors';
import { formatToman } from '@/utils/money';
import {
  formatJalaliInstant,
  formatJalaliMonthTitle,
  formatJalaliNumeric,
  currentJalaliMonth,
  relativeDateLabel,
} from '@/utils/jalali';
import { dateKeyFromInstant, formatDuration, formatTime, timeFromInstant } from '@/utils/time';
import { cn } from '@/utils/cn';
import { JalaliCalendar, SlotGrid } from './calendar';
import { Button, Card, ConfirmDialog, Modal, StatusBadge } from './ui';

export function AppointmentCard({
  appointment,
  customer,
  staff,
  onClick,
  showCustomer = false,
  className,
}: {
  appointment: Appointment;
  customer?: Customer;
  staff?: Staff;
  onClick?: () => void;
  showCustomer?: boolean;
  className?: string;
}) {
  const dateKey = dateKeyFromInstant(appointment.startAt);
  const body = (
    <Card
      className={cn(
        'p-4 transition-colors',
        onClick && 'cursor-pointer hover:border-brand-200 hover:bg-brand-50/20',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-ink">{appointment.serviceNameSnapshot}</p>
            <StatusBadge status={appointment.status} />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" />
              {relativeDateLabel(dateKey)} — {formatJalaliInstant(appointment.startAt, { year: false })}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              {formatTime(timeFromInstant(appointment.startAt))} تا {formatTime(timeFromInstant(appointment.endAt))}
            </span>
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            {staff ? (
              <span className="inline-flex items-center gap-1">
                <UserRound className="size-3.5" />
                {staff.fullName}
              </span>
            ) : null}
            {showCustomer && customer ? (
              <span className="inline-flex items-center gap-1">
                <Phone className="size-3.5" />
                {customer.fullName}
              </span>
            ) : null}
            <span className="font-medium text-brand-700">{formatToman(appointment.priceSnapshot)}</span>
          </p>
        </div>
        <span className="shrink-0 rounded-lg bg-stone-50 px-2 py-1 text-[10px] text-muted">
          {appointment.code}
        </span>
      </div>
    </Card>
  );
  if (!onClick) return body;
  return (
    <button type="button" onClick={onClick} className="block w-full text-right">
      {body}
    </button>
  );
}

const historyLabels = {
  created: 'ثبت نوبت',
  status_changed: 'تغییر وضعیت',
  rescheduled: 'تغییر زمان',
  cancelled: 'لغو نوبت',
};

export function AppointmentDetails({
  appointment,
  customer,
  staff,
  service,
  actions,
}: {
  appointment: Appointment;
  customer?: Customer;
  staff?: Staff;
  service?: Service;
  actions?: React.ReactNode;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-muted">کد نوبت</p>
          <p className="text-sm font-bold text-ink">{appointment.code}</p>
        </div>
        <StatusBadge status={appointment.status} />
      </div>

      <div className="grid gap-3 rounded-2xl bg-stone-50 p-4 text-xs sm:grid-cols-2">
        <InfoRow icon={CalendarDays} label="تاریخ">
          {formatJalaliInstant(appointment.startAt, { weekday: true })}
        </InfoRow>
        <InfoRow icon={Clock} label="زمان">
          {formatTime(timeFromInstant(appointment.startAt))} تا {formatTime(timeFromInstant(appointment.endAt))}
        </InfoRow>
        <InfoRow icon={Clock} label="مدت">
          {formatDuration(appointment.durationSnapshot)}
        </InfoRow>
        <InfoRow icon={UserRound} label="متخصص">
          {staff?.fullName ?? '—'}
        </InfoRow>
        <InfoRow icon={UserRound} label="مشتری">
          {customer?.fullName ?? '—'}
        </InfoRow>
        <InfoRow icon={Phone} label="موبایل">
          <span dir="ltr">{customer?.mobile ?? '—'}</span>
        </InfoRow>
        <InfoRow icon={MapPin} label="خدمت">
          {appointment.serviceNameSnapshot}
        </InfoRow>
        <InfoRow icon={Clock} label="مبلغ">
          {formatToman(appointment.priceSnapshot)}
        </InfoRow>
      </div>

      {service ? (
        <p className="text-xs leading-6 text-muted">{service.description}</p>
      ) : null}

      {appointment.note ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">
          <span className="font-semibold">یادداشت: </span>
          {appointment.note}
        </div>
      ) : null}

      {appointment.status === 'cancelled' && appointment.cancellationReason ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-6 text-rose-900">
          <span className="font-semibold">دلیل لغو: </span>
          {appointment.cancellationReason}
        </div>
      ) : null}

      <div>
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-ink">
          <History className="size-4" />
          تاریخچه نوبت
        </h3>
        <ol className="space-y-3">
          {[...appointment.history].reverse().map((event) => (
            <li key={event.id} className="flex gap-2 text-[11px] leading-5">
              <span className="mt-1 size-1.5 shrink-0 rounded-full bg-brand-400" />
              <div>
                <p className="font-medium text-ink">{historyLabels[event.type]}</p>
                <p className="text-muted">
                  {formatJalaliInstant(event.at, { time: true })}
                  {event.fromStatus && event.toStatus
                    ? ` — از ${statusLabelForHistory(event.fromStatus)} به ${statusLabelForHistory(event.toStatus)}`
                    : ''}
                  {event.fromStart && event.toStart
                    ? ` — از ${formatJalaliInstant(event.fromStart, { time: true })} به ${formatJalaliInstant(event.toStart, { time: true })}`
                    : ''}
                </p>
                {event.note ? <p className="text-muted">{event.note}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </div>

      {actions ? <div className="flex flex-wrap gap-2 border-t border-line pt-4">{actions}</div> : null}
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof CalendarDays;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted" />
      <div>
        <p className="text-[10px] text-muted">{label}</p>
        <p className="font-medium text-ink">{children}</p>
      </div>
    </div>
  );
}

export function RescheduleModal({
  open,
  onClose,
  appointment,
}: {
  open: boolean;
  onClose: () => void;
  appointment: Appointment;
}) {
  const db = useDb();
  const settings = useSettings();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [month, setMonth] = useState(currentJalaliMonth());
  const [dateKey, setDateKey] = useState(dateKeyFromInstant(appointment.startAt));
  const [time, setTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const service = db?.services.find((item) => item.id === appointment.serviceId);
  const staff = db?.staff.find((item) => item.id === appointment.staffId);

  useEffect(() => {
    if (!open) return;
    setDateKey(dateKeyFromInstant(appointment.startAt));
    setTime('');
    setError(null);
    setMonth(currentJalaliMonth());
  }, [open, appointment]);

  const availability = useMemo(() => {
    if (!db || !settings || !service || !staff) return { dates: new Set<string>(), slots: [] };
    const ctx = {
      settings,
      staff: db.staff,
      appointments: db.appointments.filter((item) => item.id !== appointment.id),
    };
    return {
      dates: getAvailableDatesInMonth(month.jy, month.jm, service, [staff], ctx),
      slots: getDaySlots(dateKey, service, [staff], ctx),
    };
  }, [db, settings, service, staff, month, dateKey, appointment.id]);

  const policy =
    user?.role === 'customer'
      ? settings
        ? customerRescheduleCheck(appointment, settings)
        : { ok: false, reason: 'تنظیمات یافت نشد.' }
      : { ok: true };

  const submit = async () => {
    if (!user) return;
    if (!time) {
      setError('یک زمان جدید انتخاب کنید.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { db: next } = await rescheduleAppointment(
        appointment.id,
        dateKey,
        time,
        user.id,
      );
      applyDatabase(next);
      toast('success', 'زمان نوبت با موفقیت تغییر کرد.');
      onClose();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast('error', message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تغییر زمان نوبت"
      description={`${appointment.serviceNameSnapshot} — ${staff?.fullName ?? ''}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            انصراف
          </Button>
          <Button onClick={submit} loading={saving} disabled={!policy.ok || !time}>
            <RotateCcw className="size-4" />
            ثبت زمان جدید
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!policy.ok ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">
            <XCircle className="mt-0.5 size-4 shrink-0" />
            {policy.reason}
          </div>
        ) : null}
        <div className="rounded-xl bg-stone-50 p-3 text-xs text-muted">
          زمان فعلی: <span className="font-medium text-ink">{formatJalaliInstant(appointment.startAt, { weekday: true, time: true })}</span>
          <span className="mx-2">•</span>
          {formatJalaliNumeric(dateKeyFromInstant(appointment.startAt))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <JalaliCalendar
            selected={dateKey}
            onSelect={(key) => {
              setDateKey(key);
              setTime('');
            }}
            availableDates={availability.dates}
            holidayDates={new Set(settings?.holidays.map((holiday) => holiday.date))}
            month={month}
            onMonthChange={setMonth}
            compact
          />
          <div>
            <p className="mb-2 text-xs font-medium text-ink">
              زمان‌های آزاد {formatJalaliMonthTitle(month.jy, month.jm)}
            </p>
            <SlotGrid
              slots={availability.slots}
              value={time}
              onChange={(slot) => setTime(slot.start)}
            />
          </div>
        </div>
        {error ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</p>
        ) : null}
      </div>
    </Modal>
  );
}

export function CustomerAppointmentActions({
  appointment,
  onCancel,
  onReschedule,
  cancellationReason,
}: {
  appointment: Appointment;
  onCancel: () => void;
  onReschedule: () => void;
  cancellationReason?: string;
}) {
  const hint =
    cancellationReason ??
    `${formatJalaliInstant(appointment.startAt, { weekday: true })} — ${formatTime(
      timeFromInstant(appointment.startAt),
    )}`;
  return (
    <>
      <Button size="sm" variant="outline" onClick={onReschedule} title={hint}>
        <RotateCcw className="size-4" />
        تغییر زمان
      </Button>
      <Button size="sm" variant="danger" onClick={onCancel} title={hint}>
        <XCircle className="size-4" />
        لغو نوبت
      </Button>
    </>
  );
}

export function AppointmentMiniList({
  appointments,
  staffById,
  onSelect,
}: {
  appointments: Appointment[];
  staffById: Map<string, Staff>;
  onSelect: (appointment: Appointment) => void;
}) {
  if (!appointments.length) {
    return <p className="py-6 text-center text-xs text-muted">نوبتی برای این روز ثبت نشده است.</p>;
  }
  return (
    <div className="space-y-2">
      {appointments.map((appointment) => (
        <button
          key={appointment.id}
          type="button"
          onClick={() => onSelect(appointment)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-right text-xs hover:bg-stone-50"
        >
          <span className="flex items-center gap-2">
            <span className="font-medium text-ink">{formatTime(timeFromInstant(appointment.startAt))}</span>
            <span className="truncate text-muted">{appointment.serviceNameSnapshot}</span>
          </span>
          <span className="flex items-center gap-2 text-[10px] text-muted">
            {staffById.get(appointment.staffId)?.fullName}
            <StatusBadge status={appointment.status} />
          </span>
        </button>
      ))}
    </div>
  );
}

function statusLabelForHistory(status: string): string {
  if (status === 'pending') return 'در انتظار تأیید';
  if (status === 'confirmed') return 'تأیید شده';
  if (status === 'completed') return 'انجام شده';
  if (status === 'cancelled') return 'لغو شده';
  if (status === 'no_show') return 'عدم حضور';
  return status;
}

export function AppointmentStatusActions({
  appointment,
  onDone,
  compact = false,
}: {
  appointment: Appointment;
  onDone?: () => void;
  compact?: boolean;
}) {
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const options = nextStatusOptions(appointment.status);

  const apply = async (status: (typeof options)[number]): Promise<boolean> => {
    if (!user) return false;
    setBusy(status);
    try {
      const { db: next } = await changeAppointmentStatus(appointment.id, status, user.id);
      applyDatabase(next);
      toast(
        'success',
        status === 'confirmed'
          ? 'نوبت تأیید شد.'
          : status === 'completed'
            ? 'نوبت انجام‌شده ثبت شد.'
            : status === 'no_show'
              ? 'عدم حضور مشتری ثبت شد.'
              : 'نوبت لغو شد.',
      );
      onDone?.();
      return true;
    } catch (caught) {
      toast('error', errorMessage(caught));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const labelFor = (status: (typeof options)[number]) => {
    if (status === 'confirmed') return 'تأیید نوبت';
    if (status === 'completed') return 'انجام شد';
    if (status === 'no_show') return 'عدم حضور';
    return 'لغو نوبت';
  };

  const iconFor = (status: (typeof options)[number]) => {
    if (status === 'completed') return CheckCircle2;
    if (status === 'no_show') return UserX;
    if (status === 'cancelled') return XCircle;
    return CheckCircle2;
  };

  if (!options.length) {
    return (
      <p className="rounded-lg bg-stone-50 px-3 py-2 text-[10px] text-muted">
        این نوبت در وضعیت نهایی است و امکان تغییر وضعیت ندارد.
      </p>
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {options.map((status) => {
          const Icon = iconFor(status);
          return (
            <Button
              key={status}
              size={compact ? 'sm' : 'md'}
              variant={status === 'cancelled' ? 'danger' : status === 'completed' ? 'secondary' : 'primary'}
              loading={busy === status}
              disabled={Boolean(busy) && busy !== status}
              onClick={() => {
                if (status === 'cancelled') setCancelOpen(true);
                else void apply(status);
              }}
            >
              <Icon className="size-3.5" />
              {labelFor(status)}
            </Button>
          );
        })}
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="لغو نوبت"
        description={`آیا از لغو نوبت «${appointment.serviceNameSnapshot}» در ${formatJalaliInstant(appointment.startAt, { weekday: true, time: true })} مطمئن هستید؟`}
        confirmLabel="بله، لغو کن"
        loading={busy === 'cancelled'}
        onConfirm={() => {
          void apply('cancelled').then((ok) => {
            if (ok) setCancelOpen(false);
          });
        }}
        onClose={() => setCancelOpen(false)}
      />
    </>
  );
}
