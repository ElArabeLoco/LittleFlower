/**
 * USD→COP rates as every income screen uses them: the month's own rate or the
 * one it takes from its year (see domain/exchangeRate/yearRate).
 */

import { useMemo } from 'react';
import { useExchangeRatesForRange } from '@/infrastructure/powersync/queries/useExchangeRateQueries';
import type { ExchangeRateRow } from '@/infrastructure/powersync/queries/types';
import { resolveYearRate } from '@/domain/exchangeRate/yearRate';

/** The rate a month uses; its `month` differs from the requested one when it is inherited. */
export function useMonthRate(month: string): ExchangeRateRow | null {
  const year = month.slice(0, 4);
  const { data: rates } = useExchangeRatesForRange(`${year}-01`, `${year}-12`);
  return useMemo(() => resolveYearRate(rates ?? [], month), [rates, month]);
}

/** month → rate for several ascending months; months without any usable rate are left out. */
export function useMonthlyRates(months: string[]): Map<string, number> {
  const firstYear = (months[0] ?? '').slice(0, 4);
  const lastYear = (months[months.length - 1] ?? '').slice(0, 4);
  const { data: rates } = useExchangeRatesForRange(`${firstYear}-01`, `${lastYear}-12`);

  return useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const month of months) {
      const rate = resolveYearRate(rates ?? [], month);
      if (rate) byMonth.set(month, rate.rate);
    }
    return byMonth;
  }, [months, rates]);
}
