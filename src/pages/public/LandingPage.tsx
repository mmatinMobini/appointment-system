import { useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useDb, useSettings } from '@/store/selectors';
import { ServiceIcon, Badge, Button, Card } from '@/components/ui';
import { HoursSummary } from '@/components/layout';
import { formatToman } from '@/utils/money';
import { formatDuration, formatTime } from '@/utils/time';
import { formatJalaliInstant } from '@/utils/jalali';
import { currentJalaliMonth } from '@/utils/jalali';
import { toPersianDigits } from '@/utils/normalize';
import { cn } from '@/utils/cn';
import { addDaysKey, instantFrom, todayKey, toISO } from '@/utils/time';

export default function LandingPage() {
  const db = useDb();
  const settings = useSettings();
  const [openFaq, setOpenFaq] = useState<string | null>(null);

  const services = (db?.services ?? []).filter((service) => service.isActive).slice(0, 6);
  const staff = (db?.staff ?? []).filter((member) => member.isActive);
  const completed = (db?.appointments ?? []).filter((appointment) => appointment.status === 'completed').length;
  const currentYear = currentJalaliMonth().jy;
  const years = settings?.establishedYear ? currentYear - settings.establishedYear : 8;
  const featured = services[0];
  const featuredStaff = featured
    ? staff.find((member) => member.serviceIds.includes(featured.id)) ?? staff[0]
    : staff[0];
  const tomorrow = addDaysKey(todayKey(), 1);
  const previewStart = featured
    ? toISO(instantFrom(tomorrow, '10:30'))
    : new Date().toISOString();

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-24 top-10 size-72 rounded-full bg-brand-100/60 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-0 size-64 rounded-full bg-amber-100/50 blur-3xl" />
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:pb-24 lg:pt-20">
          <div>
            <Badge tone="brand" className="mb-5 px-3 py-1">
              <Sparkles className="size-3" />
              رزرو آنلاین، بدون تماس تلفنی
            </Badge>
            <h1 className="text-4xl font-extrabold leading-[1.35] tracking-tight text-ink sm:text-5xl sm:leading-[1.3]">
              زیبایی،
              <br />
              <span className="text-brand-700">در زمان شما.</span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-8 text-muted sm:text-base">
              {settings?.description ??
                'خدمت مورد نظرتان را انتخاب کنید، متخصص و ساعت آزاد را ببینید و در چند ثانیه نوبت بگیرید.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/booking">
                <Button size="lg">
                  <CalendarCheck className="size-5" />
                  رزرو نوبت
                </Button>
              </Link>
              <Link to="/services">
                <Button size="lg" variant="outline">
                  مشاهده خدمات
                  <ArrowLeft className="size-4" />
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-emerald-600" />
                تأیید فوری نوبت
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4 text-brand-600" />
                لغو تا ۱۲ ساعت قبل
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-brand-600" />
                داده‌ها روی دستگاه شما
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-lg">
            <div className="absolute -right-4 -top-4 hidden size-24 rounded-3xl border border-brand-200/70 bg-brand-50/60 sm:block" />
            <div className="absolute -bottom-6 -left-6 hidden size-32 rounded-full border border-amber-200/70 bg-amber-50/70 sm:block" />
            <Card className="relative overflow-hidden p-5 shadow-xl shadow-brand-900/5 sm:p-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                    <Sparkles className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-ink">{settings?.businessName ?? 'سالن زیبایی نیلا'}</p>
                    <p className="text-[10px] text-muted">رزرو نوبت آنلاین</p>
                  </div>
                </div>
                <Badge tone="success">تأیید فوری</Badge>
              </div>
              <div className="mt-4 rounded-2xl bg-stone-50 p-4">
                <div className="flex items-center gap-3">
                  {featured ? (
                    <ServiceIcon icon={featured.icon} color={featured.color} className="size-12" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">
                      {featured?.title ?? 'کوتاهی و براشینگ مو'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {featured ? formatDuration(featured.durationMinutes) : '۴۵ دقیقه'} •{' '}
                      {featured ? formatToman(featured.price) : '۴۸۰٬۰۰۰ تومان'}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-surface p-2.5">
                    <p className="text-[9px] text-muted">تاریخ</p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {formatJalaliInstant(previewStart, { weekday: true, year: false })}
                    </p>
                  </div>
                  <div className="rounded-xl bg-surface p-2.5">
                    <p className="text-[9px] text-muted">ساعت</p>
                    <p className="mt-0.5 font-semibold text-ink">{formatTime('10:30')}</p>
                  </div>
                  <div className="col-span-2 rounded-xl bg-surface p-2.5">
                    <p className="text-[9px] text-muted">متخصص</p>
                    <p className="mt-0.5 font-semibold text-ink">{featuredStaff?.fullName ?? 'نرگس احمدی'}</p>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div className="flex -space-x-2 space-x-reverse">
                  {staff.slice(0, 4).map((member) => (
                    <span
                      key={member.id}
                      className="inline-flex size-8 items-center justify-center rounded-full border-2 border-surface bg-brand-100 text-[10px] font-semibold text-brand-800"
                      title={member.fullName}
                    >
                      {member.fullName.slice(0, 1)}
                    </span>
                  ))}
                </div>
                <p className="text-[10px] text-muted">
                  {toPersianDigits(staff.length)} متخصص فعال — آماده پذیرش شما
                </p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-2 divide-x divide-line divide-x-reverse px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            { value: `${toPersianDigits(years)}+`, label: 'سال تجربه' },
            { value: toPersianDigits(completed), label: 'نوبت انجام‌شده' },
            { value: toPersianDigits(staff.length), label: 'متخصص حرفه‌ای' },
            { value: toPersianDigits(services.length), label: 'خدمت فعال' },
          ].map((item) => (
            <div key={item.label} className="px-4 py-5 text-center sm:py-6">
              <p className="text-xl font-extrabold text-brand-700 sm:text-2xl">{item.value}</p>
              <p className="mt-1 text-[10px] text-muted sm:text-xs">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="services" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-brand-700">خدمات ما</p>
            <h2 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">برای هر نیاز، یک انتخاب</h2>
            <p className="mt-2 max-w-xl text-xs leading-6 text-muted sm:text-sm">
              از کوتاهی و رنگ مو تا مراقبت پوست و ناخن؛ قیمت و مدت هر خدمت شفاف است.
            </p>
          </div>
          <Link to="/services" className="text-xs font-medium text-brand-700 hover:text-brand-800">
            همه خدمات ←
          </Link>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            const category = db?.categories.find((item) => item.id === service.categoryId);
            return (
              <Card key={service.id} className="group p-4 transition-colors hover:border-brand-200">
                <div className="flex items-start gap-3">
                  <ServiceIcon icon={service.icon} color={service.color} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-ink">{service.title}</h3>
                      <Badge>{category?.title ?? 'خدمت'}</Badge>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[11px] leading-6 text-muted">
                      {service.description}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-brand-700">{formatToman(service.price)}</span>
                      <span className="text-[10px] text-muted">{formatDuration(service.durationMinutes)}</span>
                    </div>
                  </div>
                </div>
                <Link
                  to={`/booking?service=${service.id}`}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-xl border border-line py-2 text-[11px] font-medium text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-50"
                >
                  رزرو این خدمت
                  <ArrowLeft className="size-3" />
                </Link>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="specialists" className="bg-surface py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-brand-700">تیم نیلا</p>
              <h2 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">با متخصصان ما آشنا شوید</h2>
            </div>
            <Link to="/specialists" className="text-xs font-medium text-brand-700 hover:text-brand-800">
              همه متخصصان ←
            </Link>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {staff.slice(0, 4).map((member) => (
              <Card key={member.id} className="p-4 text-center">
                <span className="mx-auto inline-flex size-16 items-center justify-center rounded-full bg-brand-100 text-xl font-bold text-brand-800">
                  {member.fullName.split(' ').slice(0, 2).map((part) => part[0]).join('')}
                </span>
                <h3 className="mt-3 text-sm font-bold text-ink">{member.fullName}</h3>
                <p className="mt-0.5 text-[10px] text-brand-700">{member.title}</p>
                <p className="mt-2 line-clamp-3 text-[11px] leading-6 text-muted">{member.bio}</p>
                <Link
                  to={`/booking?staff=${member.id}`}
                  className="mt-3 inline-block text-[11px] font-medium text-brand-700 hover:text-brand-800"
                >
                  رزرو با {member.fullName.split(' ')[0]} ←
                </Link>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-medium text-brand-700">در چهار قدم</p>
          <h2 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">رزرو نوبت چطور کار می‌کند؟</h2>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: 'خدمت را انتخاب کنید', text: 'از میان خدمات فعال، مورد دلخواهتان را ببینید.', icon: Sparkles },
            { title: 'متخصص را انتخاب کنید', text: 'متخصص مشخص یا هر متخصص آزاد را انتخاب کنید.', icon: Users },
            { title: 'زمان آزاد را ببینید', text: 'تقویم شمسی و ساعت‌های واقعاً آزاد را بررسی کنید.', icon: CalendarCheck },
            { title: 'نوبت را تأیید کنید', text: 'اطلاعات را وارد کنید و کد نوبت را دریافت کنید.', icon: CheckCircle2 },
          ].map((step, index) => (
            <Card key={step.title} className="relative p-5">
              <span className="absolute left-4 top-4 text-3xl font-black text-stone-100">
                {toPersianDigits(index + 1)}
              </span>
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <step.icon className="size-5" />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-ink">{step.title}</h3>
              <p className="mt-1.5 text-[11px] leading-6 text-muted">{step.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-surface py-16">
        <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Card className="p-6">
            <h2 className="text-lg font-bold text-ink">ساعات کاری سالن</h2>
            <p className="mt-1 text-xs text-muted">زمان‌ها به وقت تهران است.</p>
            <div className="mt-4">
              <HoursSummary />
            </div>
          </Card>
          <Card className="flex flex-col justify-between p-6">
            <div>
              <h2 className="text-lg font-bold text-ink">ما را پیدا کنید</h2>
              <p className="mt-1 text-xs leading-6 text-muted">
                برای تغییر یا لغو نوبت، از داشبورد خود استفاده کنید یا با ما تماس بگیرید.
              </p>
              <div className="mt-5 space-y-3 text-xs text-ink">
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" />
                  {settings?.address ?? 'تهران، سعادت‌آباد'}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="size-4 shrink-0 text-brand-600" />
                  <span dir="ltr">{settings?.phone ?? '021-12345678'}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="size-4 shrink-0 text-brand-600" />
                  پاسخگویی: شنبه تا پنجشنبه، ۹ تا ۱۹
                </p>
              </div>
            </div>
            <Link to="/booking" className="mt-6">
              <Button className="w-full">
                <CalendarCheck className="size-4" />
                رزرو نوبت آنلاین
              </Button>
            </Link>
          </Card>
        </div>
      </section>

      <section id="faq" className="mx-auto w-full max-w-4xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-medium text-brand-700">پاسخ‌های سریع</p>
          <h2 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">سوالات متداول</h2>
        </div>
        <div className="mt-8 space-y-2">
          {(settings?.faq ?? []).map((item) => {
            const open = openFaq === item.id;
            return (
              <div key={item.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : item.id)}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-right"
                >
                  <span className="text-xs font-semibold text-ink sm:text-sm">{item.question}</span>
                  <ChevronDown
                    className={cn('size-4 shrink-0 text-muted transition-transform', open && 'rotate-180')}
                  />
                </button>
                {open ? (
                  <p className="border-t border-line bg-stone-50/60 px-4 py-3 text-[11px] leading-7 text-muted sm:text-xs">
                    {item.answer}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-brand-700 px-6 py-10 text-center text-white sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -left-10 -top-10 size-40 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-16 -right-10 size-56 rounded-full border border-white/10" />
          <h2 className="relative text-2xl font-bold sm:text-3xl">آماده‌اید نوبت بعدی‌تان را بگیرید؟</h2>
          <p className="relative mx-auto mt-2 max-w-lg text-xs leading-7 text-brand-100 sm:text-sm">
            همین حالا خدمت و زمان دلخواهتان را انتخاب کنید؛ تأیید نوبت فقط چند ثانیه زمان می‌برد.
          </p>
          <Link to="/booking" className="relative mt-6 inline-block">
            <Button size="lg" className="bg-white text-brand-800 hover:bg-brand-50">
              <CalendarCheck className="size-5" />
              شروع رزرو
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
