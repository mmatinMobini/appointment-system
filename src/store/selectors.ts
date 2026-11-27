import { useAppStore } from './useAppStore';
import type { Customer, Staff, User } from '@/types';

export function useCurrentUser(): User | null {
  return useAppStore(
    (state) => state.db?.users.find((user) => user.id === state.session?.userId) ?? null,
  );
}

export function useCurrentCustomer(): Customer | null {
  return useAppStore((state) => {
    const user = state.db?.users.find((item) => item.id === state.session?.userId);
    if (!user?.customerId) return null;
    return state.db?.customers.find((customer) => customer.id === user.customerId) ?? null;
  });
}

export function useCurrentStaff(): Staff | null {
  return useAppStore((state) => {
    const user = state.db?.users.find((item) => item.id === state.session?.userId);
    if (!user?.staffId) return null;
    return state.db?.staff.find((member) => member.id === user.staffId) ?? null;
  });
}

export function useSettings() {
  return useAppStore((state) => state.db?.settings ?? null);
}

export function useDb() {
  return useAppStore((state) => state.db);
}
