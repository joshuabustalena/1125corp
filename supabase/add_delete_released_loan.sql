/*
  Lets an Administrator delete a loan that was RELEASED BY MISTAKE, undoing
  the release in one transaction (Kat, Dec 2026: Manalo, Lucila's
  LN-2026-881661, released Dec 17 in error).

  Since Nov 2026 the Loans page refuses to delete a released loan, because a
  plain delete left its release entry in the Trial Balance while the loan
  left the Dashboard. This is the proper way out for an error loan. It:
    1. removes the loan's release journal entry, and any Edit Loan
       adjustment entries posted for it;
    2. removes its cash voucher;
    3. reopens the loan it renewed, if any: back to 'active' with the
       balance the renewal had offset (or 'paid' if that was zero);
    4. deletes the loan.
  The ledger and the Dashboard move together, so they stay matched.

  It refuses unless the loan is active, has NO payments (delete those first,
  which also corrects the collector's remittance balance), and has no
  renewal made from it.

  Run once in Supabase > SQL Editor. Safe to re-run.
*/

CREATE OR REPLACE FUNCTION delete_released_loan(p_loan_id uuid)
RETURNS TABLE(entries_removed integer, vouchers_removed integer, reopened_loan_number text, reopened_balance numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_loan loans%ROWTYPE;
  v_prev loans%ROWTYPE;
  v_other text;
  v_entries integer := 0;
  v_vouchers integer := 0;
  v_reopened text := NULL;
  v_reopened_balance numeric := NULL;
BEGIN
  -- SECURITY DEFINER bypasses RLS, so the caller is checked here.
  IF NOT COALESCE(is_admin(), false) THEN
    RAISE EXCEPTION 'Only an Administrator can delete a released loan';
  END IF;

  SELECT * INTO v_loan FROM loans WHERE id = p_loan_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Loan not found';
  END IF;
  IF v_loan.disbursed_at IS NULL THEN
    RAISE EXCEPTION '% was never released', v_loan.loan_number;
  END IF;
  IF v_loan.status NOT IN ('active', 'overdue') THEN
    RAISE EXCEPTION '% is %. Only an active loan can be deleted this way', v_loan.loan_number, v_loan.status;
  END IF;
  IF EXISTS (SELECT 1 FROM payments WHERE loan_id = p_loan_id) THEN
    RAISE EXCEPTION '% still has payments. Delete its payments first', v_loan.loan_number;
  END IF;
  SELECT loan_number INTO v_other FROM loans WHERE renewed_from_loan_id = p_loan_id LIMIT 1;
  IF v_other IS NOT NULL THEN
    RAISE EXCEPTION '% has a renewal (%). Delete that loan first', v_loan.loan_number, v_other;
  END IF;
  -- Anything else posted against this loan (e.g. a write-off) isn't a release
  -- to undo; stop rather than leave it behind.
  IF EXISTS (SELECT 1 FROM journal_entries WHERE source_id = p_loan_id AND source NOT IN ('disbursement', 'loan_adjustment')) THEN
    RAISE EXCEPTION '% has other journal entries posted against it', v_loan.loan_number;
  END IF;

  DELETE FROM journal_entry_lines
  WHERE journal_entry_id IN (SELECT id FROM journal_entries WHERE source_id = p_loan_id AND source IN ('disbursement', 'loan_adjustment'));
  DELETE FROM journal_entries WHERE source_id = p_loan_id AND source IN ('disbursement', 'loan_adjustment');
  GET DIAGNOSTICS v_entries = ROW_COUNT;

  -- cash_vouchers and receipts only SET NULL on a loan delete.
  DELETE FROM cash_vouchers WHERE loan_id = p_loan_id;
  GET DIAGNOSTICS v_vouchers = ROW_COUNT;
  DELETE FROM receipts WHERE loan_id = p_loan_id;

  -- Releasing a renewal closes the old loan ('renewed', balance 0) and moves
  -- its balance into the new one as offset_balance. Undo that.
  IF v_loan.renewed_from_loan_id IS NOT NULL THEN
    SELECT * INTO v_prev FROM loans WHERE id = v_loan.renewed_from_loan_id FOR UPDATE;
    IF FOUND AND v_prev.status = 'renewed' THEN
      v_reopened := v_prev.loan_number;
      v_reopened_balance := COALESCE(v_loan.offset_balance, 0);
      UPDATE loans
      SET status = CASE WHEN v_reopened_balance > 0 THEN 'active' ELSE 'paid' END,
          remaining_balance = v_reopened_balance
      WHERE id = v_prev.id;
    END IF;
  END IF;

  DELETE FROM loans WHERE id = p_loan_id;

  RETURN QUERY SELECT v_entries, v_vouchers, v_reopened, v_reopened_balance;
END;
$$;

REVOKE ALL ON FUNCTION delete_released_loan(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION delete_released_loan(uuid) TO authenticated;
