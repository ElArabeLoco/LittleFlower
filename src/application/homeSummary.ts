/**
 * homeSummary — pure calculations behind the Home page.
 *
 * The month figures mirror the month view's BalanceCard (cash envelope:
 * budgeted, executed, real spent) so both screens always show the same
 * numbers for the same month.
 */

import type { PaymentMode } from '@/domain/budget/Budget';
import type { BudgetMonthRow, BudgetRow } from '@/infrastructure/powersync/queries/types';
import { settlementMonth, type CarryOver, type CarryOverMap, type MonthRecord } from '@/domain/budget/carryOver';

// ---------------------------------------------------------------------------
// Month balance
// ---------------------------------------------------------------------------

export interface MonthBalanceInput {
  /** Income available for the month, in COP. */
  available: number;
  /** Planned cash-envelope amount (dual budgets count in the card envelope only). */
  budgeted: number;
  /** Executed against the planned amount. */
  executed: number;
  /** Cash actually spent in the month. */
  realSpent: number;
}

export interface MonthBalance extends MonthBalanceInput {
  /** Available minus cash actually spent ("Balance real"). */
  realBalance: number;
  /** Planned amount still to execute, never negative. */
  toExecute: number;
  /** Executed / budgeted; may pass 1 when over budget, 0 when nothing is budgeted. */
  executedRatio: number;
}

export function summarizeMonthBalance(input: MonthBalanceInput): MonthBalance {
  const { available, budgeted, executed, realSpent } = input;
  return {
    ...input,
    realBalance: available - realSpent,
    toExecute: Math.max(0, budgeted - executed),
    executedRatio: budgeted > 0 ? executed / budgeted : 0,
  };
}

// ---------------------------------------------------------------------------
// Budgets of the month
// ---------------------------------------------------------------------------

export interface MonthBudget {
  id: string;
  name: string;
  /** Planned amount for the month (override or default). */
  amount: number;
  /** Unpaid from earlier months, null when there is nothing. */
  carry: CarryOver | null;
  /** The budget adds what it leaves unpaid to the next month. */
  carriesOver: boolean;
  /** Everything to pay this month: its own amount plus what it carries. */
  due: number;
  /** Month record that "mark as paid" writes to (see settlementMonth). */
  settlement: MonthRecord;
  paymentMode: PaymentMode;
  debtId: string | null;
  budgetMonth: BudgetMonthRow | null;
  isExecuted: boolean;
}

export interface MonthBudgets {
  /** Every active budget once, in the order the groups list them. */
  all: MonthBudget[];
  /** Not yet executed: overdue ones first, then the largest amount. */
  pending: MonthBudget[];
  pendingTotal: number;
  executedCount: number;
  totalCount: number;
}

/**
 * Merges the month's credit-card and cash groups (dual budgets appear in both)
 * into one list per budget, and splits out what is still pending.
 */
export function listMonthBudgets(
  creditCardBudgets: BudgetRow[],
  cashBudgets: BudgetRow[],
  bmMap: Map<string, BudgetMonthRow>,
  month: string,
  carried: CarryOverMap = new Map(),
): MonthBudgets {
  const seen = new Set<string>();
  const all: MonthBudget[] = [];

  for (const budget of [...creditCardBudgets, ...cashBudgets]) {
    if (seen.has(budget.id)) continue;
    seen.add(budget.id);
    const budgetMonth = bmMap.get(`${budget.id}|${month}`) ?? null;
    const carry = carried.get(`${budget.id}|${month}`) ?? null;
    const amount = budgetMonth?.amount ?? budget.default_amount;
    all.push({
      id: budget.id,
      name: budget.name,
      amount,
      carry,
      carriesOver: !!budget.carry_from_month,
      due: amount + (carry?.total ?? 0),
      settlement: settlementMonth(budget, { month, planned: amount, budgetMonthId: budgetMonth?.id ?? null }, carry),
      paymentMode: budget.payment_mode as PaymentMode,
      debtId: budget.debt_id,
      budgetMonth,
      isExecuted: budgetMonth?.is_executed === 1,
    });
  }

  const pending = all.filter(b => !b.isExecuted)
    .sort((a, b) => Number(!!b.carry) - Number(!!a.carry) || b.due - a.due);

  return {
    all,
    pending,
    pendingTotal: pending.reduce((sum, b) => sum + b.due, 0),
    executedCount: all.length - pending.length,
    totalCount: all.length,
  };
}

// ---------------------------------------------------------------------------
// Calendar helpers
// ---------------------------------------------------------------------------

export type GreetingPeriod = 'morning' | 'afternoon' | 'evening';

/** Morning 5–11 h, afternoon 12–18 h, evening otherwise. */
export function greetingPeriod(hour: number): GreetingPeriod {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 19) return 'afternoon';
  return 'evening';
}

/** Whole days after `date` until the end of its month (0 on the last day). */
export function daysLeftInMonth(date: Date): number {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return lastDay - date.getDate();
}
