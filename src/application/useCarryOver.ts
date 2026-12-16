/**
 * useCarryOver — what every partida brings unpaid into each month, up to the
 * current one (rules in domain/budget/carryOver). Every screen that shows a
 * month's planned amount reads it from here, so they all agree.
 */

import { useMemo } from 'react';
import { useBudgetMonthsForRange } from '@/infrastructure/powersync/queries/useBudgetQueries';
import { useExpenseSumsByModeForRange } from '@/infrastructure/powersync/queries/useExpenseQueries';
import type { BudgetRow } from '@/infrastructure/powersync/queries/types';
import { computeCarryOver, type CarryOverMap, type MonthFacts } from '@/domain/budget/carryOver';
import { getCurrentMonth } from '@/shared/helpers';

export function useCarryOver(budgets: BudgetRow[]): CarryOverMap {
  const currentMonth = getCurrentMonth();
  // Empty range (no rows) when no partida carries.
  const from = budgets.reduce<string | null>(
    (min, b) => (b.carry_from_month && (!min || b.carry_from_month < min) ? b.carry_from_month : min), null);
  const to = from ? currentMonth : '';
  const { data: budgetMonths } = useBudgetMonthsForRange(from ?? '', to);
  const { data: expenseSums } = useExpenseSumsByModeForRange(from ?? '', to);

  return useMemo(() => {
    const carried: CarryOverMap = new Map();
    if (!from) return carried;

    const spentById = new Map<string, number>();
    for (const e of expenseSums ?? []) spentById.set(e.budget_month_id, (spentById.get(e.budget_month_id) ?? 0) + e.total);
    const facts = new Map<string, MonthFacts>();
    for (const bm of budgetMonths ?? []) {
      facts.set(`${bm.budget_id}|${bm.month}`, {
        budgetMonthId: bm.id, planned: bm.amount, spent: spentById.get(bm.id) ?? 0, isExecuted: bm.is_executed === 1,
      });
    }
    for (const budget of budgets) {
      const months = computeCarryOver(budget, month => facts.get(`${budget.id}|${month}`) ?? null, currentMonth);
      for (const [month, carry] of months) carried.set(`${budget.id}|${month}`, carry);
    }
    return carried;
  }, [budgets, budgetMonths, expenseSums, from, currentMonth]);
}
