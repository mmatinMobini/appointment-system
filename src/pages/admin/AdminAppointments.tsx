import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  CalendarDays,
  Check,
  Filter,
  ListChecks,
  Plus,
  SearchX,
} from 'lucide-react';
import type { Appointment, AppointmentStatus } from '@/types';
import { useCurrentUser, useDb } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { changeAppointmentStatus } from '@/services/appointmentService';
import { STATUS_META } from '@/constants';
import { errorMessage } from '@/utils/errors';
import { normalizeSearch, toPersianDigits } from '@/utils/normalize';
import { formatJalaliKey } from '@/utils/jalali';
import { dateKeyFromInstant, formatTime, timeFromInstant, todayKey } from '@/utils/time';
import { AppointmentCard } from '@/components/appointment';
import { getAppointmentCustomer } from '@/utils/appointments';
import { AdminAppointmentModal } from '@/components/admin';
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  SegmentedControl,
  Select,
  StatusBadge,
} from '@/components/ui';

type Scope = 'all' | 'upcoming' | 'today' | 'past';

const STATUS_OPTIONS: { value: AppointmentStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'همه وضعیت‌ها' },
  { value: 'pending', label: STATUS_META.pending.label },
  { value: 'confirmed', label: STATUS_META.confirmed.label },
  { value: 'completed', label: STATUS_META.completed.label },
  { value: 'cancelled', label: STATUS_META.cancelled.label },
  { value: 'no_show', label: STATUS_META.no_show.label },
];

const PAGE_SIZE = 10;

export default function AdminAppointments() {
  const db = useDb();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [params, setParams] = useSearchParams();
  const customerFilter = params.get('customer');

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<AppointmentStatus | 'all'>('all');
  const [scope, setScope] = useState<Scope>('all');
  const [staffId, setStaffId] = useState('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const customer = customerFilter ? db?.customers.find((item) => item.id === customerFilter) : undefined;

  useEffect(() => {
    setPage(1);
  }, [query, status, scope, staffId, customerFilter]);

  const filtered = useMemo(() => {
    const normalized = normalizeSearch(query);
    const now = Date.now();
    const today = todayKey();
    const list = (db?.appointments ?? []).filter((appointment) => {
      if (customerFilter && appointment.customerId !== customerFilter) return false;
      if (status !== 'all' && appointment.status !== status) return false;
      if (staffId !== 'all' && appointment.staffId !== staffId) return false;
      if (scope === 'today' && dateKeyFromInstant(appointment.startAt) !== today) return false;
      if (scope === 'upcoming' && new Date(appointment.startAt).getTime() < now) return false;
      if (scope === 'past' && new Date(appointment.startAt).getTime() >= now) return false;
      if (normalized) {
        const itemCustomer = db?.customers.find((item) => item.id === appointment.customerId);
        const itemStaff = db?.staff.find((item) => item.id === appointment.staffId);
        const haystack = normalizeSearch(
          `${appointment.code} ${appointment.serviceNameSnapshot} ${itemCustomer?.fullName ?? ''} ${itemCustomer?.mobile ?? ''} ${itemStaff?.fullName ?? ''}`,
        );
        if (!haystack.includes(normalized)) return false;
      }
      return true;
    });
    return list.sort((a, b) =>
      scope === 'upcoming'
        ? new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
        : new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
    );
  }, [db, query, status, scope, staffId, customerFilter]);

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);

  const quickConfirm = async (appointment: Appointment) => {
    if (!user) return;
    setBusyId(appointment.id);
    try {
      const { db: next } = await changeAppointmentStatus(appointment.id, 'confirmed', user.id);
      applyDatabase(next);
      toast('success', `نوبت ${appointment.code} تأیید شد.`);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="مدیریت نوبت‌ها"
        title="همه نوبت‌ها"
        description="جستجو، فیلتر و ویرایش نوبت‌ها. برای تغییر زمان یا وضعیت، روی «مدیریت» کلیک کنید."
        actions={
          <>
            <Link to="/admin/calendar">
              <Button variant="outline">
                <CalendarDays className="size-4" />
                تقویم
              </Button>
            </Link>
            <Link to="/booking">
              <Button>
                <Plus className="size-4" />
                نوبت جدید
              </Button>
            </Link>
          </>
        }
      />

      {customer ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-2 text-[11px] text-brand-900">
          <span>
            نمایش نوبت‌های مشتری: <strong>{customer.fullName}</strong> —{' '}
            <span dir="ltr">{customer.mobile}</span>
          </span>
          <button
            type="button"
            onClick={() => setParams({})}
            className="rounded-lg border border-brand-200 bg-surface px-2 py-1 text-[10px] text-brand-800 hover:bg-brand-50"
          >
            حذف فیلتر مشتری
          </button>
        </div>
      ) : null}

      <div className="mt-4 space-y-3 rounded-2xl border border-line bg-surface p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="جستجوی کد نوبت، مشتری، موبایل یا خدمت…"
            className="flex-1"
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden items-center gap-1 text-[10px] text-muted sm:flex">
              <Filter className="size-3.5" />
              وضعیت
            </span>
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as AppointmentStatus | 'all')}
              className="h-10 w-full text-xs sm:w-40"
              aria-label="فیلتر وضعیت"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Select
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
              className="h-10 w-full text-xs sm:w-44"
              aria-label="فیلتر متخصص"
            >
              <option value="all">همه متخصصان</option>
              {(db?.staff ?? []).map((member) => (
                <option key={member.id} value={member.id}>
                  {member.fullName}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: 'همه' },
              { value: 'today', label: 'امروز' },
              { value: 'upcoming', label: 'پیش‌رو' },
              { value: 'past', label: 'گذشته' },
            ]}
          />
          <p className="text-[10px] text-muted">{toPersianDigits(filtered.length)} نوبت یافت شد</p>
        </div>
      </div>

      {filtered.length ? (
        <>
          <div className="mt-4 hidden overflow-hidden rounded-2xl border border-line bg-surface md:block">
            <table className="w-full text-right text-xs">
              <thead className="bg-stone-50 text-[10px] text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-medium">مشتری</th>
                  <th className="px-3 py-2.5 font-medium">خدمت</th>
                  <th className="px-3 py-2.5 font-medium">متخصص</th>
                  <th className="px-3 py-2.5 font-medium">زمان</th>
                  <th className="px-3 py-2.5 font-medium">وضعیت</th>
                  <th className="px-3 py-2.5 font-medium">کد</th>
                  <th className="px-3 py-2.5 text-left font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageItems.map((appointment) => {
                  const itemCustomer = getAppointmentCustomer(db, appointment);
                  const itemStaff = db?.staff.find((member) => member.id === appointment.staffId);
                  return (
                    <tr key={appointment.id} className="transition-colors hover:bg-stone-50/60">
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-ink">{itemCustomer?.fullName ?? '—'}</p>
                        <p className="mt-0.5 text-[10px] text-muted" dir="ltr">
                          {itemCustomer?.mobile ?? ''}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="max-w-40 truncate text-ink">{appointment.serviceNameSnapshot}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{itemStaff?.fullName ?? '—'}</p>
                      </td>
                      <td className="px-3 py-2.5 text-muted">{itemStaff?.fullName ?? '—'}</td>
                      <td className="px-3 py-2.5">
                        <p className="text-ink">
                          {formatJalaliKey(dateKeyFromInstant(appointment.startAt), {
                            weekday: true,
                            year: false,
                          })}
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted">
                          {formatTime(timeFromInstant(appointment.startAt))} تا{' '}
                          {formatTime(timeFromInstant(appointment.endAt))}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={appointment.status} />
                      </td>
                      <td className="px-3 py-2.5 text-[10px] text-muted">{appointment.code}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {appointment.status === 'pending' ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={busyId === appointment.id}
                              onClick={() => void quickConfirm(appointment)}
                            >
                              <Check className="size-3.5" />
                              تأیید
                            </Button>
                          ) : null}
                          <Button size="sm" variant="outline" onClick={() => setEditing(appointment)}>
                            مدیریت
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 space-y-2 md:hidden">
            {pageItems.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                customer={getAppointmentCustomer(db, appointment)}
                staff={db?.staff.find((member) => member.id === appointment.staffId)}
                showCustomer
                onClick={() => setEditing(appointment)}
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
            title="نوبتی با این فیلترها پیدا نشد"
            description="عبارت جستجو یا فیلترهای وضعیت، متخصص و بازه زمانی را تغییر دهید."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setQuery('');
                  setStatus('all');
                  setScope('all');
                  setStaffId('all');
                  setParams({});
                }}
              >
                پاک کردن فیلترها
              </Button>
            }
          />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-[10px] text-muted">
        <ListChecks className="size-3.5 text-brand-600" />
        <span>برای ویرایش زمان، خدمت، متخصص یا وضعیت از دکمه «مدیریت» استفاده کنید.</span>
        <Badge tone="warning" className="ms-auto">
          نوبت‌های گذشته قابل ویرایش زمانی نیستند
        </Badge>
      </div>

      <AdminAppointmentModal
        appointment={editing}
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
