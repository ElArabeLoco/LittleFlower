/**
 * importService — client-side data import for LittleFlower.
 *
 * Reads a .lf file (Florecita JSON backup), validates the format, and inserts
 * all records into the local PowerSync SQLite DB via db.execute().
 *
 * Strategy:
 *   - Always replace household_id with the current session's householdId so
 *     the import works both as a restore (same household) and a migration
 *     (new household).
 *   - Skips households and users tables — managed by Supabase Auth.
 *   - Holders whose member or income / debt / asset cannot be found are skipped.
 *   - For each row: checks if ID already exists, skips if so (idempotent).
 *   - PowerSync queues the new records and syncs them to Supabase when online.
 */

import { db } from '@/infrastructure/powersync/client';
import type { FlorecitaExport, ImportResult } from './types';

// ---------------------------------------------------------------------------
// Table column whitelists — prevents inserting unknown columns
// ---------------------------------------------------------------------------

const TABLE_COLUMNS: Record<string, string[]> = {
  budgets: [
    'id', 'household_id', 'name', 'description', 'category_id',
    'start_month', 'end_month', 'default_amount', 'payment_mode',
    'credit_card_id', 'created_by', 'created_at', 'deleted_at',
    'last_edited_by', 'last_edited_at', 'debt_id', 'carry_from_month',
  ],
  budget_months: [
    'id', 'household_id', 'budget_id', 'month', 'amount', 'is_executed',
    'notes', 'created_at', 'updated_at', 'last_edited_by', 'last_edited_at',
  ],
  expenses: [
    'id', 'household_id', 'budget_id', 'budget_month_id', 'amount', 'note',
    'recorded_by', 'timestamp', 'created_at', 'linked_expense_id', 'deleted_at',
  ],
  incomes: [
    'id', 'household_id', 'name', 'person', 'is_fixed', 'category',
    'default_amount', 'currency', 'start_month', 'end_month',
    'created_by', 'created_at', 'deleted_at',
  ],
  income_months: [
    'id', 'household_id', 'income_id', 'month', 'real_amount', 'currency',
    'note', 'base_salary', 'deductions', 'extra_days',
    'updated_at', 'last_edited_by', 'last_edited_at',
  ],
  exchange_rates: [
    'id', 'household_id', 'from_currency', 'to_currency', 'month', 'rate',
    'source', 'updated_at', 'last_edited_by', 'last_edited_at',
  ],
  debts: [
    'id', 'household_id', 'name', 'description', 'initial_amount', 'currency',
    'disbursed_at', 'kind', 'lender', 'interest_rate', 'amortization',
    'term_months', 'installment_amount', 'monthly_fees',
    'created_by', 'created_at', 'deleted_at',
    'updated_at', 'last_edited_by', 'last_edited_at',
  ],
  debt_transactions: [
    'id', 'household_id', 'debt_id', 'amount', 'interest_amount', 'fees_amount',
    'original_amount', 'original_currency', 'exchange_rate', 'type', 'note', 'date',
    'source', 'expense_id', 'created_by', 'created_at', 'deleted_at',
  ],
  household_members: [
    'id', 'household_id', 'name', 'tone', 'created_by', 'created_at',
    'updated_at', 'last_edited_by', 'last_edited_at', 'deleted_at',
  ],
  holders: [
    'id', 'household_id', 'member_id', 'subject_type', 'subject_id',
    'created_by', 'created_at',
  ],
  assets: [
    'id', 'household_id', 'name', 'kind', 'value', 'currency', 'created_by', 'created_at',
    'updated_at', 'last_edited_by', 'last_edited_at', 'deleted_at',
  ],
  asset_valuations: [
    'id', 'household_id', 'asset_id', 'value', 'currency', 'valued_on', 'note',
    'created_by', 'created_at', 'deleted_at',
  ],
};

// Defaults for NOT NULL columns missing from older backups (or from rows
// synced before the column existed) — NULL would be rejected by Supabase.
const COLUMN_DEFAULTS: Record<string, Record<string, unknown>> = {
  debts: { kind: 'personal', interest_rate: 0, amortization: 'none', monthly_fees: 0 },
  debt_transactions: { interest_amount: 0, fees_amount: 0 },
  household_members: { tone: 'petal' },
  assets: { kind: 'other', value: 0, currency: 'COP' },
  asset_valuations: { value: 0, currency: 'COP' },
};

// Import order respects FK dependencies
const IMPORT_ORDER = [
  'budgets',
  'incomes',
  'debts',
  'household_members',
  'assets',
  'budget_months',
  'income_months',
  'exchange_rates',
  'expenses',
  'debt_transactions',
  'asset_valuations',
  'holders', // last: points at members, incomes, debts and assets
] as const;

// ---------------------------------------------------------------------------
// Core import function
// ---------------------------------------------------------------------------

async function importTable(
  tableName: string,
  rows: Record<string, unknown>[],
  householdId: string,
): Promise<{ imported: number; skipped: number }> {
  const allowedCols = TABLE_COLUMNS[tableName];
  const defaults = COLUMN_DEFAULTS[tableName] ?? {};
  if (!allowedCols || rows.length === 0) return { imported: 0, skipped: 0 };

  // Fetch existing IDs in batches to avoid per-row round trips
  const incomingIds = rows.map(r => r.id as string).filter(Boolean);
  const existingIds = new Set<string>();

  const CHUNK = 100;
  for (let i = 0; i < incomingIds.length; i += CHUNK) {
    const chunk = incomingIds.slice(i, i + CHUNK);
    const placeholders = chunk.map(() => '?').join(',');
    const found = await db.getAll(
      `SELECT id FROM ${tableName} WHERE id IN (${placeholders})`,
      chunk,
    );
    found.forEach(r => existingIds.add((r as Record<string, unknown>).id as string));
  }

  let imported = 0;
  let skipped = 0;

  for (const row of rows) {
    const id = row.id as string;
    if (!id || existingIds.has(id)) { skipped++; continue; }

    // Build insert using whitelisted columns only
    const cols: string[] = [];
    const vals: unknown[] = [];
    for (const col of allowedCols) {
      cols.push(col);
      vals.push(col === 'household_id' ? householdId : (row[col] ?? defaults[col] ?? null));
    }

    const placeholders = cols.map(() => '?').join(', ');
    await db.execute(
      `INSERT INTO ${tableName} (${cols.join(', ')}) VALUES (${placeholders})`,
      vals,
    );
    imported++;
  }

  return { imported, skipped };
}

// ---------------------------------------------------------------------------
// Holders — never import one that points at nothing
// ---------------------------------------------------------------------------

/** Table of each holder subject type; anything else is not importable. */
const HOLDER_SUBJECT_TABLES: Record<string, 'incomes' | 'debts' | 'assets'> = {
  income: 'incomes',
  debt: 'debts',
  asset: 'assets',
};

function idsOf(rows: Record<string, unknown>[] | undefined): Set<string> {
  return new Set((rows ?? []).map(r => r.id).filter((id): id is string => typeof id === 'string'));
}

/** Which of `ids` exist in the local table. */
async function localIds(table: string, ids: Set<string>): Promise<Set<string>> {
  const found = new Set<string>();
  const all = [...ids];
  const CHUNK = 100;
  for (let i = 0; i < all.length; i += CHUNK) {
    const chunk = all.slice(i, i + CHUNK);
    const placeholders = chunk.map(() => '?').join(',');
    const rows = await db.getAll(`SELECT id FROM ${table} WHERE id IN (${placeholders})`, chunk);
    rows.forEach(r => found.add((r as Record<string, unknown>).id as string));
  }
  return found;
}

/**
 * Splits holders into the ones that can be imported and the orphans.
 *
 * A holder is an orphan when its subject type is unknown, or when its member
 * or its income / debt / asset is neither in the file nor already in this device.
 * Uploading one would break the sync queue for good, so they are skipped.
 */
async function splitOrphanHolders(
  holders: Record<string, unknown>[],
  data: Partial<FlorecitaExport>,
): Promise<{ valid: Record<string, unknown>[]; orphans: number }> {
  const fileMembers = idsOf(data.household_members);
  const fileSubjects = { incomes: idsOf(data.incomes), debts: idsOf(data.debts), assets: idsOf(data.assets) };

  // Ids the file does not carry: the local tables may still know them.
  const missingMembers = new Set<string>();
  const missingSubjects = { incomes: new Set<string>(), debts: new Set<string>(), assets: new Set<string>() };
  for (const holder of holders) {
    const table = HOLDER_SUBJECT_TABLES[String(holder.subject_type)];
    if (!table) continue;
    const memberId = String(holder.member_id);
    const subjectId = String(holder.subject_id);
    if (!fileMembers.has(memberId)) missingMembers.add(memberId);
    if (!fileSubjects[table].has(subjectId)) missingSubjects[table].add(subjectId);
  }

  const localMembers = await localIds('household_members', missingMembers);
  const localSubjects = {
    incomes: await localIds('incomes', missingSubjects.incomes),
    debts: await localIds('debts', missingSubjects.debts),
    assets: await localIds('assets', missingSubjects.assets),
  };

  const valid = holders.filter(holder => {
    const table = HOLDER_SUBJECT_TABLES[String(holder.subject_type)];
    if (!table) return false;
    const memberId = String(holder.member_id);
    const subjectId = String(holder.subject_id);
    return (
      (fileMembers.has(memberId) || localMembers.has(memberId)) &&
      (fileSubjects[table].has(subjectId) || localSubjects[table].has(subjectId))
    );
  });
  return { valid, orphans: holders.length - valid.length };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function importFromLF(
  file: File,
  householdId: string,
): Promise<ImportResult> {
  const text = await file.text();
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return { imported: 0, skipped: 0, errors: ['invalid_json'] };
  }

  const data = parsed as Partial<FlorecitaExport>;

  if (data._format !== 'florecita-backup' || data._v !== 1) {
    return { imported: 0, skipped: 0, errors: ['invalid_format'] };
  }

  let totalImported = 0;
  let totalSkipped = 0;
  const errors: string[] = [];

  const isDifferentHousehold = data._household_id !== householdId;

  for (const tableName of IMPORT_ORDER) {
    let rows = data[tableName] ?? [];
    try {
      if (tableName === 'holders') {
        const { valid, orphans } = await splitOrphanHolders(rows, data);
        rows = valid;
        totalSkipped += orphans;
      }
      const { imported, skipped } = await importTable(tableName, rows, householdId);
      totalImported += imported;
      totalSkipped += skipped;
    } catch (err) {
      errors.push(`${tableName}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return {
    imported: totalImported,
    skipped: totalSkipped,
    errors: isDifferentHousehold ? ['different_household', ...errors] : errors,
  };
}
