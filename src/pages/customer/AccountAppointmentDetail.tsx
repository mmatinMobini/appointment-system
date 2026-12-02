import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, CalendarDays, RotateCcw, XCircle } from 'lucide-react';
import { useCurrentCustomer, useCurrentUser, useDb, useSettings } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { cancelAppointment } from '@/services/appointmentService';
import { customerCancellationCheck, customerRescheduleCheck } from '@/domain/appointments';
import { errorMessage } from '@/utils/errors';
import { formatJalaliInstant } from '@/utils/jalali';
import { AppointmentDetails, RescheduleModal } from '@/components/appointment';
import { AddToCalendar } from '@/components/calendar-actions';
import { Button, Card, ConfirmDialog, EmptyState, PageHeader } from '@/components/ui';

export default function AccountAppointmentDetail() {
  const { id } = useParams();
  const db = useDb();
  const settings = useSettings();
  const customer = useCurrentCustomer();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const appointment = db?.appointments.find((item) => item.id === id);
  const owned = appointment && customer && appointment.customerId === customer.id;

  if (!appointment || !owned) {
    return (
      <EmptyState
        title="نوبت پیدا نشد"
        description="این نوبت وجود ندارد یا به حساب شما تعلق ندارد."
        action={
          <Link to="/account/appointments">
            <Button>بازگشت به نوبت‌ها</Button>
          </Link>
        }
      />
    );
  }

  const staff = db?.staff.find((member) => member.id === appointment.staffId);
  const service = db?.services.find((item) => item.id === appointment.serviceId);
  const cancelPolicy = settings ? customerCancellationCheck(appointment, settings) : null;
  const reschedulePolicy = settings ? customerRescheduleCheck(appointment, settings) : null;
  const modifiable = appointment.status === 'pending' || appointment.status === 'confirmed';

  const confirmCancel = async () => {
    if (!user) return;
    setCancelling(true);
    try {
      const { db: next } = await cancelAppointment(appointment.id, user.id, 'لغو توسط مشتری');
      applyDatabase(next);
      toast('success', 'نوبت شما لغو شد.');
      setCancelOpen(false);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div>
      <Link
        to="/account/appointments"
        className="mb-4 inline-flex items-center gap-1 text-[11px] text-muted hover:text-brand-700"
      >
        <ArrowRight className="size-3.5" />
        بازگشت به نوبت‌ها
      </Link>
      <PageHeader
        title="جزئیات نوبت"
        description="وضعیت، تاریخچه و امکان مدیریت این نوبت را از اینجا ببینید."
        actions={
          <Link to="/booking">
            <Button variant="outline">
              <CalendarDays className="size-4" />
              رزرو جدید
            </Button>
          </Link>
        }
      />

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <AppointmentDetails
            appointment={appointment}
            customer={customer ?? undefined}
            staff={staff}
            service={service}
            actions={
              modifiable ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!reschedulePolicy?.ok}
                    title={reschedulePolicy?.reason}
                    onClick={() => setRescheduleOpen(true)}
                  >
                    <RotateCcw className="size-4" />
                    تغییر زمان
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={!cancelPolicy?.ok}
                    title={cancelPolicy?.reason}
                    onClick={() => setCancelOpen(true)}
                  >
                    <XCircle className="size-4" />
                    لغو نوبت
                  </Button>
                </>
              ) : undefined
            }
          />
        </Card>

        <div className="space-y-3">
          {modifiable ? (
            <Card className="p-4">
              <h2 className="text-xs font-bold text-ink">افزودن به تقویم</h2>
              <p className="mt-1 text-[10px] leading-5 text-muted">
                نوبت را در برنامه تقویم خود ذخیره کنید تا فراموش نشود.
              </p>
              <AddToCalendar appointment={appointment} className="mt-3" compact />
            </Card>
          ) : null}
          <Card className="p-4">
            <h2 className="text-xs font-bold text-ink">قوانین این نوبت</h2>
            <ul className="mt-2 space-y-2 text-[10px] leading-5 text-muted">
              <li>
                • لغو تا {settings?.cancellationPolicy.minHoursBefore.toLocaleString('fa-IR')} ساعت قبل
                از نوبت امکان‌پذیر است.
              </li>
              <li>
                • تغییر زمان تا{' '}
                {settings?.cancellationPolicy.minHoursBeforeReschedule.toLocaleString('fa-IR')} ساعت قبل
                امکان‌پذیر است.
              </li>
              <li>• پس از انجام یا لغو نوبت، امکان تغییر آن وجود ندارد.</li>
            </ul>
            {modifiable && (!cancelPolicy?.ok || !reschedulePolicy?.ok) ? (
              <p className="mt-3 rounded-lg bg-amber-50 p-2 text-[10px] leading-5 text-amber-800">
                {!cancelPolicy?.ok ? cancelPolicy?.reason : reschedulePolicy?.reason}
              </p>
            ) : null}
          </Card>
          <Card className="p-4">
            <h2 className="text-xs font-bold text-ink">نیاز به کمک دارید؟</h2>
            <p className="mt-1 text-[10px] leading-5 text-muted">
              برای تغییرات خارج از بازه مجاز، با سالن تماس بگیرید.
            </p>
            <p className="mt-2 text-[11px] font-medium text-brand-700" dir="ltr">
              {db?.settings.phone}
            </p>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="لغو نوبت"
        description={`آیا از لغو نوبت «${appointment.serviceNameSnapshot}» در ${formatJalaliInstant(appointment.startAt, { weekday: true, time: true })} مطمئن هستید؟`}
        confirmLabel="بله، لغو کن"
        onConfirm={confirmCancel}
        onClose={() => setCancelOpen(false)}
        loading={cancelling}
      />
      <RescheduleModal
        open={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        appointment={appointment}
      />
    </div>
  );
}
