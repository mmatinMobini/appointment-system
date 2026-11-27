import { Link } from 'react-router';
import {
  CalendarDays,
  Clock,
  Layers,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { useCurrentStaff, useDb } from '@/store/selectors';
import { WEEKDAY_NAMES } from '@/constants';
import { formatToman } from '@/utils/money';
import { formatDuration } from '@/utils/time';
import { formatJalaliKey } from '@/utils/jalali';
import { toPersianDigits } from '@/utils/normalize';
import { ScheduleSummary } from '@/components/admin';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ServiceIcon,
  StatCard,
} from '@/components/ui';

export default function StaffServices() {
  const db = useDb();
  const staff = useCurrentStaff();

  if (!staff) {
    return (
      <EmptyState
        title="پروفایل متخصص پیدا نشد"
        description="حساب شما به پروفایل متخصص متصل نیست."
      />
    );
  }

  const services = (db?.services ?? []).filter((service) => staff.serviceIds.includes(service.id));
  const categories = db?.categories ?? [];
  const workingDays = ([0, 1, 2, 3, 4, 5, 6] as const).filter(
    (day) => (staff.workingHours[day] ?? []).length > 0,
  );
  const averageDuration = services.length
    ? Math.round(services.reduce((sum, service) => sum + service.durationMinutes, 0) / services.length)
    : 0;
  const maxPrice = services.length ? Math.max(...services.map((service) => service.price)) : 0;

  return (
    <div>
      <PageHeader
        eyebrow="خدمات من"
        title="خدمات قابل ارائه"
        description="خدماتی که مدیر به شما اختصاص داده است و برنامه کاری هفتگی شما."
        actions={
          <Link to="/staff/appointments">
            <Button variant="outline">
              <CalendarDays className="size-4" />
              نوبت‌های من
            </Button>
          </Link>
        }
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="خدمات من"
          value={toPersianDigits(services.length)}
          hint={`${toPersianDigits(categories.length)} دسته در سالن`}
          icon={Scissors}
          tone="brand"
        />
        <StatCard
          label="میانگین مدت خدمات"
          value={formatDuration(averageDuration)}
          hint="بر اساس خدمات اختصاص‌یافته"
          icon={Clock}
          tone="cyan"
        />
        <StatCard
          label="گران‌ترین خدمت"
          value={maxPrice ? formatToman(maxPrice) : '—'}
          hint="قیمت پایه بدون تخفیف"
          icon={Sparkles}
          tone="emerald"
        />
        <StatCard
          label="روزهای کاری"
          value={toPersianDigits(workingDays.length)}
          hint={workingDays.length ? 'روز در هفته' : 'برنامه‌ای ثبت نشده'}
          icon={CalendarDays}
          tone={workingDays.length ? 'amber' : 'rose'}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div>
          <h2 className="mb-3 text-sm font-bold text-ink">خدمات اختصاص‌یافته</h2>
          {services.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((service) => {
                const category = categories.find((item) => item.id === service.categoryId);
                return (
                  <Card key={service.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <ServiceIcon icon={service.icon} color={service.color} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink">{service.title}</h3>
                          <Badge tone={service.isActive ? 'success' : 'neutral'}>
                            {service.isActive ? 'فعال' : 'غیرفعال'}
                          </Badge>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="size-3" />
                            {category?.title ?? '—'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" />
                            {formatDuration(service.durationMinutes)}
                          </span>
                        </p>
                        <p className="mt-2 line-clamp-3 text-[10px] leading-5 text-muted">
                          {service.description}
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                          <span className="text-xs font-bold text-brand-700">
                            {formatToman(service.price)}
                          </span>
                          <Link to="/staff/appointments">
                            <Button size="sm" variant="outline">
                              نوبت‌ها
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Scissors}
              title="خدمتی به شما اختصاص داده نشده"
              description="برای دریافت خدمت، با مدیر سالن هماهنگ کنید."
            />
          )}
        </div>

        <div className="space-y-3">
          <Card className="p-4 sm:p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Clock className="size-4 text-brand-600" />
              برنامه هفتگی من
            </h2>
            <p className="mt-0.5 text-[10px] text-muted">
              زمان‌های آزاد شما بر اساس این برنامه محاسبه می‌شود.
            </p>
            <div className="mt-3">
              <ScheduleSummary schedule={staff.workingHours} />
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-xs font-bold text-ink">استراحت‌های هفتگی</h2>
            <div className="mt-2 space-y-1.5 text-[10px]">
              {staff.breaks.length ? (
                staff.breaks.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900">
                    <span>
                      {WEEKDAY_NAMES[item.weekday]} — {item.label ?? 'استراحت'}
                    </span>
                    <span className="font-medium">
                      {toPersianDigits(item.start)} تا {toPersianDigits(item.end)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-muted">استراحتی ثبت نشده است.</p>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-xs font-bold text-ink">روزهای تعطیل</h2>
            {staff.daysOff.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {staff.daysOff.map((key) => (
                  <Badge key={key} tone="danger">
                    {formatJalaliKey(key, { year: false })}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[10px] text-muted">روز تعطیل خاصی ثبت نشده است.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
