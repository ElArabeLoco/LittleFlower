/**
 * Carry-over rules (pure).
 *
 * Some partidas are obligations (utilities, loan installments): what a month
 * leaves unpaid is added to the next one. Others are envelopes (groceries) and
 * start from zero every month.
 *
 * The carried amount is always computed from the ledger and never stored, so
 * recording a forgotten payment in its own month undoes it, and two offline
 * devices cannot add it twice.
 *
 *   pending(m) = 0                                       when m is marked as paid
 *              = max(0, planned(m) + carried(m) − spent(m))  otherwise
 *   carried(m) = pending(m − 1), only for months up to the current one
 */

import { nextMonth } from '@/shared/helpers/dateHelpers';

export interface CarryBudget {
  start_month: string;
  end_month: string | null;
  default_amount: number;
  /** First month whose unpaid amount carries over; null = the partida does not carry. */
  carry_from_month: string | null;
}

/** What is recorded for a partida in one month. */
export interface MonthFacts {
  budgetMonthId: string;
  planned: number;
  spent: number;
  isExecuted: boolean;
}

interface MonthRecord {
  month: string;
  /** Amount planned for that month. */
  planned: number;
  /** Its budget_month row, null when none exists yet. */
  budgetMonthId: string | null;
}

/** A month with something still unpaid. */
export interface CarriedItem extends MonthRecord {
  /** What is left to pay of that month. */
  amount: number;
}

export interface CarryOver {
  total: number;
  /** Oldest month first; adds up to `total`. */
  items: CarriedItem[];
  /** The partida's last active month before this one; where a finished partida is settled. */
  lastMonth: MonthRecord;
}

/**
 * Amount carried into each month, up to `currentMonth`. Months that receive
 * nothing are left out. Payments settle the oldest month first.
 */
export function computeCarryOver(
  budget: CarryBudget,
  factsFor: (month: string) => MonthFacts | null,
  currentMonth: string,
): Map<string, CarryOver> {
  const carried = new Map<string, CarryOver>();
  if (!budget.carry_from_month) return carried;

  let unpaid: CarriedItem[] = [];
  let lastMonth: MonthRecord | null = null;
  let month = budget.carry_from_month > budget.start_month ? budget.carry_from_month : budget.start_month;

  for (; month <= currentMonth; month = nextMonth(month)) {
    if (unpaid.length > 0 && lastMonth) {
      carried.set(month, { total: unpaid.reduce((sum, i) => sum + i.amount, 0), items: unpaid, lastMonth });
    }
    if (budget.end_month !== null && month > budget.end_month) continue;

    const facts = factsFor(month);
    lastMonth = { month, planned: facts?.planned ?? budget.default_amount, budgetMonthId: facts?.budgetMonthId ?? null };
    unpaid = facts?.isExecuted
      ? []
      : settleOldestFirst([...unpaid, { ...lastMonth, amount: lastMonth.planned }], facts?.spent ?? 0);
  }
  return carried;
}

function settleOldestFirst(items: CarriedItem[], spent: number): CarriedItem[] {
  let available = Math.max(0, spent);
  return items
    .map(item => {
      const paid = Math.min(available, item.amount);
      available -= paid;
      return { ...item, amount: item.amount - paid };
    })
    .filter(item => item.amount > 0);
}

/** First month that carries when the rule is turned on: never an already closed one. */
export function carryStartMonth(startMonth: string, currentMonth: string): string {
  return startMonth > currentMonth ? startMonth : currentMonth;
}

const OBLIGATION_CATEGORIES = new Set(['utilities', 'debt', 'credit_quota', 'taxes']);

/** Whether a partida looks like an obligation, so the form can suggest carrying it over. */
export function suggestsCarryOver(categoryId: string, debtId: string | null): boolean {
  return !!debtId || OBLIGATION_CATEGORIES.has(categoryId);
}
