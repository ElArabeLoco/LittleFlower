import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/infrastructure/powersync/queries/useExchangeRateQueries', () => ({
  useExchangeRatesForRange: vi.fn(),
}));

import { useExchangeRatesForRange } from '@/infrastructure/powersync/queries/useExchangeRateQueries';
import { useMonthlyRates } from './useExchangeRates';

describe('useMonthlyRates', () => {
  beforeEach(() => {
    (useExchangeRatesForRange as Mock).mockReturnValue({ data: [] });
  });

  it('reads whole years and keeps each year to its own rates', () => {
    (useExchangeRatesForRange as Mock).mockReturnValue({
      data: [{ month: '2026-03', rate: 4_000 }, { month: '2027-10', rate: 4_400 }],
    });

    const { result } = renderHook(() => useMonthlyRates(['2026-11', '2026-12', '2027-01']));
    expect(useExchangeRatesForRange).toHaveBeenLastCalledWith('2026-01', '2027-12');
    expect([...result.current]).toEqual([['2026-11', 4_000], ['2026-12', 4_000], ['2027-01', 4_400]]);
  });

  it('leaves out months of a year without any rate', () => {
    (useExchangeRatesForRange as Mock).mockReturnValue({ data: [{ month: '2026-03', rate: 4_000 }] });

    const { result } = renderHook(() => useMonthlyRates(['2026-12', '2027-01']));
    expect([...result.current]).toEqual([['2026-12', 4_000]]);
  });
});
