import { useMemo, useState } from 'react';
import {
  Clock,
  Layers,
  Pencil,
  Plus,
  Scissors,
  SearchX,
  Trash2,
} from 'lucide-react';
import type { Service, ServiceCategory } from '@/types';
import { useCurrentUser, useDb } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  deleteCategory,
  deleteService,
  saveCategory,
  saveService,
} from '@/services/managementService';
import { SERVICE_COLORS, SERVICE_ICONS } from '@/constants';
import { errorMessage } from '@/utils/errors';
import { formatToman } from '@/utils/money';
import { formatDuration } from '@/utils/time';
import { normalizeSearch, toPersianDigits } from '@/utils/normalize';
import { cn } from '@/utils/cn';
import {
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
  Select,
  ServiceIcon,
  Textarea,
} from '@/components/ui';

const iconLabels: Record<string, string> = {
  scissors: 'قیچی',
  sparkles: 'درخشش',
  hand: 'دست',
  droplets: 'قطره',
  brush: 'قلم‌مو',
  eye: 'چشم',
  flower: 'گل',
  heart: 'قلب',
};

const colorSwatches: Record<string, string> = {
  teal: 'bg-teal-500',
  rose: 'bg-rose-500',
  amber: 'bg-amber-500',
  violet: 'bg-violet-500',
  sky: 'bg-sky-500',
  emerald: 'bg-emerald-500',
};

type ServiceModalState = { mode: 'new' } | { mode: 'edit'; service: Service } | null;
type CategoryModalState = { mode: 'new' } | { mode: 'edit'; category: ServiceCategory } | null;
type DeleteTarget = { type: 'service' | 'category'; id: string; title: string } | null;

export default function AdminServices() {
  const db = useDb();
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [serviceModal, setServiceModal] = useState<ServiceModalState>(null);
  const [categoryModal, setCategoryModal] = useState<CategoryModalState>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const categories = useMemo(() => db?.categories ?? [], [db]);
  const services = useMemo(() => db?.services ?? [], [db]);

  const filtered = useMemo(() => {
    const normalized = normalizeSearch(query);
    return services
      .filter((service) => categoryId === 'all' || service.categoryId === categoryId)
      .filter((service) => {
        if (!normalized) return true;
        const category = categories.find((item) => item.id === service.categoryId);
        return normalizeSearch(`${service.title} ${service.description} ${category?.title ?? ''}`).includes(
          normalized,
        );
      })
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.title.localeCompare(b.title, 'fa'));
  }, [services, categories, query, categoryId]);

  const toggleActive = async (service: Service) => {
    if (!user) return;
    setTogglingId(service.id);
    try {
      const { db: next } = await saveService(
        {
          id: service.id,
          title: service.title,
          description: service.description,
          categoryId: service.categoryId,
          price: service.price,
          durationMinutes: service.durationMinutes,
          bufferMinutes: service.bufferMinutes,
          icon: service.icon,
          color: service.color,
          isActive: !service.isActive,
        },
        user.id,
      );
      applyDatabase(next);
      toast('success', service.isActive ? 'خدمت غیرفعال شد.' : 'خدمت فعال شد.');
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !user) return;
    setDeleting(true);
    try {
      const next =
        deleteTarget.type === 'service'
          ? await deleteService(deleteTarget.id, user.id)
          : await deleteCategory(deleteTarget.id, user.id);
      applyDatabase(next);
      toast('success', `${deleteTarget.type === 'service' ? 'خدمت' : 'دسته'} حذف شد.`);
      setDeleteTarget(null);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const activeCount = services.filter((service) => service.isActive).length;

  return (
    <div>
      <PageHeader
        eyebrow="مدیریت خدمات"
        title="خدمات و دسته‌بندی‌ها"
        description="قیمت، مدت، بافر زمانی و وضعیت خدمات را مدیریت کنید. خدماتی که در نوبت‌ها استفاده شده‌اند حذف نمی‌شوند."
        actions={
          <>
            <Button variant="outline" onClick={() => setCategoryModal({ mode: 'new' })}>
              <Layers className="size-4" />
              دسته جدید
            </Button>
            <Button onClick={() => setServiceModal({ mode: 'new' })} disabled={!categories.length}>
              <Plus className="size-4" />
              خدمت جدید
            </Button>
          </>
        }
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">کل خدمات</p>
            <p className="mt-1 text-xl font-bold text-ink">{toPersianDigits(services.length)}</p>
          </div>
          <Scissors className="size-5 text-brand-600" />
        </Card>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">خدمات فعال</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{toPersianDigits(activeCount)}</p>
          </div>
          <Clock className="size-5 text-emerald-600" />
        </Card>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[10px] text-muted">دسته‌بندی‌ها</p>
            <p className="mt-1 text-xl font-bold text-ink">{toPersianDigits(categories.length)}</p>
          </div>
          <Layers className="size-5 text-cyan-600" />
        </Card>
      </div>

      <Card className="mt-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">دسته‌بندی‌ها</h2>
          <p className="text-[10px] text-muted">برای حذف، دسته باید بدون خدمت باشد.</p>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {categories
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((category) => {
              const count = services.filter((service) => service.categoryId === category.id).length;
              return (
                <div key={category.id} className="rounded-xl border border-line bg-stone-50/60 p-3">
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{category.title}</p>
                      <p className="mt-0.5 text-[10px] text-muted">{toPersianDigits(count)} خدمت</p>
                    </div>
                    <div className="flex shrink-0">
                      <IconButton
                        label="ویرایش دسته"
                        className="size-7"
                        onClick={() => setCategoryModal({ mode: 'edit', category })}
                      >
                        <Pencil className="size-3" />
                      </IconButton>
                      <IconButton
                        label="حذف دسته"
                        className="size-7 text-rose-500"
                        disabled={count > 0}
                        title={count > 0 ? 'ابتدا خدمات این دسته را منتقل یا حذف کنید.' : undefined}
                        onClick={() =>
                          setDeleteTarget({ type: 'category', id: category.id, title: category.title })
                        }
                      >
                        <Trash2 className="size-3" />
                      </IconButton>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </Card>

      <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center">
        <SearchInput value={query} onChange={setQuery} placeholder="جستجوی خدمت…" className="flex-1" />
        <Select
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          className="h-10 w-full text-xs sm:w-48"
          aria-label="فیلتر دسته"
        >
          <option value="all">همه دسته‌ها</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.title}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length ? (
        <>
          <div className="mt-4 hidden overflow-hidden rounded-2xl border border-line bg-surface lg:block">
            <table className="w-full text-right text-xs">
              <thead className="bg-stone-50 text-[10px] text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-medium">خدمت</th>
                  <th className="px-3 py-2.5 font-medium">دسته</th>
                  <th className="px-3 py-2.5 font-medium">مدت / بافر</th>
                  <th className="px-3 py-2.5 font-medium">قیمت</th>
                  <th className="px-3 py-2.5 font-medium">وضعیت</th>
                  <th className="px-3 py-2.5 text-left font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((service) => {
                  const category = categories.find((item) => item.id === service.categoryId);
                  return (
                    <tr key={service.id} className="transition-colors hover:bg-stone-50/60">
                      <td className="px-3 py-3">
                        <div className="flex items-start gap-2.5">
                          <ServiceIcon icon={service.icon} color={service.color} />
                          <div className="min-w-0">
                            <p className="font-semibold text-ink">{service.title}</p>
                            <p className="mt-0.5 line-clamp-1 max-w-72 text-[10px] text-muted">
                              {service.description}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge>{category?.title ?? '—'}</Badge>
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {formatDuration(service.durationMinutes)}
                        <span className="mx-1">•</span>
                        بافر {toPersianDigits(service.bufferMinutes ?? 0)} دقیقه
                      </td>
                      <td className="px-3 py-3 font-semibold text-brand-700">
                        {formatToman(service.price)}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          disabled={togglingId === service.id}
                          onClick={() => void toggleActive(service)}
                          className="disabled:opacity-50"
                        >
                          <Badge tone={service.isActive ? 'success' : 'neutral'}>
                            {service.isActive ? 'فعال' : 'غیرفعال'}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <IconButton
                            label="ویرایش خدمت"
                            className="size-8"
                            onClick={() => setServiceModal({ mode: 'edit', service })}
                          >
                            <Pencil className="size-3.5" />
                          </IconButton>
                          <IconButton
                            label="حذف خدمت"
                            className="size-8 text-rose-500"
                            onClick={() =>
                              setDeleteTarget({ type: 'service', id: service.id, title: service.title })
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:hidden">
            {filtered.map((service) => {
              const category = categories.find((item) => item.id === service.categoryId);
              return (
                <Card key={service.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <ServiceIcon icon={service.icon} color={service.color} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-ink">{service.title}</p>
                        <Badge tone={service.isActive ? 'success' : 'neutral'}>
                          {service.isActive ? 'فعال' : 'غیرفعال'}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[10px] text-muted">
                        {category?.title} • {formatDuration(service.durationMinutes)}
                      </p>
                      <p className="mt-2 line-clamp-2 text-[10px] leading-5 text-muted">{service.description}</p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-brand-700">{formatToman(service.price)}</span>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setServiceModal({ mode: 'edit', service })}
                          >
                            ویرایش
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-rose-600"
                            onClick={() =>
                              setDeleteTarget({ type: 'service', id: service.id, title: service.title })
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      ) : (
        <div className="mt-4">
          <EmptyState
            icon={SearchX}
            title="خدمتی پیدا نشد"
            description="عبارت جستجو یا فیلتر دسته را تغییر دهید."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setQuery('');
                  setCategoryId('all');
                }}
              >
                پاک کردن فیلترها
              </Button>
            }
          />
        </div>
      )}

      <Modal
        open={Boolean(serviceModal)}
        onClose={() => setServiceModal(null)}
        title={serviceModal?.mode === 'edit' ? 'ویرایش خدمت' : 'خدمت جدید'}
        description="مدت و بافر زمانی در محاسبه ظرفیت و جلوگیری از تداخل نوبت‌ها استفاده می‌شوند."
        size="lg"
      >
        {serviceModal ? (
          <ServiceForm
            service={serviceModal.mode === 'edit' ? serviceModal.service : undefined}
            categories={categories}
            onClose={() => setServiceModal(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(categoryModal)}
        onClose={() => setCategoryModal(null)}
        title={categoryModal?.mode === 'edit' ? 'ویرایش دسته' : 'دسته جدید'}
        description="دسته‌بندی‌ها ترتیب نمایش خدمات را مشخص می‌کنند."
        size="sm"
      >
        {categoryModal ? (
          <CategoryForm
            category={categoryModal.mode === 'edit' ? categoryModal.category : undefined}
            onClose={() => setCategoryModal(null)}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`حذف ${deleteTarget?.type === 'service' ? 'خدمت' : 'دسته'}`}
        description={
          deleteTarget
            ? `آیا از حذف «${deleteTarget.title}» مطمئن هستید؟ اگر این مورد در نوبت‌ها استفاده شده باشد، حذف انجام نمی‌شود.`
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

function ServiceForm({
  service,
  categories,
  onClose,
}: {
  service?: Service;
  categories: ServiceCategory[];
  onClose: () => void;
}) {
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);

  const [title, setTitle] = useState(service?.title ?? '');
  const [description, setDescription] = useState(service?.description ?? '');
  const [categoryId, setCategoryId] = useState(service?.categoryId ?? categories[0]?.id ?? '');
  const [price, setPrice] = useState(service ? String(service.price) : '500000');
  const [duration, setDuration] = useState(service ? String(service.durationMinutes) : '45');
  const [buffer, setBuffer] = useState(service ? String(service.bufferMinutes ?? '') : '10');
  const [icon, setIcon] = useState(service?.icon ?? 'sparkles');
  const [color, setColor] = useState(service?.color ?? 'teal');
  const [isActive, setIsActive] = useState(service?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    const numericPrice = Number(price);
    const numericDuration = Number(duration);
    const numericBuffer = buffer === '' ? undefined : Number(buffer);
    if (title.trim().length < 2) {
      setError('نام خدمت را کامل وارد کنید.');
      return;
    }
    if (!categoryId) {
      setError('دسته خدمت را انتخاب کنید.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('قیمت خدمت معتبر نیست.');
      return;
    }
    if (!Number.isFinite(numericDuration) || numericDuration <= 0) {
      setError('مدت خدمت باید بیشتر از صفر باشد.');
      return;
    }
    if (numericBuffer !== undefined && (!Number.isFinite(numericBuffer) || numericBuffer < 0)) {
      setError('زمان بافر معتبر نیست.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { db: next } = await saveService(
        {
          id: service?.id,
          title,
          description,
          categoryId,
          price: numericPrice,
          durationMinutes: numericDuration,
          bufferMinutes: numericBuffer,
          icon,
          color,
          isActive,
        },
        user.id,
      );
      applyDatabase(next);
      toast('success', service ? 'خدمت ویرایش شد.' : 'خدمت جدید ایجاد شد.');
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
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="flex items-center gap-3 rounded-2xl bg-stone-50 p-3">
        <ServiceIcon icon={icon} color={color} className="size-12" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{title || 'نام خدمت'}</p>
          <p className="mt-0.5 text-[10px] text-muted">
            {formatDuration(Number(duration) || 0)} • {formatToman(Number(price) || 0)}
          </p>
        </div>
        <Badge tone={isActive ? 'success' : 'neutral'}>{isActive ? 'فعال' : 'غیرفعال'}</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نام خدمت" required>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً کوتاهی مو" />
        </Field>
        <Field label="دسته" required>
          <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="قیمت (تومان)" required>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            dir="ltr"
            className="text-right"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </Field>
        <Field label="مدت (دقیقه)" required>
          <Input
            type="number"
            inputMode="numeric"
            min={5}
            step={5}
            dir="ltr"
            className="text-right"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
        </Field>
        <Field label="بافر بعد از خدمت (دقیقه)" help="فاصله لازم با نوبت بعدی">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={5}
            dir="ltr"
            className="text-right"
            value={buffer}
            onChange={(event) => setBuffer(event.target.value)}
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
            این خدمت برای رزرو فعال باشد
          </label>
        </Field>
        <Field label="توضیحات" className="sm:col-span-2">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="توضیح کوتاه درباره این خدمت…"
            className="min-h-20"
          />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-ink">آیکون</p>
        <div className="flex flex-wrap gap-2">
          {SERVICE_ICONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setIcon(item)}
              aria-label={iconLabels[item]}
              aria-pressed={icon === item}
              className={cn(
                'rounded-xl border p-1 transition-colors',
                icon === item ? 'border-brand-500 ring-2 ring-brand-600/15' : 'border-line hover:border-brand-200',
              )}
            >
              <ServiceIcon icon={item} color={color} />
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-ink">رنگ</p>
        <div className="flex flex-wrap gap-2">
          {SERVICE_COLORS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setColor(item)}
              aria-label={item}
              aria-pressed={color === item}
              className={cn(
                'size-8 rounded-full ring-offset-2 transition-all',
                colorSwatches[item],
                color === item ? 'ring-2 ring-brand-600' : 'ring-0',
              )}
            />
          ))}
        </div>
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
          {service ? 'ذخیره تغییرات' : 'ایجاد خدمت'}
        </Button>
      </div>
    </form>
  );
}

function CategoryForm({
  category,
  onClose,
}: {
  category?: ServiceCategory;
  onClose: () => void;
}) {
  const user = useCurrentUser();
  const applyDatabase = useAppStore((state) => state.applyDatabase);
  const toast = useAppStore((state) => state.toast);
  const [title, setTitle] = useState(category?.title ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [sortOrder, setSortOrder] = useState(category ? String(category.sortOrder) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      const { db: next } = await saveCategory(
        {
          id: category?.id,
          title,
          description,
          sortOrder: sortOrder === '' ? undefined : Number(sortOrder),
        },
        user.id,
      );
      applyDatabase(next);
      toast('success', category ? 'دسته ویرایش شد.' : 'دسته جدید ایجاد شد.');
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
      <Field label="نام دسته" required>
        <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً مو" />
      </Field>
      <Field label="توضیح (اختیاری)">
        <Textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="min-h-16"
          placeholder="توضیح کوتاه…"
        />
      </Field>
      <Field label="ترتیب نمایش" help="عدد کوچک‌تر، بالاتر نمایش داده می‌شود.">
        <Input
          type="number"
          dir="ltr"
          className="text-right"
          value={sortOrder}
          onChange={(event) => setSortOrder(event.target.value)}
          placeholder="۰"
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
          {category ? 'ذخیره' : 'ایجاد دسته'}
        </Button>
      </div>
    </form>
  );
}
