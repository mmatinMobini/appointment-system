import { useMemo } from 'react';
import { Link } from 'react-router';
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Plus,
  Sparkles,
  UserRound,
} from 'lucide-react';
import type { Appointment } from '@/types';
import { useCurrentCustomer, useCurrentUser, useDb, useSettings } from '@/store/selectors';
import { AppointmentCard } from '@/components/appointment';
import { Avatar, Button, Card, EmptyState, PageHeader, StatCard } from '@/components/ui';
import { formatToman } from '@/utils/money';
import { formatJalaliInstant, relativeDateLabel } from '@/utils/jalali';
import { dateKeyFromInstant, formatTime, timeFromInstant } from '@/utils/time';

export default function AccountOverview() {
  const db = useDb();
  const customer = useCurrentCustomer();
  const user = useCurrentUser();
  const settings = useSettings();

  const appointments = useMemo(
    () => (db?.appointments ?? []).filter((item) => item.customerId === customer?.id),
    [db, customer?.id],
  );
  const now = Date.now();
  const upcoming = appointments
    .filter(
      (appointment) =>
        (appointment.status === 'pending' || appointment.status === 'confirmed') &&
        new Date(appointment.startAt).getTime() >= now,
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  const completed = appointments.filter((appointment) => appointment.status === 'completed');
  const spent = completed.reduce((sum, appointment) => sum + appointment.priceSnapshot, 0);
  const next = upcoming[0];

  if (!customer) {
    return (
      <EmptyState
        title="حساب مشتری پیدا نشد"
        description="با شماره موبایل خود وارد شوید تا نوبت‌ها را ببینید."
        action={
          <Link to="/login">
            <Button>ورود</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="داشبورد مشتری"
        title={`سلام ${customer.fullName.split(' ')[0]} 👋`}
        description="نوبت‌های پیش‌رو، تاریخچه و اطلاعات حساب خود را از اینجا مدیریت کنید."
        actions={
          <Link to="/booking">
            <Button>
              <Plus className="size-4" />
              رزرو نوبت جدید
            </Button>
          </Link>
        }
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <StatCard
          label="نوبت‌های پیش‌رو"
          value={upcoming.length.toLocaleString('fa-IR')}
          icon={CalendarDays}
          tone="cyan"
        />
        <StatCard
          label="نوبت‌های انجام‌شده"
          value={completed.length.toLocaleString('fa-IR')}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="مجموع هزینه خدمات"
          value={formatToman(spent)}
          icon={Sparkles}
          tone="brand"
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">نوبت بعدی شما</h2>
            <Link to="/account/appointments" className="text-[11px] text-brand-700 hover:text-brand-800">
              همه نوبت‌ها ←
            </Link>
          </div>
          {next ? (
            <NextAppointmentCard appointment={next} />
          ) : (
            <EmptyState
              icon={CalendarCheck}
              title="نوبت پیش‌رویی ندارید"
              description="یک خدمت انتخاب کنید و در چند ثانیه نوبت بگیرید."
              action={
                <Link to="/booking">
                  <Button size="sm">رزرو نوبت</Button>
                </Link>
              }
            />
          )}

          <div className="mb-3 mt-6 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">آخرین نوبت‌ها</h2>
          </div>
          <div className="space-y-2">
            {appointments
              .filter((appointment) => appointment.id !== next?.id)
              .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime())
              .slice(0, 3)
              .map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  staff={db?.staff.find((member) => member.id === appointment.staffId)}
                />
              ))}
            {appointments.length <= 1 ? (
              <p className="rounded-xl border border-dashed border-line p-4 text-center text-[11px] text-muted">
                هنوز نوبت دیگری ثبت نکرده‌اید.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-3">
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <Avatar name={customer.fullName} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{customer.fullName}</p>
                <p className="mt-0.5 text-[10px] text-muted" dir="ltr">{customer.mobile}</p>
                <p className="mt-1 text-[10px] text-muted">{user?.username}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              <Link to="/account/profile">
                <Button variant="outline" size="sm" className="w-full">
                  <UserRound className="size-4" />
                  ویرایش پروفایل
                </Button>
              </Link>
              <Link to="/account/appointments">
                <Button variant="secondary" size="sm" className="w-full">
                  <CalendarDays className="size-4" />
                  مدیریت نوبت‌ها
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-bold text-ink">قوانین لغو و تغییر زمان</h3>
            <ul className="mt-2 space-y-1.5 text-[10px] leading-5 text-muted">
              <li>• لغو نوبت تا {settings?.cancellationPolicy.minHoursBefore.toLocaleString('fa-IR')} ساعت قبل امکان‌پذیر است.</li>
              <li>• نوبت‌های انجام‌شده یا لغوشده قابل تغییر نیستند.</li>
              <li>• در صورت بروز مشکل، با سالن تماس بگیرید.</li>
            </ul>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-bold text-ink">ساعات کاری</h3>
            <p className="mt-2 text-[10px] leading-5 text-muted">
              {settings?.businessName} — برای مشاهده جزئیات به صفحه اصلی مراجعه کنید.
            </p>
            <Link to="/#contact" className="mt-2 inline-block text-[10px] text-brand-700">
              اطلاعات تماس ←
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

function NextAppointmentCard({ appointment }: { appointment: Appointment }) {
  const db = useDb();
  const staff = db?.staff.find((member) => member.id === appointment.staffId);
  const dateKey = dateKeyFromInstant(appointment.startAt);
  return (
    <Card className="overflow-hidden">
      <div className="bg-brand-700 p-4 text-white sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-brand-100">نوبت پیش‌رو</p>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">{appointment.code}</span>
        </div>
        <p className="mt-2 text-lg font-bold">{appointment.serviceNameSnapshot}</p>
        <p className="mt-1 text-[11px] text-brand-100">
          {relativeDateLabel(dateKey)} — {formatJalaliInstant(appointment.startAt, { weekday: true })}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 text-xs sm:grid-cols-4">
        <div>
          <p className="text-[10px] text-muted">ساعت</p>
          <p className="mt-0.5 font-semibold text-ink">
            {formatTime(timeFromInstant(appointment.startAt))}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-muted">متخصص</p>
          <p className="mt-0.5 font-semibold text-ink">{staff?.fullName ?? '—'}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted">مبلغ</p>
          <p className="mt-0.5 font-semibold text-brand-700">{formatToman(appointment.priceSnapshot)}</p>
        </div>
        <div className="flex items-end">
          <Link to={`/account/appointments/${appointment.id}`} className="w-full">
            <Button size="sm" variant="outline" className="w-full">
              جزئیات
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}
