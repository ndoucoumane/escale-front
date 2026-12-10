import { BUSINESS_TIME_ZONE } from '@/lib/env';

const LOCALE = 'fr-FR';
const EMPTY = '—';

type DateInput = string | Date | null | undefined;

/** Les dates locales `AAAA-MM-JJ` sont interprétées à midi UTC pour ne jamais changer de jour. */
function toDate(value: Exclude<DateInput, null | undefined>): Date {
  if (value instanceof Date) return value;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
}

function format(value: DateInput, options: Intl.DateTimeFormatOptions): string {
  if (!value) return EMPTY;
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return EMPTY;
  return new Intl.DateTimeFormat(LOCALE, { timeZone: BUSINESS_TIME_ZONE, ...options }).format(date);
}

/** 09/12/2026 */
export function formatDate(value: DateInput): string {
  return format(value, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** 9 déc. 2026 */
export function formatDateMedium(value: DateInput): string {
  return format(value, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** 09/12/2026 14:05 */
export function formatDateTime(value: DateInput): string {
  return format(value, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** « il y a 5 minutes », « dans 2 jours ». */
export function formatRelative(value: DateInput, now: Date = new Date()): string {
  if (!value) return EMPTY;
  const date = toDate(value);
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ];
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "à l'instant";
}

export function formatNumber(value: number | string | null | undefined, maximumFractionDigits = 2): string {
  if (value === null || value === undefined || value === '') return EMPTY;
  const number = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(number)) return EMPTY;
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits }).format(number);
}

/** Montant dans sa devise (ex. « 150 000 FCFA » pour XOF) ; les devises ne s'additionnent jamais entre elles. */
export function formatMoney(value: number | string | null | undefined, currency: string): string {
  if (value === null || value === undefined || value === '') return EMPTY;
  const number = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(number)) return EMPTY;
  // Décimales seulement si le montant en a : le franc CFA n'en a pas, mais un montant saisi n'est jamais arrondi.
  const fractionDigits = Number.isInteger(number) ? 0 : 2;
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(number);
}

/** Taille de fichier lisible (« 820 Ko », « 2,4 Mo »). */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 0)} Ko`;
  return `${formatNumber(bytes / (1024 * 1024), 1)} Mo`;
}

/** Poids en kilogrammes (les DTO exposent des BigDecimal sérialisés en nombre). */
export function formatWeightKg(value: number | string | null | undefined): string {
  const formatted = formatNumber(value);
  return formatted === EMPTY ? EMPTY : `${formatted} kg`;
}
