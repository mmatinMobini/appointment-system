import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  CalendarDays,
  Mail,
  Pencil,
  Phone,
  Plus,
  SearchX,
  UserRound,
  Users,
} from 'lucide-react';
import type { Customer } from '@/types';
import { useCurrentUser, useDb } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { saveCustomer } from '@/services/customerService';
import { errorMessage } from '@/utils/errors';
import {
  formatMobile,
  isValidMobile,
  normalizeMobile,
  normalizeSearch,
  toPersianDigits,
} from '@/utils/normalize';
import {
  currentJalaliMonth,
  formatJalaliKey,
  formatJalaliNumeric,
  keyToJalali,
} from '@/utils/jalali';
import { dateKeyFromInstant, todayKey } from '@/utils/time';
import { cn } from '@/utils/cn';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Textarea,
} from '@/components/ui';

const PAGE_SIZE = 10;

export default function AdminCustomers() {
  const db = useDb();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; customer: Customer } | null>(null);

  const customers = useMemo(() => db?.customers ?? [], [db]);
  const appointments = useMemo(() => db?.appointments ?? [], [db]);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const rows = useMemo(() => {
    const normalized = normalizeSearch(query);
    const now = Date.now();
    return customers
      .filter((customer) => {
        if (!normalized) return true;
        return normalizeSearch(
          `${customer.fullName} ${customer.mobile} ${customer.email ?? ''}`,
        ).includes(normalized);
      })
      .map((customer) => {
        const list = appointments.filter((appointment) => appointment.customerId === customer.id);
        const upcoming = list.filter(
          (appointment) =>
            (appointment.status === 'pending' || appointment.status === 'confirmed') &&
            new Date(appointment.startAt).getTime() >= now,
        ).length;
        const last = list
          .filter((appointment) => new Date(appointment.startAt).getTime() < now)
          .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime())[0];
        return { customer, total: list.length, upcoming, last };
      })
      .sort((a, b) => new Date(b.customer.createdAt).getTime() - new Date(a.customer.createdAt).getTime());
  }, [customers, appointments, query]);

  const pageItems = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);

  const month = currentJalaliMonth();
  const newThisMonth = customers.filter((customer) => {
    const j = keyToJalali(dateKeyFromInstant(customer.createdAt));
    return j.jy === month.jy && j.jm === month.jm;
  }).length;
  const withUpcoming = rows.filter((row) => row.upcoming > 0).length;

  return (
    <div>
      <PageHeader
        eyebrow="مدیریت مشتریان"
        title="مشتریان"
        description="اطلاعات تماس مشتریان را مدیریت کنید و سابقه نوبت‌های هر نفر را ببینید."
        actions={
          <Button onClick={() => setModal({ mode: 'new' })}>
            <Plus className="size-4" />
            مشتری جدید
          </Button>
        }
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">کل مشتریان</p>
            <p className="mt-1 text-xl font-bold text-ink">{toPersianDigits(customers.length)}</p>
          </div>
          <Users className="size-5 text-brand-600" />
        </Card>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">دارای نوبت پیش‌رو</p>
            <p className="mt-1 text-xl font-bold text-cyan-700">{toPersianDigits(withUpcoming)}</p>
          </div>
          <CalendarDays className="size-5 text-cyan-600" />
        </Card>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">مشتریان جدید این ماه</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{toPersianDigits(newThisMonth)}</p>
          </div>
          <UserRound className="size-5 text-emerald-600" />
        </Card>
      </div>

      <div className="mt-4 max-w-md">
        <SearchInput value={query} onChange={setQuery} placeholder="جستجوی نام، موبایل یا ایمیل…" />
      </div>

      <p className="mt-3 text-[10px] text-muted">{toPersianDigits(rows.length)} مشتری یافت شد</p>

      {rows.length ? (
        <>
          <div className="mt-2 hidden overflow-hidden rounded-2xl border border-line bg-surface md:block">
            <table className="w-full text-right text-xs">
              <thead className="bg-stone-50 text-[10px] text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-medium">مشتری</th>
                  <th className="px-3 py-2.5 font-medium">تماس</th>
                  <th className="px-3 py-2.5 font-medium">نوبت‌ها</th>
                  <th className="px-3 py-2.5 font-medium">آخرین مراجعه</th>
                  <th className="px-3 py-2.5 font-medium">عضویت</th>
                  <th className="px-3 py-2.5 text-left font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageItems.map(({ customer, total, upcoming, last }) => (
                  <tr key={customer.id} className="transition-colors hover:bg-stone-50/60">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <Avatar name={customer.fullName} size="sm" />
                        <div>
                          <p className="font-medium text-ink">{customer.fullName}</p>
                          <p className="mt-0.5 text-[10px] text-muted">
                            {customer.notes ? customer.notes.slice(0, 34) : 'بدون یادداشت'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="text-ink" dir="ltr">
                        {formatMobile(customer.mobile)}
                      </p>
                      {customer.email ? (
                        <p className="mt-0.5 max-w-40 truncate text-[10px] text-muted" dir="ltr">
                          {customer.email}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge>{toPersianDigits(total)} نوبت</Badge>
                        {upcoming ? <Badge tone="info">{toPersianDigits(upcoming)} پیش‌رو</Badge> : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-muted">
                      {last
                        ? formatJalaliKey(dateKeyFromInstant(last.startAt), { year: false })
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[10px] text-muted">
                      {formatJalaliNumeric(dateKeyFromInstant(customer.createdAt))}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/admin/appointments?customer=${customer.id}`}>
                          <Button size="sm" variant="outline">
                            نوبت‌ها
                          </Button>
                        </Link>
                        <IconButton
                          label="ویرایش مشتری"
                          className="size-8"
                          onClick={() => setModal({ mode: 'edit', customer })}
                        >
                          <Pencil className="size-3.5" />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 space-y-2 md:hidden">
            {pageItems.map(({ customer, total, upcoming, last }) => (
              <Card key={customer.id} className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={customer.fullName} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">{customer.fullName}</p>
                        <p className="mt-0.5 text-[10px] text-muted" dir="ltr">
                          {formatMobile(customer.mobile)}
                        </p>
                      </div>
                      <Badge tone={upcoming ? 'info' : 'neutral'}>
                        {upcoming ? `${toPersianDigits(upcoming)} پیش‌رو` : `${toPersianDigits(total)} نوبت`}
                      </Badge>
                    </div>
                    {customer.email ? (
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-muted" dir="ltr">
                        <Mail className="size-3" />
                        {customer.email}
                      </p>
                    ) : null}
                    <p className="mt-2 text-[10px] text-muted">
                      آخرین مراجعه:{' '}
                      {last ? formatJalaliKey(dateKeyFromInstant(last.startAt), { year: false }) : '—'}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <Link to={`/admin/appointments?customer=${customer.id}`} className="flex-1">
                        <Button size="sm" variant="outline" className="w-full">
                          مشاهده نوبت‌ها
                        </Button>
                      </Link>
                      <Button size="sm" variant="secondary" onClick={() => setModal({ mode: 'edit', customer })}>
                        ویرایش
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-3">
            <Pagination page={page} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} />
          </div>
        </>
      ) : (
        <div className="mt-4">
          <EmptyState
            icon={SearchX}
            title="مشتری‌ای پیدا نشد"
            description="عبارت جستجو را تغییر دهید یا مشتری جدیدی اضافه کنید."
            action={
              <Button variant="outline" onClick={() => setQuery('')}>
                پاک کردن جستجو
              </Button>
            }
          />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-[10px] text-muted">
        <Phone className="size-3.5 text-brand-600" />
        <span>شماره موبایل هر مشتری یکتا است. برای ورود مشتری، همین شماره استفاده می‌شود.</span>
        <span className="ms-auto inline-flex items-center gap-1">
          <CalendarDays className="size-3" />
          امروز: {formatJalaliKey(todayKey(), { weekday: true })}
        </span>
      </div>

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'ویرایش مشتری' : 'مشتری جدید'}
        description="اطلاعات تماس مشتری در نوبت‌ها و داشبورد او نمایش داده می‌شود."
        size="md"
      >
        {modal ? (
          <CustomerForm
            customer={modal.mode === 'edit' ? modal.customer : undefined}
            onClose={() => setModal(null)}
          />
        ) : null}
      </Modal>
    </div>
  );
}

function CustomerForm({ customer, onClose }: { customer?: Customer; onClose: () => void }) {
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [fullName, setFullName] = useState(customer?.fullName ?? '');
  const [mobile, setMobile] = useState(customer?.mobile ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    if (fullName.trim().length < 2) {
      setError('نام و نام خانوادگی را کامل وارد کنید.');
      return;
    }
    if (!isValidMobile(mobile)) {
      setError('شماره موبایل معتبر نیست.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { db: next } = await saveCustomer(
        {
          id: customer?.id,
          fullName,
          mobile: normalizeMobile(mobile),
          email: email || undefined,
          notes: notes || undefined,
        },
        user.id,
      );
      applyDatabase(next);
      toast('success', customer ? 'اطلاعات مشتری ذخیره شد.' : 'مشتری جدید ایجاد شد.');
      onClose();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast('error', message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <Field label="نام و نام خانوادگی" required>
        <Input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="مثلاً زهرا کریمی" />
      </Field>
      <Field label="شماره موبایل" required help="نمونه: ۰۹۱۲۰۰۰۰۰۰۱">
        <Input
          value={mobile}
          onChange={(event) => setMobile(event.target.value)}
          inputMode="tel"
          dir="ltr"
          className={cn('text-right')}
          placeholder="۰۹۱۲…"
        />
      </Field>
      <Field label="ایمیل (اختیاری)">
        <Input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          dir="ltr"
          className="text-right"
          placeholder="name@example.com"
        />
      </Field>
      <Field label="یادداشت (اختیاری)">
        <Textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="min-h-16"
          placeholder="نکات مهم درباره مشتری…"
        />
      </Field>
      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] leading-6 text-rose-700">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 border-t border-line pt-3">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          انصراف
        </Button>
        <Button type="submit" loading={saving}>
          {customer ? 'ذخیره تغییرات' : 'ایجاد مشتری'}
        </Button>
      </div>
    </form>
  );
}
