import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CalendarDays, Clock, RotateCcw, XCircle } from 'lucide-react';
import type { Appointment } from '@/types';
import { useCurrentCustomer, useCurrentUser, useDb, useSettings } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { cancelAppointment } from '@/services/appointmentService';
import { customerCancellationCheck, customerRescheduleCheck } from '@/domain/appointments';
import { errorMessage } from '@/utils/errors';
import { formatJalaliInstant } from '@/utils/jalali';
import { formatTime, timeFromInstant } from '@/utils/time';
import { AppointmentCard, RescheduleModal } from '@/components/appointment';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SegmentedControl,
} from '@/components/ui';

type Tab = 'upcoming' | 'past' | 'cancelled';

export default function AccountAppointments() {
  const db = useDb();
  const settings = useSettings();
  const customer = useCurrentCustomer();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const appointments = useMemo(
    () => (db?.appointments ?? []).filter((item) => item.customerId === customer?.id),
    [db, customer?.id],
  );

  const now = Date.now();
  const filtered = useMemo(() => {
    const list = appointments.filter((appointment) => {
      if (tab === 'cancelled') return appointment.status === 'cancelled';
      if (tab === 'upcoming') {
        return (
          (appointment.status === 'pending' || appointment.status === 'confirmed') &&
          new Date(appointment.startAt).getTime() >= now
        );
      }
      return new Date(appointment.startAt).getTime() < now || appointment.status === 'completed' || appointment.status === 'no_show';
    });
    return list.sort((a, b) =>
      tab === 'upcoming'
        ? new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
        : new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
    );
  }, [appointments, tab, now]);

  const confirmCancel = async () => {
    if (!cancelTarget || !user) return;
    setCancelling(true);
    try {
      const { db: next } = await cancelAppointment(cancelTarget.id, user.id, 'لغو توسط مشتری');
      applyDatabase(next);
      toast('success', 'نوبت شما لغو شد.');
      setCancelTarget(null);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="نوبت‌های من"
        description="نوبت‌های پیش‌رو را مدیریت کنید، تاریخچه را ببینید و در صورت نیاز زمان نوبت را تغییر دهید."
        actions={
          <Link to="/booking">
            <Button>
              <CalendarDays className="size-4" />
              رزرو نوبت جدید
            </Button>
          </Link>
        }
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: 'پیش‌رو' },
            { value: 'past', label: 'گذشته' },
            { value: 'cancelled', label: 'لغوشده' },
          ]}
        />
        <p className="text-[11px] text-muted">{filtered.length.toLocaleString('fa-IR')} نوبت</p>
      </div>

      <div className="mt-4 space-y-2">
        {filtered.map((appointment) => {
          const staff = db?.staff.find((member) => member.id === appointment.staffId);
          const cancelPolicy = settings ? customerCancellationCheck(appointment, settings) : null;
          const reschedulePolicy = settings ? customerRescheduleCheck(appointment, settings) : null;
          const modifiable = appointment.status === 'pending' || appointment.status === 'confirmed';
          return (
            <Card key={appointment.id} className="p-4">
              <AppointmentCard appointment={appointment} staff={staff} className="border-0 p-0 shadow-none" />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <div className="flex items-center gap-2 text-[10px] text-muted">
                  <Clock className="size-3.5" />
                  {formatJalaliInstant(appointment.startAt, { weekday: true })}
                  <span>•</span>
                  {formatTime(timeFromInstant(appointment.startAt))}
                  <Badge className="ms-1">{appointment.code}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/account/appointments/${appointment.id}`}>
                    <Button size="sm" variant="outline">
                      جزئیات
                    </Button>
                  </Link>
                  {modifiable ? (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!reschedulePolicy?.ok}
                        title={reschedulePolicy?.reason}
                        onClick={() => setRescheduleTarget(appointment)}
                      >
                        <RotateCcw className="size-3.5" />
                        تغییر زمان
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={!cancelPolicy?.ok}
                        title={cancelPolicy?.reason}
                        onClick={() => setCancelTarget(appointment)}
                      >
                        <XCircle className="size-3.5" />
                        لغو
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
              {modifiable && (!cancelPolicy?.ok || !reschedulePolicy?.ok) ? (
                <p className="mt-2 text-[10px] text-amber-700">
                  {!cancelPolicy?.ok ? cancelPolicy?.reason : reschedulePolicy?.reason}
                </p>
              ) : null}
            </Card>
          );
        })}
        {!filtered.length ? (
          <EmptyState
            icon={CalendarDays}
            title={tab === 'upcoming' ? 'نوبت پیش‌رویی ندارید' : 'نوبتی در این بخش نیست'}
            description={
              tab === 'upcoming'
                ? 'یک خدمت انتخاب کنید و اولین نوبت آزاد را رزرو کنید.'
                : 'نوبت‌های این دسته در اینجا نمایش داده می‌شوند.'
            }
            action={
              tab === 'upcoming' ? (
                <Link to="/booking">
                  <Button size="sm">رزرو نوبت</Button>
                </Link>
              ) : undefined
            }
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="لغو نوبت"
        description={
          cancelTarget
            ? `آیا از لغو نوبت «${cancelTarget.serviceNameSnapshot}» در تاریخ ${formatJalaliInstant(cancelTarget.startAt, { weekday: true, time: true })} مطمئن هستید؟`
            : ''
        }
        confirmLabel="بله، لغو کن"
        onConfirm={confirmCancel}
        onClose={() => setCancelTarget(null)}
        loading={cancelling}
      />
      {rescheduleTarget ? (
        <RescheduleModal
          open={Boolean(rescheduleTarget)}
          onClose={() => setRescheduleTarget(null)}
          appointment={rescheduleTarget}
        />
      ) : null}
    </div>
  );
}
