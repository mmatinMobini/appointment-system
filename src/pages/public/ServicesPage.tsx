import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CalendarCheck, Clock, Filter, Sparkles } from 'lucide-react';
import { useDb } from '@/store/selectors';
import { normalizeSearch } from '@/utils/normalize';
import { formatToman } from '@/utils/money';
import { formatDuration } from '@/utils/time';
import { cn } from '@/utils/cn';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  ServiceIcon,
} from '@/components/ui';

type SortMode = 'default' | 'price-asc' | 'price-desc' | 'duration';

export default function ServicesPage() {
  const db = useDb();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [sort, setSort] = useState<SortMode>('default');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const services = useMemo(() => {
    const normalized = normalizeSearch(query);
    return (db?.services ?? [])
      .filter((service) => service.isActive)
      .filter((service) => categoryId === 'all' || service.categoryId === categoryId)
      .filter((service) => {
        if (!normalized) return true;
        const category = db?.categories.find((item) => item.id === service.categoryId);
        return normalizeSearch(`${service.title} ${service.description} ${category?.title ?? ''}`).includes(
          normalized,
        );
      })
      .sort((a, b) => {
        if (sort === 'price-asc') return a.price - b.price;
        if (sort === 'price-desc') return b.price - a.price;
        if (sort === 'duration') return a.durationMinutes - b.durationMinutes;
        return a.title.localeCompare(b.title, 'fa');
      });
  }, [db, query, categoryId, sort]);

  const selected = db?.services.find((service) => service.id === selectedId);
  const selectedCategory = db?.categories.find((category) => category.id === selected?.categoryId);
  const activeCategories = (db?.categories ?? []).filter((category) =>
    db?.services.some((service) => service.categoryId === category.id && service.isActive),
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="خدمات سالن"
        title="خدمتی که به آن نیاز دارید"
        description="قیمت، مدت و توضیحات هر خدمت را ببینید و مستقیم زمان آزاد را رزرو کنید."
        actions={
          <Link to="/booking">
            <Button>
              <CalendarCheck className="size-4" />
              رزرو نوبت
            </Button>
          </Link>
        }
      />

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="جستجوی خدمت…"
          className="flex-1"
        />
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1 text-[11px] text-muted sm:flex">
            <Filter className="size-3.5" />
            مرتب‌سازی
          </span>
          <Select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            className="h-10 w-full text-xs sm:w-44"
            aria-label="مرتب‌سازی خدمات"
          >
            <option value="default">پیش‌فرض</option>
            <option value="price-asc">ارزان‌ترین</option>
            <option value="price-desc">گران‌ترین</option>
            <option value="duration">کوتاه‌ترین مدت</option>
          </Select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryId('all')}
          className={cn(
            'rounded-full border px-3 py-1.5 text-[11px] transition-colors',
            categoryId === 'all'
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-line bg-surface text-muted hover:border-brand-200 hover:text-ink',
          )}
        >
          همه خدمات
        </button>
        {activeCategories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => setCategoryId(category.id)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-[11px] transition-colors',
              categoryId === category.id
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-line bg-surface text-muted hover:border-brand-200 hover:text-ink',
            )}
          >
            {category.title}
          </button>
        ))}
      </div>

      <p className="mt-5 text-[11px] text-muted">
        {services.length.toLocaleString('fa-IR')} خدمت یافت شد
      </p>

      {services.length ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            const category = db?.categories.find((item) => item.id === service.categoryId);
            return (
              <Card key={service.id} className="flex flex-col p-4 transition-colors hover:border-brand-200">
                <div className="flex items-start gap-3">
                  <ServiceIcon icon={service.icon} color={service.color} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-ink">{service.title}</h2>
                      <Badge>{category?.title ?? 'خدمت'}</Badge>
                    </div>
                    <p className="mt-2 line-clamp-3 text-[11px] leading-6 text-muted">
                      {service.description}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <div>
                    <p className="text-sm font-bold text-brand-700">{formatToman(service.price)}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted">
                      <Clock className="size-3" />
                      {formatDuration(service.durationMinutes)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelectedId(service.id)}>
                      جزئیات
                    </Button>
                    <Link to={`/booking?service=${service.id}`}>
                      <Button size="sm">رزرو</Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="mt-3">
          <EmptyState
            icon={Sparkles}
            title="خدمتی با این مشخصات پیدا نشد"
            description="عبارت جستجو یا دسته‌بندی را تغییر دهید."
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
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.title ?? ''}
        description={selectedCategory?.title}
        footer={
          selected ? (
            <>
              <Button variant="outline" onClick={() => setSelectedId(null)}>
                بستن
              </Button>
              <Link to={`/booking?service=${selected.id}`}>
                <Button>
                  <CalendarCheck className="size-4" />
                  رزرو این خدمت
                </Button>
              </Link>
            </>
          ) : null
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-stone-50 p-4">
              <ServiceIcon icon={selected.icon} color={selected.color} className="size-14" />
              <div>
                <p className="text-lg font-bold text-brand-700">{formatToman(selected.price)}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                  <Clock className="size-3.5" />
                  {formatDuration(selected.durationMinutes)}
                </p>
              </div>
            </div>
            <p className="text-xs leading-7 text-muted">{selected.description}</p>
            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-[11px] leading-6 text-brand-900">
              <strong className="font-semibold">نکته: </strong>
              زمان‌های آزاد بر اساس ساعات کاری متخصصان و نوبت‌های ثبت‌شده به‌صورت لحظه‌ای محاسبه می‌شوند.
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
