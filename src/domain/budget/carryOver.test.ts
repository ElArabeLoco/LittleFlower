import { describe, it, expect } from 'vitest';
import { computeCarryOver, carryFromMonth, suggestsCarryOver, type CarryBudget, type MonthFacts } from './carryOver';

const energy: CarryBudget = {
  start_month: '2026-01', end_month: null, default_amount: 120, carry_from_month: '2026-10',
};

/** Facts by month; months not listed have no budget_month row. */
function facts(rows: Record<string, Partial<MonthFacts>>) {
  return (month: string): MonthFacts | null =>
    rows[month] ? { budgetMonthId: `bm-${month}`, planned: 120, spent: 0, isExecuted: false, ...rows[month] } : null;
}

const totals = (budget: CarryBudget, rows: Record<string, Partial<MonthFacts>>, currentMonth: string) =>
  Object.fromEntries([...computeCarryOver(budget, facts(rows), currentMonth)].map(([m, c]) => [m, c.total]));

describe('computeCarryOver', () => {
  it('does nothing for a partida that does not carry', () => {
    expect(totals({ ...energy, carry_from_month: null }, {}, '2026-12')).toEqual({});
  });

  it('adds an unpaid month to the current one', () => {
    expect(totals(energy, { '2026-10': { spent: 120 } }, '2026-12')).toEqual({ '2026-12': 120 });
  });

  it('accumulates several unpaid months and says which ones', () => {
    const carry = computeCarryOver(energy, facts({}), '2026-12').get('2026-12');
    expect(carry?.total).toBe(240);
    expect(carry?.items.map(i => [i.month, i.amount])).toEqual([['2026-10', 120], ['2026-11', 120]]);
  });

  it('never reaches a month later than the current one', () => {
    expect(totals(energy, {}, '2026-10')).toEqual({});
    expect(totals(energy, {}, '2026-11')).toEqual({ '2026-11': 120 });
  });

  it('ignores the months before it was turned on', () => {
    expect(totals({ ...energy, carry_from_month: '2026-12' }, {}, '2026-12')).toEqual({});
  });

  it('disappears when the payment is recorded late in its own month', () => {
    expect(totals(energy, { '2026-10': { spent: 120 }, '2026-11': { spent: 120 } }, '2026-12')).toEqual({});
  });

  it('a month marked as paid carries nothing, even if it cost less than planned', () => {
    expect(totals(energy, { '2026-10': { spent: 95, isExecuted: true } }, '2026-11')).toEqual({});
  });

  it('a partial payment carries only the rest', () => {
    expect(totals(energy, { '2026-10': { spent: 50 } }, '2026-11')).toEqual({ '2026-11': 70 });
  });

  it('paying the accumulated total in the current month clears the next one', () => {
    const rows = { '2026-10': { spent: 120 }, '2026-12': { spent: 240 } };
    expect(totals(energy, rows, '2027-01')).toEqual({ '2026-12': 120 });
  });

  it('a payment settles the oldest month first', () => {
    const carry = computeCarryOver(energy, facts({ '2026-11': { spent: 120 } }), '2026-12').get('2026-12');
    expect(carry?.items.map(i => [i.month, i.amount])).toEqual([['2026-11', 120]]);
  });

  it('paying more than due leaves no credit and a net reversal adds no debt', () => {
    expect(totals(energy, { '2026-10': { spent: 500 } }, '2026-12')).toEqual({ '2026-12': 120 });
    expect(totals(energy, { '2026-10': { spent: -50 } }, '2026-11')).toEqual({ '2026-11': 120 });
  });

  it('uses the amount planned for each month and keeps its record', () => {
    const carry = computeCarryOver(energy, facts({ '2026-10': { planned: 150, spent: 30 } }), '2026-11').get('2026-11');
    expect(carry?.items).toEqual([{ month: '2026-10', amount: 120, planned: 150, budgetMonthId: 'bm-2026-10' }]);
  });

  it('a finished partida keeps what it owes, without adding new months', () => {
    const finished = { ...energy, end_month: '2026-10' };
    expect(totals(finished, {}, '2026-12')).toEqual({ '2026-11': 120, '2026-12': 120 });
    const carry = computeCarryOver(finished, facts({}), '2026-12').get('2026-12');
    expect(carry?.lastMonth).toEqual({ month: '2026-10', planned: 120, budgetMonthId: null });
  });
});

describe('carryFromMonth', () => {
  it('turned on, starts in the current month or in the first month of a future partida', () => {
    expect(carryFromMonth(true, null, '2026-01', '2026-12')).toBe('2026-12');
    expect(carryFromMonth(true, null, '2027-02', '2026-12')).toBe('2027-02');
  });

  it('keeps the month it already started in, unless it has not arrived yet', () => {
    expect(carryFromMonth(true, '2026-10', '2026-01', '2026-12')).toBe('2026-10');
    expect(carryFromMonth(true, '2027-02', '2026-12', '2026-12')).toBe('2026-12');
  });

  it('turned off is null', () => {
    expect(carryFromMonth(false, '2026-10', '2026-01', '2026-12')).toBeNull();
  });
});

describe('suggestsCarryOver', () => {
  it('suggests it for obligations and for partidas linked to a debt', () => {
    for (const category of ['utilities', 'debt', 'credit_quota', 'taxes']) expect(suggestsCarryOver(category, null)).toBe(true);
    for (const category of ['food', 'restaurants', 'health', 'other']) expect(suggestsCarryOver(category, null)).toBe(false);
    expect(suggestsCarryOver('other', 'debt-1')).toBe(true);
  });
});
