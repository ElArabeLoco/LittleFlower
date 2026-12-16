# CLAUDE.md — LittleFlower / Florecita

Architecture and conventions reference for AI-assisted development.

---

## Project overview

Florecita is an offline-first household budget tracker for couples. Frontend-only deployment (Vercel), with PowerSync for local SQLite + sync and Supabase as the Postgres backend and auth provider.

**Live domain:** `https://florecita.club`
**Total infra cost:** $0/month (all free tiers)

---

## Stack

| Concern | Technology |
|---|---|
| UI | React 19 + TypeScript + Vite |
| Routing | TanStack Router (file-based, `src/routeTree.gen.ts` auto-generated) |
| Tables | TanStack Table |
| Local storage | PowerSync — SQLite WASM via `@journeyapps/wa-sqlite` |
| Sync + auth backend | Supabase (Postgres + `@supabase/supabase-js`) |
| UI components | shadcn/ui + Tailwind CSS (pastel pink/violet theme) |
| Error tracking | Sentry |
| PWA | vite-plugin-pwa + Workbox |

---

## Architecture

Strict DDD layering — inner layers have zero dependencies on outer layers.

```
domain/          ← pure types + business logic, no imports from other layers
application/     ← composable hooks: query hooks + domain calculations
infrastructure/  ← PowerSync repos, raw SQL query hooks, Supabase connector
features/        ← UI (pages + components). Imports from application/ only.
shared/          ← design system, utilities, i18n context
```

### Hard rules

- **No `useQuery` in `features/`** — all reactive SQL reads go through `application/` hooks.
- **No business calculations in `features/`** — income conversion, balance calc, etc. live in `application/`.
- **All mutations go through `mutationWrappers.ts`** — never call `db.execute()` directly from features. Wrappers auto-populate `last_edited_by` + `last_edited_at` and return the new record ID.

---

## PowerSync integration

### Key files

| File | Purpose |
|---|---|
| `src/infrastructure/powersync/schema.ts` | PowerSync SQLite schema (source of truth for local tables) |
| `src/infrastructure/powersync/client.ts` | Exports `db` singleton |
| `src/infrastructure/powersync/SupabaseConnector.ts` | Connector + exports `supabase` client |
| `src/infrastructure/powersync/mutationWrappers.ts` | All write operations |
| `src/infrastructure/powersync/repositories/` | Domain repositories |
| `src/infrastructure/powersync/queries/` | All raw SQL strings (PowerSync `useQuery` hooks) |

### Reactive query layer

All raw SQL strings live in `src/infrastructure/powersync/queries/` — never inline SQL in features or application hooks.

```
queries/
  useBudgetQueries.ts
  useExpenseQueries.ts
  useIncomeQueries.ts
  useExchangeRateQueries.ts
  useDebtQueries.ts
  useHouseholdQueries.ts
  useMemberQueries.ts
  useAssetQueries.ts
  useDashboardLayoutQueries.ts
  types.ts      ← canonical SQLite row types (snake_case)
  index.ts      ← barrel export
```

Application hooks in `src/application/` compose these query hooks with domain calculations:

```
useAppShellData.ts      ← budget table + income metrics for AppShell
useDashboardData.ts     ← 6-month aggregate data for all dashboard charts
useIncomeSummary.ts     ← income total with TRM conversion
useExchangeRates.ts     ← the TRM each month uses, its own or its year's
useCarryOver.ts         ← unpaid amount every partida brings into each month, up to the current one
useDebtSummary.ts       ← debt balances (management + dashboard variants)
useMonthViewData.ts     ← all data for MonthViewPage
useYearViewData.ts      ← all data for YearView (spreadsheet)
useHouseholdMembers.ts  ← active members + how many incomes/debts/assets each holds
useHolders.ts           ← holders of every income, debt or asset, by subject id
useMemberHoldings.ts    ← what one member holds, with co-holders (delete dialog)
useMemberSuggestions.ts ← account names offered as member suggestions
useMemberMutations.ts   ← create / rename / recolor / delete a member
useAssets.ts            ← active assets with holders, COP value (latest TRM) and value history
useAssetMutations.ts    ← create / edit / delete an asset with its holders; add / delete a value
useNetWorth.ts          ← assets vs debt balances: household, per member, no holder
useDashboardLayout.ts   ← the user's dashboard layout (widget order + widths); default when nothing is saved
useBudgetManagementData.ts ← Partidas page: active budgets by group, finished ones, expense span per budget
useBudgetExpenseHistory.ts ← one partida's expenses in pages of whole months, opening on the current month's page
```

### Lifecycle

- `db.connect(new SupabaseConnector())` — called after Supabase login
- `db.disconnect()` — called on logout
- WASM requires COOP/COEP headers (`vite.config.ts` + `vercel.json`)
- `optimizeDeps.exclude: ['@powersync/web']` in `vite.config.ts` — prevents Vite pre-bundling WASM

### Checklist for adding a new table

1. Migration SQL in Supabase (table + RLS policy with `household_id`)
2. Table entry in `schema.ts`
3. `ALTER PUBLICATION powersync ADD TABLE <table>` — the publication lists its tables explicitly
4. **Sync Rules in PowerSync Cloud dashboard** → `SELECT * FROM <table> WHERE household_id = bucket.household_id` — without this, data never reaches the client
5. Repository in `src/infrastructure/powersync/repositories/`
6. Mutations in `mutationWrappers.ts`

### Gotcha: `rowsAffected` unreliable on PowerSync views

PowerSync exposes local tables as **views** (underlying storage is `ps_data__*` tables). `result.rowsAffected` from `UPDATE` / `DELETE` on a view is **NOT reliable** — it can return 0 even when the statement succeeded.

**Do NOT use this pattern for upserts:**
```typescript
// BROKEN: rowsAffected is unreliable on views
await db.execute('UPDATE ... WHERE id = ?', [id]);
if ((result.rowsAffected ?? 0) > 0) return id;
// falls through to INSERT with same id → UNIQUE constraint violation!
```

**Use explicit `SELECT EXISTS` instead:**
```typescript
// CORRECT: verify existence explicitly
const exists = !!(await db.get('SELECT id FROM table WHERE id = ?', [id]));
if (exists) {
  await db.execute('UPDATE ... WHERE id = ?', [id]);
  return id;
}
// safe INSERT here
```

Affected functions: `upsertBudgetMonth`, `upsertIncomeMonth`, `upsertExchangeRate`.

---

## Domain model

```
Budget (1) ──── (N) BudgetMonth
Income (1) ──── (N) IncomeMonth
BudgetMonth (1) ── (N) Expense
ExchangeRate   ← per month, USD→COP TRM
Household      ← 6-digit join code for onboarding
HouseholdMember (1) ──── (N) Holder ──── (1) Income | Debt | Asset
Asset (1) ──── (N) AssetValuation   ← values written by hand over time; no depreciation
```

### Members and holders

- A **HouseholdMember** is a person of the household economy. It is not an app account: no login needed, and a login creates no member. Soft delete only (`deleted_at`).
- A **Holder** says an income, a debt or an asset is in a member's name. Zero or more per record; none = the whole household. Rows are immutable (INSERT / hard DELETE) with the deterministic id `<type>:<subjectId>:<memberId>`.
- A Postgres rejection blocks the PowerSync upload queue forever, so these tables have no UNIQUE on names and no FK from holders to incomes/debts/assets; `setHolders` checks existence before every INSERT.
- Reads join `household_members` with `deleted_at IS NULL`: holder rows of deleted members are kept but never shown.
- `incomes.person` is legacy (the account that created the income) and is not a holder.

### Assets and net worth

- An **Asset** has a kind (`savings | investment | real_estate | vehicle | other`), an integer value in COP or USD and 0..N holders. Soft delete only.
- Its value changes by hand: each change is an **AssetValuation** (`asset_valuations`: value, currency, `valued_on` date, optional note). No automatic depreciation. `assets.value` / `assets.currency` cache the latest active valuation by `valued_on`, then `created_at`; every valuation write recomputes them in the same transaction, so net worth reads `assets` only.
- The first valuation has the id `initial:<assetId>` (migration backfill, `insertAsset`, and the seed `addAssetValuation` writes for an asset that has none). The last valuation of an asset cannot be deleted. The edit form does not change the value: "Actualizar valor" does, so every change lands in the history.
- Assets with 2+ valuations show their change (first vs. latest, `domain/asset/assetValuation.ts`) on their card, in the "Cambios de valor" report on /assets and in a history dialog with a chart.
- **Net worth** (`domain/netWorth/netWorth.ts`) = assets at current value − outstanding debt balances, both in COP (USD with the latest TRM; without a TRM the record is left out and flagged).
- Debt balances come from `balanceByDebt` in `useDebtManagementSummary`, so "Deudas" on /net-worth equals "Total adeudado" on /debts.
- Per member, a record with N holders counts value / N for each (integer split, remainder to the first holders). Records without active holders form the "Sin titular" group, so members + that group always add up to the household.

### Settled debts

- A debt is settled when its balance reaches zero (`isDebtSettled` in `useDebtSummary.ts`). Nothing is stored: an increase or a deleted payment opens it again.
- Settled debts sit in a collapsed "Saldadas" section on /debts. A USD debt uses the rate of its own payments, so a later TRM change does not reopen it; without any rate it stays active.

### Dashboard layout

- Each user arranges their own dashboard: one row per user in `dashboard_layouts` (id = user id, JSON `{"v":1,"items":[{"id","width"}]}`). No row = `DEFAULT_LAYOUT`, which reproduces the original rows.
- The catalog is fixed (`WIDGET_IDS` in `domain/dashboard/dashboardLayout.ts`); each widget appears at most once. Widths: third / half / full on a 6-track grid; thirds become halves under 1024 px and everything is full width under 640 px.
- `features/dashboard/layout/widgetRegistry.tsx` maps each id to its component. Widgets keep rendering their own `ChartCard`; inside the grid, `ChartCard` reads `WidgetSlotContext` to add the edit controls and motion classes.
- Motion (drag, FLIP reflow, spring settle) lives in `features/dashboard/layout/gridMotion.ts` and respects `prefers-reduced-motion`.

### Budget lifecycle

- "Months with expenses" of a partida = months whose non-deleted expenses net to a non-zero sum (a reversed expense does not count); its expense span is the first and last of them. Rules live in `domain/budget/budgetLifecycle.ts`.
- A partida with an expense span cannot be deleted: it gets "Finalizar" (sets `end_month`) instead. Without expenses it is still soft-deleted.
- Any start/end edit must keep the span inside the range. The form checks it, and `PowerSyncBudgetRepository` checks it again (`BudgetExpenseRangeError`) as a backstop for offline races between devices.
- Finished = `end_month < current month` (ending this month is still active). Finished partidas sit in a collapsed "Finalizadas" section on /settings/budgets and are reopened only through Editar.
- The year view lists only budgets active in some month of the viewed year.

### Carry-over of unpaid partidas

- `budgets.carry_from_month` (null = the partida starts from zero every month) is the first month whose unpaid amount is added to the next one. Turning it on starts at the current month.
- The carried amount is **computed on read, never stored** (`domain/budget/carryOver.ts`, loaded by `useCarryOver`): pending = 0 when the month is marked as paid, else `max(0, planned + carried − spent)`; it only reaches months up to the current one (device's local month). Payments settle the oldest month first.
- Never write `amount + carried` into `budget_months.amount`.
- It counts in Presupuestado and Balance ideal on every screen (card envelope for dual budgets). The year view keeps it in its own "Sin pagar antes" row, left out of the year total.
- `ExpenseFormDialog` asks which payment it is when something is overdue: a forgotten one is saved in its own month, one made now in the current month.
- A finished partida that still owes stays visible with its own amount at zero; its payment is saved in its last active month.

### Expense rules

Expenses are an **append-only ledger** — no edits, no deletes in the traditional sense:

- **Deletion** = new negative record (`amount < 0`, `linked_expense_id` = original)
- **Correction** = reversal + new corrected record (atomic)
- Net balance = `SUM(amount)` including all reversals

### Monetary conventions

- All amounts: **integer COP pesos** (no decimals, no float)
- Expenses always in COP
- Income, debts and assets can be in USD; budgets and expenses never
- ExchangeRate has `source: 'manual' | 'fallback'`
- A TRM covers its whole calendar year (`resolveYearRate` in `domain/exchangeRate/yearRate.ts`): own month → closest earlier month of that year → closest later one → null (USD income excluded + warning). Resolved on read, never copied to other months. Screens read it only through `useMonthRate` / `useMonthlyRates`
- Debts, assets and net worth use the latest recorded TRM instead

### Column naming

- PowerSync/SQLite schema and Postgres: **snake_case**
- TypeScript domain types: **camelCase**
- Repositories contain private mapper functions between the two

---

## Navigation and UI vocabulary

One name per thing in the Spanish UI (English in parentheses):

- **Presupuesto** (budget): the month's plan as a whole.
- **Partida** (budget item): each line of the plan, a `Budget` row. Never "rubro", "ítem" or "categoría de gasto".
- **Gasto** (expense): what gets recorded against a partida.

Bottom nav (`shared/ui/navTabs.ts` decides which paths highlight each tab, tested):

| Tab | Opens | Also owns |
|---|---|---|
| Inicio | `/home` | |
| Gráficas | `/dashboard` | |
| Gastos | `/month` or `/anual`, the one used last on the device (`lf:spendingView`) | `/anual` (Mes · Año switch in the header, `SpendingViewSwitch`), `/transactions` ("Lista de gastos"), `/budget` (redirects to `/month`) |
| Finanzas | `/finances` | "Cómo vamos": `/net-worth`; "Plan del hogar": `/income`, `/settings/budgets` ("Partidas"), `/debts`, `/assets` |
| Perfil | `/settings` | `/members` (linked from the Hogar card) |

---

## Auth

- Supabase Auth (email + password)
- `household_id` stored in JWT `user_metadata`
- RLS policies enforce `household_id` isolation at the Postgres level
- PowerSync sync rules also enforce `household_id` at the sync layer

---

## Environment variables

| Variable | Source |
|---|---|
| `VITE_SUPABASE_URL` | Supabase → Settings → API |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Settings → API |
| `VITE_POWERSYNC_URL` | PowerSync Cloud dashboard |
| `VITE_SENTRY_DSN` | Optional — Sentry project DSN |

---

## Testing

### Unit tests (Vitest)

```bash
pnpm test          # single run
pnpm test:watch    # watch mode
```

Config: `vitest.config.ts`. Tests live in `src/**/*.test.{ts,tsx}`.

`MonthlyMetricsService` unit tests are the most critical — 55 tests covering all financial calculation logic.

### E2E tests (Playwright)

```bash
pnpm test:e2e
```

See [e2e/README.md](e2e/README.md) for full setup and configuration.

---

## Conflict resolution

- LWW (Last Write Wins) per row, keyed on `updated_at` — acceptable for 2 cooperative adults with rare concurrent edits
- Expenses append-only prevents the most dangerous class of conflicts (financial records)
- Phase 2 plan: per-column merge in Postgres using `GREATEST(updated_at)` strategy

---

## MVP scope

8 entities: Budget, BudgetMonth, Expense, Income, IncomeMonth, ExchangeRate, Household, User.

Out of scope for MVP (Phase 2):
- Credit card statements
- BudgetMonthExecutionEvent / IncomeChangeLog
- ConflictDetector / SyncReviewScreen
- i18n system (Spanish hardcoded for now)
