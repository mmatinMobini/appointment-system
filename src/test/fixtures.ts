import type {
  Appointment,
  BusinessSettings,
  Service,
  Staff,
  TimeRange,
  Weekday,
  WeeklySchedule,
} from '@/types';
import { scheduleFrom } from '@/storage/schema';

const CREATED_AT = '2026-01-01T08:00:00.000Z';

export function fullWeek(ranges: TimeRange[] = [{ start: '09:00', end: '18:00' }]): WeeklySchedule {
  return scheduleFrom({
    0: ranges,
    1: ranges,
    2: ranges,
    3: ranges,
    4: ranges,
    5: ranges,
    6: ranges,
  });
}

export function makeService(overrides: Partial<Service> = {}): Service {
  return {
    id: 'service-1',
    title: 'کوتاهی مو',
    description: 'کوتاهی و براشینگ حرفه‌ای',
    categoryId: 'category-1',
    price: 480_000,
    durationMinutes: 60,
    bufferMinutes: 10,
    icon: 'scissors',
    color: 'teal',
    isActive: true,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

export function makeStaff(overrides: Partial<Staff> = {}): Staff {
  return {
    id: 'staff-1',
    fullName: 'نرگس احمدی',
    title: 'متخصص مو',
    bio: 'متخصص رنگ و کراتین',
    serviceIds: ['service-1'],
    workingHours: fullWeek(),
    breaks: [],
    daysOff: [],
    isActive: true,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

export function makeSettings(overrides: Partial<BusinessSettings> = {}): BusinessSettings {
  return {
    businessName: 'سالن نمونه',
    tagline: 'زیبایی در زمان شما',
    description: 'سالن نمونه برای تست',
    address: 'تهران',
    phone: '021-12345678',
    establishedYear: 1396,
    workingHours: fullWeek(),
    holidays: [],
    cancellationPolicy: {
      minHoursBefore: 12,
      minHoursBeforeReschedule: 12,
      allowCustomerCancel: true,
    },
    bufferMinutes: 10,
    slotStepMinutes: 30,
    minLeadTimeMinutes: 0,
    autoConfirmCustomerBookings: false,
    currency: 'IRT',
    dateDisplay: 'jalali',
    weekStart: 6,
    faq: [],
    terms: '',
    ...overrides,
  };
}

export function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'appointment-1',
    code: 'NB-1405-0001',
    customerId: 'customer-1',
    staffId: 'staff-1',
    serviceId: 'service-1',
    startAt: '2026-05-02T05:30:00.000Z',
    endAt: '2026-05-02T06:30:00.000Z',
    serviceNameSnapshot: 'کوتاهی مو',
    priceSnapshot: 480_000,
    durationSnapshot: 60,
    bufferSnapshot: 10,
    status: 'confirmed',
    source: 'customer',
    createdAt: '2026-04-30T08:00:00.000Z',
    updatedAt: '2026-04-30T08:00:00.000Z',
    history: [],
    ...overrides,
  };
}

export const weekdays: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
