-- Migration: unpaid partidas carry over to the next month
--
-- carry_from_month ('YYYY-MM'): first month whose unpaid amount is added to the
-- next one. NULL = the partida starts from zero every month (same as before).
-- The carried amount itself is computed by the client and never stored.
--
-- Apply BEFORE deploying the client: an upload with an unknown column is
-- rejected and blocks the PowerSync queue. Additive only: older clients keep
-- working. No CHECK on the format, for the same reason.

ALTER TABLE budgets ADD COLUMN IF NOT EXISTS carry_from_month TEXT;
