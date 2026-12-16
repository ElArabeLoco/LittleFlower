/**
 * The same ledger read by every screen: an unpaid obligation must give one
 * figure in the month view, Home, the dashboard and the year view.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Mock } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/infrastructure/powersync/queries/useBudgetQueries');
vi.mock('@/infrastructure/powersync/queries/useExpenseQueries');
vi.mock('@/infrastructure/powersync/queries/useIncomeQueries');
vi.mock('@/infrastructure/powersync/queries/useExchangeRateQueries');

import * as budgetQ from '@/infrastructure/powersync/queries/useBudgetQueries';
import * as expenseQ from '@/infrastructure/powersync/queries/useExpenseQueries';
import * as incomeQ from '@/infrastructure/powersync/queries/useIncomeQueries';
import * as rateQ from '@/infrastructure/powersync/queries/useExchangeRateQueries';
import type { BudgetMonthRow, BudgetRow } from '@/infrastructure/powersync/queries/types';
import { useMonthViewData } from './useMonthViewData';
import { useDashboardData } from './useDashboardData';
import { useYearViewData } from './useYearViewData';
import { listMonthBudgets } from './homeSummary';

const YEAR = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);

function budget(id: string, overrides: Partial<BudgetRow> = {}): BudgetRow {
  return {
    id, name: id, description: null, category_id: 'utilities', payment_mode: 'cash', default_amount: 120,
    household_id: 'h', start_month: '2026-01', end_month: null, debt_id: null, carry_from_month: '2026-11', ...overrides,
  };
}

let budgets: BudgetRow[];
let budgetMonths: BudgetMonthRow[];
let spent: { budget_month_id: string; month: string; paid_with_credit_card: number; total: number }[];

const between = <T extends { month: string }>(rows: T[], from: string, to: string) =>
  ({ data: rows.filter(r => r.month >= from && r.month <= to) });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 15));
  budgets = [budget('energia'), budget('mercado', { carry_from_month: null, default_amount: 500 })];
  budgetMonths = [];
  spent = [];
  (budgetQ.useBudgetsQuery as Mock).mockImplementation(() => ({ data: budgets }));
  (budgetQ.useBudgetMonthsForMonth as Mock).mockImplementation((m: string) => between(budgetMonths, m, m));
  (budgetQ.useBudgetMonthsForMonths as Mock).mockImplementation((ms: string[]) => ({ data: budgetMonths.filter(b => ms.includes(b.month)) }));
  (budgetQ.useBudgetMonthsForRange as Mock).mockImplementation((a: string, b: string) => between(budgetMonths, a, b));
  (expenseQ.useExpenseSumsByModeForMonth as Mock).mockImplementation((m: string) => between(spent, m, m));
  (expenseQ.useExpenseSumsByModeForRange as Mock).mockImplementation((a: string, b: string) => between(spent, a, b));
  (expenseQ.useExpenseSumsForMonths as Mock).mockImplementation((ms: string[]) => ({ data: spent.filter(s => ms.includes(s.month)) }));
  for (const name of ['useActiveIncomes', 'useIncomesForMonth', 'useIncomeMonthsForMonth', 'useIncomeMonthsForMonths', 'useIncomeMonthsForRange'] as const) {
    (incomeQ[name] as Mock).mockReturnValue({ data: [] });
  }
  (rateQ.useExchangeRatesForRange as Mock).mockReturnValue({ data: [] });
});
afterEach(() => vi.useRealTimers());

/** Planned cash of a month as each screen computes it. */
function plannedEverywhere(month: string) {
  const monthView = renderHook(() => useMonthViewData(month)).result.current;
  const dashboard = renderHook(() => useDashboardData(month)).result.current;
  const year = renderHook(() => useYearViewData(2026, YEAR)).result.current;
  const home = listMonthBudgets(monthView.creditCardBudgets, monthView.cashBudgets, monthView.bmMap, month, monthView.carried);
  return {
    month: monthView.cashTotals.budgeted,
    dashboard: dashboard.monthlyData.at(-1)!.budgeted,
    year: year.cashMetricsMap.get(month)!.budgeted + (year.carriedCashByMonth.get(month) ?? 0),
    home: home.all.reduce((sum, b) => sum + b.due, 0),
  };
}
const same = (value: number) => ({ month: value, dashboard: value, year: value, home: value });

describe('carry over on every screen', () => {
  it('adds November, unpaid, to December', () => {
    expect(plannedEverywhere('2026-12')).toEqual(same(120 + 120 + 500));
    expect(plannedEverywhere('2026-11')).toEqual(same(120 + 500));
  });

  it('does not touch a future month', () => {
    const january = renderHook(() => useMonthViewData('2027-01')).result.current;
    expect(january.cashTotals.budgeted).toBe(620);
  });

  it('recording the forgotten payment in November brings December back to normal', () => {
    budgetMonths = [{ id: 'bm-nov', budget_id: 'energia', month: '2026-11', amount: 120, is_executed: 0 }];
    spent = [{ budget_month_id: 'bm-nov', month: '2026-11', paid_with_credit_card: 0, total: 120 }];
    expect(plannedEverywhere('2026-12')).toEqual(same(620));
  });

  it('partidas that do not carry stay as they were', () => {
    budgets = [budget('mercado', { carry_from_month: null })];
    expect(plannedEverywhere('2026-12')).toEqual(same(120));
  });

  it('a finished partida that still owes stays in the current month with only its debt', () => {
    budgets = [budget('gimnasio', { end_month: '2026-11' })];
    expect(plannedEverywhere('2026-12')).toEqual(same(120));
    const { cashBudgets } = renderHook(() => useMonthViewData('2026-12')).result.current;
    expect(cashBudgets.map(b => [b.id, b.default_amount])).toEqual([['gimnasio', 0]]);
  });

  it('a dual partida counts its debt once, in the card envelope', () => {
    budgets = [budget('dual', { payment_mode: 'both' })];
    const view = renderHook(() => useMonthViewData('2026-12')).result.current;
    expect([view.ccTotals.budgeted, view.cashTotals.budgeted]).toEqual([240, 0]);
  });

  it('the dashboard compares spending with everything due, not only the month', () => {
    const { budgetAmountMap } = renderHook(() => useDashboardData('2026-12')).result.current;
    expect(budgetAmountMap.get('energia|2026-12')).toBe(240);
  });
});
