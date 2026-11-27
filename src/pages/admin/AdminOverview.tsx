import { useMemo } from 'react';
import { Link } from 'react-router';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarCheck,
  CalendarDays,
  Clock,
  DollarSign,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useDb, useSettings } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { getDashboardStats } from '@/domain/stats';
import { formatCompactNumber, formatToman } from '@/utils/money';
import { formatJalaliInstant } from '@/utils/jalali';
import { formatTime, timeFromInstant, todayKey } from '@/utils/time';
import { toPersianDigits } from '@/utils/normalize';
import { formatJalaliKey } from '@/utils/jalali';
import { AppointmentCard } from '@/components/appointment';
import { getAppointmentCustomer } from '@/utils/appointments';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
} from '@/components/ui';

const chartTooltipStyle = {
  fontFamily: 'inherit',
  fontSize: 11,
  direction: 'rtl' as const,
  borderRadius: 12,
  border: '1px solid #e7e5e4',
  boxShadow: '0 8px 24px rgba(31,27,24,0.08)',
};

export default function AdminOverview() {
  const db = useDb();
  const settings = useSettings();
  const refresh = useAppStore((state) => state.refresh);
  const stats = useMemo(() => (db ? getDashboardStats(db) : null), [db]);

  if (!db || !stats) {
    return <EmptyState title="داده‌ای برای نمایش وجود ندارد" description="صفحه را دوباره بارگذاری کنید." />;
  }

  const statusTotal = stats.statusDistribution.reduce((sum, item) => sum + item.value, 0);
  const maxStaff = Math.max(1, ...stats.staffToday.map((item) => item.count));

  return (
    <div>
      <PageHeader
        eyebrow={formatJalaliKey(todayKey(), { weekday: true })}
        title={`داشبورد ${settings?.businessName ?? 'سالن'}`}
        description="نمای کلی نوبت‌ها، درآمد و عملکرد تیم. همه اعداد از داده‌های محلی همین مرورگر محاسبه می‌شوند."
        actions={
          <>
            <Button variant="outline" onClick={() => void refresh()}>
              <RefreshCw className="size-4" />
              به‌روزرسانی
            </Button>
            <Link to="/booking">
              <Button>
                <Plus className="size-4" />
                نوبت جدید
              </Button>
            </Link>
          </>
        }
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="نوبت‌های امروز"
          value={toPersianDigits(stats.todayCount)}
          hint={`${toPersianDigits(stats.pendingCount)} نوبت در انتظار تأیید`}
          icon={CalendarCheck}
          tone="brand"
        />
        <StatCard
          label="درآمد این ماه"
          value={`${formatCompactNumber(stats.monthRevenue)} تومان`}
          hint="بر اساس نوبت‌های تأییدشده و انجام‌شده"
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="مشتریان"
          value={toPersianDigits(stats.totalCustomers)}
          hint={`${toPersianDigits(stats.totalAppointments)} نوبت ثبت‌شده`}
          icon={Users}
          tone="cyan"
        />
        <StatCard
          label="نرخ لغو (۳۰ روز)"
          value={`${toPersianDigits(stats.cancellationRate.toFixed(1))}٪`}
          hint={`${toPersianDigits(stats.cancelledCount)} لغو در ماه جاری`}
          icon={CalendarDays}
          tone="rose"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink">روند نوبت‌ها در ۱۴ روز گذشته</h2>
              <p className="mt-0.5 text-[10px] text-muted">نوبت‌های لغوشده در این نمودار محاسبه نشده‌اند.</p>
            </div>
            <Badge tone="brand">{toPersianDigits(stats.last14.reduce((sum, item) => sum + item.count, 0))} نوبت</Badge>
          </div>
          <div className="mt-4 h-60 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.last14} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="nobatArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f5c55" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="#0f5c55" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#efece9" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 9, fill: '#78716c' }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 9, fill: '#78716c' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => toPersianDigits(String(value))}
                />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={{ fontWeight: 700, color: '#1f1b18' }}
                  formatter={(value) => [toPersianDigits(String(value)), 'نوبت']}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#0f5c55"
                  strokeWidth={2.5}
                  fill="url(#nobatArea)"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="text-sm font-bold text-ink">توزیع وضعیت‌ها</h2>
          <p className="mt-0.5 text-[10px] text-muted">۳۰ روز گذشته</p>
          {statusTotal ? (
            <>
              <div className="mt-2 h-44 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.statusDistribution.filter((item) => item.value > 0)}
                      dataKey="value"
                      nameKey="label"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {stats.statusDistribution
                        .filter((item) => item.value > 0)
                        .map((item) => (
                          <Cell key={item.status} fill={item.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(value, name) => [toPersianDigits(String(value)), String(name)]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {stats.statusDistribution.map((item) => (
                  <div key={item.status} className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-2 py-1.5 text-[10px]">
                    <span className="inline-flex items-center gap-1 text-muted">
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.label}
                    </span>
                    <span className="font-semibold text-ink">{toPersianDigits(item.value)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyState title="داده‌ای برای نمودار نیست" description="در ۳۰ روز گذشته نوبتی ثبت نشده است." />
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink">درآمد شش ماه اخیر</h2>
              <p className="mt-0.5 text-[10px] text-muted">مجموع مبلغ نوبت‌های تأییدشده و انجام‌شده</p>
            </div>
            <DollarSign className="size-4 text-emerald-600" />
          </div>
          <div className="mt-4 h-56 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.revenueByMonth} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#efece9" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 8, fill: '#78716c' }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 9, fill: '#78716c' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => formatCompactNumber(Number(value))}
                />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={{ fontWeight: 700, color: '#1f1b18' }}
                  formatter={(value) => [formatToman(Number(value)), 'درآمد']}
                />
                <Bar dataKey="value" fill="#2a9a8f" radius={[6, 6, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="text-sm font-bold text-ink">خدمات پرطرفدار</h2>
          <p className="mt-0.5 text-[10px] text-muted">بر اساس تعداد نوبت‌های غیرلغوشده</p>
          <div className="mt-4 space-y-3">
            {stats.topServices.map((service, index) => {
              const max = stats.topServices[0]?.count || 1;
              return (
                <div key={service.name}>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-ink">
                      {toPersianDigits(index + 1)}. {service.name}
                    </span>
                    <span className="shrink-0 text-muted">{toPersianDigits(service.count)} نوبت</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${Math.max(6, (service.count / max) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-0.5 text-[9px] text-muted">{formatToman(service.revenue)}</p>
                </div>
              );
            })}
            {!stats.topServices.length ? (
              <p className="py-6 text-center text-[11px] text-muted">هنوز داده‌ای ثبت نشده است.</p>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">برنامه امروز</h2>
            <Link to="/admin/calendar" className="text-[11px] text-brand-700 hover:text-brand-800">
              مشاهده تقویم ←
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {stats.todayList.map((appointment) => {
              const customer = getAppointmentCustomer(db, appointment);
              const staff = db.staff.find((member) => member.id === appointment.staffId);
              return (
                <div
                  key={appointment.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3 text-xs"
                >
                  <div className="flex w-16 shrink-0 flex-col items-center rounded-lg bg-stone-50 py-1.5">
                    <span className="font-bold text-ink">{formatTime(timeFromInstant(appointment.startAt))}</span>
                    <span className="text-[9px] text-muted">
                      {formatTime(timeFromInstant(appointment.endAt))}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{appointment.serviceNameSnapshot}</p>
                    <p className="mt-0.5 truncate text-[10px] text-muted">
                      {customer?.fullName ?? 'مشتری'} • {staff?.fullName ?? 'متخصص'}
                    </p>
                  </div>
                  <StatusBadge status={appointment.status} />
                </div>
              );
            })}
            {!stats.todayList.length ? (
              <p className="rounded-xl border border-dashed border-line p-6 text-center text-[11px] text-muted">
                امروز نوبتی ثبت نشده است.
              </p>
            ) : null}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">بار کاری متخصصان امروز</h2>
            <Users className="size-4 text-brand-600" />
          </div>
          <div className="mt-4 space-y-3">
            {stats.staffToday.map((member) => (
              <div key={member.staffId}>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-medium text-ink">{member.name}</span>
                  <span className="text-muted">{toPersianDigits(member.count)} نوبت</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-brand-500"
                    style={{ width: `${Math.max(4, (member.count / maxStaff) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
            {!stats.staffToday.length ? (
              <p className="py-6 text-center text-[11px] text-muted">متخصص فعالی وجود ندارد.</p>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="mt-4">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink">آخرین نوبت‌های ثبت‌شده</h2>
              <p className="mt-0.5 text-[10px] text-muted">بر اساس زمان ثبت در سامانه</p>
            </div>
            <Link to="/admin/appointments" className="text-[11px] text-brand-700 hover:text-brand-800">
              همه نوبت‌ها ←
            </Link>
          </div>
          <div className="mt-3 grid gap-2 lg:grid-cols-2">
            {stats.recent.slice(0, 4).map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                customer={getAppointmentCustomer(db, appointment)}
                staff={db.staff.find((member) => member.id === appointment.staffId)}
                showCustomer
              />
            ))}
          </div>
          {!stats.recent.length ? (
            <p className="mt-3 rounded-xl border border-dashed border-line p-6 text-center text-[11px] text-muted">
              هنوز نوبتی ثبت نشده است.
            </p>
          ) : null}
        </Card>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-[10px] text-muted">
        <Sparkles className="size-3.5 text-brand-600" />
        <span>
          آخرین به‌روزرسانی داده‌ها: {formatJalaliInstant(new Date().toISOString(), { time: true })}
        </span>
        <span className="hidden sm:inline">•</span>
        <span>همه محاسبات به وقت تهران انجام می‌شود.</span>
        <span className="ms-auto inline-flex items-center gap-1">
          <Clock className="size-3" />
          {settings?.businessName}
        </span>
      </div>
    </div>
  );
}
