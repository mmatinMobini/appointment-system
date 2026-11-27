import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  Plus,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import type {
  Appointment,
  BusinessSettings,
  DateKey,
  Holiday,
  StaffBreak,
  TimeRange,
  Weekday,
  WeeklySchedule,
} from '@/types';
import { WEEKDAY_NAMES } from '@/constants';
import {
  addDaysKey,
  dateKeyFromInstant,
  formatTime,
  timeFromInstant,
  todayKey,
} from '@/utils/time';
import {
  currentJalaliMonth,
  formatJalaliKey,
  formatJalaliMonthTitle,
  keyToJalali,
} from '@/utils/jalali';
import { newId } from '@/utils/id';
import { getAvailableDatesInMonth, getDaySlots } from '@/domain/booking';
import { isModifiable } from '@/domain/appointments';
import {
  adminUpdateAppointment,
  nextStatusOptions,
} from '@/services/appointmentService';
import { useAppStore } from '@/store/useAppStore';
import { useCurrentUser, useDb, useSettings } from '@/store/selectors';
import { errorMessage } from '@/utils/errors';
import { toPersianDigits } from '@/utils/normalize';
import { cn } from '@/utils/cn';
import { JalaliCalendar, SlotGrid } from './calendar';
import { AppointmentDetails } from './appointment';
import { getAppointmentCustomer } from '@/utils/appointments';
import {
  Button,
  Field,
  IconButton,
  Input,
  Modal,
  Select,
  StatusBadge,
  Textarea,
} from './ui';

const WEEKDAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

function isValidDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
}

export function WeeklyScheduleEditor({
  value,
  onChange,
}: {
  value: WeeklySchedule;
  onChange: (value: WeeklySchedule) => void;
}) {
  const updateDay = (day: Weekday, ranges: TimeRange[]) => {
    onChange({ ...value, [day]: ranges });
  };

  const updateRange = (day: Weekday, index: number, patch: Partial<TimeRange>) => {
    const ranges = (value[day] ?? []).map((range, rangeIndex) =>
      rangeIndex === index ? { ...range, ...patch } : range,
    );
    updateDay(day, ranges);
  };

  return (
    <div className="space-y-2">
      {WEEKDAYS.map((day) => {
        const ranges = value[day] ?? [];
        return (
          <div key={day} className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'inline-flex size-2 rounded-full',
                    ranges.length ? 'bg-emerald-500' : 'bg-stone-300',
                  )}
                />
                <p className="text-xs font-semibold text-ink">{WEEKDAY_NAMES[day]}</p>
                {!ranges.length ? <span className="text-[10px] text-muted">تعطیل</span> : null}
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={ranges.length >= 3}
                onClick={() => updateDay(day, [...ranges, { start: '09:00', end: '18:00' }])}
              >
                <Plus className="size-3.5" />
                بازه
              </Button>
            </div>
            {ranges.length ? (
              <div className="mt-2 space-y-2">
                {ranges.map((range, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-2">
                    <Input
                      type="time"
                      dir="ltr"
                      aria-label={`شروع ${WEEKDAY_NAMES[day]}`}
                      value={range.start}
                      onChange={(event) => updateRange(day, index, { start: event.target.value })}
                      className="h-9 w-28 text-center text-xs"
                    />
                    <span className="text-[10px] text-muted">تا</span>
                    <Input
                      type="time"
                      dir="ltr"
                      aria-label={`پایان ${WEEKDAY_NAMES[day]}`}
                      value={range.end}
                      onChange={(event) => updateRange(day, index, { end: event.target.value })}
                      className="h-9 w-28 text-center text-xs"
                    />
                    <IconButton
                      type="button"
                      label="حذف بازه"
                      className="size-8 text-rose-500"
                      onClick={() => updateDay(day, ranges.filter((_, rangeIndex) => rangeIndex !== index))}
                    >
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function BreaksEditor({
  value,
  onChange,
}: {
  value: StaffBreak[];
  onChange: (value: StaffBreak[]) => void;
}) {
  const add = () => {
    onChange([
      ...value,
      {
        id: newId(),
        weekday: 0,
        start: '13:00',
        end: '14:00',
        label: 'استراحت',
      },
    ]);
  };

  const update = (id: string, patch: Partial<StaffBreak>) => {
    onChange(value.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-2">
      {value.map((item) => (
        <div key={item.id} className="grid gap-2 rounded-xl border border-line p-2.5 sm:grid-cols-[110px_1fr_1fr_1fr_auto] sm:items-center">
          <Select
            value={String(item.weekday)}
            onChange={(event) => update(item.id, { weekday: Number(event.target.value) as Weekday })}
            className="h-9 text-xs"
            aria-label="روز استراحت"
          >
            {WEEKDAYS.map((day) => (
              <option key={day} value={day}>
                {WEEKDAY_NAMES[day]}
              </option>
            ))}
          </Select>
          <Input
            type="time"
            dir="ltr"
            value={item.start}
            onChange={(event) => update(item.id, { start: event.target.value })}
            className="h-9 text-center text-xs"
            aria-label="شروع استراحت"
          />
          <Input
            type="time"
            dir="ltr"
            value={item.end}
            onChange={(event) => update(item.id, { end: event.target.value })}
            className="h-9 text-center text-xs"
            aria-label="پایان استراحت"
          />
          <Input
            value={item.label ?? ''}
            onChange={(event) => update(item.id, { label: event.target.value })}
            placeholder="برچسب"
            className="h-9 text-xs"
            aria-label="برچسب استراحت"
          />
          <IconButton
            type="button"
            label="حذف استراحت"
            className="size-8 text-rose-500"
            onClick={() => onChange(value.filter((breakItem) => breakItem.id !== item.id))}
          >
            <Trash2 className="size-3.5" />
          </IconButton>
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={add}>
        <Plus className="size-3.5" />
        افزودن استراحت
      </Button>
      <p className="text-[10px] text-muted">
        استراحت‌ها در محاسبه زمان‌های آزاد همان روز اعمال می‌شوند.
      </p>
    </div>
  );
}

export function DaysOffPicker({
  value,
  onChange,
}: {
  value: DateKey[];
  onChange: (value: DateKey[]) => void;
}) {
  const [month, setMonth] = useState(currentJalaliMonth());
  const selected = new Set(value);

  const toggle = (key: DateKey) => {
    if (selected.has(key)) {
      onChange(value.filter((item) => item !== key));
    } else {
      onChange([...value, key].sort());
    }
  };

  return (
    <div className="space-y-3">
      <JalaliCalendar
        month={month}
        onMonthChange={setMonth}
        onSelect={toggle}
        holidayDates={selected}
        minDate={addDaysKey(todayKey(), -365)}
        compact
      />
      <p className="text-[10px] leading-5 text-muted">
        روی هر تاریخ کلیک کنید تا به روزهای تعطیل متخصص اضافه یا از آن حذف شود. نقطه قرمز نشان‌دهنده
        روز تعطیل است.
      </p>
      {value.length ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] text-rose-800 hover:bg-rose-100"
            >
              {formatJalaliKey(key, { year: false })}
              <X className="size-3" />
            </button>
          ))}
        </div>
      ) : (
        <p className="rounded-lg bg-stone-50 p-2 text-[10px] text-muted">هیچ روز تعطیلی ثبت نشده است.</p>
      )}
    </div>
  );
}

export function HolidaysEditor({
  value,
  onChange,
}: {
  value: Holiday[];
  onChange: (value: Holiday[]) => void;
}) {
  const update = (index: number, patch: Partial<Holiday>) => {
    onChange(value.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-2">
      {value.map((holiday, index) => (
        <div key={`${holiday.date}-${index}`} className="grid gap-2 rounded-xl border border-line p-2.5 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
          <Input
            type="date"
            dir="ltr"
            value={holiday.date}
            onChange={(event) => update(index, { date: event.target.value })}
            className="h-9 text-xs"
            aria-label="تاریخ تعطیلی"
          />
          <div>
            <Input
              value={holiday.title}
              onChange={(event) => update(index, { title: event.target.value })}
              className="h-9 text-xs"
              placeholder="عنوان تعطیلی"
              aria-label="عنوان تعطیلی"
            />
            {isValidDateKey(holiday.date) ? (
              <p className="mt-1 text-[9px] text-muted">
                {formatJalaliKey(holiday.date, { weekday: true })}
              </p>
            ) : (
              <p className="mt-1 text-[9px] text-rose-600">تاریخ نامعتبر است.</p>
            )}
          </div>
          <IconButton
            type="button"
            label="حذف تعطیلی"
            className="size-8 text-rose-500"
            onClick={() => onChange(value.filter((_, itemIndex) => itemIndex !== index))}
          >
            <Trash2 className="size-3.5" />
          </IconButton>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onChange([...value, { date: addDaysKey(todayKey(), 1), title: 'تعطیلی جدید' }])}
      >
        <Plus className="size-3.5" />
        افزودن تعطیلی
      </Button>
    </div>
  );
}

export function FaqEditor({
  value,
  onChange,
}: {
  value: BusinessSettings['faq'];
  onChange: (value: BusinessSettings['faq']) => void;
}) {
  const update = (index: number, patch: Partial<BusinessSettings['faq'][number]>) => {
    onChange(value.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-2">
      {value.map((item, index) => (
        <div key={item.id} className="rounded-xl border border-line p-3">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 space-y-2">
              <Input
                value={item.question}
                onChange={(event) => update(index, { question: event.target.value })}
                className="h-9 text-xs"
                placeholder="سوال"
                aria-label="سوال متداول"
              />
              <Textarea
                value={item.answer}
                onChange={(event) => update(index, { answer: event.target.value })}
                className="min-h-16 text-xs"
                placeholder="پاسخ"
                aria-label="پاسخ سوال متداول"
              />
            </div>
            <IconButton
              type="button"
              label="حذف سوال"
              className="size-8 shrink-0 text-rose-500"
              onClick={() => onChange(value.filter((_, itemIndex) => itemIndex !== index))}
            >
              <Trash2 className="size-3.5" />
            </IconButton>
          </div>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onChange([...value, { id: newId(), question: '', answer: '' }])}
      >
        <Plus className="size-3.5" />
        افزودن سوال
      </Button>
    </div>
  );
}

export function AdminAppointmentModal({
  appointment,
  open,
  onClose,
}: {
  appointment: Appointment | null;
  open: boolean;
  onClose: () => void;
}) {
  const db = useDb();
  const settings = useSettings();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);

  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [dateKey, setDateKey] = useState<DateKey>(todayKey());
  const [time, setTime] = useState('');
  const [status, setStatus] = useState<Appointment['status']>('pending');
  const [note, setNote] = useState('');
  const [month, setMonth] = useState(currentJalaliMonth());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !appointment) return;
    const initialDate = dateKeyFromInstant(appointment.startAt);
    setServiceId(appointment.serviceId);
    setStaffId(appointment.staffId);
    setDateKey(initialDate);
    setTime(timeFromInstant(appointment.startAt));
    setStatus(appointment.status);
    setNote(appointment.note ?? '');
    setMonth(keyToJalali(initialDate));
    setError(null);
  }, [open, appointment]);

  const service = db?.services.find((item) => item.id === serviceId);
  const eligibleStaff = useMemo(
    () =>
      (db?.staff ?? []).filter(
        (member) => member.isActive && serviceId && member.serviceIds.includes(serviceId),
      ),
    [db, serviceId],
  );
  const staff = eligibleStaff.find((member) => member.id === staffId);

  useEffect(() => {
    if (!open) return;
    if (eligibleStaff.length && !eligibleStaff.some((member) => member.id === staffId)) {
      setStaffId(eligibleStaff[0].id);
      setTime('');
    }
  }, [eligibleStaff, staffId, open]);

  const availability = useMemo(() => {
    if (!db || !settings || !service || !staff) {
      return { dates: new Set<DateKey>(), slots: [] };
    }
    const ctx = {
      settings,
      staff: db.staff,
      appointments: db.appointments.filter((item) => item.id !== appointment?.id),
    };
    return {
      dates: getAvailableDatesInMonth(month.jy, month.jm, service, [staff], ctx),
      slots: getDaySlots(dateKey, service, [staff], ctx),
    };
  }, [db, settings, service, staff, month, dateKey, appointment?.id]);

  if (!appointment) return null;

  const customer = getAppointmentCustomer(db, appointment);
  const editable = isModifiable(appointment.status) && dateKey >= todayKey();
  const statusOptions = [appointment.status, ...nextStatusOptions(appointment.status)];

  const save = async () => {
    if (!user) return;
    if (!time) {
      setError('یک زمان آزاد انتخاب کنید.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { db: next } = await adminUpdateAppointment(
        appointment.id,
        {
          serviceId,
          staffId,
          dateKey,
          time,
          status,
          note,
        },
        user.id,
      );
      applyDatabase(next);
      toast('success', 'نوبت با موفقیت به‌روزرسانی شد.');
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
      title={`مدیریت نوبت ${appointment.code}`}
      description={`${customer?.fullName ?? 'مشتری'} — ${customer?.mobile ?? ''}`}
      size="xl"
      footer={
        editable ? (
          <>
            <Button variant="outline" onClick={onClose} disabled={saving}>
              انصراف
            </Button>
            <Button onClick={save} loading={saving} disabled={!time}>
              ذخیره تغییرات
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={onClose}>
            بستن
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
            <span className="inline-flex items-center gap-1">
              <UserRound className="size-3.5" />
              {customer?.fullName ?? '—'}
            </span>
            <span className="inline-flex items-center gap-1" dir="ltr">
              {customer?.mobile ?? '—'}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" />
              {formatJalaliKey(dateKeyFromInstant(appointment.startAt), { weekday: true })}
            </span>
          </div>
          <StatusBadge status={appointment.status} />
        </div>

        {!editable ? (
          <div className="space-y-4">
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-6 text-amber-900">
              این نوبت پایان‌یافته یا مربوط به گذشته است و زمان آن قابل ویرایش نیست. برای تغییر وضعیت، از
              صفحه نوبت‌ها یا تقویم اقدام کنید.
            </p>
            <AppointmentDetails
              appointment={appointment}
              customer={customer}
              staff={db?.staff.find((member) => member.id === appointment.staffId)}
              service={db?.services.find((item) => item.id === appointment.serviceId)}
            />
          </div>
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-3">
                <Field label="خدمت" required>
                  <Select
                    value={serviceId}
                    onChange={(event) => {
                      setServiceId(event.target.value);
                      setTime('');
                    }}
                  >
                    {(db?.services ?? []).map((item) => (
                      <option key={item.id} value={item.id} disabled={!item.isActive}>
                        {item.title}
                        {!item.isActive ? ' (غیرفعال)' : ''}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="متخصص" required>
                  <Select
                    value={staffId}
                    onChange={(event) => {
                      setStaffId(event.target.value);
                      setTime('');
                    }}
                  >
                    {eligibleStaff.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.fullName}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="وضعیت" required help="تغییر وضعیت طبق قوانین جریان کار ثبت می‌شود.">
                  <Select
                    value={status}
                    onChange={(event) => setStatus(event.target.value as Appointment['status'])}
                  >
                    {statusOptions.map((option) => (
                      <option key={option} value={option}>
                        {option === 'pending'
                          ? 'در انتظار تأیید'
                          : option === 'confirmed'
                            ? 'تأیید شده'
                            : option === 'completed'
                              ? 'انجام شده'
                              : option === 'cancelled'
                                ? 'لغو شده'
                                : 'عدم حضور'}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="یادداشت" help="در تاریخچه نوبت و برای متخصص نمایش داده می‌شود.">
                  <Textarea
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    className="min-h-20"
                    placeholder="یادداشت داخلی…"
                  />
                </Field>
              </div>

              <div className="space-y-3">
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
                  <p className="mb-2 flex items-center justify-between text-[11px] text-muted">
                    <span>زمان‌های آزاد {formatJalaliKey(dateKey, { year: false })}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" />
                      {toPersianDigits(availability.slots.length)} زمان
                    </span>
                  </p>
                  <SlotGrid
                    slots={availability.slots}
                    value={time}
                    onChange={(slot) => setTime(slot.start)}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-[11px] leading-6 text-brand-900">
              در صورت تغییر خدمت یا متخصص، مدت و مبلغ نوبت مطابق تنظیمات جدید به‌روزرسانی می‌شود. زمان
              انتخابی باید همچنان آزاد باشد.
            </div>

            {error ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] leading-6 text-rose-700">
                {error}
              </p>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}

export function ScheduleSummary({ schedule }: { schedule: WeeklySchedule }) {
  return (
    <div className="space-y-1.5 text-[11px]">
      {WEEKDAYS.map((day) => {
        const ranges = schedule[day] ?? [];
        return (
          <div key={day} className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5 last:border-0">
            <span className="text-muted">{WEEKDAY_NAMES[day]}</span>
            <span className={cn('font-medium', ranges.length ? 'text-ink' : 'text-rose-500')}>
              {ranges.length
                ? ranges
                    .map((range) => `${formatTime(range.start)} تا ${formatTime(range.end)}`)
                    .join(' ، ')
                : 'تعطیل'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function MonthLabel({ jy, jm }: { jy: number; jm: number }) {
  return <span>{formatJalaliMonthTitle(jy, jm)}</span>;
}
