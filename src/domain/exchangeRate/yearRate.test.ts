import { describe, it, expect } from 'vitest';
import { resolveYearRate } from './yearRate';

const rate = (month: string, value: number) => ({ month, rate: value });

describe('resolveYearRate', () => {
  it("uses the month's own rate over any other", () => {
    const rates = [rate('2027-01', 4_000), rate('2027-05', 4_200), rate('2027-06', 4_300)];
    expect(resolveYearRate(rates, '2027-05')).toEqual(rate('2027-05', 4_200));
  });

  it('carries a rate to the later months of the year', () => {
    expect(resolveYearRate([rate('2027-01', 4_000)], '2027-12')).toEqual(rate('2027-01', 4_000));
  });

  it('carries a rate to the earlier months of the year', () => {
    expect(resolveYearRate([rate('2027-05', 4_200)], '2027-02')).toEqual(rate('2027-05', 4_200));
  });

  it('prefers the closest earlier month, whatever the row order', () => {
    const rates = [rate('2027-08', 4_500), rate('2027-01', 4_000), rate('2027-04', 4_200)];
    expect(resolveYearRate(rates, '2027-07')).toEqual(rate('2027-04', 4_200));
  });

  it('without an earlier month, takes the closest later one', () => {
    const rates = [rate('2027-09', 4_500), rate('2027-04', 4_200)];
    expect(resolveYearRate(rates, '2027-02')).toEqual(rate('2027-04', 4_200));
  });

  it('never crosses into another year', () => {
    const rates = [rate('2026-12', 4_000), rate('2028-01', 4_500)];
    expect(resolveYearRate(rates, '2027-06')).toBeNull();
  });
});
