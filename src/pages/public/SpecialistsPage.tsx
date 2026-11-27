import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, CalendarCheck, Clock, Scissors, Search, Sparkles } from 'lucide-react';
import { useDb } from '@/store/selectors';
import { normalizeSearch } from '@/utils/normalize';
import { WEEKDAY_NAMES } from '@/constants';
import { Badge, Button, Card, EmptyState, PageHeader, SearchInput } from '@/components/ui';

export default function SpecialistsPage() {
  const db = useDb();
  const [query, setQuery] = useState('');

  const staff = useMemo(() => {
    const normalized = normalizeSearch(query);
    return (db?.staff ?? [])
      .filter((member) => member.isActive)
      .filter((member) => {
        if (!normalized) return true;
        const serviceTitles = (db?.services ?? [])
          .filter((service) => member.serviceIds.includes(service.id))
          .map((service) => service.title)
          .join(' ');
        return normalizeSearch(`${member.fullName} ${member.title} ${member.bio} ${serviceTitles}`).includes(
          normalized,
        );
      });
  }, [db, query]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="تیم متخصصان"
        title="متخصص مناسب خود را پیدا کنید"
        description="هر متخصص خدمات مشخصی ارائه می‌دهد و برنامه کاری مستقل خود را دارد. می‌توانید متخصص مشخص یا هر متخصص آزاد را انتخاب کنید."
        actions={
          <Link to="/booking">
            <Button>
              <CalendarCheck className="size-4" />
              رزرو نوبت
            </Button>
          </Link>
        }
      />

      <div className="mt-6 max-w-md">
        <SearchInput value={query} onChange={setQuery} placeholder="جستجوی نام یا تخصص…" />
      </div>

      <p className="mt-5 text-[11px] text-muted">{staff.length.toLocaleString('fa-IR')} متخصص فعال</p>

      {staff.length ? (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {staff.map((member) => {
            const services = (db?.services ?? []).filter((service) => member.serviceIds.includes(service.id));
            const workingDays = [0, 1, 2, 3, 4, 5, 6].filter(
              (day) => (member.workingHours[day as keyof typeof member.workingHours] ?? []).length > 0,
            );
            return (
              <Card key={member.id} className="p-5">
                <div className="flex items-start gap-4">
                  <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-xl font-bold text-brand-800">
                    {member.fullName.split(' ').slice(0, 2).map((part) => part[0]).join('')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-ink">{member.fullName}</h2>
                      <Badge tone="brand">{member.title}</Badge>
                    </div>
                    <p className="mt-2 text-[11px] leading-6 text-muted">{member.bio}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {services.map((service) => (
                        <span
                          key={service.id}
                          className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-700"
                        >
                          <Scissors className="size-2.5" />
                          {service.title}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-[10px] leading-5 text-muted">
                    <p className="flex items-center gap-1 font-medium text-ink">
                      <Clock className="size-3" />
                      روزهای حضور
                    </p>
                    <p className="mt-1">
                      {workingDays.length
                        ? workingDays.map((day) => WEEKDAY_NAMES[day as keyof typeof WEEKDAY_NAMES]).join('، ')
                        : 'در حال حاضر برنامه‌ای ثبت نشده است.'}
                    </p>
                  </div>
                  {services.length ? (
                    <Link to={`/booking?staff=${member.id}`}>
                      <Button size="sm" variant="outline">
                        رزرو با ایشان
                        <ArrowLeft className="size-3.5" />
                      </Button>
                    </Link>
                  ) : (
                    <Badge tone="warning">خدمت فعالی ندارد</Badge>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="mt-3">
          <EmptyState
            icon={Search}
            title="متخصصی پیدا نشد"
            description="عبارت جستجو را تغییر دهید یا همه متخصصان را ببینید."
            action={
              <Button variant="outline" onClick={() => setQuery('')}>
                پاک کردن جستجو
              </Button>
            }
          />
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Sparkles className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">مطمئن نیستید کدام متخصص مناسب شماست؟</p>
            <p className="mt-1 text-[11px] text-muted">
              گزینه «هر متخصص آزاد» را انتخاب کنید تا اولین متخصص آزاد برای خدمت مورد نظر به شما اختصاص یابد.
            </p>
          </div>
        </div>
        <Link to="/booking">
          <Button variant="secondary">شروع رزرو</Button>
        </Link>
      </div>
    </div>
  );
}
