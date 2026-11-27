import type { ErrorCode } from '@/types';

export class AppError extends Error {
  code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید.';
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
