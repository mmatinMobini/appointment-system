import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { DateKey, Slot } from '@/types';
import { cn } from '@/utils/cn';
import { WEEKDAY_NAMES } from '@/constants';
import {
  currentJalaliMonth,
  formatJalaliMonthTitle,
  getJalaliMonthCells,
  shiftJalaliMonth,
} from '@/utils/jalali';
import { formatTime, todayKey } from '@/utils/time';
import { toPersianDigits } from '@/utils/normalize';
import { EmptyState, IconButton } from './ui';

export function JalaliCalendar({
  selected,
  onSelect,
  availableDates,
  holidayDates,
  minDate = todayKey(),
  month,
  onMonthChange,
  compact = false,
}: {
  selected?: DateKey;
  onSelect: (key: DateKey) => void;
  availableDates?: Set<DateKey>;
  holidayDates?: Set<DateKey>;
  minDate?: DateKey;
  month?: { jy: number; jm: number };
  onMonthChange?: (month: { jy: number; jm: number }) => void;
  compact?: boolean;
}) {
  const [internalMonth, setInternalMonth] = useState(currentJalaliMonth());
  const activeMonth = month ?? internalMonth;
  const cells = useMemo(
    () => getJalaliMonthCells(activeMonth.jy, activeMonth.jm),
    [activeMonth.jy, activeMonth.jm],
  );

  const changeMonth = (delta: number) => {
    const next = shiftJalaliMonth(activeMonth.jy, activeMonth.jm, delta);
    if (!month) setInternalMonth(next);
    onMonthChange?.(next);
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <IconButton label="ماه قبل" onClick={() => changeMonth(-1)} className="size-9">
          <ChevronRight className="size-4" />
        </IconButton>
        <p className="text-sm font-semibold text-ink">
          {formatJalaliMonthTitle(activeMonth.jy, activeMonth.jm)}
        </p>
        <IconButton label="ماه بعد" onClick={() => changeMonth(1)} className="size-9">
          <ChevronLeft className="size-4" />
        </IconButton>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {[0, 1, 2, 3, 4, 5, 6].map((day) => (
          <div key={day} className="pb-1 text-[10px] font-medium text-muted sm:text-[11px]">
            {WEEKDAY_NAMES[day as keyof typeof WEEKDAY_NAMES]}
          </div>
        ))}
        {cells.map((cell) => {
          const isPast = cell.key < minDate;
          const isHoliday = holidayDates?.has(cell.key) ?? false;
          const isAvailable = availableDates?.has(cell.key) ?? true;
          const disabled = !cell.inMonth || isPast || isHoliday || !isAvailable;
          const isSelected = selected === cell.key;
          return (
            <button
              key={cell.key}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(cell.key)}
              aria-pressed={isSelected}
              aria-label={`${toPersianDigits(cell.jd)} ${formatJalaliMonthTitle(cell.jy, cell.jm)}${isHoliday ? ' — تعطیل' : ''}`}
              title={isHoliday ? 'تعطیل' : !isAvailable ? 'ظرفیت تکمیل' : undefined}
              className={cn(
                'relative flex flex-col items-center justify-center rounded-xl text-xs transition-colors',
                compact ? 'h-9' : 'h-10 sm:h-11',
                !cell.inMonth && 'invisible',
                disabled && cell.inMonth && 'cursor-not-allowed text-stone-300',
                !disabled && !isSelected && 'text-ink hover:bg-brand-50',
                isSelected && 'bg-brand-600 font-bold text-white shadow-sm',
                cell.isToday && !isSelected && 'ring-1 ring-inset ring-brand-300',
              )}
            >
              <span>{toPersianDigits(cell.jd)}</span>
              {isAvailable && !isPast && !isHoliday && cell.inMonth ? (
                <span
                  className={cn(
                    'absolute bottom-1 size-1 rounded-full',
                    isSelected ? 'bg-white/80' : 'bg-brand-400',
                  )}
                />
              ) : null}
              {isHoliday && cell.inMonth ? (
                <span
                  className={cn(
                    'absolute bottom-1 size-1 rounded-full',
                    isSelected ? 'bg-white/80' : 'bg-rose-400',
                  )}
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-[10px] text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-brand-400" /> روزهای دارای ظرفیت
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-rose-400" /> تعطیل
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-sm ring-1 ring-brand-300" /> امروز
        </span>
      </div>
    </div>
  );
}

function periodOf(start: string): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(start.split(':')[0]);
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function SlotGrid({
  slots,
  value,
  onChange,
  showStaffCount = false,
  loading = false,
}: {
  slots: Slot[];
  value?: string;
  onChange: (slot: Slot) => void;
  showStaffCount?: boolean;
  loading?: boolean;
}) {
  const groups = useMemo(
    () => ({
      morning: slots.filter((slot) => periodOf(slot.start) === 'morning'),
      afternoon: slots.filter((slot) => periodOf(slot.start) === 'afternoon'),
      evening: slots.filter((slot) => periodOf(slot.start) === 'evening'),
    }),
    [slots],
  );

  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="h-10 animate-pulse rounded-xl bg-stone-100" />
        ))}
      </div>
    );
  }

  if (!slots.length) {
    return (
      <EmptyState
        icon={Clock}
        title="زمان آزادی برای این روز وجود ندارد"
        description="روز دیگری را انتخاب کنید یا متخصص دیگری را امتحان کنید."
      />
    );
  }

  const sections: { key: keyof typeof groups; label: string }[] = [
    { key: 'morning', label: 'صبح' },
    { key: 'afternoon', label: 'بعدازظهر' },
    { key: 'evening', label: 'شب' },
  ];

  return (
    <div className="space-y-4">
      {sections.map((section) => {
        const items = groups[section.key];
        if (!items.length) return null;
        return (
          <div key={section.key}>
            <p className="mb-2 text-[11px] font-medium text-muted">{section.label}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {items.map((slot) => {
                const active = value === slot.start;
                return (
                  <button
                    key={slot.start}
                    type="button"
                    onClick={() => onChange(slot)}
                    aria-pressed={active}
                    className={cn(
                      'flex h-11 flex-col items-center justify-center rounded-xl border text-xs transition-colors',
                      active
                        ? 'border-brand-600 bg-brand-600 font-semibold text-white shadow-sm'
                        : 'border-line bg-surface text-ink hover:border-brand-300 hover:bg-brand-50',
                    )}
                  >
                    <span>{formatTime(slot.start)}</span>
                    {showStaffCount && slot.staffIds.length > 1 ? (
                      <span
                        className={cn(
                          'text-[9px]',
                          active ? 'text-white/80' : 'text-muted',
                        )}
                      >
                        {toPersianDigits(slot.staffIds.length)} متخصص آزاد
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
