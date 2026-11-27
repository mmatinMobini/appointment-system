import type { AppPreferences, Database, Session } from '@/types';
import { DB_KEY, PREFS_KEY, SESSION_KEY } from '@/constants';
import { AppError } from '@/utils/errors';
import { localStorageAdapter } from '@/storage/adapter';
import { seedDatabase } from '@/storage/seed';
import { validateDatabase } from '@/storage/schema';

interface Envelope {
  app: 'nobat';
  schemaVersion: number;
  appVersion: string;
  savedAt: string;
  data: Database;
}

function backupRaw(label: string): void {
  const raw = localStorageAdapter.get(DB_KEY);
  if (!raw) return;
  try {
    localStorageAdapter.set(`nobat.${label}.${Date.now()}`, raw);
  } catch {
    // A backup failure must never prevent recovery.
  }
}

export async function loadDatabase(): Promise<{ db: Database | null; recovered: boolean }> {
  const raw = localStorageAdapter.get(DB_KEY);
  if (!raw) return { db: null, recovered: false };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      (parsed as { app?: string }).app !== 'nobat'
    ) {
      throw new Error('app marker');
    }
    const envelope = parsed as Envelope;
    const errors = validateDatabase(envelope.data);
    if (errors.length) throw new Error(errors[0]);
    return { db: envelope.data, recovered: false };
  } catch {
    backupRaw('corrupt');
    try {
      localStorageAdapter.remove(DB_KEY);
    } catch {
      // ignore
    }
    return { db: null, recovered: true };
  }
}

export async function saveDatabase(db: Database): Promise<void> {
  const errors = validateDatabase(db);
  if (errors.length) {
    throw new AppError('VALIDATION', errors[0]);
  }
  const envelope: Envelope = {
    app: 'nobat',
    schemaVersion: 1,
    appVersion: '1.0.0',
    savedAt: new Date().toISOString(),
    data: db,
  };
  try {
    localStorageAdapter.set(DB_KEY, JSON.stringify(envelope));
  } catch {
    throw new AppError(
      'STORAGE',
      'ذخیره‌سازی داده‌ها ناموفق بود. ممکن است فضای مرورگر پر شده باشد؛ از داده‌ها خروجی بگیرید.',
    );
  }
}

export async function getDatabase(): Promise<Database> {
  const { db } = await loadDatabase();
  if (db) return db;
  const seeded = seedDatabase();
  await saveDatabase(seeded);
  return seeded;
}

export async function mutateDatabase<T>(
  mutator: (db: Database) => { db: Database; result: T },
): Promise<{ db: Database; result: T }> {
  const db = await getDatabase();
  const cloned = structuredClone(db);
  const output = mutator(cloned);
  await saveDatabase(output.db);
  return output;
}

export async function backupDatabase(): Promise<string | null> {
  const raw = localStorageAdapter.get(DB_KEY);
  if (!raw) return null;
  const key = `nobat.backup.${new Date().toISOString().replace(/[:.]/g, '-')}`;
  try {
    localStorageAdapter.set(key, raw);
    return key;
  } catch {
    return null;
  }
}

export async function resetDatabase(): Promise<Database> {
  await backupDatabase();
  const seeded = seedDatabase();
  await saveDatabase(seeded);
  return seeded;
}

export function loadSession(): Session | null {
  const raw = localStorageAdapter.get(SESSION_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as Session;
    if (!session.userId || new Date(session.expiresAt).getTime() < Date.now()) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorageAdapter.set(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorageAdapter.remove(SESSION_KEY);
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  persianDigits: true,
  showGregorianDates: false,
};

export function loadPreferences(): AppPreferences {
  const raw = localStorageAdapter.get(PREFS_KEY);
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(preferences: AppPreferences): void {
  localStorageAdapter.set(PREFS_KEY, JSON.stringify(preferences));
}

export function hasDatabase(): boolean {
  return Boolean(localStorageAdapter.get(DB_KEY));
}
