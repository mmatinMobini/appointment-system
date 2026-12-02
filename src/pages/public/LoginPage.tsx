import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  CalendarCheck,
  KeyRound,
  LogIn,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useDb, useCurrentUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { loginAs, loginCustomer } from '@/services/authService';
import { DEMO_OTP, ROLE_LABELS } from '@/constants';
import { errorMessage } from '@/utils/errors';
import { isValidMobile, normalizeMobile, toPersianDigits } from '@/utils/normalize';
import { Avatar, Badge, Button, Card, Field, Input, Logo, PageHeader } from '@/components/ui';

export default function LoginPage() {
  const db = useDb();
  const currentUser = useCurrentUser();
  const setSession = useAppStore((state) => state.setSession);
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');

  const [mobile, setMobile] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'mobile' | 'code'>('mobile');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const normalizedMobile = normalizeMobile(mobile);
  const existingCustomer = db?.customers.find((customer) => customer.mobile === normalizedMobile);

  const destinationFor = (role: 'admin' | 'staff' | 'customer') => {
    if (next) return next;
    if (role === 'admin') return '/admin';
    if (role === 'staff') return '/staff';
    return '/account';
  };

  const demoUsers = useMemo(
    () =>
      (db?.users ?? [])
        .filter((user) => user.isActive)
        .sort((a, b) => {
          const order = { admin: 0, staff: 1, customer: 2 };
          return order[a.role] - order[b.role];
        })
        .slice(0, 6),
    [db],
  );

  const loginDemo = async (userId: string) => {
    setBusy(true);
    setError('');
    try {
      const session = await loginAs(userId);
      const user = db?.users.find((item) => item.id === userId);
      setSession(session);
      toast('success', `خوش آمدید، ${user?.fullName ?? ''}`);
      navigate(destinationFor(user?.role ?? 'customer'));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const requestCode = () => {
    setError('');
    if (!isValidMobile(mobile)) {
      setError('شماره موبایل معتبر نیست. نمونه: ۰۹۱۲۰۰۰۰۰۰۱');
      return;
    }
    if (!existingCustomer && name.trim().length < 2) {
      setError('برای ساخت حساب جدید، نام و نام خانوادگی را وارد کنید.');
      return;
    }
    setStep('code');
    setCode('');
  };

  const verifyCode = async () => {
    setError('');
    if (code.replace(/\D/g, '') !== DEMO_OTP) {
      setError('کد وارد شده صحیح نیست. کد نمایشی در کادر بالا نوشته شده است.');
      return;
    }
    setBusy(true);
    try {
      const result = await loginCustomer(mobile, name);
      applyDatabase(result.db);
      setSession(result.session);
      toast('success', `خوش آمدید، ${result.user.fullName}`);
      navigate(destinationFor('customer'));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (currentUser) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-16">
        <Card className="p-6 text-center">
          <Avatar name={currentUser.fullName} size="lg" className="mx-auto" />
          <h1 className="mt-3 text-lg font-bold text-ink">شما وارد شده‌اید</h1>
          <p className="mt-1 text-xs text-muted">
            {currentUser.fullName} — {ROLE_LABELS[currentUser.role]}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link to={destinationFor(currentUser.role)}>
              <Button>رفتن به داشبورد</Button>
            </Link>
            <Link to="/">
              <Button variant="outline">صفحه اصلی</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <PageHeader
            eyebrow="ورود نمایشی"
            title="وارد حساب خود شوید"
            description="این نسخه نمایشی است و رمز عبور واقعی ندارد. با یکی از حساب‌های نمونه وارد شوید یا با شماره موبایل، حساب مشتری بسازید."
          />

          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-6 text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="size-4" />
              توجه: احراز هویت این پروژه نمایشی است
            </p>
            <p className="mt-1">
              هیچ رمز واقعی، پیامک یا سروری در کار نیست. نقش‌ها فقط برای نمایش جریان کار هستند و
              امنیت واقعی ایجاد نمی‌کنند.
            </p>
          </div>

          <div className="mt-6">
            <h2 className="mb-3 text-sm font-bold text-ink">ورود با شماره موبایل (مشتری)</h2>
            <Card className="p-4 sm:p-5">
              {step === 'mobile' ? (
                <div className="space-y-3">
                  <Field label="شماره موبایل" required htmlFor="login-mobile">
                    <Input
                      id="login-mobile"
                      value={mobile}
                      onChange={(event) => setMobile(event.target.value)}
                      placeholder="۰۹۱۲۰۰۰۰۰۰۱"
                      inputMode="tel"
                      dir="ltr"
                      className="text-right"
                    />
                  </Field>
                  {!existingCustomer && mobile ? (
                    <Field
                      label="نام و نام خانوادگی"
                      required
                      htmlFor="login-name"
                      help="برای شماره جدید، یک حساب نمایشی ساخته می‌شود."
                    >
                      <Input
                        id="login-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="مثلاً زهرا کریمی"
                      />
                    </Field>
                  ) : null}
                  {existingCustomer ? (
                    <p className="rounded-xl bg-emerald-50 p-3 text-[11px] text-emerald-800">
                      حساب {existingCustomer.fullName} با این شماره پیدا شد.
                    </p>
                  ) : null}
                  <Button className="w-full" onClick={requestCode}>
                    <Smartphone className="size-4" />
                    دریافت کد نمایشی
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-brand-100 bg-brand-50 p-3 text-[11px] leading-6 text-brand-900">
                    کد نمایشی برای <span dir="ltr" className="font-bold">{normalizeMobile(mobile)}</span>:
                    <span className="mx-1 inline-block rounded-lg bg-surface px-2 py-0.5 font-bold tracking-widest">
                      {toPersianDigits(DEMO_OTP)}
                    </span>
                  </div>
                  <Field label="کد تأیید" required htmlFor="login-code">
                    <Input
                      id="login-code"
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      placeholder="۱۲۳۴۵"
                      inputMode="numeric"
                      dir="ltr"
                      className="text-center tracking-[0.5em]"
                    />
                  </Field>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setStep('mobile')} className="flex-1">
                      ویرایش شماره
                    </Button>
                    <Button onClick={verifyCode} loading={busy} className="flex-1">
                      <KeyRound className="size-4" />
                      ورود
                    </Button>
                  </div>
                </div>
              )}
              {error ? (
                <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] leading-6 text-rose-700">
                  {error}
                </p>
              ) : null}
            </Card>
          </div>

          <div className="mt-6 flex items-center justify-between rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center gap-2 text-xs text-muted">
              <CalendarCheck className="size-4 text-brand-600" />
              هنوز نوبت نگرفته‌اید؟
            </div>
            <Link to="/booking">
              <Button size="sm" variant="secondary">
                رزرو نوبت
                <ArrowLeft className="size-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        <div>
          <Card className="overflow-hidden">
            <div className="border-b border-line bg-stone-50/60 p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Sparkles className="size-4 text-brand-600" />
                حساب‌های نمایشی
              </h2>
              <p className="mt-1 text-[11px] leading-5 text-muted">
                با یک کلیک وارد شوید. هر نقش، دسترسی‌های متفاوتی دارد.
              </p>
            </div>
            <div className="divide-y divide-line">
              {demoUsers.map((user) => {
                const customer = user.customerId
                  ? db?.customers.find((item) => item.id === user.customerId)
                  : undefined;
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => loginDemo(user.id)}
                    disabled={busy}
                    className="flex w-full items-center gap-3 p-3.5 text-right transition-colors hover:bg-brand-50/40 disabled:opacity-60"
                  >
                    <Avatar name={user.fullName} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-ink">{user.fullName}</p>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {ROLE_LABELS[user.role]}
                        {customer ? ` • ${customer.mobile}` : ` • ${user.username}`}
                      </p>
                    </div>
                    <Badge tone={user.role === 'admin' ? 'brand' : user.role === 'staff' ? 'info' : 'neutral'}>
                      {ROLE_LABELS[user.role]}
                    </Badge>
                    <LogIn className="size-4 text-muted" />
                  </button>
                );
              })}
            </div>
          </Card>

          <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <UserRound className="size-3.5" />
              نکته برای بررسی پروژه
            </h3>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-6 text-muted">
              <li>• مدیر: مدیریت کامل نوبت‌ها، خدمات، متخصصان و تنظیمات.</li>
              <li>• متخصص: مشاهده برنامه و نوبت‌های خودش و تغییر وضعیت مجاز.</li>
              <li>• مشتری: رزرو، مشاهده، لغو و تغییر زمان نوبت‌های خودش.</li>
            </ul>
          </div>

          <div className="mt-4 text-center">
            <Link to="/" className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-brand-700">
              <Logo compact />
              بازگشت به صفحه اصلی
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
