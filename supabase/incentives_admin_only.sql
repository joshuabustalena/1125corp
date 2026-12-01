/*
  Incentive statements: only the Administrator sees them before approval
  (Kat, Dec 2026). add_incentive_statements.sql also let Admin Staff read
  every statement, drafts included. Now Admin Staff, like every employee,
  see only their own approved statements. Writes were already
  Administrator-only.

  Run once in Supabase > SQL Editor. Safe to re-run.
*/

DROP POLICY IF EXISTS "incentive_statements_select" ON incentive_statements;
CREATE POLICY "incentive_statements_select" ON incentive_statements
  FOR SELECT TO authenticated USING (
    COALESCE(is_admin(), false)
    OR (status = 'approved' AND employee_id IN (SELECT my_employee_ids()))
  );
