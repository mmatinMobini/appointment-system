import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertTriangle,
  Database,
  Download,
  FileJson,
  HardDrive,
  RefreshCw,
  Save,
  Upload,
} from 'lucide-react';
import type { BusinessSettings } from '@/types';
import { useCurrentUser, useDb, useSettings } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { saveSettings } from '@/services/managementService';
import {
  downloadJson,
  exportDatabaseJson,
  exportFileName,
  importDatabaseJson,
  readFileAsText,
  resetDemoData,
} from '@/services/dataTransferService';
import { DB_KEY } from '@/constants';
import { errorMessage } from '@/utils/errors';
import { formatJalaliInstant } from '@/utils/jalali';
import { toPersianDigits } from '@/utils/normalize';
import { FaqEditor, HolidaysEditor, WeeklyScheduleEditor } from '@/components/admin';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Textarea,
} from '@/components/ui';

export default function AdminSettings() {
  const db = useDb();
  const settings = useSettings();
  const user = useCurrentUser();
  const dbRevision = useAppStore((state) => state.dbRevision);
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const refresh = useAppStore((state) => state.refresh);
  const logout = useAppStore((state) => state.logout);
  const toast = useAppStore((state) => state.toast);
  const navigate = useNavigate();

  const [draft, setDraft] = useState<BusinessSettings | null>(settings);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ name: string; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const storage = useMemo(() => {
    void dbRevision;
    try {
      const raw = window.localStorage.getItem(DB_KEY);
      return {
        bytes: raw ? new Blob([raw]).size : 0,
        available: Boolean(raw),
      };
    } catch {
      return { bytes: 0, available: false };
    }
  }, [dbRevision]);

  if (!draft) {
    return <p className="text-xs text-muted">تنظیمات یافت نشد.</p>;
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const update = (patch: Partial<BusinessSettings>) => setDraft((current) => (current ? { ...current, ...patch } : current));

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const next = await saveSettings(draft, user.id);
      applyDatabase(next);
      toast('success', 'تنظیمات کسب‌وکار ذخیره شد.');
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const json = await exportDatabaseJson();
      downloadJson(exportFileName(), json);
      toast('success', 'نسخه پشتیبان دانلود شد.');
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setExporting(false);
    }
  };

  const onFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      setPendingImport({ name: file.name, text });
    } catch (caught) {
      toast('error', errorMessage(caught));
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    setImporting(true);
    try {
      const next = await importDatabaseJson(pendingImport.text);
      applyDatabase(next);
      await refresh();
      toast('success', 'داده‌ها با موفقیت جایگزین شد.');
      setPendingImport(null);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setImporting(false);
    }
  };

  const confirmReset = async () => {
    setResetting(true);
    try {
      const next = await resetDemoData();
      applyDatabase(next);
      logout();
      toast('success', 'داده‌های نمایشی بازسازی شد. لطفاً دوباره وارد شوید.');
      setResetOpen(false);
      navigate('/login');
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="تنظیمات"
        title="پیکربندی کسب‌وکار"
        description="اطلاعات سالن، ساعات کاری، قوانین رزرو و داده‌های محلی را مدیریت کنید."
        actions={
          <>
            <Button variant="outline" disabled={!dirty || saving} onClick={() => setDraft(settings)}>
              بازنشانی تغییرات
            </Button>
            <Button onClick={save} loading={saving} disabled={!dirty}>
              <Save className="size-4" />
              ذخیره تنظیمات
            </Button>
          </>
        }
      />

      {dirty ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          <AlertTriangle className="size-4 shrink-0" />
          تغییرات ذخیره‌نشده دارید. برای اعمال، دکمه «ذخیره تنظیمات» را بزنید.
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">اطلاعات کسب‌وکار</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="نام سالن" required>
                <Input
                  value={draft.businessName}
                  onChange={(event) => update({ businessName: event.target.value })}
                />
              </Field>
              <Field label="شعار کوتاه">
                <Input
                  value={draft.tagline ?? ''}
                  onChange={(event) => update({ tagline: event.target.value })}
                  placeholder="زیبایی، در زمان شما"
                />
              </Field>
              <Field label="توضیحات" className="sm:col-span-2">
                <Textarea
                  value={draft.description}
                  onChange={(event) => update({ description: event.target.value })}
                  className="min-h-20"
                />
              </Field>
              <Field label="آدرس" className="sm:col-span-2">
                <Input value={draft.address} onChange={(event) => update({ address: event.target.value })} />
              </Field>
              <Field label="تلفن">
                <Input
                  value={draft.phone}
                  onChange={(event) => update({ phone: event.target.value })}
                  dir="ltr"
                  className="text-right"
                />
              </Field>
              <Field label="سال تأسیس (شمسی)" help="برای محاسبه سال‌های تجربه">
                <Input
                  type="number"
                  value={draft.establishedYear ?? ''}
                  onChange={(event) =>
                    update({
                      establishedYear: event.target.value ? Number(event.target.value) : undefined,
                    })
                  }
                  dir="ltr"
                  className="text-right"
                />
              </Field>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">ساعات کاری سالن</h2>
            <p className="mt-0.5 text-[10px] text-muted">
              ظرفیت نهایی هر روز، اشتراک ساعات سالن و ساعات کاری متخصص است.
            </p>
            <div className="mt-3">
              <WeeklyScheduleEditor
                value={draft.workingHours}
                onChange={(workingHours) => update({ workingHours })}
              />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">قوانین رزرو</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="بافر پیش‌فرض (دقیقه)" help="حداقل فاصله بین دو نوبت">
                <Input
                  type="number"
                  min={0}
                  value={draft.bufferMinutes}
                  onChange={(event) => update({ bufferMinutes: Number(event.target.value) })}
                  dir="ltr"
                  className="text-right"
                />
              </Field>
              <Field label="گام زمانی نوبت‌ها (دقیقه)" help="حداقل ۵ دقیقه">
                <Input
                  type="number"
                  min={5}
                  step={5}
                  value={draft.slotStepMinutes}
                  onChange={(event) => update({ slotStepMinutes: Number(event.target.value) })}
                  dir="ltr"
                  className="text-right"
                />
              </Field>
              <Field label="حداقل زمان تا شروع نوبت (دقیقه)" help="نوبت‌های نزدیک‌تر نمایش داده نمی‌شوند.">
                <Input
                  type="number"
                  min={0}
                  value={draft.minLeadTimeMinutes}
                  onChange={(event) => update({ minLeadTimeMinutes: Number(event.target.value) })}
                  dir="ltr"
                  className="text-right"
                />
              </Field>
              <Field label="تأیید خودکار رزرو مشتری">
                <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={draft.autoConfirmCustomerBookings}
                    onChange={(event) => update({ autoConfirmCustomerBookings: event.target.checked })}
                    className="size-4 accent-brand-600"
                  />
                  نوبت مشتری بلافاصله تأیید شود
                </label>
              </Field>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">سیاست لغو و تغییر زمان</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="حداقل فاصله لغو (ساعت)">
                <Input
                  type="number"
                  min={0}
                  value={draft.cancellationPolicy.minHoursBefore}
                  onChange={(event) =>
                    update({
                      cancellationPolicy: {
                        ...draft.cancellationPolicy,
                        minHoursBefore: Number(event.target.value),
                      },
                    })
                  }
                  dir="ltr"
                  className="text-right"
                />
              </Field>
              <Field label="حداقل فاصله تغییر زمان (ساعت)">
                <Input
                  type="number"
                  min={0}
                  value={draft.cancellationPolicy.minHoursBeforeReschedule}
                  onChange={(event) =>
                    update({
                      cancellationPolicy: {
                        ...draft.cancellationPolicy,
                        minHoursBeforeReschedule: Number(event.target.value),
                      },
                    })
                  }
                  dir="ltr"
                  className="text-right"
                />
              </Field>
              <Field label="اجازه لغو توسط مشتری" className="sm:col-span-2">
                <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={draft.cancellationPolicy.allowCustomerCancel}
                    onChange={(event) =>
                      update({
                        cancellationPolicy: {
                          ...draft.cancellationPolicy,
                          allowCustomerCancel: event.target.checked,
                        },
                      })
                    }
                    className="size-4 accent-brand-600"
                  />
                  مشتری بتواند در بازه مجاز، نوبت را لغو کند
                </label>
              </Field>
            </div>
            <p className="mt-3 rounded-xl bg-stone-50 p-3 text-[10px] leading-5 text-muted">
              مدیر و متخصص همیشه می‌توانند نوبت را لغو یا جابه‌جا کنند؛ این قوانین فقط برای مشتری اعمال
              می‌شوند.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">تعطیلات سالن</h2>
            <p className="mt-0.5 text-[10px] text-muted">
              در این تاریخ‌ها هیچ زمان آزادی نمایش داده نمی‌شود.
            </p>
            <div className="mt-3">
              <HolidaysEditor value={draft.holidays} onChange={(holidays) => update({ holidays })} />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">سوالات متداول</h2>
            <div className="mt-3">
              <FaqEditor value={draft.faq} onChange={(faq) => update({ faq })} />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">قوانین و توضیحات</h2>
            <Field label="متن قوانین" className="mt-3">
              <Textarea
                value={draft.terms ?? ''}
                onChange={(event) => update({ terms: event.target.value })}
                className="min-h-24"
              />
            </Field>
          </Card>

          <div className="flex justify-end">
            <Button onClick={save} loading={saving} disabled={!dirty}>
              <Save className="size-4" />
              ذخیره تنظیمات
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
                <Database className="size-4 text-brand-600" />
                مدیریت داده‌ها
              </h2>
              <Badge tone={storage.available ? 'success' : 'warning'}>
                {storage.available ? 'فعال' : 'خالی'}
              </Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
              <div className="rounded-xl bg-stone-50 p-2.5">
                <p className="text-muted">حجم داده</p>
                <p className="mt-1 font-bold text-ink">{toPersianDigits((storage.bytes / 1024).toFixed(1))} کیلوبایت</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-2.5">
                <p className="text-muted">نوبت‌ها</p>
                <p className="mt-1 font-bold text-ink">{toPersianDigits(db?.appointments.length ?? 0)}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-2.5">
                <p className="text-muted">مشتریان</p>
                <p className="mt-1 font-bold text-ink">{toPersianDigits(db?.customers.length ?? 0)}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-2.5">
                <p className="text-muted">متخصصان</p>
                <p className="mt-1 font-bold text-ink">{toPersianDigits(db?.staff.length ?? 0)}</p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <Button variant="outline" className="w-full" onClick={exportData} loading={exporting}>
                <Download className="size-4" />
                خروجی JSON
              </Button>
              <Button variant="outline" className="w-full" onClick={() => fileRef.current?.click()}>
                <Upload className="size-4" />
                ورود از فایل JSON
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={onFileChange}
              />
              <Button variant="danger" className="w-full" onClick={() => setResetOpen(true)}>
                <RefreshCw className="size-4" />
                بازسازی داده‌های نمایشی
              </Button>
            </div>

            <p className="mt-3 text-[10px] leading-5 text-muted">
              پیش از ورود داده جدید، از داده فعلی یک نسخه پشتیبان خودکار در LocalStorage نگه داشته می‌شود.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <HardDrive className="size-4 text-brand-600" />
              وضعیت ذخیره‌سازی
            </h2>
            <div className="mt-3 space-y-2 text-[10px] text-muted">
              <p className="flex items-center justify-between gap-2">
                <span>کلید ذخیره‌سازی</span>
                <span className="font-mono text-[9px] text-ink" dir="ltr">
                  {DB_KEY}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2">
                <span>تاریخ ساخت داده نمایشی</span>
                <span className="font-medium text-ink">
                  {db?.meta.demoSeededAt
                    ? formatJalaliInstant(db.meta.demoSeededAt, { time: true })
                    : '—'}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2">
                <span>شماره دنباله نوبت</span>
                <span className="font-medium text-ink">
                  {toPersianDigits(db?.meta.appointmentSequence ?? 0)}
                </span>
              </p>
            </div>
            <div className="mt-3 rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-[10px] leading-5 text-brand-900">
              این برنامه سرور ندارد؛ داده‌ها فقط روی همین مرورگر ذخیره می‌شوند. برای انتقال به دستگاه دیگر،
              از خروجی JSON استفاده کنید.
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <FileJson className="size-4 text-brand-600" />
              راهنمای پشتیبان‌گیری
            </h2>
            <ol className="mt-2 list-decimal space-y-1.5 pe-4 text-[10px] leading-5 text-muted">
              <li>قبل از بازنشانی یا ورود داده جدید، خروجی JSON بگیرید.</li>
              <li>فایل خروجی شامل همه نوبت‌ها، مشتریان و تنظیمات است.</li>
              <li>برای بازگردانی، همان فایل را از بخش «ورود از فایل JSON» بارگذاری کنید.</li>
              <li>پس از ورود داده، ممکن است نیاز باشد دوباره وارد حساب شوید.</li>
            </ol>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="جایگزینی داده‌ها"
        description={
          pendingImport
            ? `داده‌های فعلی با محتوای فایل «${pendingImport.name}» جایگزین می‌شود. یک نسخه پشتیبان خودکار نگه داشته می‌شود.`
            : ''
        }
        confirmLabel="بله، جایگزین کن"
        onConfirm={confirmImport}
        onClose={() => setPendingImport(null)}
        loading={importing}
      />

      <ConfirmDialog
        open={resetOpen}
        title="بازسازی داده‌های نمایشی"
        description="همه نوبت‌ها، مشتریان و تغییرات شما حذف و داده‌های نمونه اولیه بازسازی می‌شوند. پیش از ادامه، خروجی بگیرید."
        confirmLabel="بله، بازسازی کن"
        onConfirm={confirmReset}
        onClose={() => setResetOpen(false)}
        loading={resetting}
      />
    </div>
  );
}
