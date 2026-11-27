export type ID = string;
/** UTC instant, e.g. 2026-11-27T06:30:00.000Z */
export type ISODateTime = string;
/** Gregorian date key in Tehran wall time: YYYY-MM-DD */
export type DateKey = string;
/** 24h wall-clock time in Tehran: HH:mm */
export type TimeOfDay = string;

export type Role = 'admin' | 'staff' | 'customer';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

/** 0 = Saturday … 6 = Friday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface TimeRange {
  start: TimeOfDay;
  end: TimeOfDay;
}

export type WeeklySchedule = Record<Weekday, TimeRange[]>;

export interface User {
  id: ID;
  fullName: string;
  username: string;
  role: Role;
  isActive: boolean;
  customerId?: ID;
  staffId?: ID;
  createdAt: ISODateTime;
}

export interface Customer {
  id: ID;
  fullName: string;
  mobile: string;
  email?: string;
  notes?: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ServiceCategory {
  id: ID;
  title: string;
  description?: string;
  sortOrder: number;
}

export interface Service {
  id: ID;
  title: string;
  description: string;
  categoryId: ID;
  price: number;
  durationMinutes: number;
  bufferMinutes?: number;
  icon: string;
  color: string;
  isActive: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface StaffBreak {
  id: ID;
  weekday: Weekday;
  start: TimeOfDay;
  end: TimeOfDay;
  label?: string;
}

export interface Staff {
  id: ID;
  fullName: string;
  title: string;
  bio: string;
  avatar?: string;
  serviceIds: ID[];
  workingHours: WeeklySchedule;
  breaks: StaffBreak[];
  daysOff: DateKey[];
  isActive: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type AppointmentEventType =
  | 'created'
  | 'status_changed'
  | 'rescheduled'
  | 'cancelled';

export interface AppointmentEvent {
  id: ID;
  type: AppointmentEventType;
  at: ISODateTime;
  byUserId?: ID;
  fromStatus?: AppointmentStatus;
  toStatus?: AppointmentStatus;
  fromStart?: ISODateTime;
  toStart?: ISODateTime;
  note?: string;
}

export interface Appointment {
  id: ID;
  code: string;
  customerId: ID;
  staffId: ID;
  serviceId: ID;
  startAt: ISODateTime;
  endAt: ISODateTime;
  serviceNameSnapshot: string;
  priceSnapshot: number;
  durationSnapshot: number;
  bufferSnapshot: number;
  status: AppointmentStatus;
  note?: string;
  source: 'customer' | 'admin' | 'staff';
  createdByUserId?: ID;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  cancelledAt?: ISODateTime;
  cancellationReason?: string;
  history: AppointmentEvent[];
}

export interface Holiday {
  date: DateKey;
  title: string;
}

export interface CancellationPolicy {
  minHoursBefore: number;
  minHoursBeforeReschedule: number;
  allowCustomerCancel: boolean;
}

export interface BusinessSettings {
  businessName: string;
  tagline?: string;
  description: string;
  address: string;
  phone: string;
  establishedYear?: number;
  workingHours: WeeklySchedule;
  holidays: Holiday[];
  cancellationPolicy: CancellationPolicy;
  bufferMinutes: number;
  slotStepMinutes: number;
  minLeadTimeMinutes: number;
  autoConfirmCustomerBookings: boolean;
  currency: 'IRT';
  dateDisplay: 'jalali';
  weekStart: 6;
  faq: { id: ID; question: string; answer: string }[];
  terms?: string;
}

export interface AppPreferences {
  persianDigits: boolean;
  showGregorianDates: boolean;
}

export interface DatabaseMeta {
  demoSeededAt?: ISODateTime;
  appointmentSequence: number;
  lastBackupAt?: ISODateTime;
}

export interface Database {
  schemaVersion: number;
  users: User[];
  customers: Customer[];
  categories: ServiceCategory[];
  services: Service[];
  staff: Staff[];
  appointments: Appointment[];
  settings: BusinessSettings;
  meta: DatabaseMeta;
}

export interface Session {
  userId: string;
  issuedAt: ISODateTime;
  expiresAt: ISODateTime;
}

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface Slot {
  start: TimeOfDay;
  end: TimeOfDay;
  startAt: ISODateTime;
  endAt: ISODateTime;
  staffIds: string[];
}

export type ErrorCode =
  | 'VALIDATION'
  | 'SLOT_TAKEN'
  | 'OUTSIDE_HOURS'
  | 'STAFF_UNAVAILABLE'
  | 'SERVICE_INACTIVE'
  | 'POLICY'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'STORAGE'
  | 'IMPORT_INVALID'
  | 'BUSY'
  | 'UNKNOWN';
