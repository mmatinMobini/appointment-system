import type { AppointmentStatus, Role, Weekday } from '@/types';

export const WEEKDAY_NAMES: Record<Weekday, string> = {
  0: 'شنبه',
  1: 'یکشنبه',
  2: 'دوشنبه',
  3: 'سه‌شنبه',
  4: 'چهارشنبه',
  5: 'پنجشنبه',
  6: 'جمعه',
};

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  0: 'ش',
  1: 'ی',
  2: 'د',
  3: 'س',
  4: 'چ',
  5: 'پ',
  6: 'ج',
};

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const STATUS_META: Record<
  AppointmentStatus,
  { label: string; className: string; dot: string; chart: string }
> = {
  pending: {
    label: 'در انتظار تأیید',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    chart: '#d97706',
  },
  confirmed: {
    label: 'تأیید شده',
    className: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    dot: 'bg-cyan-600',
    chart: '#0e7490',
  },
  completed: {
    label: 'انجام شده',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
    chart: '#15803d',
  },
  cancelled: {
    label: 'لغو شده',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-600',
    chart: '#be123c',
  },
  no_show: {
    label: 'عدم حضور',
    className: 'bg-stone-100 text-stone-700 border-stone-200',
    dot: 'bg-stone-500',
    chart: '#78716c',
  },
};

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'مدیر',
  staff: 'متخصص',
  customer: 'مشتری',
};

export const SERVICE_ICONS = [
  'scissors',
  'sparkles',
  'hand',
  'droplets',
  'brush',
  'eye',
  'flower',
  'heart',
] as const;

export const SERVICE_COLORS = [
  'teal',
  'rose',
  'amber',
  'violet',
  'sky',
  'emerald',
] as const;

export const DEFAULT_PAGE_SIZE = 10;

export const SESSION_KEY = 'nobat.session.v1';
export const PREFS_KEY = 'nobat.prefs.v1';
export const DB_KEY = 'nobat.db.v1';
export const SESSION_DAYS = 30;
export const DEMO_OTP = '12345';
