import type { Database } from '@/types';
import {
  backupDatabase,
  getDatabase,
  resetDatabase,
  saveDatabase,
} from '@/repositories/databaseRepository';
import { validateDatabase } from '@/storage/schema';
import { AppError } from '@/utils/errors';
import { todayKey } from '@/utils/time';

interface ExportEnvelope {
  app: 'nobat';
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: Database;
}

export async function exportDatabaseJson(): Promise<string> {
  const db = await getDatabase();
  const envelope: ExportEnvelope = {
    app: 'nobat',
    schemaVersion: 1,
    appVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    data: db,
  };
  return JSON.stringify(envelope, null, 2);
}

export async function importDatabaseJson(raw: string): Promise<Database> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AppError('IMPORT_INVALID', 'فایل انتخاب‌شده یک فایل JSON معتبر نیست.');
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as { app?: string }).app !== 'nobat'
  ) {
    throw new AppError('IMPORT_INVALID', 'این فایل متعلق به برنامه نوبت نیست.');
  }
  const data = (parsed as { data?: unknown }).data;
  const errors = validateDatabase(data);
  if (errors.length) {
    throw new AppError('IMPORT_INVALID', `فایل ورودی معتبر نیست: ${errors[0]}`);
  }
  const db = data as Database;
  await backupDatabase();
  await saveDatabase(db);
  return db;
}

export async function resetDemoData(): Promise<Database> {
  return resetDatabase();
}

export function downloadJson(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportFileName(): string {
  return `nobat-backup-${todayKey()}.json`;
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'));
    reader.readAsText(file, 'utf-8');
  });
}
