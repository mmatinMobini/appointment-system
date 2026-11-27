import type { Customer, Database } from '@/types';
import { mutateDatabase } from '@/repositories/databaseRepository';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import {
  isValidMobile,
  normalizeEmail,
  normalizeMobile,
  normalizeName,
} from '@/utils/normalize';

export interface CustomerInput {
  id?: string;
  fullName: string;
  mobile: string;
  email?: string;
  notes?: string;
}

export async function saveCustomer(
  input: CustomerInput,
  actorUserId: string,
): Promise<{ db: Database; customer: Customer }> {
  const { result } = await mutateDatabase((db) => {
    const actor = db.users.find((user) => user.id === actorUserId);
    if (!actor || !actor.isActive) {
      throw new AppError('FORBIDDEN', 'برای انجام این عملیات باید وارد شوید.');
    }
    const isAdmin = actor.role === 'admin';
    const isSelf = Boolean(input.id && actor.customerId === input.id);
    if (!isAdmin && !isSelf) {
      throw new AppError('FORBIDDEN', 'شما اجازه ویرایش این مشتری را ندارید.');
    }
    const fullName = normalizeName(input.fullName);
    const mobile = normalizeMobile(input.mobile);
    if (fullName.length < 2) {
      throw new AppError('VALIDATION', 'نام و نام خانوادگی را کامل وارد کنید.');
    }
    if (!isValidMobile(mobile)) {
      throw new AppError('VALIDATION', 'شماره موبایل معتبر نیست.');
    }
    const duplicate = db.customers.find(
      (customer) => customer.mobile === mobile && customer.id !== input.id,
    );
    if (duplicate) {
      throw new AppError('VALIDATION', 'مشتری دیگری با این شماره موبایل ثبت شده است.');
    }
    const now = new Date().toISOString();
    let customer: Customer;
    if (input.id) {
      const existing = db.customers.find((item) => item.id === input.id);
      if (!existing) throw new AppError('NOT_FOUND', 'مشتری مورد نظر یافت نشد.');
      existing.fullName = fullName;
      existing.mobile = mobile;
      existing.email = input.email ? normalizeEmail(input.email) : undefined;
      existing.notes = input.notes?.trim() || undefined;
      existing.updatedAt = now;
      customer = existing;
    } else {
      if (!isAdmin) throw new AppError('FORBIDDEN', 'فقط مدیر می‌تواند مشتری جدید بسازد.');
      customer = {
        id: newId(),
        fullName,
        mobile,
        email: input.email ? normalizeEmail(input.email) : undefined,
        notes: input.notes?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      db.customers.push(customer);
    }
    return { db, result: { db, customer } };
  });
  return result;
}
