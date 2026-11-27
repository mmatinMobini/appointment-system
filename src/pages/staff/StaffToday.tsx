import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  ListChecks,
  Phone,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useCurrentStaff, useDb, useSettings } from '@/store/selectors';
import { WEEKDAY_NAMES } from '@/constants';
import {
  formatJalaliKey,
  relativeDateLabel,
} from '@/utils/jalali';
import {
  dateKeyFromInstant,
  formatDuration,
  formatTime,
  timeFromInstant,
  todayKey,
  weekdayOfKey,
} from '@/utils/time';
import { toPersianDigits } from '@/utils/normalize';
import {
  AppointmentDetails,
  AppointmentStatusActions,
} from '@/components/appointment';
import { getAppointmentCustomer } from '@/utils/appointments';
import { ScheduleSummary } from '@/components/admin';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
} from '@/components/ui';

export default function StaffToday() {
  const db = useDb();
  const staff = useCurrentStaff();
  const settings = useSettings();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const today = todayKey();
  const appointments = useMemo(
    () =>
      (db?.appointments ?? [])
        .filter(
          (appointment) =>
            appointment.staffId === staff?.id &&
            dateKeyFromInstant(appointment.startAt) === today,
        )
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [db, staff?.id, today],
  );

  const selected = selectedId
    ? db?.appointments.find((appointment) => appointment.id === selectedId) ?? null
    : null;

  if (!staff) {
    return (
      <EmptyState
        title="پروفایل متخصص پیدا نشد"
        description="حساب شما به پروفایل متخصص متصل نیست. با حساب متخصص وارد شوید."
      />
    );
  }

  const active = appointments.filter((appointment) => appointment.status !== 'cancelled');
  const pending = appointments.filter((appointment) => appointment.status === 'pending');
  const completed = appointments.filter((appointment) => appointment.status === 'completed');
  const next = active
    .filter(
      (appointment) =>
        (appointment.status === 'pending' || appointment.status === 'confirmed') &&
        new Date(appointment.startAt).getTime() >= Date.now(),
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0];

  const weekday = weekdayOfKey(today);
  const todayRanges = staff.workingHours[weekday] ?? [];
  const todayBreaks = staff.breaks.filter((item) => item.weekday === weekday);

  return (
    <div>
      <PageHeader
        eyebrow={formatJalaliKey(today, { weekday: true })}
        title={`برنامه امروز ${staff.fullName.split(' ')[0]}`}
        description={`${relativeDateLabel(today)} — نوبت‌های امروز شما و امکان تغییر وضعیت آن‌ها.`}
        actions={
          <Link to="/staff/appointments">
            <Button variant="outline">
              <ListChecks className="size-4" />
              همه نوبت‌های من
            </Button>
          </Link>
        }
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="نوبت‌های امروز"
          value={toPersianDigits(active.length)}
          hint={`${toPersianDigits(pending.length)} در انتظار تأیید`}
          icon={CalendarCheck}
          tone="brand"
        />
        <StatCard
          label="نوبت بعدی"
          value={next ? formatTime(timeFromInstant(next.startAt)) : '—'}
          hint={next ? next.serviceNameSnapshot : 'نوبت پیش‌رویی ندارید'}
          icon={Clock}
          tone="cyan"
        />
        <StatCard
          label="انجام‌شده امروز"
          value={toPersianDigits(completed.length)}
          hint={`از ${toPersianDigits(active.length)} نوبت فعال`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="ساعت کاری امروز"
          value={todayRanges.length ? `${formatTime(todayRanges[0].start)} — ${formatTime(todayRanges[todayRanges.length - 1].end)}` : 'تعطیل'}
          hint={todayBreaks.length ? `${toPersianDigits(todayBreaks.length)} استراحت` : 'بدون استراحت'}
          icon={CalendarDays}
          tone={todayRanges.length ? 'brand' : 'rose'}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">نوبت‌های امروز</h2>
            <Badge tone="brand">{toPersianDigits(appointments.length)} نوبت</Badge>
          </div>

          <div className="mt-3 space-y-2">
            {appointments.length ? (
              appointments.map((appointment) => {
                const customer = getAppointmentCustomer(db, appointment);
                return (
                  <div
                    key={appointment.id}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3 text-xs"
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
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-ink">{appointment.serviceNameSnapshot}</p>
                        <StatusBadge status={appointment.status} />
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <UserRound className="size-3" />
                          {customer?.fullName ?? 'مشتری'}
                        </span>
                        <span className="inline-flex items-center gap-1" dir="ltr">
                          <Phone className="size-3" />
                          {customer?.mobile ?? '—'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" />
                          {formatDuration(appointment.durationSnapshot)}
                        </span>
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setSelectedId(appointment.id)}>
                      جزئیات و مدیریت
                    </Button>
                  </div>
                );
              })
            ) : (
              <EmptyState
                icon={CalendarCheck}
                title="امروز نوبتی ندارید"
                description="می‌توانید برنامه هفته را ببینید یا از مدیر برای نوبت جدید درخواست کنید."
                action={
                  <Link to="/staff/appointments">
                    <Button size="sm" variant="outline">
                      مشاهده همه نوبت‌ها
                    </Button>
                  </Link>
                }
              />
            )}
          </div>
        </Card>

        <div className="space-y-3">
          <Card className="p-4 sm:p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Clock className="size-4 text-brand-600" />
              برنامه کاری امروز
            </h2>
            <p className="mt-0.5 text-[10px] text-muted">{WEEKDAY_NAMES[weekday]}</p>
            <div className="mt-3 space-y-2 text-[11px]">
              {todayRanges.length ? (
                todayRanges.map((range, index) => (
                  <div key={index} className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-2.5 py-2">
                    <span className="text-muted">ساعت کاری</span>
                    <span className="font-medium text-ink">
                      {formatTime(range.start)} تا {formatTime(range.end)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="rounded-lg bg-rose-50 px-2.5 py-2 text-rose-700">امروز روز تعطیل شماست.</p>
              )}
              {todayBreaks.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-2 text-amber-900">
                  <span>{item.label ?? 'استراحت'}</span>
                  <span className="font-medium">
                    {formatTime(item.start)} تا {formatTime(item.end)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-2 text-[10px] font-medium text-muted">برنامه کل هفته</p>
              <ScheduleSummary schedule={staff.workingHours} />
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Sparkles className="size-3.5 text-brand-600" />
              نکته‌های امروز
            </h2>
            <ul className="mt-2 space-y-1.5 text-[10px] leading-5 text-muted">
              <li>• نوبت‌های در انتظار را در اولین فرصت تأیید کنید.</li>
              <li>• پس از پایان خدمت، وضعیت نوبت را «انجام شده» ثبت کنید.</li>
              <li>• برای لغو، دلیل را در یادداشت نوبت بنویسید.</li>
              <li>• {settings?.businessName} — همه زمان‌ها به وقت تهران است.</li>
            </ul>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title="جزئیات و مدیریت نوبت"
        description={selected ? selected.code : ''}
        size="lg"
      >
        {selected ? (
          <AppointmentDetails
            appointment={selected}
            customer={getAppointmentCustomer(db, selected)}
            staff={staff}
            service={db?.services.find((service) => service.id === selected.serviceId)}
            actions={<AppointmentStatusActions appointment={selected} compact />}
          />
        ) : null}
      </Modal>
    </div>
  );
}
