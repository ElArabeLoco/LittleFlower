import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';

vi.mock('@/infrastructure/powersync/client', () => ({
  db: {
    getAll: vi.fn(),
    get: vi.fn(),
    execute: vi.fn(),
  },
}));

import { db } from '@/infrastructure/powersync/client';
import { PowerSyncBudgetRepository, deleteBudget, insertBudget, registerFullPaymentAndExecute, updateBudget } from './PowerSyncBudgetRepository';
import { BudgetExpenseRangeError } from '@/domain/budget/budgetLifecycle';

const mockGetAll = db.getAll as Mock;
const mockGet = db.get as Mock;
const mockExecute = db.execute as Mock;

function makeBudgetRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'budget-1',
    household_id: 'hh-1',
    name: 'Arriendo',
    description: null,
    category_id: 'housing',
    start_month: '2025-01',
    default_amount: 1_500_000,
    payment_mode: 'cash',
    credit_card_id: null,
    debt_id: null, carry_from_month: null,
    created_by: 'user-1',
    created_at: '2025-01-01T00:00:00Z',
    deleted_at: null,
    last_edited_by: null,
    last_edited_at: null,
    ...overrides,
  };
}

function makeBudgetMonthRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'bm-1',
    household_id: 'hh-1',
    budget_id: 'budget-1',
    month: '2025-03',
    amount: 1_500_000,
    is_executed: 0,
    notes: null,
    created_at: '2025-03-01T00:00:00Z',
    updated_at: '2025-03-01T00:00:00Z',
    last_edited_by: null,
    last_edited_at: null,
    ...overrides,
  };
}

describe('PowerSyncBudgetRepository', () => {
  let repo: PowerSyncBudgetRepository;

  beforeEach(() => {
    repo = new PowerSyncBudgetRepository();
    vi.clearAllMocks();
  });

  describe('listActive()', () => {
    it('calls db.getAll with SQL containing "deleted_at IS NULL"', async () => {
      mockGetAll.mockResolvedValue([]);
      await repo.listActive();
      expect(mockGetAll).toHaveBeenCalledOnce();
      const [sql] = mockGetAll.mock.calls[0] as [string, ...unknown[]];
      expect(sql).toContain('deleted_at IS NULL');
    });

    it('returns mapped Budget domain objects (camelCase)', async () => {
      mockGetAll.mockResolvedValue([makeBudgetRow()]);
      const result = await repo.listActive();
      expect(result).toHaveLength(1);
      const budget = result[0];
      expect(budget.id).toBe('budget-1');
      expect(budget.householdId).toBe('hh-1');
      expect(budget.name).toBe('Arriendo');
      expect(budget.categoryId).toBe('housing');
      expect(budget.startMonth).toBe('2025-01');
      expect(budget.defaultAmount).toBe(1_500_000);
    });

    it("maps payment_mode: 'cash' → paymentMode: 'cash'", async () => {
      mockGetAll.mockResolvedValue([makeBudgetRow({ payment_mode: 'cash' })]);
      const [budget] = await repo.listActive();
      expect(budget.paymentMode).toBe('cash');
    });

    it("maps payment_mode: 'credit_card' → paymentMode: 'credit_card'", async () => {
      mockGetAll.mockResolvedValue([makeBudgetRow({ payment_mode: 'credit_card' })]);
      const [budget] = await repo.listActive();
      expect(budget.paymentMode).toBe('credit_card');
    });

    it("maps payment_mode: 'both' → paymentMode: 'both'", async () => {
      mockGetAll.mockResolvedValue([makeBudgetRow({ payment_mode: 'both' })]);
      const [budget] = await repo.listActive();
      expect(budget.paymentMode).toBe('both');
    });

    it('returns empty array when db.getAll returns []', async () => {
      mockGetAll.mockResolvedValue([]);
      const result = await repo.listActive();
      expect(result).toEqual([]);
    });
  });

  describe('listAll()', () => {
    it('calls db.getAll and returns mapped Budget objects including soft-deleted ones', async () => {
      const rows = [
        makeBudgetRow(),
        makeBudgetRow({ id: 'budget-2', deleted_at: '2025-02-01T00:00:00Z' }),
      ];
      mockGetAll.mockResolvedValue(rows);
      const result = await repo.listAll();
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('budget-1');
      expect(result[1].id).toBe('budget-2');
    });
  });

  describe('getById(id)', () => {
    it('calls db.get with the id as parameter', async () => {
      mockGet.mockResolvedValue(null);
      await repo.getById('budget-1');
      expect(mockGet).toHaveBeenCalledOnce();
      const [, params] = mockGet.mock.calls[0] as [string, unknown[]];
      expect(params).toContain('budget-1');
    });

    it('returns mapped Budget when row exists', async () => {
      mockGet.mockResolvedValue(makeBudgetRow());
      const result = await repo.getById('budget-1');
      expect(result).not.toBeNull();
      expect(result?.id).toBe('budget-1');
      expect(result?.householdId).toBe('hh-1');
    });

    it('returns null when db.get returns null', async () => {
      mockGet.mockResolvedValue(null);
      const result = await repo.getById('non-existent');
      expect(result).toBeNull();
    });
  });

  describe('listMonthRows(month)', () => {
    it('calls db.getAll with the month as parameter', async () => {
      mockGetAll.mockResolvedValue([]);
      await repo.listMonthRows('2025-03');
      expect(mockGetAll).toHaveBeenCalledOnce();
      const [, params] = mockGetAll.mock.calls[0] as [string, unknown[]];
      expect(params).toContain('2025-03');
    });

    it('returns mapped BudgetMonth domain objects', async () => {
      mockGetAll.mockResolvedValue([makeBudgetMonthRow()]);
      const result = await repo.listMonthRows('2025-03');
      expect(result).toHaveLength(1);
      const bm = result[0];
      expect(bm.id).toBe('bm-1');
      expect(bm.budgetId).toBe('budget-1');
      expect(bm.month).toBe('2025-03');
      expect(bm.amount).toBe(1_500_000);
    });

    it('maps is_executed: 0 → isExecuted: false', async () => {
      mockGetAll.mockResolvedValue([makeBudgetMonthRow({ is_executed: 0 })]);
      const [bm] = await repo.listMonthRows('2025-03');
      expect(bm.isExecuted).toBe(false);
    });

    it('maps is_executed: 1 → isExecuted: true', async () => {
      mockGetAll.mockResolvedValue([makeBudgetMonthRow({ is_executed: 1 })]);
      const [bm] = await repo.listMonthRows('2025-03');
      expect(bm.isExecuted).toBe(true);
    });
  });

  describe('getMonthRow(budgetId, month)', () => {
    it('calls db.get with both budgetId and month as parameters', async () => {
      mockGet.mockResolvedValue(null);
      await repo.getMonthRow('budget-1', '2025-03');
      expect(mockGet).toHaveBeenCalledOnce();
      const [, params] = mockGet.mock.calls[0] as [string, unknown[]];
      expect(params).toContain('budget-1');
      expect(params).toContain('2025-03');
    });

    it('returns mapped BudgetMonth when row exists', async () => {
      mockGet.mockResolvedValue(makeBudgetMonthRow());
      const result = await repo.getMonthRow('budget-1', '2025-03');
      expect(result).not.toBeNull();
      expect(result?.id).toBe('bm-1');
      expect(result?.budgetId).toBe('budget-1');
    });

    it('returns null when db.get returns null', async () => {
      mockGet.mockResolvedValue(null);
      const result = await repo.getMonthRow('non-existent', '2025-03');
      expect(result).toBeNull();
    });
  });

  describe('lifecycle guards', () => {
    const noSpan = { first: null, last: null };
    const withSpan = { first: '2025-03', last: '2025-08' };

    /** db.get answers the span query first-or-last; the budget row query returns the row. */
    function mockDb(span: { first: string | null; last: string | null }, row: Record<string, unknown> = {}) {
      mockGet.mockImplementation(async (sql: string) =>
        sql.includes('MIN(month)') ? span : { start_month: '2025-01', end_month: null, ...row },
      );
    }

    it('deleteBudget throws when the budget has expenses', async () => {
      mockDb(withSpan);
      await expect(deleteBudget('b1', 'u1')).rejects.toBeInstanceOf(BudgetExpenseRangeError);
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it('deleteBudget soft-deletes a budget without expenses', async () => {
      mockDb(noSpan);
      await deleteBudget('b1', 'u1');
      expect(mockExecute).toHaveBeenCalledOnce();
      expect(mockExecute.mock.calls[0][0]).toContain('SET deleted_at');
    });

    it('updateBudget saves start_month', async () => {
      mockDb(withSpan);
      await updateBudget('b1', { start_month: '2025-02' }, 'u1');
      const [sql, values] = mockExecute.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('start_month = ?');
      expect(values).toContain('2025-02');
    });

    it('updateBudget throws when the new start is after the first expense month', async () => {
      mockDb(withSpan);
      await expect(updateBudget('b1', { start_month: '2025-04' }, 'u1')).rejects.toMatchObject({ kind: 'start', limit: '2025-03' });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it('updateBudget throws when the new end is before the last expense month', async () => {
      mockDb(withSpan);
      await expect(updateBudget('b1', { end_month: '2025-07' }, 'u1')).rejects.toMatchObject({ kind: 'end', limit: '2025-08' });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it('updateBudget skips the range check for unrelated patches', async () => {
      mockDb(withSpan);
      await updateBudget('b1', { name: 'X' }, 'u1');
      expect(mockExecute).toHaveBeenCalledOnce();
    });
  });
});

describe('carry over', () => {
  beforeEach(() => vi.clearAllMocks());

  const base = {
    household_id: 'hh-1', name: 'Energía', category_id: 'utilities', start_month: '2026-12',
    default_amount: 120_000, payment_mode: 'cash' as const, created_by: 'user-1',
  };

  /** Column → value of the first INSERT. */
  function inserted(table: string): Record<string, unknown> {
    const call = mockExecute.mock.calls.find(([sql]) => String(sql).includes(`INSERT INTO ${table}`))!;
    const columns = String(call[0]).match(/\(([^)]+)\)/)![1].split(',').map(c => c.trim());
    return Object.fromEntries(columns.map((c, i) => [c, call[1][i]]));
  }

  it('insertBudget stores the month it carries from, null by default', async () => {
    await insertBudget({ ...base, carry_from_month: '2026-12' }, 'user-1');
    expect(inserted('budgets')).toMatchObject({ carry_from_month: '2026-12', created_by: 'user-1', debt_id: null });
    vi.clearAllMocks();
    await insertBudget(base, 'user-1');
    expect(inserted('budgets')).toMatchObject({ carry_from_month: null });
  });

  it('updateBudget turns it off with null and leaves it alone when absent', async () => {
    await updateBudget('budget-1', { carry_from_month: null }, 'user-1');
    expect(mockExecute.mock.calls[0][0]).toContain('carry_from_month = ?');
    expect(mockExecute.mock.calls[0][1][0]).toBeNull();
    await updateBudget('budget-1', { name: 'Luz' }, 'user-1');
    expect(mockExecute.mock.calls[1][0]).not.toContain('carry_from_month');
  });

  const payment = {
    budgetId: 'budget-1', budgetMonthId: 'bm-1', householdId: 'hh-1', month: '2026-12', amount: 120_000,
    spentAmount: 20_000, debtId: null, userId: 'user-1', paidWithCreditCard: false,
  };

  it('a full payment includes what the month carries', async () => {
    await registerFullPaymentAndExecute({ ...payment, carriedAmount: 120_000 });
    expect(inserted('expenses')).toMatchObject({ amount: 220_000 });
  });

  it('a full payment without anything carried stays the same', async () => {
    await registerFullPaymentAndExecute(payment);
    expect(inserted('expenses')).toMatchObject({ amount: 100_000 });
  });
});
