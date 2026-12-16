import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';

const { updateBudget, insertBudget } = vi.hoisted(() => ({ updateBudget: vi.fn(), insertBudget: vi.fn() }));
vi.mock('@/infrastructure/powersync/mutationWrappers', () => ({ updateBudget, insertBudget }));
vi.mock('@/shared/hooks/useNumberFormat', () => ({ useNumberFormat: () => ({ formatCOP: (n: number) => `$${n}` }) }));

import { I18nProvider } from '@/shared/i18n/I18nContext';
import { CarryOverSetup } from './CarryOverSetup';
import { BudgetFormDialog } from './BudgetFormDialog';
import type { BudgetFormState, BudgetRow } from './types';

const row = (id: string, category_id: string, overrides: Partial<BudgetRow> = {}): BudgetRow => ({
  id, name: id, description: null, category_id, start_month: '2026-01', end_month: null, default_amount: 100,
  payment_mode: 'cash', household_id: 'h', debt_id: null, carry_from_month: null, ...overrides,
});

const click = async (role: string, name: string | RegExp) => {
  await act(async () => { fireEvent.click(screen.getByRole(role, { name })); });
};
const isChecked = (name: RegExp) => (screen.getByRole('checkbox', { name }) as HTMLInputElement).checked;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 15));
  localStorage.setItem('lf:language', 'es');
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

describe('CarryOverSetup', () => {
  const open = async (budgets: BudgetRow[]) => {
    render(<I18nProvider><CarryOverSetup budgets={budgets} householdId="h" userId="u" /></I18nProvider>);
    await click('button', 'Elegir partidas');
  };

  it('the first time it comes with the obligations checked and saves them from this month on', async () => {
    await open([row('Energía', 'utilities'), row('Mercado', 'food'), row('Carro', 'transport', { debt_id: 'd1' })]);
    expect([isChecked(/Energía/), isChecked(/Mercado/), isChecked(/Carro/)]).toEqual([true, false, true]);
    await click('button', 'Guardar');
    expect(updateBudget.mock.calls).toEqual([
      ['Energía', { carry_from_month: '2026-12' }, 'u'],
      ['Carro', { carry_from_month: '2026-12' }, 'u'],
    ]);
  });

  it('later it shows what was chosen and writes only the changes', async () => {
    await open([row('Energía', 'utilities', { carry_from_month: '2026-10' }), row('Agua', 'utilities'), row('Gas', 'utilities', { carry_from_month: '2026-10' })]);
    expect(isChecked(/Agua/)).toBe(false);
    await click('checkbox', /Gas/);
    await click('button', 'Guardar');
    expect(updateBudget.mock.calls).toEqual([['Gas', { carry_from_month: null }, 'u']]);
  });
});

describe('BudgetFormDialog carry over', () => {
  const initial: BudgetFormState = {
    name: 'Energía', description: '', category_id: 'utilities', start_month: '2026-01', end_month: '', default_amount: '100',
    payment_mode: 'cash', debt_id: '', carry_from_month: '2026-10', carries: true,
  };
  const open = async (props: Partial<Parameters<typeof BudgetFormDialog>[0]>) => {
    render(
      <I18nProvider>
        <BudgetFormDialog mode="edit" budgetId="b" householdId="h" userId="u" debts={[]} onDone={() => {}} trigger={<button>abrir</button>} {...props} />
      </I18nProvider>,
    );
    await click('button', 'abrir');
  };
  const saved = () => updateBudget.mock.calls[0][1].carry_from_month;

  it('editing another field keeps the month it carries from', async () => {
    await open({ initial });
    await click('button', 'Guardar');
    expect(saved()).toBe('2026-10');
  });

  it('can be turned off, and on again from the current month', async () => {
    await open({ initial });
    await click('radio', /No se acumula/);
    await click('button', 'Guardar');
    expect(saved()).toBeNull();
  });

  it('an existing partida is never turned on by the suggestion', async () => {
    await open({ initial: { ...initial, carry_from_month: null, carries: false } });
    await click('button', 'Guardar');
    expect(saved()).toBeNull();
  });

  it('a new partida follows the suggestion of its category until the person chooses', async () => {
    await open({ mode: 'create', budgetId: undefined, initial: { ...initial, carry_from_month: null, carries: null } });
    await click('button', /^(Crear|Guardar)/);
    expect(insertBudget.mock.calls[0][0].carry_from_month).toBe('2026-12');
  });
});
