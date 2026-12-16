import { useState } from 'react';
import { useI18n } from '@/shared/i18n/useI18n';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog';
import { getCategoryEmoji, getCategoryName } from '@/domain/budget/categories';
import { suggestsCarryOver } from '@/domain/budget/carryOver';
import { useBudgetMutations } from '@/application/useBudgetMutations';
import type { BudgetRow } from './types';

interface CarryOverSetupProps {
  /** Active budgets, each one once. */
  budgets: BudgetRow[];
  householdId: string;
  userId: string;
}

/** Chooses, in one go, which partidas add their unpaid amount to the next month. */
export function CarryOverSetup({ budgets, householdId, userId }: CarryOverSetupProps) {
  const { t } = useI18n();
  const { setCarryOver } = useBudgetMutations(householdId, userId);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const carrying = budgets.filter(b => b.carry_from_month);
  const isSuggested = (b: BudgetRow) => suggestsCarryOver(b.category_id, b.debt_id);

  function handleOpenChange(v: boolean) {
    setOpen(v);
    setError(null);
    // Suggestions come checked only before the first choice; afterwards an unchecked one was a decision
    if (v) setChosen(new Set((carrying.length > 0 ? carrying : budgets.filter(isSuggested)).map(b => b.id)));
  }

  function toggle(id: string) {
    setChosen(current => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function handleSave() {
    setBusy(true);
    setError(null);
    try {
      await setCarryOver(budgets, chosen);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.unexpectedError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-5 flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-sm font-bold text-[var(--text-primary)]">{t.carry.setupTitle}</h2>
        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
          {carrying.length > 0 ? t.carry.setupCount(carrying.length) : t.carry.setupNone}
        </p>
      </div>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          <Button variant="outline" className="shrink-0">{t.carry.setupAction}</Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.carry.setupTitle}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[var(--text-secondary)]">{t.carry.setupHint}</p>
          <ul className="max-h-[50dvh] divide-y divide-[var(--border-subtle)] overflow-y-auto">
            {budgets.map(b => (
              <li key={b.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-1 py-2 hover:bg-[var(--bg-hover)]">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-[var(--color-primary)]"
                    checked={chosen.has(b.id)}
                    onChange={() => toggle(b.id)}
                  />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium text-[var(--text-primary)]">
                      <span aria-hidden="true">{getCategoryEmoji(b.category_id)}</span> {b.name}
                    </span>
                    <span className="block text-xs text-[var(--text-muted)]">
                      {getCategoryName(b.category_id)}{isSuggested(b) && ` · ${t.carry.suggested}`}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{error}</p>}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button type="button" className="flex-1" disabled={busy} onClick={handleSave}>
              {busy ? t.common.saving : t.common.save}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
