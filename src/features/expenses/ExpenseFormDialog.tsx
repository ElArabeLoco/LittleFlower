/**
 * ExpenseFormDialog
 *
 * Modal con dos secciones:
 *   1. Lista de gastos registrados para este rubro × mes (con opción de eliminar)
 *   2. Formulario para registrar un nuevo gasto
 *
 * Se abre desde cualquier BudgetCell, usando el mes de esa celda.
 * Para budgets con payment_mode='both', el usuario elige el modo por transacción
 * mediante un segmented control.
 *
 * When earlier months are still unpaid it asks first which payment this is: a
 * forgotten one (saved in its own month, so nothing carries over) or one made
 * now (saved in this month).
 */

import { useState, useRef } from 'react';
import { Receipt, Plus, Trash2, X, Zap, Banknote, CreditCard } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog';
import { cn } from '@/shared/ui/cn';
import type { PaymentMode } from '@/domain/budget/Budget';
import type { CarriedItem, CarryOver, MonthRecord } from '@/domain/budget/carryOver';
import { useCarryLabels } from '@/features/budget/useCarryLabels';
import { useExpenseMutations } from '@/application/useExpenseMutations';
import { useBudgetMutations } from '@/application/useBudgetMutations';
import { useExpensesForBudgetMonth } from '@/infrastructure/powersync/queries/useExpenseQueries';
import { useDebtDetail } from '@/application/useDebtDetail';
import { suggestPaymentSplit, type PaymentSplit } from '@/application/debtPlan';
import { useNumberFormat } from '@/shared/hooks/useNumberFormat';
import { useI18n } from '@/shared/i18n/useI18n';
import { getCurrentMonth, getToday } from '@/shared/helpers';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ExpenseFormDialogProps {
  budgetId: string;
  budgetName: string;
  budgetMonthId: string | null;
  budgetMonthAmount: number;
  month: string; // 'YYYY-MM'
  householdId: string;
  userId: string;
  budgetPaymentMode?: PaymentMode; // defaults to 'credit_card' for backwards compat
  /** If set, expenses on this budget auto-create a debit transaction on this debt */
  debtId?: string | null;
  /** The budget adds what it leaves unpaid to the next month. */
  carriesOver?: boolean;
  /** Unpaid earlier months due together with this one. */
  carry?: CarryOver | null;
  /** The budget ended before `month`: it is settled in its last months. */
  finished?: boolean;
  trigger: React.ReactNode;
  defaultOpen?: boolean;   // open immediately (controlled from parent)
  onClose?: () => void;    // called when dialog closes (controlled mode)
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** The month a payment is saved in. */
interface PaymentTarget extends MonthRecord {
  /** An earlier month being settled late, rather than the dialog's own month. */
  late: boolean;
  /** To pay when the target was chosen, this month's own expenses not deducted. */
  due: number;
  /** Older months stay unpaid after this payment, so it cannot settle the budget. */
  leavesOlderUnpaid: boolean;
}

function lastDayOf(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return `${month}-${new Date(year, monthNumber, 0).getDate()}`;
}

/** Payment split as typed in the form (financial debts only). */
type SplitForm = Record<keyof PaymentSplit, string>;

const SPLIT_PARTS: (keyof PaymentSplit)[] = ['principal', 'interest', 'fees'];

function toSplitForm(split: PaymentSplit): SplitForm {
  return { principal: String(split.principal), interest: String(split.interest), fees: String(split.fees) };
}

function parseSplit(form: SplitForm): PaymentSplit {
  const n = (v: string) => parseInt(v.replace(/\D/g, ''), 10) || 0;
  return { principal: n(form.principal), interest: n(form.interest), fees: n(form.fees) };
}

// ---------------------------------------------------------------------------
// ExpenseFormDialog
// ---------------------------------------------------------------------------

export function ExpenseFormDialog({
  budgetId,
  budgetName,
  budgetMonthId: initialBudgetMonthId,
  budgetMonthAmount,
  month,
  householdId,
  userId,
  budgetPaymentMode = 'credit_card',
  debtId,
  carriesOver = false,
  carry = null,
  finished = false,
  trigger,
  defaultOpen = false,
  onClose,
}: ExpenseFormDialogProps) {
  const { formatCOP } = useNumberFormat();
  const { t } = useI18n();
  const { recordExpense, softDeleteExpense } = useExpenseMutations(userId);
  const { upsertBudgetMonth, updateBudgetMonthExecution } = useBudgetMutations(householdId, userId);
  const { monthName } = useCarryLabels();
  const [open, setOpen] = useState(defaultOpen);

  // Which month the payment belongs to; null = still to be asked
  const ownMonth: PaymentTarget = {
    month, planned: budgetMonthAmount, budgetMonthId: initialBudgetMonthId,
    late: false, due: budgetMonthAmount + (carry?.total ?? 0), leavesOlderUnpaid: false,
  };
  function initialTarget(): PaymentTarget | null {
    if (!carry) return ownMonth;
    return finished ? { ...carry.lastMonth, late: true, due: carry.total, leavesOlderUnpaid: false } : null;
  }
  const [target, setTarget] = useState<PaymentTarget | null>(initialTarget);
  /** Recorded here for a late month, whose `due` already excludes what it had before. */
  const [paidLate, setPaidLate] = useState(0);

  // Form state
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => defaultDate(target));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settles, setSettles] = useState(() => settlesByDefault(target));

  // Financial debts: principal / interest / fees of this payment, editable
  const debtDetail = useDebtDetail(debtId);
  const [split, setSplit] = useState<SplitForm | null>(null);
  const splitLabels: SplitForm = {
    principal: t.debts.splitPrincipal,
    interest: t.debts.splitInterest,
    fees: t.debts.splitFees,
  };

  function handleAmountChange(value: string) {
    setAmount(value);
    const parsed = parseInt(value.replace(/\D/g, ''), 10);
    const { debt, isFinancial, initialCOP, balance } = debtDetail;
    setSplit(isFinancial && debt && parsed > 0
      ? toSplitForm(suggestPaymentSplit(parsed, debt, initialCOP, balance))
      : null);
  }

  // For dual-mode budgets: which payment mode is selected for this transaction
  const isDual = budgetPaymentMode === 'both';
  const [paidWithCC, setPaidWithCC] = useState<boolean>(budgetPaymentMode !== 'cash');

  // Set to true when the user submits with Ctrl+Enter — keeps modal open after save
  const keepOpenRef = useRef(false);
  const amountInputRef = useRef<HTMLInputElement>(null);

  // Track the budgetMonthId — may be created on first expense
  const [resolvedBmId, setResolvedBmId] = useState<string | null>(target?.budgetMonthId ?? null);

  // Reactive expense list for this budget_month
  const { data: expenses = [] } = useExpensesForBudgetMonth(resolvedBmId);

  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const due = target?.late ? target.due - paidLate + totalSpent : ownMonth.due;
  const remaining = due - totalSpent;
  const pct = due > 0
    ? Math.min(100, Math.round((totalSpent / due) * 100))
    : 0;
  const overBudget = totalSpent > due;
  // Payments cover the oldest month first, so this month's expenses count here
  const overdueLeft = target && !target.late && carry ? carry.total - totalSpent : 0;
  const typedAmount = parseInt(amount.replace(/\D/g, ''), 10) || 0;

  const fmtMonth = (m: string) => {
    const [y, mo] = m.split('-');
    return `${t.months.short[mo] ?? mo} ${y}`;
  };

  const fmtDate = (iso: string) => {
    const [, m, d] = iso.split('T')[0].split('-');
    return `${parseInt(d)} ${t.months.shortLower[m] ?? m}`;
  };

  /** A late payment is dated in its own month; the person can change it. */
  function defaultDate(of: PaymentTarget | null): string {
    return of?.late ? lastDayOf(of.month) : getToday();
  }

  /** Bills often cost less than planned, but a payment over a debt is usually partial. */
  function settlesByDefault(of: PaymentTarget | null): boolean {
    return !!of && !of.leavesOlderUnpaid && (of.late || !carry);
  }

  function chooseTarget(next: PaymentTarget | null) {
    setTarget(next);
    setPaidLate(0);
    setResolvedBmId(next?.budgetMonthId ?? null);
    resetForm(next);
  }

  function lateMonth(item: CarriedItem): PaymentTarget {
    return {
      month: item.month, planned: item.planned, budgetMonthId: item.budgetMonthId,
      late: true, due: item.amount, leavesOlderUnpaid: !!carry && item.month !== carry.items[0].month,
    };
  }

  function resetForm(of: PaymentTarget | null = target) {
    setAmount('');
    setDate(defaultDate(of));
    setSettles(settlesByDefault(of));
    setNote('');
    setSplit(null);
    setError(null);
    // Reset mode to default for the budget
    setPaidWithCC(budgetPaymentMode !== 'cash');
  }

  function handleOpenChange(v: boolean) {
    setOpen(v);
    if (v) {
      chooseTarget(initialTarget());
    } else {
      onClose?.();
    }
  }

  // Core save logic — shared by form submit and quick-pay button
  async function saveExpense(
    expenseAmount: number, expenseDate: string, expenseNote: string, overrideCC?: boolean, debtSplit?: PaymentSplit,
  ): Promise<string> {
    if (!target) throw new Error(t.common.unexpectedError);
    const modeCC = overrideCC ?? paidWithCC;
    let bmId = resolvedBmId;
    if (!bmId) {
      bmId = await upsertBudgetMonth(
        { budget_id: budgetId, month: target.month, amount: target.planned, is_executed: false },
      );
      setResolvedBmId(bmId);
    }
    await recordExpense({
      household_id: householdId,
      budget_id: budgetId,
      budget_month_id: bmId,
      amount: expenseAmount,
      note: expenseNote || undefined,
      timestamp: new Date(expenseDate + 'T12:00:00').toISOString(),
      paid_with_credit_card: modeCC,
      debt_id: debtId ?? undefined,
      debt_split: debtSplit,
    });
    if (target.late) setPaidLate(paid => paid + expenseAmount);
    return bmId;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = parseInt(amount.replace(/\D/g, ''), 10);
    if (isNaN(parsed) || parsed <= 0) {
      setError(t.expenses.validationAmount);
      return;
    }
    const debtSplit = split ? parseSplit(split) : undefined;
    if (debtSplit) {
      const diff = parsed - (debtSplit.principal + debtSplit.interest + debtSplit.fees);
      if (diff !== 0) {
        setError(t.debts.splitMismatch(formatCOP(Math.abs(diff))));
        return;
      }
    }
    const shouldKeepOpen = keepOpenRef.current;
    keepOpenRef.current = false;
    setSaving(true);
    try {
      const bmId = await saveExpense(parsed, date, note.trim(), undefined, debtSplit);
      const coversAll = !target?.leavesOlderUnpaid && parsed >= remaining;
      if (carriesOver && (settles || coversAll)) await updateBudgetMonthExecution(bmId, true);
      resetForm();
      if (!shouldKeepOpen) {
        handleOpenChange(false);
      } else {
        setTimeout(() => amountInputRef.current?.focus(), 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.unexpectedError);
    } finally {
      setSaving(false);
    }
  }

  const [quickPaying, setQuickPaying] = useState(false);

  async function handleQuickPay(payAmount: number, settlesMonth: boolean) {
    if (payAmount <= 0) return;
    setQuickPaying(true);
    try {
      const bmId = await saveExpense(payAmount, target?.late ? date : getToday(), '');
      if (settlesMonth) await updateBudgetMonthExecution(bmId, true);
      handleOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.unexpectedError);
    } finally {
      setQuickPaying(false);
    }
  }

  async function handleDelete(expenseId: string, expenseAmount: number) {
    await softDeleteExpense(expenseId);
    if (target?.late) setPaidLate(paid => paid - expenseAmount);
    // Otherwise the month would stay marked as paid and its debt would be lost
    if (carriesOver && resolvedBmId && remaining + expenseAmount > 0) {
      await updateBudgetMonthExecution(resolvedBmId, false);
    }
  }

  const quickPayLabel = isDual
    ? `${t.expenses.quickPayFull} (${paidWithCC ? 'TC' : t.expenses.cash})`
    : t.expenses.quickPayFull;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className="sm:max-w-2xl p-0 gap-0">

        {/* ── Header ── */}
        <DialogHeader className="min-w-0 pl-5 pr-14 pt-5 pb-3 border-b border-[var(--border-subtle)] shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Receipt size={16} className="text-[var(--text-brand)] shrink-0" />
            <span className="truncate">{budgetName}</span>
            <span className="text-xs font-normal text-[var(--text-muted)] shrink-0">· {fmtMonth(target?.month ?? month)}</span>
            {budgetPaymentMode === 'both' && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 font-medium shrink-0">
                dual
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        {!target && carry && (
          <div className="px-5 pt-4 pb-5">
            <p className="text-sm font-semibold text-[var(--text-primary)]">{t.carry.askTitle}</p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{t.carry.askHint}</p>
            <div className="mt-3 flex max-h-[60vh] flex-col gap-2 overflow-y-auto pb-1">
              <PaymentChoice
                label={month === getCurrentMonth() ? t.carry.payNow : t.carry.paidIn(monthName(month))}
                hint={t.carry.payNowHint(monthName(month))}
                amount={formatCOP(ownMonth.due)}
                onClick={() => chooseTarget(ownMonth)}
              />
              {carry.items.map(item => (
                <PaymentChoice
                  key={item.month}
                  label={t.carry.paidIn(monthName(item.month))}
                  hint={t.carry.paidInHint(monthName(item.month))}
                  amount={formatCOP(item.amount)}
                  onClick={() => chooseTarget(lateMonth(item))}
                />
              ))}
            </div>
          </div>
        )}

        {target && (<>
        {carry && !finished && (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-2 text-xs text-[var(--text-secondary)]">
            <span>{t.carry.savedIn(monthName(target.month))}</span>
            <button
              type="button"
              className="min-h-8 shrink-0 font-semibold text-[var(--text-brand)] underline-offset-2 hover:underline"
              onClick={() => chooseTarget(null)}
            >
              {t.carry.changeMonth}
            </button>
          </div>
        )}

        {/* ── Summary bar ── */}
        <div className="px-5 py-3 bg-[var(--group-totals-bg)] border-b border-[var(--border-subtle)] shrink-0">
          <div className="grid grid-cols-3 gap-3 text-center text-xs mb-2">
            <div>
              <p className="text-[var(--text-muted)] mb-0.5">{t.expenses.budgetLabel}</p>
              <p className="font-semibold text-[var(--text-secondary)]">{formatCOP(due)}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)] mb-0.5">{t.expenses.spentLabel}</p>
              <p className={cn('font-semibold', overBudget ? 'text-red-500 dark:text-red-400' : 'text-violet-600 dark:text-violet-400')}>
                {formatCOP(totalSpent)}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)] mb-0.5">{t.expenses.remainingLabel}</p>
              <p className={cn('font-semibold', remaining >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400')}>
                {formatCOP(remaining)}
              </p>
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--border-medium)] overflow-hidden">
            <div
              className={cn('h-full rounded-full transition-all', overBudget ? 'bg-red-400' : 'bg-violet-400')}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* ── Two-column body ── */}
        <div className="flex flex-col sm:flex-row min-h-0">

          {/* Left: expense list — scrollable */}
          <div className="flex-1 flex flex-col min-h-0 min-w-0 border-b sm:border-b-0 sm:border-r border-[var(--border-subtle)]">
            <p className="px-5 pt-4 pb-2 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide shrink-0">
              {t.expenses.recordedExpenses}
            </p>

            <div className="overflow-y-auto overflow-x-hidden px-5 pb-4" style={{ maxHeight: '280px' }}>
              {expenses.length === 0 ? (
                <div className="text-center py-8 text-[var(--text-muted)]">
                  <p className="text-2xl mb-1">🧾</p>
                  <p className="text-xs">{t.expenses.noExpensesThisMonth}</p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] overflow-hidden">
                  {expenses.map(exp => (
                    <div
                      key={exp.id}
                      className="flex items-center gap-2 px-3 py-2.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] group transition-colors min-w-0"
                    >
                      <span className="shrink-0 text-[11px] text-[var(--text-muted)] w-11 text-center bg-[var(--bg-surface-2)] rounded px-1 py-0.5">
                        {fmtDate(exp.timestamp)}
                      </span>
                      <span className="font-semibold text-sm text-[var(--text-primary)] tabular-nums shrink-0">
                        {formatCOP(exp.amount)}
                      </span>
                      {/* Payment mode chip — always show so history is clear */}
                      <span
                        className={cn(
                          'shrink-0 text-[10px] px-1.5 py-0.5 rounded font-medium',
                          exp.paid_with_credit_card
                            ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300'
                            : 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
                        )}
                        title={exp.paid_with_credit_card ? 'Tarjeta' : 'Efectivo'}
                      >
                        {exp.paid_with_credit_card ? <CreditCard size={10} /> : <Banknote size={10} />}
                      </span>
                      <span className="text-xs text-[var(--text-muted)] flex-1 truncate min-w-0">
                        {exp.note ?? ''}
                      </span>
                      <button
                        onClick={() => handleDelete(exp.id, exp.amount)}
                        className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title={t.expenses.deleteExpense}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: form — fixed, never scrolls */}
          <div className="w-full sm:w-72 shrink-0 flex flex-col">
            <form
              onSubmit={handleSubmit}
              onKeyDown={e => {
                if (e.key === 'Enter' && e.ctrlKey) {
                  e.preventDefault();
                  keepOpenRef.current = true;
                  e.currentTarget.requestSubmit();
                }
              }}
              className="flex flex-col gap-3 px-5 pt-4 pb-5 h-full"
            >

              {/* Quick-pay button */}
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => handleQuickPay(remaining, !target.leavesOlderUnpaid)}
                  disabled={quickPaying}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl border-2 transition-all text-left cursor-pointer',
                    'border-violet-300 bg-violet-50 hover:bg-violet-100 hover:border-violet-400',
                    'dark:border-violet-700 dark:bg-violet-950/40 dark:hover:bg-violet-900/50 dark:hover:border-violet-600',
                    quickPaying && 'opacity-60 cursor-not-allowed',
                  )}
                >
                  <div>
                    <p className="text-sm font-semibold text-violet-800 dark:text-violet-300 leading-tight">
                      {quickPaying ? t.common.registering : quickPayLabel}
                    </p>
                    <p className="text-xs text-violet-500 dark:text-violet-400 mt-0.5">
                      {formatCOP(remaining)} · {target.late ? fmtDate(date) : t.expenses.today}
                    </p>
                  </div>
                  <Zap size={16} className="text-violet-400 shrink-0" />
                </button>
              )}
              {overdueLeft > 0 && overdueLeft < remaining && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full justify-between gap-2 px-4 py-2.5"
                  disabled={quickPaying}
                  onClick={() => handleQuickPay(overdueLeft, false)}
                >
                  <span>{t.carry.onlyOverdue}</span>
                  <span className="tabular-nums">{formatCOP(overdueLeft)}</span>
                </Button>
              )}

              <div className="h-px bg-[var(--border-subtle)]" />

              {/* Dual-mode segmented control */}
              {isDual && (
                <div className="space-y-1.5">
                  <Label className="text-xs">{t.expenses.paymentModeLabel}</Label>
                  <div className="flex rounded-lg border border-[var(--border-medium)] overflow-hidden bg-[var(--bg-surface-2)] p-0.5 gap-0.5">
                    <button
                      type="button"
                      onClick={() => setPaidWithCC(false)}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-all',
                        !paidWithCC
                          ? 'bg-green-500 text-white shadow-sm'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      <Banknote size={13} />
                      {t.expenses.cash}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaidWithCC(true)}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-all',
                        paidWithCC
                          ? 'bg-violet-500 text-white shadow-sm'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      <CreditCard size={13} />
                      TC
                    </button>
                  </div>
                </div>
              )}

              {/* Amount + date */}
              <div className="space-y-1.5">
                <Label htmlFor="exp-amount">{t.expenses.amountLabel}</Label>
                <Input
                  ref={amountInputRef}
                  id="exp-amount"
                  inputMode="numeric"
                  placeholder="0"
                  value={amount}
                  onChange={e => handleAmountChange(e.target.value)}
                  autoFocus
                />
              </div>

              {split && (
                <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] p-2.5">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">{t.debts.splitTitle}</p>
                  {SPLIT_PARTS.map(part => (
                    <div key={part} className="flex items-center gap-2">
                      <Label htmlFor={`split-${part}`} className="flex-1 text-[11px] font-normal text-[var(--text-muted)]">
                        {splitLabels[part]}
                      </Label>
                      <Input
                        id={`split-${part}`}
                        inputMode="numeric"
                        className="h-7 w-28 text-right text-xs tabular-nums"
                        value={split[part]}
                        onChange={e => setSplit(s => s && { ...s, [part]: e.target.value })}
                      />
                    </div>
                  ))}
                  <p className="text-[10px] leading-snug text-[var(--text-muted)]">{t.debts.splitHint}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="exp-date">{t.expenses.dateLabel}</Label>
                <Input
                  id="exp-date"
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-note">{t.expenses.noteLabel}</Label>
                <Input
                  id="exp-note"
                  placeholder={t.expenses.notePlaceholder}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </div>

              {carriesOver && (
                <div className="space-y-0.5">
                  <label className="flex min-h-8 cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-[var(--color-primary)]"
                      checked={settles}
                      onChange={e => setSettles(e.target.checked)}
                    />
                    {t.carry.settles}
                  </label>
                  {typedAmount > 0 && typedAmount < remaining && (
                    <p className="text-xs leading-snug text-[var(--text-secondary)]">
                      {settles
                        ? t.carry.settlesShort(formatCOP(remaining - typedAmount))
                        : t.carry.staysPending(formatCOP(remaining - typedAmount))}
                    </p>
                  )}
                </div>
              )}

              {error && (
                <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-md px-3 py-2">{error}</p>
              )}

              {/* Push buttons to bottom */}
              <div className="flex gap-2 mt-auto pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => handleOpenChange(false)}
                >
                  <X size={13} className="mr-1" />
                  {t.expenses.closeButton}
                </Button>
                <Button type="submit" size="sm" className="flex-1 gap-1 flex-col h-auto py-1.5" disabled={saving}>
                  <span className="flex items-center gap-1">
                    <Plus size={13} />
                    {saving ? '...' : t.expenses.submitButton}
                  </span>
                  <span className="text-[9px] font-normal opacity-60 leading-none">
                    {t.expenses.ctrlEnterHint}
                  </span>
                </Button>
              </div>
            </form>
          </div>
        </div>
        </>)}

      </DialogContent>
    </Dialog>
  );
}

/** One answer to "which payment is this?": what it means, where it is saved and how much. */
function PaymentChoice({ label, hint, amount, onClick }: { label: string; hint: string; amount: string; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" className="h-auto w-full justify-between gap-3 whitespace-normal px-4 py-3 text-left" onClick={onClick}>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs font-normal text-[var(--text-secondary)]">{hint}</span>
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{amount}</span>
    </Button>
  );
}
