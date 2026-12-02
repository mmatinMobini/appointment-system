import type { Database, Session, User } from '@/types';
import { SESSION_DAYS } from '@/constants';
import {
  clearSession,
  getDatabase,
  mutateDatabase,
  saveSession,
} from '@/repositories/databaseRepository';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { isValidMobile, normalizeMobile, normalizeName } from '@/utils/normalize';

function sessionFor(userId: string): Session {
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  return {
    userId,
    issuedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
}

export async function loginAs(userId: string): Promise<Session> {
  const db = await getDatabase();
  const user = db.users.find((item) => item.id === userId);
  if (!user || !user.isActive) {
    throw new AppError('FORBIDDEN', 'این حساب نمایشی فعال نیست.');
  }
  const session = sessionFor(user.id);
  saveSession(session);
  return session;
}

export async function loginCustomer(
  mobileInput: string,
  fullNameInput?: string,
): Promise<{ session: Session; user: User; db: Database }> {
  const mobile = normalizeMobile(mobileInput);
  if (!isValidMobile(mobile)) {
    throw new AppError('VALIDATION', 'شماره موبایل معتبر نیست.');
  }
  const { db, result } = await mutateDatabase((db) => {
    let customer = db.customers.find((item) => item.mobile === mobile);
    if (!customer) {
      const fullName = normalizeName(fullNameInput ?? '');
      if (fullName.length < 2) {
        throw new AppError('VALIDATION', 'برای ساخت حساب، نام و نام خانوادگی را وارد کنید.');
      }
      customer = {
        id: newId(),
        fullName,
        mobile,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.customers.push(customer);
    }
    let user = db.users.find((item) => item.customerId === customer!.id);
    if (!user) {
      user = {
        id: newId(),
        fullName: customer.fullName,
        username: `customer-${mobile.slice(-4)}-${db.users.length + 1}`,
        role: 'customer',
        isActive: true,
        customerId: customer.id,
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }
    if (!user.isActive) {
      throw new AppError('FORBIDDEN', 'این حساب غیرفعال است.');
    }
    return { db, result: { customer, user } };
  });

  const session = sessionFor(result.user.id);
  saveSession(session);
  return { session, user: result.user, db };
}

export function logout(): void {
  clearSession();
}
