import { Link, useParams } from 'react-router';
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Copy,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useCurrentUser, useDb } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { formatToman } from '@/utils/money';
import { formatDuration, formatTime, timeFromInstant } from '@/utils/time';
import { formatJalaliInstant } from '@/utils/jalali';
import { Button, Card, EmptyState, StatusBadge } from '@/components/ui';
import { AddToCalendar } from '@/components/calendar-actions';

export default function BookingSuccessPage() {
  const { id } = useParams();
  const db = useDb();
  const user = useCurrentUser();
  const toast = useAppStore((state) => state.toast);
  const appointment = db?.appointments.find((item) => item.id === id);
  const service = db?.services.find((item) => item.id === appointment?.serviceId);
  const staff = db?.staff.find((item) => item.id === appointment?.staffId);

  if (!appointment) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-16">
        <EmptyState
          title="نوبت پیدا نشد"
          description="ممکن است این نوبت حذف شده باشد یا لینک اشتباه باشد."
          action={
            <Link to="/booking">
              <Button>رزرو نوبت جدید</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(appointment.code);
      toast('success', 'کد نوبت کپی شد.');
    } catch {
      toast('error', 'کپی کد ممکن نشد.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 lg:py-16">
      <Card className="overflow-hidden">
        <div className="bg-brand-700 px-6 py-8 text-center text-white">
          <span className="mx-auto inline-flex size-16 items-center justify-center rounded-full bg-white/15">
            <CheckCircle2 className="size-9" />
          </span>
          <h1 className="mt-4 text-2xl font-bold">نوبت شما ثبت شد</h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-7 text-brand-100">
            {appointment.status === 'pending'
              ? 'نوبت شما در انتظار تأیید مدیر سالن است. وضعیت را از داشبورد پیگیری کنید.'
              : 'نوبت شما تأیید شده است. لطفاً چند دقیقه قبل از زمان نوبت حضور داشته باشید.'}
          </p>
          <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm">
            <span className="text-[10px] text-brand-100">کد نوبت</span>
            <span className="font-bold tracking-wide">{appointment.code}</span>
            <button type="button" onClick={copyCode} aria-label="کپی کد نوبت" className="text-white/80 hover:text-white">
              <Copy className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Sparkles className="size-4 text-brand-600" />
              جزئیات نوبت
            </h2>
            <StatusBadge status={appointment.status} />
          </div>

          <div className="mt-4 grid gap-3 rounded-2xl bg-stone-50 p-4 text-xs sm:grid-cols-2">
            <Detail icon={Sparkles} label="خدمت">
              {appointment.serviceNameSnapshot}
            </Detail>
            <Detail icon={UserRound} label="متخصص">
              {staff?.fullName ?? '—'}
            </Detail>
            <Detail icon={CalendarDays} label="تاریخ">
              {formatJalaliInstant(appointment.startAt, { weekday: true })}
            </Detail>
            <Detail icon={Clock} label="زمان">
              {formatTime(timeFromInstant(appointment.startAt))} تا{' '}
              {formatTime(timeFromInstant(appointment.endAt))}
            </Detail>
            <Detail icon={Clock} label="مدت">
              {formatDuration(appointment.durationSnapshot)}
            </Detail>
            <Detail icon={CalendarCheck} label="مبلغ">
              {formatToman(appointment.priceSnapshot)}
            </Detail>
          </div>

          {service ? (
            <p className="mt-3 text-[11px] leading-6 text-muted">{service.description}</p>
          ) : null}

          {appointment.status === 'pending' || appointment.status === 'confirmed' ? (
            <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs font-medium text-ink">این نوبت را در تقویم خود ذخیره کنید</p>
              <p className="mt-1 text-[10px] leading-5 text-muted">
                فایل تقویم با Google Calendar، Outlook و Apple Calendar سازگار است.
              </p>
              <AddToCalendar appointment={appointment} className="mt-3" compact />
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            {user?.role === 'customer' ? (
              <Link to={`/account/appointments/${appointment.id}`} className="flex-1">
                <Button className="w-full">مشاهده در داشبورد</Button>
              </Link>
            ) : (
              <Link to="/login" className="flex-1">
                <Button className="w-full">ورود برای پیگیری</Button>
              </Link>
            )}
            <Link to="/booking" className="flex-1">
              <Button variant="outline" className="w-full">
                رزرو نوبت دیگر
              </Button>
            </Link>
          </div>

          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] leading-5 text-amber-900">
            این نسخه نمایشی است؛ پیامک یا ایمیلی ارسال نمی‌شود. برای پیگیری، کد نوبت یا داشبورد خود را
            نگه دارید.
          </div>
        </div>
      </Card>
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Sparkles;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted" />
      <div>
        <p className="text-[10px] text-muted">{label}</p>
        <p className="mt-0.5 font-medium text-ink">{children}</p>
      </div>
    </div>
  );
}
