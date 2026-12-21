/*
  Manalo, Lucila: put the renewal back on its real date, Dec 17, 2026.

  Her renewal was released on Dec 17. That record was deleted as an error
  loan and the renewal of LN-2026-911552 was entered again with Release
  Date Dec 20, so the system dates the new loan from Dec 20. The due date
  and the daily schedule are counted from the release date, so they are all
  three days late (Kat, Dec 21 2026: "dapat dec 17 po").

  This moves every date of that loan to Dec 17, 2026:
    - loans.release_date, and due_date = Dec 17 + the loan's term
    - loans.approved_at and disbursed_at (same time of day, date Dec 17);
      the Agreement, Undertaking and Voucher print these dates
    - the cash voucher's voucher_date
    - the release journal entry's entry_date (and any Edit Loan adjustment
      entry for this loan dated after Dec 17)
  Amounts, balances, payments and the voucher number are not touched.

  Safety: it only runs if it finds EXACTLY ONE renewal of LN-2026-911552
  that is pending, approved or released. Otherwise it stops with a message
  and changes nothing. The last query shows the dates before and after.

  If the renewal is not released yet when this runs, only the release and
  due dates (and the approval date, if approved) can be moved. Approving and
  releasing stamp the day they are done, so RUN THIS AGAIN after the loan is
  released. Safe to re-run any time.

  Run in Supabase > SQL Editor.
*/

DO $$
DECLARE
  v_date constant date := DATE '2026-12-17';
  v_count integer;
  v_loan loans%ROWTYPE;
BEGIN
  SELECT count(*) INTO v_count
  FROM loans l JOIN loans old ON old.id = l.renewed_from_loan_id
  WHERE old.loan_number = 'LN-2026-911552'
    AND l.status IN ('pending', 'approved', 'active', 'overdue');

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly 1 open renewal of LN-2026-911552 but found %. Nothing was changed.', v_count;
  END IF;

  SELECT l.* INTO v_loan
  FROM loans l JOIN loans old ON old.id = l.renewed_from_loan_id
  WHERE old.loan_number = 'LN-2026-911552'
    AND l.status IN ('pending', 'approved', 'active', 'overdue')
  FOR UPDATE OF l;

  -- Keep the "before" values for the report at the end.
  DROP TABLE IF EXISTS _manalo_before;
  CREATE TEMP TABLE _manalo_before AS
  SELECT l.id, l.loan_number, l.release_date, l.due_date, l.approved_at, l.disbursed_at,
         (SELECT string_agg(voucher_number || ' / ' || voucher_date, ', ') FROM cash_vouchers WHERE loan_id = l.id) AS vouchers,
         (SELECT string_agg(entry_number || ' / ' || entry_date, ', ') FROM journal_entries
            WHERE source_id = l.id AND source IN ('disbursement', 'loan_adjustment')) AS entries
  FROM loans l JOIN loans old ON old.id = l.renewed_from_loan_id
  WHERE old.loan_number = 'LN-2026-911552'
    AND l.status IN ('pending', 'approved', 'active', 'overdue');

  -- A timestamp later than Dec 17 keeps its time of day (Manila) but moves to Dec 17.
  UPDATE loans SET
    release_date = v_date,
    due_date = v_date + COALESCE(term_days, 0),
    approved_at = CASE WHEN (approved_at AT TIME ZONE 'Asia/Manila')::date > v_date
                       THEN (v_date + (approved_at AT TIME ZONE 'Asia/Manila')::time) AT TIME ZONE 'Asia/Manila' ELSE approved_at END,
    disbursed_at = CASE WHEN (disbursed_at AT TIME ZONE 'Asia/Manila')::date > v_date
                        THEN (v_date + (disbursed_at AT TIME ZONE 'Asia/Manila')::time) AT TIME ZONE 'Asia/Manila' ELSE disbursed_at END,
    updated_at = now()
  WHERE id = v_loan.id;

  UPDATE cash_vouchers SET voucher_date = v_date
  WHERE loan_id = v_loan.id AND voucher_date > v_date;

  UPDATE journal_entries SET entry_date = v_date
  WHERE source_id = v_loan.id AND source IN ('disbursement', 'loan_adjustment') AND entry_date > v_date;
END $$;

-- Before and after, in one row.
SELECT
  a.loan_number, a.status,
  CASE WHEN a.disbursed_at IS NULL THEN 'NOT RELEASED YET: run this again after release' ELSE 'released: done' END AS note,
  b.release_date AS release_before, a.release_date AS release_after,
  b.due_date AS due_before, a.due_date AS due_after,
  (b.approved_at AT TIME ZONE 'Asia/Manila')::timestamp(0) AS approved_before,
  (a.approved_at AT TIME ZONE 'Asia/Manila')::timestamp(0) AS approved_after,
  (b.disbursed_at AT TIME ZONE 'Asia/Manila')::timestamp(0) AS released_before,
  (a.disbursed_at AT TIME ZONE 'Asia/Manila')::timestamp(0) AS released_after,
  b.vouchers AS voucher_before,
  (SELECT string_agg(voucher_number || ' / ' || voucher_date, ', ') FROM cash_vouchers WHERE loan_id = a.id) AS voucher_after,
  b.entries AS journal_before,
  (SELECT string_agg(entry_number || ' / ' || entry_date, ', ') FROM journal_entries
     WHERE source_id = a.id AND source IN ('disbursement', 'loan_adjustment')) AS journal_after,
  a.term_days, a.remaining_balance,
  (SELECT count(*) FROM payments WHERE loan_id = a.id) AS payments_recorded,
  (SELECT min(payment_date) FROM payments WHERE loan_id = a.id) AS first_payment_date
FROM _manalo_before b JOIN loans a ON a.id = b.id;
