import type { IsoDate } from '@/lib/api';
import { BUSINESS_TIME_ZONE } from '@/lib/env';

export interface CalendarMonth {
  /** `AAAA-MM` */
  key: string;
  /** « déc. 2026 » */
  label: string;
  /** « déc. » */
  shortLabel: string;
  /** Premier et dernier jour du mois, bornes incluses des filtres de l'API. */
  from: IsoDate;
  to: IsoDate;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Année et mois (1-12) courants dans le fuseau métier, quel que soit le fuseau du navigateur. */
function currentBusinessMonth(now: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month') };
}

/** Les `count` derniers mois calendaires, du plus ancien au mois en cours inclus. */
export function recentMonths(count: number, now: Date = new Date()): CalendarMonth[] {
  const { year, month } = currentBusinessMonth(now);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - 1 - index), 1));
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth() + 1;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const format = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options }).format(date);
    return {
      key: `${y}-${pad(m)}`,
      label: format({ month: 'short', year: 'numeric' }),
      shortLabel: format({ month: 'short' }),
      from: `${y}-${pad(m)}-01`,
      to: `${y}-${pad(m)}-${pad(lastDay)}`,
    };
  });
}

/** Date du jour `AAAA-MM-JJ` dans le fuseau métier. */
export function businessToday(now: Date = new Date()): IsoDate {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
