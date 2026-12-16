import { useMemo, useCallback } from 'react';
import { toCOP } from '@/shared/helpers';
import {
  useDebtsQuery,
  useDebtTransactionsQuery,
  useDashboardDebtsQuery,
  useDashboardDebtTxsQuery,
  type DashboardDebtRow,
  type DashboardDebtTxRow,
} from '@/infrastructure/powersync/queries/useDebtQueries';
import { useLatestExchangeRate } from '@/infrastructure/powersync/queries/useExchangeRateQueries';
import { computeDebtBalance } from '@/domain/debt/Debt';
import type { DebtRow, DebtTransactionRow } from '@/infrastructure/powersync/queries/types';

export type { DebtRow, DebtTransactionRow, DashboardDebtRow, DashboardDebtTxRow };

/**
 * Initial amount in COP as the debt card shows it: a USD debt uses the rate of
 * its payments, or the latest one when it has none. null = no rate is known.
 */
export function debtInitialInCOP(
  debt: DebtRow, transactions: DebtTransactionRow[], latestRate: number | null,
): number | null {
  if (debt.currency === 'COP') return debt.initial_amount;
  const converted = transactions.find(tx => tx.source === 'expense' || tx.original_currency === 'USD');
  const rate = converted?.exchange_rate ?? latestRate;
  return rate ? Math.round(debt.initial_amount * rate) : null;
}

function balanceOf(initialCOP: number, transactions: DebtTransactionRow[]): number {
  return computeDebtBalance(initialCOP, transactions.map(tx => ({ type: tx.type as 'debit' | 'credit', amount: tx.amount })));
}

/** Nothing left to pay. Derived from the ledger: a new increase opens the debt again. */
export function isDebtSettled(debt: DebtRow, transactions: DebtTransactionRow[], latestRate: number | null): boolean {
  const initialCOP = debtInitialInCOP(debt, transactions, latestRate);
  return initialCOP !== null && balanceOf(initialCOP, transactions) <= 0;
}

export interface DebtManagementSummary {
  debts: DebtRow[];
  /** Lookup: debt_id → DebtTransactionRow[] (descending date). */
  txByDebt: Map<string, DebtTransactionRow[]>;
  currentMonthRate: number | null;
  /** Outstanding balance of each active debt in COP (may be < 0 when overpaid). */
  balanceByDebt: Map<string, number>;
  /** Total outstanding balance across all active debts, converted to COP. */
  totalBalance: number;
  /** Debts still owed. */
  activeDebts: DebtRow[];
  /** Fully paid debts, the last one settled first. */
  settledDebts: DebtRow[];
}

/**
 * Full debt summary for the debt management page.
 * Computes per-debt balances using the domain's computeDebtBalance().
 */
export function useDebtManagementSummary(): DebtManagementSummary {
  const { data: debts = [] } = useDebtsQuery();
  const { data: allTransactions = [] } = useDebtTransactionsQuery();
  const { data: rateRows = [] } = useLatestExchangeRate();

  const currentMonthRate = rateRows[0]?.rate ?? null;

  const txByDebt = useMemo(() => {
    const map = new Map<string, DebtTransactionRow[]>();
    for (const tx of allTransactions) {
      const list = map.get(tx.debt_id) ?? [];
      list.push(tx);
      map.set(tx.debt_id, list);
    }
    return map;
  }, [allTransactions]);

  const getInitialCOP = useCallback(
    (debt: DebtRow): number => {
      return toCOP(debt.initial_amount, debt.currency, currentMonthRate);
    },
    [currentMonthRate],
  );

  const { activeDebts, settledDebts } = useMemo(() => {
    const active: DebtRow[] = [];
    const settled: DebtRow[] = [];
    for (const debt of debts) {
      (isDebtSettled(debt, txByDebt.get(debt.id) ?? [], currentMonthRate) ? settled : active).push(debt);
    }
    const lastMove = (debt: DebtRow) => txByDebt.get(debt.id)?.[0]?.date ?? '';
    settled.sort((a, b) => lastMove(b).localeCompare(lastMove(a)));
    return { activeDebts: active, settledDebts: settled };
  }, [debts, txByDebt, currentMonthRate]);

  const balanceByDebt = useMemo(() => {
    const map = new Map<string, number>();
    for (const debt of debts) {
      map.set(debt.id, balanceOf(getInitialCOP(debt), txByDebt.get(debt.id) ?? []));
    }
    // A settled USD debt owes nothing, whatever the rate does afterwards
    for (const debt of settledDebts) map.set(debt.id, Math.min(0, map.get(debt.id) ?? 0));
    return map;
  }, [debts, settledDebts, txByDebt, getInitialCOP]);

  const totalBalance = useMemo(() => {
    let sum = 0;
    for (const bal of balanceByDebt.values()) sum += Math.max(0, bal);
    return sum;
  }, [balanceByDebt]);

  return { debts, txByDebt, currentMonthRate, balanceByDebt, totalBalance, activeDebts, settledDebts };
}

// ---------------------------------------------------------------------------
// Dashboard variant (lightweight — only fields needed for the widget)
// ---------------------------------------------------------------------------

export interface DashboardDebtSummary {
  dashDebts: DashboardDebtRow[];
  dashDebtTxs: DashboardDebtTxRow[];
  latestTrm: number | null;
  /** Converts a dashboard debt's initial_amount to COP using the latest TRM. */
  debtInitialCOP: (debt: DashboardDebtRow) => number;
}

/**
 * Lightweight debt data for the dashboard widget.
 * Uses the latest available TRM for currency conversion.
 */
export function useDashboardDebtSummary(): DashboardDebtSummary {
  const { data: dashDebts = [] } = useDashboardDebtsQuery();
  const { data: dashDebtTxs = [] } = useDashboardDebtTxsQuery();
  const { data: rateRows = [] } = useLatestExchangeRate();

  const latestTrm = rateRows[0]?.rate ?? null;

  const debtInitialCOP = useMemo(
    () => (debt: DashboardDebtRow): number => {
      return toCOP(debt.initial_amount, debt.currency, latestTrm);
    },
    [latestTrm],
  );

  return useMemo(() => ({
    dashDebts,
    dashDebtTxs,
    latestTrm,
    debtInitialCOP,
  }), [dashDebts, dashDebtTxs, latestTrm, debtInitialCOP]);
}
