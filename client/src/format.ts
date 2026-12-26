const DAY_MS = 24 * 60 * 60 * 1000;

const longDate = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' });
const longDateYear = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
const integer = new Intl.NumberFormat('uk-UA');

/** «сьогодні», «вчора», «24 грудня» або «24 грудня 2025 р.» */
export function formatDate(iso: string | null): string {
  if (!iso) return 'ще не опубліковано';
  const date = new Date(iso);
  const today = new Date();
  const startOfDay = (value: Date): number => new Date(value).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(today) - startOfDay(date)) / DAY_MS);
  if (days === 0) return 'сьогодні';
  if (days === 1) return 'вчора';
  return (date.getFullYear() === today.getFullYear() ? longDate : longDateYear).format(date);
}

export function formatFullDate(iso: string): string {
  return longDateYear.format(new Date(iso));
}

/** «2026-12» → «грудень 2026» */
export function formatMonth(value: string): string {
  const month = new Date(`${value}-01T12:00:00`).toLocaleDateString('uk-UA', { month: 'long' });
  return `${month} ${value.slice(0, 4)}`;
}

export function formatNumber(value: number): string {
  return integer.format(value);
}

/** Копійки → «99 ₴» або «99,50 ₴». */
export function formatMoney(kopecks: number): string {
  const digits = kopecks % 100 === 0 ? 0 : 2;
  return `${(kopecks / 100).toLocaleString('uk-UA', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ₴`;
}

/** plural(3, ['голос', 'голоси', 'голосів']) → «3 голоси» */
export function plural(count: number, [one, few, many]: [string, string, string]): string {
  const tens = count % 100;
  const units = count % 10;
  const word =
    units === 1 && tens !== 11 ? one : units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? few : many;
  return `${formatNumber(count)} ${word}`;
}

export function toDateInput(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
