import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CalendarDays,
  Clock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useCurrentCustomer, useCurrentUser, useDb } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { saveCustomer } from '@/services/customerService';
import { errorMessage } from '@/utils/errors';
import { formatJalaliInstant } from '@/utils/jalali';
import { formatMobile, isValidMobile, toPersianDigits } from '@/utils/normalize';
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Textarea } from '@/components/ui';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'نام و نام خانوادگی را کامل وارد کنید.'),
  mobile: z.string().refine((value) => isValidMobile(value), 'شماره موبایل معتبر نیست.'),
  email: z.string().trim().email('ایمیل معتبر نیست.').optional().or(z.literal('')),
  notes: z.string().max(500, 'یادداشت حداکثر ۵۰۰ کاراکتر باشد.').optional(),
});

type ProfileForm = z.infer<typeof profileSchema>;

export default function AccountProfile() {
  const db = useDb();
  const customer = useCurrentCustomer();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: '', mobile: '', email: '', notes: '' },
  });

  useEffect(() => {
    if (!customer) return;
    reset({
      fullName: customer.fullName,
      mobile: customer.mobile,
      email: customer.email ?? '',
      notes: customer.notes ?? '',
    });
  }, [customer, reset]);

  const appointments = useMemo(
    () => (db?.appointments ?? []).filter((item) => item.customerId === customer?.id),
    [db, customer?.id],
  );
  const completed = appointments.filter((item) => item.status === 'completed').length;
  const upcoming = appointments.filter(
    (item) =>
      (item.status === 'pending' || item.status === 'confirmed') &&
      new Date(item.startAt).getTime() >= Date.now(),
  ).length;

  if (!customer) {
    return (
      <EmptyState
        title="حساب مشتری پیدا نشد"
        description="برای ویرایش پروفایل، با شماره موبایل خود وارد شوید."
        action={
          <Link to="/login">
            <Button>ورود</Button>
          </Link>
        }
      />
    );
  }

  const submit = handleSubmit(async (values) => {
    if (!user) return;
    setSaving(true);
    try {
      const { db: next, customer: saved } = await saveCustomer(
        {
          id: customer.id,
          fullName: values.fullName,
          mobile: values.mobile,
          email: values.email || undefined,
          notes: values.notes || undefined,
        },
        user.id,
      );
      applyDatabase(next);
      reset({
        fullName: saved.fullName,
        mobile: saved.mobile,
        email: saved.email ?? '',
        notes: saved.notes ?? '',
      });
      toast('success', 'اطلاعات پروفایل با موفقیت ذخیره شد.');
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setSaving(false);
    }
  });

  return (
    <div>
      <PageHeader
        title="پروفایل من"
        description="نام، شماره تماس و یادداشت‌های حساب خود را ویرایش کنید. این اطلاعات هنگام رزرو نوبت استفاده می‌شود."
        actions={
          <Link to="/account/appointments">
            <Button variant="outline">
              <CalendarDays className="size-4" />
              نوبت‌های من
            </Button>
          </Link>
        }
      />

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <UserRound className="size-4 text-brand-600" />
            اطلاعات شخصی
          </h2>
          <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="نام و نام خانوادگی" required error={errors.fullName?.message} htmlFor="profile-name">
              <Input id="profile-name" placeholder="مثلاً زهرا کریمی" {...register('fullName')} />
            </Field>
            <Field
              label="شماره موبایل"
              required
              error={errors.mobile?.message}
              help="شماره موبایل شناسه ورود شماست."
              htmlFor="profile-mobile"
            >
              <Input
                id="profile-mobile"
                inputMode="tel"
                dir="ltr"
                className="text-right"
                placeholder="۰۹۱۲…"
                {...register('mobile')}
              />
            </Field>
            <Field label="ایمیل (اختیاری)" error={errors.email?.message} htmlFor="profile-email">
              <Input
                id="profile-email"
                type="email"
                dir="ltr"
                className="text-right"
                placeholder="name@example.com"
                {...register('email')}
              />
            </Field>
            <Field label="یادداشت (اختیاری)" error={errors.notes?.message} htmlFor="profile-notes" className="sm:col-span-2">
              <Textarea
                id="profile-notes"
                placeholder="مثلاً حساسیت پوستی یا ترجیح زمانی…"
                {...register('notes')}
              />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
              <p className="text-[10px] text-muted">
                تغییر شماره موبایل، شناسه ورود شما را تغییر می‌دهد. در این نسخه نمایشی مشکلی ایجاد نمی‌کند.
              </p>
              <Button type="submit" loading={saving} disabled={!isDirty}>
                <Save className="size-4" />
                ذخیره تغییرات
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-3">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar name={customer.fullName} size="xl" />
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-ink">{customer.fullName}</p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-muted" dir="ltr">
                  <Phone className="size-3" />
                  {formatMobile(customer.mobile)}
                </p>
                {customer.email ? (
                  <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted" dir="ltr">
                    <Mail className="size-3" />
                    {customer.email}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
              <div>
                <p className="text-lg font-bold text-brand-700">{toPersianDigits(upcoming)}</p>
                <p className="mt-0.5 text-[10px] text-muted">پیش‌رو</p>
              </div>
              <div>
                <p className="text-lg font-bold text-emerald-700">{toPersianDigits(completed)}</p>
                <p className="mt-0.5 text-[10px] text-muted">انجام‌شده</p>
              </div>
              <div>
                <p className="text-lg font-bold text-ink">{toPersianDigits(appointments.length)}</p>
                <p className="mt-0.5 text-[10px] text-muted">کل نوبت‌ها</p>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-[10px] text-muted">
              <p className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3" /> عضویت از
                </span>
                <span className="font-medium text-ink">
                  {formatJalaliInstant(customer.createdAt, { year: true })}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="size-3" /> نوع حساب
                </span>
                <Badge tone="brand">مشتری</Badge>
              </p>
              {user ? (
                <p className="flex items-center justify-between gap-2">
                  <span>شناسه نمایشی</span>
                  <span className="font-mono text-[9px] text-ink" dir="ltr">
                    {user.username}
                  </span>
                </p>
              ) : null}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Sparkles className="size-3.5 text-brand-600" />
              حریم خصوصی
            </h3>
            <p className="mt-2 text-[10px] leading-6 text-muted">
              تمام اطلاعات شما فقط در LocalStorage همین مرورگر ذخیره می‌شود. با پاک کردن داده‌های مرورگر،
              حساب و نوبت‌ها نیز حذف می‌شوند. از بخش تنظیمات مدیر می‌توانید نسخه پشتیبان بگیرید.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
