import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  CalendarDays,
  ListChecks,
  RotateCcw,
  SearchX,
} from 'lucide-react';
import { useCurrentStaff, useDb } from '@/store/selectors';
import { normalizeSearch, toPersianDigits } from '@/utils/normalize';
import { formatJalaliInstant } from '@/utils/jalali';
import {
  AppointmentCard,
  AppointmentDetails,
  AppointmentStatusActions,
  RescheduleModal,
} from '@/components/appointment';
import { getAppointmentCustomer } from '@/utils/appointments';
import {
  Badge,
  Button,
  EmptyState,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  SegmentedControl,
} from '@/components/ui';

type Tab = 'upcoming' | 'past' | 'cancelled';

const PAGE_SIZE = 8;

export default function StaffAppointments() {
  const db = useDb();
  const staff = useCurrentStaff();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [tab, query]);

  const appointments = useMemo(
    () => (db?.appointments ?? []).filter((appointment) => appointment.staffId === staff?.id),
    [db, staff?.id],
  );

  const filtered = useMemo(() => {
    const normalized = normalizeSearch(query);
    const now = Date.now();
    const list = appointments.filter((appointment) => {
      if (tab === 'cancelled') {
        if (appointment.status !== 'cancelled') return false;
      } else if (tab === 'upcoming') {
        if (new Date(appointment.startAt).getTime() < now) return false;
      } else if (new Date(appointment.startAt).getTime() >= now) {
        return false;
      }
      if (normalized) {
        const customer = db?.customers.find((item) => item.id === appointment.customerId);
        const haystack = normalizeSearch(
          `${appointment.code} ${appointment.serviceNameSnapshot} ${customer?.fullName ?? ''} ${customer?.mobile ?? ''}`,
        );
        if (!haystack.includes(normalized)) return false;
      }
      return true;
    });
    return list.sort((a, b) =>
      tab === 'upcoming'
        ? new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
        : new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
    );
  }, [appointments, tab, query, db]);

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);

  const selected = selectedId
    ? db?.appointments.find((appointment) => appointment.id === selectedId) ?? null
    : null;
  const selectedCustomer = selected ? getAppointmentCustomer(db, selected) : undefined;
  const modifiable =
    selected && (selected.status === 'pending' || selected.status === 'confirmed');

  if (!staff) {
    return (
      <EmptyState
        title="پروفایل متخصص پیدا نشد"
        description="حساب شما به پروفایل متخصص متصل نیست."
      />
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="نوبت‌های من"
        title="همه نوبت‌ها"
        description="نوبت‌های پیش‌رو، گذشته و لغوشده خود را ببینید و وضعیت آن‌ها را مدیریت کنید."
        actions={
          <Link to="/staff">
            <Button variant="outline">
              <CalendarDays className="size-4" />
              برنامه امروز
            </Button>
          </Link>
        }
      />

      <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: 'پیش‌رو' },
            { value: 'past', label: 'گذشته' },
            { value: 'cancelled', label: 'لغوشده' },
          ]}
        />
        <div className="flex items-center gap-2">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="جستجوی مشتری، خدمت یا کد…"
            className="w-full sm:w-72"
          />
          <Badge tone="brand" className="shrink-0">
            {toPersianDigits(filtered.length)} نوبت
          </Badge>
        </div>
      </div>

      {pageItems.length ? (
        <>
          <div className="mt-4 grid gap-2 lg:grid-cols-2">
            {pageItems.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                customer={getAppointmentCustomer(db, appointment)}
                staff={staff}
                showCustomer
                onClick={() => setSelectedId(appointment.id)}
              />
            ))}
          </div>
          <div className="mt-3">
            <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </div>
        </>
      ) : (
        <div className="mt-4">
          <EmptyState
            icon={SearchX}
            title={tab === 'upcoming' ? 'نوبت پیش‌رویی ندارید' : 'نوبتی در این بخش نیست'}
            description={
              tab === 'upcoming'
                ? 'نوبت‌های آینده شما در این بخش نمایش داده می‌شوند.'
                : 'با تغییر فیلتر یا عبارت جستجو دوباره تلاش کنید.'
            }
            action={
              query ? (
                <Button variant="outline" onClick={() => setQuery('')}>
                  پاک کردن جستجو
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-[10px] text-muted">
        <ListChecks className="size-3.5 text-brand-600" />
        <span>برای تغییر وضعیت یا زمان، روی هر نوبت کلیک کنید.</span>
        <span className="ms-auto">امروز: {formatJalaliInstant(new Date().toISOString(), { weekday: true })}</span>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title="جزئیات نوبت"
        description={selected ? selected.code : ''}
        size="lg"
      >
        {selected ? (
          <AppointmentDetails
            appointment={selected}
            customer={selectedCustomer}
            staff={staff}
            service={db?.services.find((service) => service.id === selected.serviceId)}
            actions={
              <>
                {modifiable ? (
                  <Button size="sm" variant="outline" onClick={() => setRescheduleOpen(true)}>
                    <RotateCcw className="size-3.5" />
                    تغییر زمان
                  </Button>
                ) : null}
                <AppointmentStatusActions appointment={selected} compact />
              </>
            }
          />
        ) : null}
      </Modal>

      {selected ? (
        <RescheduleModal
          open={rescheduleOpen}
          onClose={() => setRescheduleOpen(false)}
          appointment={selected}
        />
      ) : null}
    </div>
  );
}
