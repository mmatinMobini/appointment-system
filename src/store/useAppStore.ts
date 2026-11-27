import { create } from 'zustand';
import type { AppPreferences, Database, Session, Toast } from '@/types';
import {
  clearSession,
  DEFAULT_PREFERENCES,
  loadDatabase,
  loadPreferences,
  loadSession,
  saveDatabase,
  savePreferences,
  saveSession,
} from '@/repositories/databaseRepository';
import { isStorageAvailable } from '@/storage/adapter';
import { seedDatabase } from '@/storage/seed';
import { errorMessage } from '@/utils/errors';
import { newId } from '@/utils/id';

interface AppState {
  db: Database | null;
  dbRevision: number;
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  session: Session | null;
  preferences: AppPreferences;
  toasts: Toast[];
  hydrate: () => Promise<void>;
  refresh: () => Promise<void>;
  applyDatabase: (db: Database) => void;
  setSession: (session: Session | null) => void;
  logout: () => void;
  setPreferences: (preferences: AppPreferences) => void;
  toast: (type: Toast['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  db: null,
  dbRevision: 0,
  status: 'loading',
  error: null,
  session: null,
  preferences: DEFAULT_PREFERENCES,
  toasts: [],

  hydrate: async () => {
    if (!isStorageAvailable()) {
      set({
        status: 'error',
        error:
          'مرورگر شما اجازه ذخیره‌سازی محلی را نمی‌دهد. این برنامه برای ذخیره داده‌ها به LocalStorage نیاز دارد؛ حالت ناشناس یا تنظیمات حریم خصوصی مرورگر را بررسی کنید.',
      });
      return;
    }
    try {
      const { db, recovered } = await loadDatabase();
      let activeDb = db;
      if (!activeDb) {
        activeDb = seedDatabase();
        await saveDatabase(activeDb);
      }
      const session = loadSession();
      const validSession =
        session && activeDb.users.some((user) => user.id === session.userId && user.isActive)
          ? session
          : null;
      if (session && !validSession) clearSession();
      set({
        db: activeDb,
        dbRevision: 1,
        status: 'ready',
        session: validSession,
        preferences: loadPreferences(),
      });
      if (recovered) {
        get().toast(
          'error',
          'داده‌های ذخیره‌شده آسیب دیده بودند و یک نسخه پشتیبان از آن‌ها نگه داشته شد. داده‌های نمایشی بازسازی شد.',
        );
      }
    } catch (error) {
      set({ status: 'error', error: errorMessage(error) });
    }
  },

  refresh: async () => {
    try {
      const { db } = await loadDatabase();
      if (!db) return;
      const session = loadSession();
      const validSession =
        session && db.users.some((user) => user.id === session.userId && user.isActive)
          ? session
          : null;
      set((state) => ({
        db,
        dbRevision: state.dbRevision + 1,
        session: validSession,
        preferences: loadPreferences(),
      }));
    } catch {
      // A background refresh must not break the current session.
    }
  },

  applyDatabase: (db) =>
    set((state) => ({ db, dbRevision: state.dbRevision + 1 })),

  setSession: (session) => {
    if (session) saveSession(session);
    else clearSession();
    set({ session });
  },

  logout: () => {
    clearSession();
    set({ session: null });
  },

  setPreferences: (preferences) => {
    savePreferences(preferences);
    set({ preferences });
  },

  toast: (type, message) => {
    const id = newId();
    set((state) => ({ toasts: [...state.toasts, { id, type, message }] }));
    window.setTimeout(() => get().dismissToast(id), 5000);
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));
