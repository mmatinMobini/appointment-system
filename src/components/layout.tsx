import { useEffect, useState, type ReactNode } from 'react';
import {
  CalendarDays,
  Clock,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Scissors,
  Settings,
  Sparkles,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { cn } from '@/utils/cn';
import { ROLE_LABELS, WEEKDAY_NAMES } from '@/constants';
import { useCurrentUser, useSettings } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Avatar, Badge, Button, IconButton, Logo } from './ui';
import { formatTime } from '@/utils/time';

export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    const id = decodeURIComponent(hash.slice(1));
    let attempts = 0;
    // Pages are lazy-loaded, so wait for the target section to mount.
    const timer = window.setInterval(() => {
      const target = document.getElementById(id);
      if (target) {
        window.clearInterval(timer);
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (++attempts >= 40) {
        window.clearInterval(timer);
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [pathname, hash]);

  return null;
}

export function PageLoader({ label = 'در حال آماده‌سازی…' }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-muted">
      <span className="inline-flex size-12 animate-pulse items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <Sparkles className="size-6" />
      </span>
      <p>{label}</p>
    </div>
  );
}

const publicNav = [
  { to: '/', label: 'خانه' },
  { to: '/services', label: 'خدمات' },
  { to: '/specialists', label: 'متخصصان' },
  { to: '/#faq', label: 'سوالات متداول' },
  { to: '/#contact', label: 'تماس' },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useCurrentUser();
  const settings = useSettings();
  const logout = useAppStore((state) => state.logout);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const homeForRole = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'staff'
        ? '/staff'
        : '/account'
    : '/login';

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="صفحه اصلی نوبت">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="ناوبری اصلی">
            {publicNav.map((item) =>
              item.to.includes('#') ? (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-stone-100 hover:text-ink"
                >
                  {item.label}
                </Link>
              ) : (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm transition-colors',
                      isActive
                        ? 'bg-brand-50 font-medium text-brand-800'
                        : 'text-muted hover:bg-stone-100 hover:text-ink',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ),
            )}
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  to={homeForRole}
                  className="hidden items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-xs text-ink hover:bg-stone-50 sm:flex"
                >
                  <Avatar name={user.fullName} size="sm" />
                  <span className="max-w-24 truncate">{user.fullName}</span>
                </Link>
                <Button variant="ghost" size="sm" onClick={() => { logout(); navigate('/'); }}>
                  <LogOut className="size-4" />
                  خروج
                </Button>
              </>
            ) : (
              <Link to="/login" className="hidden sm:block">
                <Button variant="ghost" size="sm">
                  ورود
                </Button>
              </Link>
            )}
            <Link to="/booking">
              <Button size="sm" className="hidden sm:inline-flex">
                <CalendarDays className="size-4" />
                رزرو نوبت
              </Button>
            </Link>
            <IconButton
              label={mobileOpen ? 'بستن منو' : 'باز کردن منو'}
              className="lg:hidden"
              onClick={() => setMobileOpen((value) => !value)}
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </IconButton>
          </div>
        </div>
        {mobileOpen ? (
          <div className="border-t border-line bg-surface px-4 py-3 lg:hidden">
            <nav className="grid gap-1" aria-label="ناوبری موبایل">
              {publicNav.map((item) =>
                item.to.includes('#') ? (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-stone-100"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-stone-100"
                  >
                    {item.label}
                  </Link>
                ),
              )}
              <div className="mt-2 flex gap-2 border-t border-line pt-3">
                <Link to="/booking" className="flex-1">
                  <Button className="w-full" size="sm">
                    رزرو نوبت
                  </Button>
                </Link>
                <Link to={user ? homeForRole : '/login'} className="flex-1">
                  <Button className="w-full" size="sm" variant="outline">
                    {user ? 'داشبورد من' : 'ورود'}
                  </Button>
                </Link>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer id="contact" className="mt-16 scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-4 max-w-md text-xs leading-7 text-muted">
              {settings?.description ??
                'سامانه رزرو آنلاین نوبت برای سالن‌های زیبایی و کسب‌وکارهای خدماتی.'}
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] text-amber-800">
              <Sparkles className="size-3" />
              نسخه نمایشی — داده‌ها فقط در همین مرورگر ذخیره می‌شوند
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-ink">دسترسی سریع</h3>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li><Link className="hover:text-brand-700" to="/services">خدمات</Link></li>
              <li><Link className="hover:text-brand-700" to="/specialists">متخصصان</Link></li>
              <li><Link className="hover:text-brand-700" to="/booking">رزرو نوبت</Link></li>
              <li><Link className="hover:text-brand-700" to="/login">ورود نمایشی</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-ink">تماس</h3>
            <ul className="mt-3 space-y-2 text-xs leading-6 text-muted">
              <li>{settings?.address ?? 'تهران'}</li>
              <li dir="ltr" className="text-right">{settings?.phone ?? '021-12345678'}</li>
              <li className="flex items-center gap-1.5">
                <Clock className="size-3.5" />
                شنبه تا چهارشنبه ۹ تا ۱۹ — پنجشنبه ۹ تا ۱۷
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line py-4 text-center text-[11px] text-muted">
          ساخته‌شده برای نمونه‌کار — نوبت © ۱۴۰۵
        </div>
      </footer>
    </div>
  );
}

function AccessDenied() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-sm rounded-2xl border border-line bg-surface p-8 text-center shadow-sm">
        <span className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <X className="size-6" />
        </span>
        <h1 className="text-lg font-bold text-ink">دسترسی ندارید</h1>
        <p className="mt-2 text-xs leading-6 text-muted">
          این بخش برای نقش کاربری شما در دسترس نیست. با حساب مناسب وارد شوید.
        </p>
        <Link to="/" className="mt-5 inline-block">
          <Button variant="outline">بازگشت به خانه</Button>
        </Link>
      </div>
    </div>
  );
}

export function RequireRole({
  roles,
  children,
}: {
  roles: Array<'admin' | 'staff' | 'customer'>;
  children: ReactNode;
}) {
  const user = useCurrentUser();
  const location = useLocation();
  if (!user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  if (!roles.includes(user.role)) return <AccessDenied />;
  return <>{children}</>;
}

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const adminNav: NavItem[] = [
  { to: '/admin', label: 'داشبورد', icon: LayoutDashboard, end: true },
  { to: '/admin/appointments', label: 'نوبت‌ها', icon: ListChecks },
  { to: '/admin/calendar', label: 'تقویم', icon: CalendarDays },
  { to: '/admin/services', label: 'خدمات', icon: Scissors },
  { to: '/admin/staff', label: 'متخصصان', icon: Users },
  { to: '/admin/customers', label: 'مشتریان', icon: UserRound },
  { to: '/admin/settings', label: 'تنظیمات', icon: Settings },
];

const staffNav: NavItem[] = [
  { to: '/staff', label: 'امروز من', icon: LayoutDashboard, end: true },
  { to: '/staff/appointments', label: 'نوبت‌های من', icon: ListChecks },
  { to: '/staff/services', label: 'خدمات من', icon: Scissors },
];

function DashboardShell({ nav, children }: { nav: NavItem[]; children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const user = useCurrentUser();
  const logout = useAppStore((state) => state.logout);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => setDrawerOpen(false), [location.pathname]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-line px-4">
        <Link to="/" aria-label="صفحه اصلی">
          <Logo />
        </Link>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="ناوبری داشبورد">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors',
                isActive
                  ? 'bg-brand-50 font-semibold text-brand-800'
                  : 'text-muted hover:bg-stone-100 hover:text-ink',
              )
            }
          >
            <item.icon className="size-4.5" aria-hidden />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-muted hover:bg-stone-100"
        >
          <Home className="size-4" />
          مشاهده سایت
        </Link>
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-stone-50 p-2">
          <Avatar name={user?.fullName ?? 'کاربر'} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-ink">{user?.fullName}</p>
            <p className="text-[10px] text-muted">{user ? ROLE_LABELS[user.role] : ''}</p>
          </div>
          <IconButton
            label="خروج"
            className="size-8"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LogOut className="size-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 right-0 z-40 hidden w-64 border-l border-line bg-surface lg:block">
        {sidebar}
      </aside>
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="بستن منو"
            className="absolute inset-0 bg-stone-950/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 right-0 w-72 max-w-[85vw] border-l border-line bg-surface shadow-2xl">
            {sidebar}
          </aside>
        </div>
      ) : null}
      <div className="lg:pr-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <IconButton
              label="باز کردن منو"
              className="lg:hidden"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="size-5" />
            </IconButton>
            <div className="hidden items-center gap-2 text-xs text-muted sm:flex">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              داده‌ها به‌صورت محلی ذخیره می‌شوند
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="brand">{user ? ROLE_LABELS[user.role] : ''}</Badge>
            <Link to="/booking">
              <Button size="sm" variant="outline">
                <CalendarDays className="size-4" />
                نوبت جدید
              </Button>
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function AdminLayout() {
  return (
    <DashboardShell nav={adminNav}>
      <Outlet />
    </DashboardShell>
  );
}

export function StaffLayout() {
  return (
    <DashboardShell nav={staffNav}>
      <Outlet />
    </DashboardShell>
  );
}

const customerNav = [
  { to: '/account', label: 'داشبورد', icon: Home, end: true },
  { to: '/account/appointments', label: 'نوبت‌های من', icon: CalendarDays },
  { to: '/account/profile', label: 'پروفایل', icon: UserRound },
];

export function CustomerLayout() {
  const user = useCurrentUser();
  const logout = useAppStore((state) => state.logout);
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-canvas pb-20 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="صفحه اصلی">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="ناوبری حساب کاربری">
            {customerNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm transition-colors',
                    isActive
                      ? 'bg-brand-50 font-medium text-brand-800'
                      : 'text-muted hover:bg-stone-100 hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/booking" className="hidden sm:block">
              <Button size="sm">
                <CalendarDays className="size-4" />
                رزرو نوبت
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <Avatar name={user?.fullName ?? 'کاربر'} size="sm" />
              <IconButton
                label="خروج"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                <LogOut className="size-4" />
              </IconButton>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur md:hidden" aria-label="ناوبری موبایل">
        <div className="grid grid-cols-4">
          {customerNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 py-2.5 text-[10px]',
                  isActive ? 'text-brand-700' : 'text-muted',
                )
              }
            >
              <item.icon className="size-5" />
              {item.label}
            </NavLink>
          ))}
          <Link to="/booking" className="flex flex-col items-center gap-1 py-2.5 text-[10px] text-brand-700">
            <CalendarDays className="size-5" />
            رزرو
          </Link>
        </div>
      </nav>
    </div>
  );
}

export function HoursSummary() {
  const settings = useSettings();
  if (!settings) return null;
  return (
    <div className="grid gap-2 text-xs">
      {[0, 1, 2, 3, 4, 5, 6].map((day) => {
        const ranges = settings.workingHours[day as keyof typeof settings.workingHours] ?? [];
        return (
          <div key={day} className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5 last:border-0">
            <span className="text-muted">{WEEKDAY_NAMES[day as keyof typeof WEEKDAY_NAMES]}</span>
            <span className={cn('font-medium', ranges.length ? 'text-ink' : 'text-rose-500')}>
              {ranges.length
                ? ranges.map((range) => `${formatTime(range.start)} تا ${formatTime(range.end)}`).join(' ، ')
                : 'تعطیل'}
            </span>
          </div>
        );
      })}
    </div>
  );
}
