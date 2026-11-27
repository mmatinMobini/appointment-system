const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function normalizeSearch(input: string): string {
  return toEnglishDigits(input)
    .replace(/[\u064A\u0649]/g, '\u06CC') // Arabic Yeh/Alef Maksura → Persian Yeh
    .replace(/\u0643/g, '\u06A9') // Arabic Kaf → Persian Kaf
    .replace(/[\u0629\u06C0]/g, '\u0647') // Teh Marbuta/Heh with Yeh → Heh
    .replace(/\u200C/g, '') // ZWNJ
    .replace(/\u200D/g, '') // ZWJ
    .replace(/\u0640/g, '') // Tatweel
    .replace(/[،,.;:!؟?()\x5B\x5D{}«»"'/_\\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function normalizeMobile(input: string): string {
  let digits = toEnglishDigits(input).replace(/\D/g, '');
  if (digits.startsWith('0098')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('98') && digits.length === 12) digits = `0${digits.slice(2)}`;
  else if (digits.startsWith('9') && digits.length === 10) digits = `0${digits}`;
  return digits;
}

export function isValidMobile(input: string): boolean {
  return /^09\d{9}$/.test(normalizeMobile(input));
}

export function formatMobile(input: string): string {
  const mobile = normalizeMobile(input);
  if (!/^09\d{9}$/.test(mobile)) return toPersianDigits(input);
  return toPersianDigits(`${mobile.slice(0, 4)} ${mobile.slice(4, 7)} ${mobile.slice(7)}`);
}

export function normalizeName(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}
