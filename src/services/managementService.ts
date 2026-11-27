import type {
  BusinessSettings,
  Database,
  Service,
  ServiceCategory,
  Staff,
} from '@/types';
import { mutateDatabase } from '@/repositories/databaseRepository';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { timeToMinutes } from '@/utils/time';

function assertAdmin(db: Database, actorUserId: string) {
  const user = db.users.find((item) => item.id === actorUserId);
  if (!user || !user.isActive || user.role !== 'admin') {
    throw new AppError('FORBIDDEN', 'فقط مدیر به این بخش دسترسی دارد.');
  }
  return user;
}

export interface ServiceInput {
  id?: string;
  title: string;
  description: string;
  categoryId: string;
  price: number;
  durationMinutes: number;
  bufferMinutes?: number;
  icon: string;
  color: string;
  isActive: boolean;
}

export async function saveService(
  input: ServiceInput,
  actorUserId: string,
): Promise<{ db: Database; service: Service }> {
  const { result } = await mutateDatabase((db) => {
    assertAdmin(db, actorUserId);
    const title = input.title.trim();
    if (title.length < 2) throw new AppError('VALIDATION', 'نام خدمت را کامل وارد کنید.');
    if (!db.categories.some((category) => category.id === input.categoryId)) {
      throw new AppError('VALIDATION', 'دسته خدمت یافت نشد.');
    }
    if (input.price < 0 || !Number.isFinite(input.price)) {
      throw new AppError('VALIDATION', 'قیمت خدمت نامعتبر است.');
    }
    if (input.durationMinutes <= 0) {
      throw new AppError('VALIDATION', 'مدت خدمت باید بیشتر از صفر باشد.');
    }
    if (input.bufferMinutes !== undefined && input.bufferMinutes < 0) {
      throw new AppError('VALIDATION', 'زمان بافر نامعتبر است.');
    }
    const now = new Date().toISOString();
    let service: Service;
    if (input.id) {
      const existing = db.services.find((item) => item.id === input.id);
      if (!existing) throw new AppError('NOT_FOUND', 'خدمت مورد نظر یافت نشد.');
      Object.assign(existing, {
        title,
        description: input.description.trim(),
        categoryId: input.categoryId,
        price: Math.round(input.price),
        durationMinutes: Math.round(input.durationMinutes),
        bufferMinutes: input.bufferMinutes,
        icon: input.icon,
        color: input.color,
        isActive: input.isActive,
        updatedAt: now,
      });
      service = existing;
    } else {
      service = {
        id: newId(),
        title,
        description: input.description.trim(),
        categoryId: input.categoryId,
        price: Math.round(input.price),
        durationMinutes: Math.round(input.durationMinutes),
        bufferMinutes: input.bufferMinutes,
        icon: input.icon,
        color: input.color,
        isActive: input.isActive,
        createdAt: now,
        updatedAt: now,
      };
      db.services.push(service);
    }
    return { db, result: { db, service } };
  });
  return result;
}

export async function deleteService(
  serviceId: string,
  actorUserId: string,
): Promise<Database> {
  const { db } = await mutateDatabase((database) => {
    assertAdmin(database, actorUserId);
    if (database.appointments.some((appointment) => appointment.serviceId === serviceId)) {
      throw new AppError(
        'POLICY',
        'این خدمت در نوبت‌های ثبت‌شده استفاده شده است؛ به‌جای حذف، آن را غیرفعال کنید.',
      );
    }
    if (database.staff.some((member) => member.serviceIds.includes(serviceId))) {
      throw new AppError(
        'POLICY',
        'این خدمت به متخصصان اختصاص داده شده است؛ ابتدا آن را از پروفایل متخصصان حذف کنید.',
      );
    }
    database.services = database.services.filter((service) => service.id !== serviceId);
    return { db: database, result: database };
  });
  return db;
}

export interface CategoryInput {
  id?: string;
  title: string;
  description?: string;
  sortOrder?: number;
}

export async function saveCategory(
  input: CategoryInput,
  actorUserId: string,
): Promise<{ db: Database; category: ServiceCategory }> {
  const { result } = await mutateDatabase((db) => {
    assertAdmin(db, actorUserId);
    const title = input.title.trim();
    if (title.length < 2) throw new AppError('VALIDATION', 'نام دسته را کامل وارد کنید.');
    let category: ServiceCategory;
    if (input.id) {
      const existing = db.categories.find((item) => item.id === input.id);
      if (!existing) throw new AppError('NOT_FOUND', 'دسته مورد نظر یافت نشد.');
      existing.title = title;
      existing.description = input.description?.trim() || undefined;
      if (input.sortOrder !== undefined) existing.sortOrder = input.sortOrder;
      category = existing;
    } else {
      category = {
        id: newId(),
        title,
        description: input.description?.trim() || undefined,
        sortOrder: input.sortOrder ?? db.categories.length,
      };
      db.categories.push(category);
    }
    return { db, result: { db, category } };
  });
  return result;
}

export async function deleteCategory(categoryId: string, actorUserId: string): Promise<Database> {
  const { db } = await mutateDatabase((database) => {
    assertAdmin(database, actorUserId);
    if (database.services.some((service) => service.categoryId === categoryId)) {
      throw new AppError('POLICY', 'این دسته دارای خدمت است و قابل حذف نیست.');
    }
    database.categories = database.categories.filter((category) => category.id !== categoryId);
    return { db: database, result: database };
  });
  return db;
}

export interface StaffInput {
  id?: string;
  fullName: string;
  title: string;
  bio: string;
  serviceIds: string[];
  workingHours: Staff['workingHours'];
  breaks: Staff['breaks'];
  daysOff: string[];
  isActive: boolean;
}

function validateSchedule(staff: StaffInput): void {
  for (let day = 0; day <= 6; day += 1) {
    const ranges = staff.workingHours[day as keyof Staff['workingHours']] ?? [];
    let previousEnd = -1;
    for (const range of ranges) {
      const start = timeToMinutes(range.start);
      const end = timeToMinutes(range.end);
      if (start >= end) {
        throw new AppError('VALIDATION', 'ساعت شروع باید قبل از ساعت پایان باشد.');
      }
      if (start < previousEnd) {
        throw new AppError('VALIDATION', 'بازه‌های کاری نباید با هم تداخل داشته باشند.');
      }
      previousEnd = end;
    }
  }
  for (const breakItem of staff.breaks) {
    if (timeToMinutes(breakItem.start) >= timeToMinutes(breakItem.end)) {
      throw new AppError('VALIDATION', 'زمان استراحت نامعتبر است.');
    }
  }
}

export async function saveStaff(
  input: StaffInput,
  actorUserId: string,
): Promise<{ db: Database; staff: Staff }> {
  const { result } = await mutateDatabase((db) => {
    assertAdmin(db, actorUserId);
    const fullName = input.fullName.trim();
    if (fullName.length < 2) throw new AppError('VALIDATION', 'نام متخصص را کامل وارد کنید.');
    for (const serviceId of input.serviceIds) {
      if (!db.services.some((service) => service.id === serviceId)) {
        throw new AppError('VALIDATION', 'یکی از خدمات انتخاب‌شده یافت نشد.');
      }
    }
    validateSchedule(input);
    const now = new Date().toISOString();
    let member: Staff;
    if (input.id) {
      const existing = db.staff.find((item) => item.id === input.id);
      if (!existing) throw new AppError('NOT_FOUND', 'متخصص مورد نظر یافت نشد.');
      Object.assign(existing, {
        fullName,
        title: input.title.trim(),
        bio: input.bio.trim(),
        serviceIds: input.serviceIds,
        workingHours: input.workingHours,
        breaks: input.breaks,
        daysOff: input.daysOff,
        isActive: input.isActive,
        updatedAt: now,
      });
      member = existing;
    } else {
      member = {
        id: newId(),
        fullName,
        title: input.title.trim(),
        bio: input.bio.trim(),
        serviceIds: input.serviceIds,
        workingHours: input.workingHours,
        breaks: input.breaks,
        daysOff: input.daysOff,
        isActive: input.isActive,
        createdAt: now,
        updatedAt: now,
      };
      db.staff.push(member);
    }
    return { db, result: { db, staff: member } };
  });
  return result;
}

export async function deleteStaff(staffId: string, actorUserId: string): Promise<Database> {
  const { db } = await mutateDatabase((database) => {
    assertAdmin(database, actorUserId);
    if (database.appointments.some((appointment) => appointment.staffId === staffId)) {
      throw new AppError(
        'POLICY',
        'این متخصص نوبت ثبت‌شده دارد؛ به‌جای حذف، حساب او را غیرفعال کنید.',
      );
    }
    database.staff = database.staff.filter((member) => member.id !== staffId);
    return { db: database, result: database };
  });
  return db;
}

export async function saveSettings(
  settings: BusinessSettings,
  actorUserId: string,
): Promise<Database> {
  const { db } = await mutateDatabase((database) => {
    assertAdmin(database, actorUserId);
    if (settings.businessName.trim().length < 2) {
      throw new AppError('VALIDATION', 'نام کسب‌وکار را کامل وارد کنید.');
    }
    if (settings.bufferMinutes < 0 || settings.slotStepMinutes < 5) {
      throw new AppError('VALIDATION', 'تنظیمات زمان‌بندی نامعتبر است.');
    }
    if (settings.cancellationPolicy.minHoursBefore < 0) {
      throw new AppError('VALIDATION', 'سیاست لغو نامعتبر است.');
    }
    database.settings = { ...settings, businessName: settings.businessName.trim() };
    return { db: database, result: database };
  });
  return db;
}
