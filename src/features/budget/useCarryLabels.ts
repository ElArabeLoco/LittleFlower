import { useI18n } from '@/shared/i18n/useI18n';
import type { CarriedItem } from '@/domain/budget/carryOver';

/** Month names for carried amounts, as they read inside a sentence ("octubre y noviembre"). */
export function useCarryLabels() {
  const { t, locale } = useI18n();

  function monthName(month: string): string {
    const name = t.months.full[month.slice(5)] ?? month;
    return locale === 'es' ? name.toLocaleLowerCase('es') : name;
  }

  /** Up to two months by name; a longer debt by its length and first month. */
  function monthNames(items: CarriedItem[]): string {
    if (items.length > 2) return t.carry.monthsSince(items.length, monthName(items[0].month));
    return new Intl.ListFormat(locale, { type: 'conjunction' }).format(items.map(i => monthName(i.month)));
  }

  return { monthName, monthNames };
}
