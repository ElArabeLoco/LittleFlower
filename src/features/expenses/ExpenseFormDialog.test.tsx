import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';

const recordExpense = vi.fn();
const softDeleteExpense = vi.fn();
const upsertBudgetMonth = vi.fn();
const updateBudgetMonthExecution = vi.fn();
const expensesFor = vi.fn();

vi.mock('@/application/useExpenseMutations', () => ({ useExpenseMutations: () => ({ recordExpense, softDeleteExpense }) }));
vi.mock('@/application/useBudgetMutations', () => ({ useBudgetMutations: () => ({ upsertBudgetMonth, updateBudgetMonthExecution }) }));
vi.mock('@/infrastructure/powersync/queries/useExpenseQueries', () => ({
  useExpensesForBudgetMonth: (id: string | null) => ({ data: expensesFor(id) }),
}));
vi.mock('@/application/useDebtDetail', () => ({
  useDebtDetail: () => ({ debt: null, transactions: [], initialCOP: 0, balance: 0, isFinancial: false }),
}));
vi.mock('@/shared/hooks/useNumberFormat', () => ({ useNumberFormat: () => ({ formatCOP: (n: number) => `$${n}` }) }));

import { I18nProvider } from '@/shared/i18n/I18nContext';
import type { CarryOver } from '@/domain/budget/carryOver';
import { ExpenseFormDialog, type ExpenseFormDialogProps } from './ExpenseFormDialog';

const november = { month: '2026-11', amount: 120, planned: 120, budgetMonthId: 'bm-nov' };
const owesNovember: CarryOver = { total: 120, items: [november], lastMonth: november };

function open(props: Partial<ExpenseFormDialogProps> = {}) {
  render(
    <I18nProvider>
      <ExpenseFormDialog
        budgetId="b-1" budgetName="Energía" budgetMonthId="bm-dec" budgetMonthAmount={120} month="2026-12"
        householdId="hh" userId="u" budgetPaymentMode="cash" carriesOver carry={null} trigger={<span />} defaultOpen {...props}
      />
    </I18nProvider>,
  );
}

const click = async (name: string | RegExp) => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
};
async function submitAmount(value: string) {
  fireEvent.change(screen.getByLabelText(/Monto/), { target: { value } });
  await click(/^Registrar/);
}
const saved = () => recordExpense.mock.calls.map(([p]) => [p.budget_month_id, p.amount, p.timestamp.slice(0, 10)]);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 15, 10));
  localStorage.setItem('lf:language', 'es');
  vi.clearAllMocks();
  expensesFor.mockReturnValue([]);
  recordExpense.mockResolvedValue('e-1');
  upsertBudgetMonth.mockResolvedValue('bm-new');
});
afterEach(() => vi.useRealTimers());

describe('with an overdue month', () => {
  it('asks which payment it is before showing the form', () => {
    open({ carry: owesNovember });
    expect(screen.queryByLabelText(/Monto/)).toBeNull();
    expect(screen.getByRole('button', { name: /Lo pago ahora/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Lo pagué en noviembre/ })).toBeTruthy();
  });

  it('"Lo pagué en noviembre" saves in November, dated in November, and settles it', async () => {
    open({ carry: owesNovember });
    await click(/Lo pagué en noviembre/);
    await click(/Pago completo/);
    expect(saved()).toEqual([['bm-nov', 120, '2026-11-30']]);
    expect(updateBudgetMonthExecution.mock.calls).toEqual([['bm-nov', true]]);
  });

  it('creates the November record with its own planned amount when there is none', async () => {
    const noRecord = { ...november, amount: 90, planned: 90, budgetMonthId: null };
    open({ carry: { total: 90, items: [noRecord], lastMonth: noRecord } });
    await click(/Lo pagué en noviembre/);
    await click(/Pago completo/);
    expect(upsertBudgetMonth).toHaveBeenCalledWith({ budget_id: 'b-1', month: '2026-11', amount: 90, is_executed: false });
    expect(saved()).toEqual([['bm-new', 90, '2026-11-30']]);
  });

  it('"Lo pago ahora" saves the accumulated total in December', async () => {
    open({ carry: owesNovember });
    await click(/Lo pago ahora/);
    await click(/Pago completo/);
    expect(saved()).toEqual([['bm-dec', 240, '2026-12-15']]);
    expect(updateBudgetMonthExecution.mock.calls).toEqual([['bm-dec', true]]);
  });

  it('can pay only the overdue part, leaving December pending', async () => {
    open({ carry: owesNovember });
    await click(/Lo pago ahora/);
    await click(/Solo lo vencido/);
    expect(saved()).toEqual([['bm-dec', 120, '2026-12-15']]);
    expect(updateBudgetMonthExecution).not.toHaveBeenCalled();
  });

  it('paying November does not write off an older unpaid month', async () => {
    const october = { month: '2026-10', amount: 120, planned: 120, budgetMonthId: 'bm-oct' };
    open({ carry: { total: 240, items: [october, november], lastMonth: november } });
    await click(/Lo pagué en noviembre/);
    await click(/Pago completo/);
    expect(saved()).toEqual([['bm-nov', 120, '2026-11-30']]);
    expect(updateBudgetMonthExecution).not.toHaveBeenCalled();
  });

  it('a partial amount typed over a debt keeps the rest pending unless told otherwise', async () => {
    open({ carry: owesNovember });
    await click(/Lo pago ahora/);
    await submitAmount('120');
    expect(updateBudgetMonthExecution).not.toHaveBeenCalled();
  });
});

describe('a finished partida that still owes', () => {
  it('goes straight to its last month and never saves after its end', async () => {
    open({ carry: owesNovember, finished: true, budgetMonthId: null, budgetMonthAmount: 0 });
    expect(screen.queryByRole('button', { name: /Lo pago ahora/ })).toBeNull();
    await click(/Pago completo/);
    expect(saved()).toEqual([['bm-nov', 120, '2026-11-30']]);
  });
});

describe('without anything overdue', () => {
  it('a bill cheaper than planned settles the month', async () => {
    open();
    await submitAmount('95');
    expect(saved()).toEqual([['bm-dec', 95, '2026-12-15']]);
    expect(updateBudgetMonthExecution.mock.calls).toEqual([['bm-dec', true]]);
  });

  it('a partial payment stays pending when the person unchecks it', async () => {
    open();
    fireEvent.change(screen.getByLabelText(/Monto/), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /queda al día/ }));
    await click(/^Registrar/);
    expect(updateBudgetMonthExecution).not.toHaveBeenCalled();
  });

  it('deleting a payment makes the month pending again', async () => {
    expensesFor.mockReturnValue([{ id: 'e-1', amount: 120, note: null, timestamp: '2026-12-05T17:00:00Z', paid_with_credit_card: 0 }]);
    open();
    await act(async () => { fireEvent.click(screen.getByTitle('Eliminar gasto')); });
    expect(softDeleteExpense).toHaveBeenCalledWith('e-1');
    expect(updateBudgetMonthExecution.mock.calls).toEqual([['bm-dec', false]]);
  });

  it('a partida that does not carry keeps working as before', async () => {
    open({ carriesOver: false });
    fireEvent.change(screen.getByLabelText(/Monto/), { target: { value: '50' } });
    expect(screen.queryByRole('checkbox')).toBeNull();
    await click(/^Registrar/);
    expect(saved()).toEqual([['bm-dec', 50, '2026-12-15']]);
    expect(updateBudgetMonthExecution).not.toHaveBeenCalled();
  });
});
