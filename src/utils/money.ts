import { toPersianDigits } from './normalize';

export function formatNumber(value: number, persian = true): string {
  const grouped = Math.round(value).toLocaleString('en-US').replace(/,/g, '٬');
  return persian ? toPersianDigits(grouped) : grouped;
}

export function formatToman(value: number, persian = true): string {
  return `${formatNumber(value, persian)} تومان`;
}

export function formatCompactNumber(value: number, persian = true): string {
  if (value >= 1_000_000) {
    return `${formatNumber(value / 1_000_000, persian)} م`;
  }
  if (value >= 1_000) {
    return `${formatNumber(value / 1_000, persian)} هـ`;
  }
  return formatNumber(value, persian);
}
