import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  Pencil,
  Plus,
  Scissors,
  SearchX,
  Trash2,
  Users,
} from 'lucide-react';
import type { Staff, StaffBreak, WeeklySchedule } from '@/types';
import { useCurrentUser, useDb } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { deleteStaff, saveStaff } from '@/services/managementService';
import { WEEKDAY_NAMES } from '@/constants';
import { errorMessage } from '@/utils/errors';
import { normalizeSearch, toPersianDigits } from '@/utils/normalize';
import { dateKeyFromInstant, todayKey } from '@/utils/time';
import { scheduleFrom } from '@/storage/schema';
import { cn } from '@/utils/cn';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Textarea,
} from '@/components/ui';
import {
  BreaksEditor,
  DaysOffPicker,
  ScheduleSummary,
  WeeklyScheduleEditor,
} from '@/components/admin';

type StaffModalState = { mode: 'new' } | { mode: 'edit'; staff: Staff } | null;

function defaultSchedule(): WeeklySchedule {
  return scheduleFrom({
    0: [{ start: '09:00', end: '18:00' }],
    1: [{ start: '09:00', end: '18:00' }],
    2: [{ start: '09:00', end: '18:00' }],
    3: [{ start: '09:00', end: '18:00' }],
    4: [{ start: '09:00', end: '18:00' }],
    5: [{ start: '09:00', end: '15:00' }],
    6: [],
  });
}

export default function AdminStaff() {
  const db = useDb();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);

  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<StaffModalState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Staff | null>(null);
  const [deleting, setDeleting] = useState(false);

  const staff = useMemo(() => db?.staff ?? [], [db]);
  const services = useMemo(() => db?.services ?? [], [db]);
  const today = todayKey();

  const filtered = useMemo(() => {
    const normalized = normalizeSearch(query);
    return staff.filter((member) => {
      if (!normalized) return true;
      const serviceTitles = services
        .filter((service) => member.serviceIds.includes(service.id))
        .map((service) => service.title)
        .join(' ');
      return normalizeSearch(`${member.fullName} ${member.title} ${member.bio} ${serviceTitles}`).includes(
        normalized,
      );
    });
  }, [staff, services, query]);

  const activeCount = staff.filter((member) => member.isActive).length;
  const todayCount = (db?.appointments ?? []).filter(
    (appointment) =>
      dateKeyFromInstant(appointment.startAt) === today && appointment.status !== 'cancelled',
  ).length;

  const confirmDelete = async () => {
    if (!deleteTarget || !user) return;
    setDeleting(true);
    try {
      const next = await deleteStaff(deleteTarget.id, user.id);
      applyDatabase(next);
      toast('success', 'متخصص حذف شد.');
      setDeleteTarget(null);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="مدیریت تیم"
        title="متخصصان"
        description="پروفایل، خدمات و برنامه کاری متخصصان را مدیریت کنید. برنامه هر متخصص مبنای محاسبه زمان‌های آزاد است."
        actions={
          <Button onClick={() => setModal({ mode: 'new' })}>
            <Plus className="size-4" />
            متخصص جدید
          </Button>
        }
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">کل متخصصان</p>
            <p className="mt-1 text-xl font-bold text-ink">{toPersianDigits(staff.length)}</p>
          </div>
          <Users className="size-5 text-brand-600" />
        </Card>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">متخصصان فعال</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{toPersianDigits(activeCount)}</p>
          </div>
          <Scissors className="size-5 text-emerald-600" />
        </Card>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">نوبت‌های امروز تیم</p>
            <p className="mt-1 text-xl font-bold text-ink">{toPersianDigits(todayCount)}</p>
          </div>
          <CalendarDays className="size-5 text-cyan-600" />
        </Card>
      </div>

      <div className="mt-4 max-w-md">
        <SearchInput value={query} onChange={setQuery} placeholder="جستجوی نام، تخصص یا خدمت…" />
      </div>

      {filtered.length ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {filtered.map((member) => {
            const memberServices = services.filter((service) => member.serviceIds.includes(service.id));
            const workingDays = ([0, 1, 2, 3, 4, 5, 6] as const).filter(
              (day) => (member.workingHours[day] ?? []).length > 0,
            );
            const memberToday = (db?.appointments ?? []).filter(
              (appointment) =>
                appointment.staffId === member.id &&
                dateKeyFromInstant(appointment.startAt) === today &&
                appointment.status !== 'cancelled',
            ).length;
            return (
              <Card key={member.id} className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={member.fullName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-ink">{member.fullName}</h2>
                      <Badge tone={member.isActive ? 'success' : 'neutral'}>
                        {member.isActive ? 'فعال' : 'غیرفعال'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-brand-700">{member.title}</p>
                    <p className="mt-1.5 line-clamp-2 text-[10px] leading-5 text-muted">{member.bio}</p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <IconButton
                      label="ویرایش متخصص"
                      className="size-8"
                      onClick={() => setModal({ mode: 'edit', staff: member })}
                    >
                      <Pencil className="size-3.5" />
                    </IconButton>
                    <IconButton
                      label="حذف متخصص"
                      className="size-8 text-rose-500"
                      onClick={() => setDeleteTarget(member)}
                    >
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {memberServices.map((service) => (
                    <span
                      key={service.id}
                      className="rounded-full bg-stone-100 px-2 py-0.5 text-[9px] text-stone-700"
                    >
                      {service.title}
                    </span>
                  ))}
                  {!memberServices.length ? (
                    <Badge tone="warning">خدمتی اختصاص داده نشده</Badge>
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-[10px]">
                  <div>
                    <p className="flex items-center gap-1 text-muted">
                      <Clock className="size-3" />
                      روزهای کاری
                    </p>
                    <p className="mt-1 font-medium text-ink">
                      {workingDays.length
                        ? workingDays.map((day) => WEEKDAY_NAMES[day]).join('، ')
                        : 'بدون برنامه'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">نوبت‌های امروز</p>
                    <p className="mt-1 font-medium text-ink">{toPersianDigits(memberToday)} نوبت</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState
            icon={SearchX}
            title="متخصصی پیدا نشد"
            description="عبارت جستجو را تغییر دهید یا متخصص جدیدی اضافه کنید."
            action={
              <Button variant="outline" onClick={() => setQuery('')}>
                پاک کردن جستجو
              </Button>
            }
          />
        </div>
      )}

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'ویرایش متخصص' : 'متخصص جدید'}
        description="برنامه کاری و استراحت‌ها در محاسبه ظرفیت روزانه و زمان‌های آزاد استفاده می‌شوند."
        size="xl"
      >
        {modal ? (
          <StaffForm
            staff={modal.mode === 'edit' ? modal.staff : undefined}
            services={services}
            onClose={() => setModal(null)}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف متخصص"
        description={
          deleteTarget
            ? `آیا از حذف «${deleteTarget.fullName}» مطمئن هستید؟ اگر این متخصص نوبت ثبت‌شده داشته باشد، حذف انجام نمی‌شود.`
            : ''
        }
        confirmLabel="بله، حذف کن"
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}

function StaffForm({
  staff,
  services,
  onClose,
}: {
  staff?: Staff;
  services: { id: string; title: string; isActive: boolean }[];
  onClose: () => void;
}) {
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);

  const [fullName, setFullName] = useState(staff?.fullName ?? '');
  const [title, setTitle] = useState(staff?.title ?? '');
  const [bio, setBio] = useState(staff?.bio ?? '');
  const [serviceIds, setServiceIds] = useState<string[]>(staff?.serviceIds ?? []);
  const [workingHours, setWorkingHours] = useState<WeeklySchedule>(staff?.workingHours ?? defaultSchedule());
  const [breaks, setBreaks] = useState<StaffBreak[]>(staff?.breaks ?? []);
  const [daysOff, setDaysOff] = useState<string[]>(staff?.daysOff ?? []);
  const [isActive, setIsActive] = useState(staff?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleService = (id: string) => {
    setServiceIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    if (fullName.trim().length < 2) {
      setError('نام متخصص را کامل وارد کنید.');
      return;
    }
    if (!serviceIds.length) {
      setError('حداقل یک خدمت برای این متخصص انتخاب کنید.');
      return;
    }
    const hasWorkingDay = ([0, 1, 2, 3, 4, 5, 6] as const).some(
      (day) => (workingHours[day] ?? []).length > 0,
    );
    if (!hasWorkingDay) {
      setError('حداقل برای یک روز، بازه کاری تعیین کنید.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { db: next } = await saveStaff(
        {
          id: staff?.id,
          fullName,
          title,
          bio,
          serviceIds,
          workingHours,
          breaks,
          daysOff,
          isActive,
        },
        user.id,
      );
      applyDatabase(next);
      toast('success', staff ? 'اطلاعات متخصص ذخیره شد.' : 'متخصص جدید ایجاد شد.');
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
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نام و نام خانوادگی" required>
          <Input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="مثلاً نرگس احمدی" />
        </Field>
        <Field label="عنوان تخصص" help="مثلاً متخصص رنگ و کراتین">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="عنوان کوتاه" />
        </Field>
        <Field label="معرفی کوتاه" className="sm:col-span-2">
          <Textarea
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            className="min-h-16"
            placeholder="تجربه، تخصص و سبک کاری…"
          />
        </Field>
        <Field label="وضعیت">
          <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs text-ink">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="size-4 accent-brand-600"
            />
            این متخصص برای رزرو فعال باشد
          </label>
        </Field>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink">خدمات قابل ارائه</h3>
          <span className="text-[10px] text-muted">{toPersianDigits(serviceIds.length)} خدمت انتخاب شده</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            const checked = serviceIds.includes(service.id);
            return (
              <label
                key={service.id}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-[11px] transition-colors',
                  checked ? 'border-brand-400 bg-brand-50/60 text-ink' : 'border-line bg-surface text-muted hover:border-brand-200',
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleService(service.id)}
                  className="size-3.5 accent-brand-600"
                />
                <span className="min-w-0 flex-1 truncate">{service.title}</span>
                {!service.isActive ? <Badge tone="warning">غیرفعال</Badge> : null}
              </label>
            );
          })}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-ink">
            <Clock className="size-4 text-brand-600" />
            برنامه هفتگی
          </h3>
          <WeeklyScheduleEditor value={workingHours} onChange={setWorkingHours} />
        </div>
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-bold text-ink">استراحت‌ها</h3>
            <BreaksEditor value={breaks} onChange={setBreaks} />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold text-ink">روزهای تعطیل</h3>
            <DaysOffPicker value={daysOff} onChange={setDaysOff} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-stone-50 p-3">
        <p className="mb-2 text-[11px] font-semibold text-ink">پیش‌نمایش برنامه</p>
        <ScheduleSummary schedule={workingHours} />
      </div>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] leading-6 text-rose-700">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          انصراف
        </Button>
        <Button type="submit" loading={saving}>
          {staff ? 'ذخیره تغییرات' : 'ایجاد متخصص'}
        </Button>
      </div>
    </form>
  );
}
