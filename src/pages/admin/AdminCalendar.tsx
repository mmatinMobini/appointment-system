import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Users,
} from 'lucide-react';
import type { Appointment } from '@/types';
import { useDb, useSettings } from '@/store/selectors';
import { WEEKDAY_NAMES, STATUS_META } from '@/constants';
import {
  currentJalaliMonth,
  formatJalaliKey,
  formatJalaliMonthTitle,
  jalaliToKey,
  keyToJalali,
  shiftJalaliMonth,
} from '@/utils/jalali';
import {
  addDaysKey,
  dateKeyFromInstant,
  formatTime,
  timeFromInstant,
  todayKey,
  weekdayOfKey,
} from '@/utils/time';
import { toPersianDigits } from '@/utils/normalize';
import { cn } from '@/utils/cn';
import { JalaliCalendar } from '@/components/calendar';
import { AdminAppointmentModal } from '@/components/admin';
import { AppointmentMiniList } from '@/components/appointment';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  PageHeader,
  SegmentedControl,
  StatusBadge,
} from '@/components/ui';

type View = 'day' | 'week' | 'month';

export default function AdminCalendar() {
  const db = useDb();
  const settings = useSettings();
  const [view, setView] = useState<View>('month');
  const [anchor, setAnchor] = useState(todayKey());
  const [month, setMonth] = useState(currentJalaliMonth());
  const [editing, setEditing] = useState<Appointment | null>(null);

  const staffById = useMemo(
    () => new Map((db?.staff ?? []).map((member) => [member.id, member])),
    [db],
  );

  const appointmentsFor = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const appointment of db?.appointments ?? []) {
      const key = dateKeyFromInstant(appointment.startAt);
      const list = map.get(key) ?? [];
      list.push(appointment);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
    }
    return map;
  }, [db]);

  const weekStart = addDaysKey(anchor, -weekdayOfKey(anchor));
  const weekDays = Array.from({ length: 7 }, (_, index) => addDaysKey(weekStart, index));
  const weekEnd = weekDays[6];

  const visible = useMemo(() => {
    if (view === 'day') return appointmentsFor.get(anchor) ?? [];
    if (view === 'week') {
      return weekDays.flatMap((key) => appointmentsFor.get(key) ?? []);
    }
    return (db?.appointments ?? []).filter((appointment) => {
      const j = keyToJalali(dateKeyFromInstant(appointment.startAt));
      return j.jy === month.jy && j.jm === month.jm;
    });
  }, [view, anchor, weekDays, appointmentsFor, db, month]);

  const activeVisible = visible.filter((appointment) => appointment.status !== 'cancelled');
  const pendingVisible = visible.filter((appointment) => appointment.status === 'pending');

  const shift = (delta: number) => {
    if (view === 'day') {
      const next = addDaysKey(anchor, delta);
      setAnchor(next);
      setMonth(keyToJalali(next));
      return;
    }
    if (view === 'week') {
      const next = addDaysKey(anchor, delta * 7);
      setAnchor(next);
      setMonth(keyToJalali(next));
      return;
    }
    const next = shiftJalaliMonth(month.jy, month.jm, delta);
    setMonth(next);
    setAnchor(jalaliToKey(next.jy, next.jm, 1));
  };

  const goToday = () => {
    setAnchor(todayKey());
    setMonth(currentJalaliMonth());
  };

  const headerLabel =
    view === 'day'
      ? formatJalaliKey(anchor, { weekday: true })
      : view === 'week'
        ? `${formatJalaliKey(weekStart, { year: false })} تا ${formatJalaliKey(weekEnd, { year: false })}`
        : formatJalaliMonthTitle(month.jy, month.jm);

  const dayList = appointmentsFor.get(anchor) ?? [];
  const busiest = weekDays
    .map((key) => ({ key, count: (appointmentsFor.get(key) ?? []).filter((item) => item.status !== 'cancelled').length }))
    .sort((a, b) => b.count - a.count)[0];

  return (
    <div>
      <PageHeader
        eyebrow="تقویم نوبت‌ها"
        title="نمای روز، هفته و ماه"
        description="نوبت‌ها را در نمای زمانی ببینید و با کلیک روی هر نوبت، آن را مدیریت کنید."
        actions={
          <Link to="/booking">
            <Button>
              <Plus className="size-4" />
              نوبت جدید
            </Button>
          </Link>
        }
      />

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <IconButton label="بازه قبل" onClick={() => shift(-1)} className="size-9">
            <ChevronRight className="size-4" />
          </IconButton>
          <IconButton label="بازه بعد" onClick={() => shift(1)} className="size-9">
            <ChevronLeft className="size-4" />
          </IconButton>
          <Button size="sm" variant="outline" onClick={goToday}>
            امروز
          </Button>
          <p className="ms-1 text-xs font-semibold text-ink">{headerLabel}</p>
        </div>
        <SegmentedControl
          value={view}
          onChange={setView}
          options={[
            { value: 'day', label: 'روز' },
            { value: 'week', label: 'هفته' },
            { value: 'month', label: 'ماه' },
          ]}
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center justify-between p-3.5">
          <div>
            <p className="text-[10px] text-muted">نوبت‌های این بازه</p>
            <p className="mt-1 text-lg font-bold text-ink">{toPersianDigits(activeVisible.length)}</p>
          </div>
          <CalendarDays className="size-5 text-brand-600" />
        </Card>
        <Card className="flex items-center justify-between p-3.5">
          <div>
            <p className="text-[10px] text-muted">در انتظار تأیید</p>
            <p className="mt-1 text-lg font-bold text-amber-700">{toPersianDigits(pendingVisible.length)}</p>
          </div>
          <Clock className="size-5 text-amber-600" />
        </Card>
        <Card className="flex items-center justify-between p-3.5">
          <div>
            <p className="text-[10px] text-muted">شلوغ‌ترین روز هفته</p>
            <p className="mt-1 text-sm font-bold text-ink">
              {busiest?.count
                ? `${WEEKDAY_NAMES[weekdayOfKey(busiest.key)]} ${formatJalaliKey(busiest.key, { year: false })}`
                : '—'}
            </p>
          </div>
          <Users className="size-5 text-cyan-600" />
        </Card>
      </div>

      {view === 'month' ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <JalaliCalendar
            selected={anchor}
            onSelect={(key) => {
              setAnchor(key);
              setMonth(keyToJalali(key));
            }}
            holidayDates={new Set(settings?.holidays.map((holiday) => holiday.date))}
            month={month}
            onMonthChange={setMonth}
          />
          <Card className="p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ink">{formatJalaliKey(anchor, { weekday: true })}</h2>
              <Badge tone="brand">{toPersianDigits(dayList.length)} نوبت</Badge>
            </div>
            <div className="mt-3">
              {dayList.length ? (
                <AppointmentMiniList appointments={dayList} staffById={staffById} onSelect={setEditing} />
              ) : (
                <EmptyState
                  title="این روز نوبتی ندارد"
                  description="روز دیگری را از تقویم انتخاب کنید."
                />
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button size="sm" variant="outline" onClick={() => setView('day')}>
                نمای روز
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setView('week')}>
                نمای هفته
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {view === 'day' ? (
        <div className="mt-4">
          <div className="grid grid-cols-7 gap-1 rounded-2xl border border-line bg-surface p-2">
            {weekDays.map((key) => {
              const count = (appointmentsFor.get(key) ?? []).filter((item) => item.status !== 'cancelled').length;
              const selected = key === anchor;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAnchor(key)}
                  className={cn(
                    'rounded-xl px-1 py-2 text-center transition-colors',
                    selected ? 'bg-brand-600 text-white' : 'text-ink hover:bg-brand-50',
                  )}
                >
                  <span className={cn('block text-[9px]', selected ? 'text-brand-100' : 'text-muted')}>
                    {WEEKDAY_NAMES[weekdayOfKey(key)]}
                  </span>
                  <span className="mt-0.5 block text-sm font-bold">
                    {toPersianDigits(keyToJalali(key).jd)}
                  </span>
                  <span className={cn('mt-0.5 block text-[9px]', selected ? 'text-brand-100' : 'text-muted')}>
                    {toPersianDigits(count)} نوبت
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <Card className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-ink">{formatJalaliKey(anchor, { weekday: true })}</h2>
                <Badge tone="brand">{toPersianDigits(dayList.length)} نوبت</Badge>
              </div>
              <div className="mt-3">
                {dayList.length ? (
                  <div className="space-y-2">
                    {dayList.map((appointment) => {
                      const staff = staffById.get(appointment.staffId);
                      return (
                        <button
                          key={appointment.id}
                          type="button"
                          onClick={() => setEditing(appointment)}
                          className="flex w-full flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3 text-right text-xs transition-colors hover:border-brand-200 hover:bg-brand-50/20"
                        >
                          <div className="flex w-16 shrink-0 flex-col items-center rounded-lg bg-stone-50 py-1.5">
                            <span className="font-bold text-ink">
                              {formatTime(timeFromInstant(appointment.startAt))}
                            </span>
                            <span className="text-[9px] text-muted">
                              {formatTime(timeFromInstant(appointment.endAt))}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">{appointment.serviceNameSnapshot}</p>
                            <p className="mt-0.5 truncate text-[10px] text-muted">
                              {staff?.fullName ?? '—'} • {appointment.code}
                            </p>
                          </div>
                          <StatusBadge status={appointment.status} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState title="این روز نوبتی ندارد" description="از تقویم ماه، روز دیگری را انتخاب کنید." />
                )}
              </div>
            </Card>

            <Card className="p-4">
              <h2 className="text-sm font-bold text-ink">خلاصه روز</h2>
              <div className="mt-3 space-y-2">
                {(['pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as const).map((status) => {
                  const count = dayList.filter((item) => item.status === status).length;
                  return (
                    <div key={status} className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-2.5 py-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-muted">
                        <span className={cn('size-1.5 rounded-full', STATUS_META[status].dot)} />
                        {STATUS_META[status].label}
                      </span>
                      <span className="font-semibold text-ink">{toPersianDigits(count)}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-[10px] leading-5 text-brand-900">
                نوبت‌های لغوشده در شمارش ظرفیت روز تأثیری ندارند، اما در تاریخچه نمایش داده می‌شوند.
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {view === 'week' ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((key) => {
            const list = (appointmentsFor.get(key) ?? []).filter((item) => item.status !== 'cancelled');
            const isToday = key === todayKey();
            return (
              <Card key={key} className={cn('p-2.5', isToday && 'border-brand-300 ring-1 ring-brand-100')}>
                <button
                  type="button"
                  onClick={() => {
                    setAnchor(key);
                    setView('day');
                  }}
                  className="flex w-full items-center justify-between gap-1 border-b border-line pb-2 text-right"
                >
                  <span>
                    <span className="block text-[10px] text-muted">{WEEKDAY_NAMES[weekdayOfKey(key)]}</span>
                    <span className="mt-0.5 block text-sm font-bold text-ink">
                      {toPersianDigits(keyToJalali(key).jd)}
                    </span>
                  </span>
                  <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[9px] text-muted">
                    {toPersianDigits(list.length)}
                  </span>
                </button>
                <div className="mt-2 space-y-1.5">
                  {list.slice(0, 5).map((appointment) => {
                    const staff = staffById.get(appointment.staffId);
                    return (
                      <button
                        key={appointment.id}
                        type="button"
                        onClick={() => setEditing(appointment)}
                        className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-right text-[10px] transition-colors hover:border-brand-200 hover:bg-brand-50/30"
                      >
                        <span className="flex items-center gap-1 font-semibold text-ink">
                          <span className={cn('size-1.5 rounded-full', STATUS_META[appointment.status].dot)} />
                          {formatTime(timeFromInstant(appointment.startAt))}
                        </span>
                        <span className="mt-0.5 block truncate text-muted">{appointment.serviceNameSnapshot}</span>
                        <span className="mt-0.5 block truncate text-[9px] text-muted">{staff?.fullName}</span>
                      </button>
                    );
                  })}
                  {list.length > 5 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAnchor(key);
                        setView('day');
                      }}
                      className="w-full rounded-lg bg-stone-50 py-1 text-[9px] text-brand-700"
                    >
                      + {toPersianDigits(list.length - 5)} نوبت دیگر
                    </button>
                  ) : null}
                  {!list.length ? (
                    <p className="py-3 text-center text-[9px] text-muted">نوبتی نیست</p>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-[10px] text-muted">
        <CalendarDays className="size-3.5 text-brand-600" />
        <span>هفته از شنبه شروع می‌شود. تعطیلات سالن در تقویم ماه با نقطه قرمز مشخص می‌شوند.</span>
        <Badge tone="info" className="ms-auto">
          {settings?.businessName}
        </Badge>
      </div>

      <AdminAppointmentModal
        appointment={editing}
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
