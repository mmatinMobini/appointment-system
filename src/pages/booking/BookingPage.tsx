import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import type { Slot } from '@/types';
import { useCurrentCustomer, useCurrentUser, useDb, useSettings } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { createBooking } from '@/services/bookingService';
import { loginCustomer } from '@/services/authService';
import { getAvailableDatesInMonth, getDaySlots } from '@/domain/booking';
import { isAppError, errorMessage } from '@/utils/errors';
import { isValidMobile, normalizeMobile } from '@/utils/normalize';
import { formatToman } from '@/utils/money';
import {
  currentJalaliMonth,
  formatJalaliKey,
  formatJalaliMonthTitle,
} from '@/utils/jalali';
import { formatDuration, formatTime, todayKey } from '@/utils/time';
import { cn } from '@/utils/cn';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  ServiceIcon,
  Stepper,
  Textarea,
} from '@/components/ui';
import { JalaliCalendar, SlotGrid } from '@/components/calendar';

const steps = ['خدمت', 'متخصص', 'تاریخ', 'ساعت', 'اطلاعات', 'تأیید'];

const contactSchema = z.object({
  fullName: z.string().trim().min(2, 'نام و نام خانوادگی را کامل وارد کنید.'),
  mobile: z.string().refine((value) => isValidMobile(value), 'شماره موبایل معتبر نیست.'),
  email: z.string().trim().email('ایمیل معتبر نیست.').optional().or(z.literal('')),
  note: z.string().max(500, 'یادداشت حداکثر ۵۰۰ کاراکتر باشد.').optional(),
});

type ContactForm = z.infer<typeof contactSchema>;

export default function BookingPage() {
  const db = useDb();
  const settings = useSettings();
  const currentUser = useCurrentUser();
  const currentCustomer = useCurrentCustomer();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const refresh = useAppStore((state) => state.refresh);
  const setSession = useAppStore((state) => state.setSession);
  const toast = useAppStore((state) => state.toast);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [step, setStep] = useState(1);
  const [serviceId, setServiceId] = useState('');
  const [staffChoice, setStaffChoice] = useState('any');
  const [dateKey, setDateKey] = useState('');
  const [time, setTime] = useState('');
  const [contact, setContact] = useState<ContactForm | null>(null);
  const [month, setMonth] = useState(currentJalaliMonth());
  const [submitting, setSubmitting] = useState(false);
  const initialized = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: { fullName: '', mobile: '', email: '', note: '' },
  });

  useEffect(() => {
    if (currentCustomer) {
      reset({
        fullName: currentCustomer.fullName,
        mobile: currentCustomer.mobile,
        email: currentCustomer.email ?? '',
        note: '',
      });
    }
  }, [currentCustomer, reset]);

  useEffect(() => {
    if (initialized.current || !db) return;
    initialized.current = true;
    const serviceParam = params.get('service');
    const staffParam = params.get('staff');
    if (serviceParam && db.services.some((service) => service.id === serviceParam && service.isActive)) {
      setServiceId(serviceParam);
      setStep(2);
    }
    if (staffParam && db.staff.some((member) => member.id === staffParam && member.isActive)) {
      setStaffChoice(staffParam);
    }
  }, [db, params]);

  const service = db?.services.find((item) => item.id === serviceId);
  const eligibleStaff = useMemo(
    () =>
      (db?.staff ?? []).filter(
        (member) => member.isActive && serviceId && member.serviceIds.includes(serviceId),
      ),
    [db, serviceId],
  );
  const selectedStaff =
    staffChoice === 'any' ? null : eligibleStaff.find((member) => member.id === staffChoice) ?? null;

  const availabilityContext = useMemo(() => {
    if (!db || !settings) return null;
    return { settings, staff: db.staff, appointments: db.appointments };
  }, [db, settings]);

  const availableDates = useMemo(() => {
    if (!service || !availabilityContext) return new Set<string>();
    const staffList =
      staffChoice === 'any'
        ? eligibleStaff
        : eligibleStaff.filter((member) => member.id === staffChoice);
    return getAvailableDatesInMonth(month.jy, month.jm, service, staffList, availabilityContext);
  }, [service, availabilityContext, eligibleStaff, staffChoice, month]);

  const slots = useMemo(() => {
    if (!service || !dateKey || !availabilityContext) return [];
    const staffList =
      staffChoice === 'any'
        ? eligibleStaff
        : eligibleStaff.filter((member) => member.id === staffChoice);
    return getDaySlots(dateKey, service, staffList, availabilityContext);
  }, [service, dateKey, availabilityContext, eligibleStaff, staffChoice]);

  const selectService = (id: string) => {
    setServiceId(id);
    setDateKey('');
    setTime('');
    if (staffChoice !== 'any') {
      const member = db?.staff.find((item) => item.id === staffChoice);
      if (!member?.serviceIds.includes(id)) setStaffChoice('any');
    }
  };

  const selectStaff = (id: string) => {
    setStaffChoice(id);
    setDateKey('');
    setTime('');
  };

  const canNext = (() => {
    if (step === 1) return Boolean(service);
    if (step === 2) return eligibleStaff.length > 0;
    if (step === 3) return Boolean(dateKey);
    if (step === 4) return Boolean(time);
    return true;
  })();

  const goNext = () => {
    if (step === 5) {
      void handleSubmit((values) => {
        setContact({
          ...values,
          mobile: normalizeMobile(values.mobile),
          email: values.email?.trim() || undefined,
          note: values.note?.trim() || undefined,
        });
        setStep(6);
      })();
      return;
    }
    if (!canNext) return;
    setStep((value) => Math.min(6, value + 1));
  };

  const submit = async () => {
    if (!service || !contact || submitting) return;
    setSubmitting(true);
    try {
      const { db: nextDb, appointment } = await createBooking({
        serviceId: service.id,
        staffId: staffChoice,
        dateKey,
        time,
        fullName: contact.fullName,
        mobile: contact.mobile,
        email: contact.email,
        note: contact.note,
        actorUserId: currentUser?.role === 'customer' ? currentUser.id : undefined,
        source: 'customer',
      });
      applyDatabase(nextDb);
      if (!currentUser) {
        try {
          const result = await loginCustomer(contact.mobile, contact.fullName);
          applyDatabase(result.db);
          setSession(result.session);
        } catch {
          // Booking succeeded; the success page still shows the details.
        }
      }
      toast('success', 'نوبت شما با موفقیت ثبت شد.');
      navigate(`/booking/success/${appointment.id}`);
    } catch (caught) {
      const message = errorMessage(caught);
      toast('error', message);
      if (isAppError(caught) && (caught.code === 'SLOT_TAKEN' || caught.code === 'STAFF_UNAVAILABLE')) {
        await refresh();
        setTime('');
        setStep(4);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!db || !settings) {
    return <EmptyState title="داده‌ای برای نمایش وجود ندارد" description="لطفاً صفحه را دوباره بارگذاری کنید." />;
  }

  const holidayDates = new Set(settings.holidays.map((holiday) => holiday.date));
  const selectedDateLabel = dateKey ? formatJalaliKey(dateKey, { weekday: true }) : 'انتخاب نشده';
  const summaryRows = [
    { label: 'خدمت', value: service?.title ?? 'انتخاب نشده', icon: Sparkles },
    {
      label: 'متخصص',
      value: selectedStaff?.fullName ?? (eligibleStaff.length ? 'هر متخصص آزاد' : 'انتخاب نشده'),
      icon: UserRound,
    },
    { label: 'تاریخ', value: selectedDateLabel, icon: CalendarDays },
    { label: 'ساعت', value: time ? formatTime(time) : 'انتخاب نشده', icon: Clock },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-brand-700">رزرو آنلاین</p>
            <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">نوبت خود را رزرو کنید</h1>
          </div>
          <Link to="/services" className="text-[11px] text-muted hover:text-brand-700">
            مشاهده همه خدمات ←
          </Link>
        </div>
        <div className="mt-5">
          <Stepper steps={steps} current={step} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-4 sm:p-6">
          {step === 1 ? (
            <div>
              <StepTitle
                title="چه خدمتی می‌خواهید؟"
                description="خدمت مورد نظر را انتخاب کنید. فقط خدمات فعال قابل رزرو هستند."
              />
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {db.services
                  .filter((item) => item.isActive)
                  .map((item) => {
                    const selected = item.id === serviceId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectService(item.id)}
                        className={cn(
                          'flex items-start gap-3 rounded-2xl border p-3 text-right transition-colors',
                          selected
                            ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-600/10'
                            : 'border-line bg-surface hover:border-brand-200',
                        )}
                      >
                        <ServiceIcon icon={item.icon} color={item.color} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-ink">{item.title}</span>
                            {selected ? <CheckCircle2 className="size-4 shrink-0 text-brand-600" /> : null}
                          </span>
                          <span className="mt-1 block text-[10px] text-muted">
                            {formatDuration(item.durationMinutes)} • {formatToman(item.price)}
                          </span>
                          <span className="mt-1 line-clamp-2 block text-[10px] leading-5 text-muted">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <StepTitle
                title="چه متخصصی را ترجیح می‌دهید؟"
                description={`برای «${service?.title ?? ''}» فقط متخصصان فعال و دارای این خدمت نمایش داده می‌شوند.`}
              />
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => selectStaff('any')}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border p-3 text-right transition-colors',
                    staffChoice === 'any'
                      ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-600/10'
                      : 'border-line bg-surface hover:border-brand-200',
                  )}
                >
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                    <Users className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">هر متخصص آزاد</span>
                      {staffChoice === 'any' ? <CheckCircle2 className="size-4 text-brand-600" /> : null}
                    </span>
                    <span className="mt-1 block text-[10px] leading-5 text-muted">
                      اولین متخصص آزاد برای این خدمت به شما اختصاص می‌یابد.
                    </span>
                  </span>
                </button>
                {eligibleStaff.map((member) => {
                  const selected = staffChoice === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => selectStaff(member.id)}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl border p-3 text-right transition-colors',
                        selected
                          ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-600/10'
                          : 'border-line bg-surface hover:border-brand-200',
                      )}
                    >
                      <Avatar name={member.fullName} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-ink">{member.fullName}</span>
                          {selected ? <CheckCircle2 className="size-4 text-brand-600" /> : null}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-brand-700">{member.title}</span>
                        <span className="mt-1 line-clamp-2 block text-[10px] leading-5 text-muted">
                          {member.bio}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {!eligibleStaff.length ? (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  برای این خدمت متخصص فعالی وجود ندارد. لطفاً خدمت دیگری انتخاب کنید.
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 3 ? (
            <div>
              <StepTitle
                title="چه روزی برایتان مناسب است؟"
                description="روزهای دارای نقطه سبز، حداقل یک زمان آزاد دارند. تعطیلات سالن با رنگ قرمز مشخص می‌شوند."
              />
              <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_240px]">
                <JalaliCalendar
                  selected={dateKey}
                  onSelect={(key) => {
                    setDateKey(key);
                    setTime('');
                  }}
                  availableDates={availableDates}
                  holidayDates={holidayDates}
                  minDate={todayKey()}
                  month={month}
                  onMonthChange={setMonth}
                />
                <div className="rounded-2xl bg-stone-50 p-4 text-xs leading-6 text-muted">
                  <p className="font-semibold text-ink">راهنما</p>
                  <ul className="mt-2 space-y-2">
                    <li>• تاریخ‌های گذشته قابل انتخاب نیستند.</li>
                    <li>• روزهای تعطیل سالن غیرفعال هستند.</li>
                    <li>• ظرفیت بر اساس برنامه واقعی متخصص محاسبه می‌شود.</li>
                  </ul>
                  {dateKey ? (
                    <div className="mt-4 rounded-xl bg-surface p-3">
                      <p className="text-[10px] text-muted">تاریخ انتخابی</p>
                      <p className="mt-1 font-semibold text-ink">{selectedDateLabel}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div>
              <StepTitle
                title="چه ساعتی؟"
                description={`${formatJalaliKey(dateKey, { weekday: true })} — زمان‌ها به وقت تهران هستند.`}
              />
              <div className="mt-4">
                <SlotGrid
                  slots={slots}
                  value={time}
                  onChange={(slot: Slot) => setTime(slot.start)}
                  showStaffCount={staffChoice === 'any'}
                />
              </div>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="mt-4 text-[11px] text-brand-700 hover:text-brand-800"
              >
                تغییر تاریخ ←
              </button>
            </div>
          ) : null}

          {step === 5 ? (
            <form
              onSubmit={handleSubmit((values) => {
                setContact({
                  ...values,
                  mobile: normalizeMobile(values.mobile),
                  email: values.email?.trim() || undefined,
                  note: values.note?.trim() || undefined,
                });
                setStep(6);
              })}
              noValidate
            >
              <StepTitle
                title="اطلاعات تماس"
                description="برای ثبت نوبت، نام و شماره موبایل لازم است. اطلاعات فقط در همین مرورگر ذخیره می‌شود."
              />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="نام و نام خانوادگی" required error={errors.fullName?.message} htmlFor="booking-name">
                  <Input id="booking-name" placeholder="مثلاً زهرا کریمی" {...register('fullName')} />
                </Field>
                <Field
                  label="شماره موبایل"
                  required
                  error={errors.mobile?.message}
                  htmlFor="booking-mobile"
                  help="نمونه: ۰۹۱۲۰۰۰۰۰۰۱"
                >
                  <Input
                    id="booking-mobile"
                    placeholder="۰۹۱۲…"
                    inputMode="tel"
                    dir="ltr"
                    className="text-right"
                    {...register('mobile')}
                  />
                </Field>
                <Field label="ایمیل (اختیاری)" error={errors.email?.message} htmlFor="booking-email">
                  <Input id="booking-email" type="email" placeholder="name@example.com" dir="ltr" className="text-right" {...register('email')} />
                </Field>
                <Field label="یادداشت (اختیاری)" error={errors.note?.message} htmlFor="booking-note" className="sm:col-span-2">
                  <Textarea
                    id="booking-note"
                    placeholder="اگر نکته‌ای برای متخصص دارید بنویسید…"
                    {...register('note')}
                  />
                </Field>
              </div>
              <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-5 text-muted">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                با ثبت نوبت، قوانین لغو و تغییر زمان سالن را می‌پذیرید. این نسخه نمایشی است و پیامکی ارسال نمی‌شود.
              </p>
            </form>
          ) : null}

          {step === 6 && contact ? (
            <div>
              <StepTitle
                title="بازبینی و تأیید نهایی"
                description="اطلاعات را بررسی کنید. پس از ثبت، کد نوبت و جزئیات در داشبورد شما نمایش داده می‌شود."
              />
              <div className="mt-4 space-y-3">
                <SummaryBlock title="خدمت" icon={Sparkles}>
                  <p className="font-semibold text-ink">{service?.title}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {service ? formatDuration(service.durationMinutes) : ''} •{' '}
                    {service ? formatToman(service.price) : ''}
                  </p>
                </SummaryBlock>
                <SummaryBlock title="زمان و متخصص" icon={CalendarDays}>
                  <p className="font-semibold text-ink">
                    {selectedStaff?.fullName ?? 'هر متخصص آزاد'}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    {selectedDateLabel} — ساعت {formatTime(time)}
                  </p>
                </SummaryBlock>
                <SummaryBlock title="اطلاعات تماس" icon={UserRound}>
                  <p className="font-semibold text-ink">{contact.fullName}</p>
                  <p className="mt-1 text-[11px] text-muted" dir="ltr">
                    {contact.mobile}
                    {contact.email ? ` • ${contact.email}` : ''}
                  </p>
                  {contact.note ? <p className="mt-1 text-[11px] text-muted">{contact.note}</p> : null}
                </SummaryBlock>
              </div>
              <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-[11px] leading-6 text-brand-900">
                <p className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="size-4" />
                  تأیید نهایی
                </p>
                <p className="mt-1">
                  پس از ثبت، وضعیت نوبت «در انتظار تأیید» خواهد بود و مدیر سالن آن را بررسی می‌کند.
                </p>
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <Button
              variant="outline"
              onClick={() => setStep((value) => Math.max(1, value - 1))}
              disabled={step === 1 || submitting}
            >
              <ArrowRight className="size-4" />
              مرحله قبل
            </Button>
            {step < 6 ? (
              <Button onClick={goNext} disabled={!canNext}>
                {step === 5 ? 'ادامه و بازبینی' : 'ادامه'}
                <ArrowLeft className="size-4" />
              </Button>
            ) : (
              <Button onClick={submit} loading={submitting}>
                <CheckCircle2 className="size-4" />
                ثبت نهایی نوبت
              </Button>
            )}
          </div>
        </Card>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="overflow-hidden">
            <div className="border-b border-line bg-stone-50/60 px-4 py-3">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Sparkles className="size-3.5 text-brand-600" />
                خلاصه رزرو
              </h2>
            </div>
            <div className="space-y-3 p-4">
              {summaryRows.map((row) => (
                <div key={row.label} className="flex items-start gap-2 text-[11px]">
                  <row.icon className="mt-0.5 size-3.5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] text-muted">{row.label}</p>
                    <p className="mt-0.5 font-medium text-ink">{row.value}</p>
                  </div>
                </div>
              ))}
              <div className="border-t border-line pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">مبلغ قابل پرداخت در محل</span>
                  <span className="font-bold text-brand-700">
                    {service ? formatToman(service.price) : '—'}
                  </span>
                </div>
              </div>
              {dateKey ? (
                <p className="rounded-lg bg-stone-50 p-2 text-[10px] leading-5 text-muted">
                  {formatJalaliMonthTitle(month.jy, month.jm)} — {availableDates.size.toLocaleString('fa-IR')} روز دارای ظرفیت
                </p>
              ) : null}
            </div>
          </Card>
          <div className="mt-3 rounded-2xl border border-line bg-surface p-3 text-[10px] leading-5 text-muted">
            <p className="flex items-center gap-1 font-medium text-ink">
              <MapPin className="size-3.5" />
              {settings.businessName}
            </p>
            <p className="mt-1">{settings.address}</p>
            <p className="mt-1">تلفن: <span dir="ltr">{settings.phone}</span></p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function StepTitle({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      <p className="mt-1 text-[11px] leading-6 text-muted">{description}</p>
    </div>
  );
}

function SummaryBlock({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Sparkles;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line p-3.5">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-stone-50 text-muted">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-muted">{title}</p>
        <div className="mt-0.5 text-xs">{children}</div>
      </div>
    </div>
  );
}
