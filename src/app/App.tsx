import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { AlertTriangle, RefreshCw, Sparkles } from 'lucide-react';
import {
  AdminLayout,
  CustomerLayout,
  PageLoader,
  PublicLayout,
  RequireRole,
  ScrollToTop,
  StaffLayout,
} from '@/components/layout';
import { Button, ToastHost } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

// Vite serves the app from "/" in dev and "/<repo>/" on GitHub Pages.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

const LandingPage = lazy(() => import('@/pages/public/LandingPage'));
const ServicesPage = lazy(() => import('@/pages/public/ServicesPage'));
const SpecialistsPage = lazy(() => import('@/pages/public/SpecialistsPage'));
const LoginPage = lazy(() => import('@/pages/public/LoginPage'));
const NotFoundPage = lazy(() => import('@/pages/public/NotFoundPage'));

const BookingPage = lazy(() => import('@/pages/booking/BookingPage'));
const BookingSuccessPage = lazy(() => import('@/pages/booking/BookingSuccessPage'));

const AccountOverview = lazy(() => import('@/pages/customer/AccountOverview'));
const AccountAppointments = lazy(() => import('@/pages/customer/AccountAppointments'));
const AccountAppointmentDetail = lazy(
  () => import('@/pages/customer/AccountAppointmentDetail'),
);
const AccountProfile = lazy(() => import('@/pages/customer/AccountProfile'));

const AdminOverview = lazy(() => import('@/pages/admin/AdminOverview'));
const AdminAppointments = lazy(() => import('@/pages/admin/AdminAppointments'));
const AdminCalendar = lazy(() => import('@/pages/admin/AdminCalendar'));
const AdminServices = lazy(() => import('@/pages/admin/AdminServices'));
const AdminStaff = lazy(() => import('@/pages/admin/AdminStaff'));
const AdminCustomers = lazy(() => import('@/pages/admin/AdminCustomers'));
const AdminSettings = lazy(() => import('@/pages/admin/AdminSettings'));

const StaffToday = lazy(() => import('@/pages/staff/StaffToday'));
const StaffAppointments = lazy(() => import('@/pages/staff/StaffAppointments'));
const StaffServices = lazy(() => import('@/pages/staff/StaffServices'));

function page(node: ReactNode) {
  return <Suspense fallback={<PageLoader />}>{node}</Suspense>;
}

function StartupScreen({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-xl shadow-stone-900/5">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
          <Sparkles className="size-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-lg font-bold text-ink">{title}</h1>
        <p className="mt-2 text-xs leading-7 text-muted">{description}</p>
        {action ? <div className="mt-5">{action}</div> : null}
        <p className="mt-6 border-t border-line pt-4 text-[10px] leading-5 text-muted">
          نوبت — نسخه نمایشی بدون سرور؛ همه داده‌ها در LocalStorage همین مرورگر ذخیره می‌شوند.
        </p>
      </div>
    </div>
  );
}

function StorageError({ message }: { message: string }) {
  return (
    <StartupScreen
      title="دسترسی به حافظه ممکن نشد"
      description={message}
      action={
        <>
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[10px] text-amber-800">
            <AlertTriangle className="size-3" />
            این برنامه به LocalStorage نیاز دارد
          </span>
          <Button className="w-full" onClick={() => window.location.reload()}>
            <RefreshCw className="size-4" />
            تلاش دوباره
          </Button>
        </>
      }
    />
  );
}

export default function App() {
  const status = useAppStore((state) => state.status);
  const error = useAppStore((state) => state.error);
  const hydrate = useAppStore((state) => state.hydrate);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void hydrate();
  }, [hydrate]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-canvas">
        <PageLoader label="در حال آماده‌سازی نوبت…" />
      </div>
    );
  }

  if (status === 'error') {
    return <StorageError message={error ?? 'خطای نامشخصی در بارگذاری داده‌ها رخ داد.'} />;
  }

  return (
    <BrowserRouter basename={basename}>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={page(<LandingPage />)} />
          <Route path="services" element={page(<ServicesPage />)} />
          <Route path="specialists" element={page(<SpecialistsPage />)} />
          <Route path="login" element={page(<LoginPage />)} />
          <Route path="booking" element={page(<BookingPage />)} />
          <Route path="booking/success/:id" element={page(<BookingSuccessPage />)} />
          <Route path="*" element={page(<NotFoundPage />)} />
        </Route>

        <Route
          path="account"
          element={
            <RequireRole roles={['customer']}>
              <CustomerLayout />
            </RequireRole>
          }
        >
          <Route index element={page(<AccountOverview />)} />
          <Route path="appointments" element={page(<AccountAppointments />)} />
          <Route path="appointments/:id" element={page(<AccountAppointmentDetail />)} />
          <Route path="profile" element={page(<AccountProfile />)} />
        </Route>

        <Route
          path="admin"
          element={
            <RequireRole roles={['admin']}>
              <AdminLayout />
            </RequireRole>
          }
        >
          <Route index element={page(<AdminOverview />)} />
          <Route path="appointments" element={page(<AdminAppointments />)} />
          <Route path="calendar" element={page(<AdminCalendar />)} />
          <Route path="services" element={page(<AdminServices />)} />
          <Route path="staff" element={page(<AdminStaff />)} />
          <Route path="customers" element={page(<AdminCustomers />)} />
          <Route path="settings" element={page(<AdminSettings />)} />
        </Route>

        <Route
          path="staff"
          element={
            <RequireRole roles={['staff']}>
              <StaffLayout />
            </RequireRole>
          }
        >
          <Route index element={page(<StaffToday />)} />
          <Route path="appointments" element={page(<StaffAppointments />)} />
          <Route path="services" element={page(<StaffServices />)} />
        </Route>
      </Routes>
      <ToastHost />
    </BrowserRouter>
  );
}
