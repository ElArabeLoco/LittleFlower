import { useQuery } from '@powersync/react';
import type { ExchangeRateRow } from './types';

/**
 * USD→COP exchange rates recorded between two months. Screens read them through
 * application/useExchangeRates, which fills the months without their own rate.
 */
export function useExchangeRatesForRange(fromMonth: string, toMonth: string) {
  return useQuery<ExchangeRateRow>(
    `SELECT id, month, rate, source FROM exchange_rates
     WHERE from_currency = 'USD' AND to_currency = 'COP'
     AND month >= ? AND month <= ?
     ORDER BY month`,
    [fromMonth, toMonth],
  );
}

/** Most recent available USD→COP rate (fallback for debt calculations). */
export function useLatestExchangeRate() {
  return useQuery<ExchangeRateRow>(
    `SELECT month, rate FROM exchange_rates
     WHERE from_currency = 'USD' AND to_currency = 'COP'
     ORDER BY month DESC LIMIT 1`,
  );
}
