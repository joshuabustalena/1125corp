/*
  Fixes the 400 (Bad Request) on POST /rest/v1/notifications?on_conflict=loan_id,type
  seen in the browser console (Nov 30, 2026).

  checkDueDateAlerts() (lib/due-date-alerts.ts) upserts with
  ON CONFLICT (loan_id, type). fix_duplicate_notifications.sql made that
  unique index PARTIAL (WHERE loan_id IS NOT NULL AND type IN (...)).
  Postgres only uses a partial index for ON CONFLICT when the statement
  repeats its WHERE clause, and PostgREST can't send one, so every upsert
  failed with 42P10 "no unique or exclusion constraint matching the ON
  CONFLICT specification". Result: no new Overdue / Due Soon alerts were
  saved, and the app pushed the same alert again on every page load.

  Fix: a plain (non-partial) unique index on (loan_id, type). It covers the
  same rows in practice: only due-date alerts set loan_id (lib/notify.ts
  never does), and rows with loan_id NULL never conflict, since NULLs are
  distinct in a unique index.

  Run once in Supabase > SQL Editor. Safe to re-run.
*/

BEGIN;
LOCK TABLE notifications IN SHARE ROW EXCLUSIVE MODE;

-- Any duplicates that slipped in, keep the oldest per (loan_id, type).
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY loan_id, type ORDER BY created_at ASC, id ASC
  ) AS rn
  FROM notifications
  WHERE loan_id IS NOT NULL
)
DELETE FROM notifications
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

DROP INDEX IF EXISTS idx_notifications_loan_type_unique;
CREATE UNIQUE INDEX idx_notifications_loan_type_unique
  ON notifications(loan_id, type);

COMMIT;

-- Check: should return one row, with no WHERE clause in indexdef.
SELECT indexname, indexdef FROM pg_indexes WHERE indexname = 'idx_notifications_loan_type_unique';
