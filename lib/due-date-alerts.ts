import { supabase } from '@/lib/supabase/client';
import { sendPushNotification } from '@/lib/push';
import { dateToStr, todayStr } from '@/lib/format';

const UPCOMING_DUE_WINDOW_DAYS = 3;

// Check-on-load due-date alerting: there's no cron/scheduled-job
// infrastructure in this project, so this runs whenever a Branch Manager
// or Admin opens a page that calls it (Notifications, Dashboard) rather
// than firing the instant a loan becomes due. Each loan gets at most one
// 'upcoming_due' and one 'overdue' notification (no daily repeats).
export async function checkDueDateAlerts(): Promise<void> {
  try {
    const today = new Date();
    const todayDateStr = todayStr();
    const windowEnd = dateToStr(new Date(today.getTime() + UPCOMING_DUE_WINDOW_DAYS * 86400000));

    const { data: loans } = await supabase
      .from('loans')
      .select('id, loan_number, due_date, remaining_balance, branch_id, customers(first_name, last_name)')
      .eq('status', 'active')
      .gt('remaining_balance', 0)
      .lte('due_date', windowEnd);

    if (!loans || loans.length === 0) return;

    const loanIds = loans.map(l => l.id);
    const { data: existing } = await supabase
      .from('notifications')
      .select('loan_id, type')
      .in('loan_id', loanIds)
      .in('type', ['upcoming_due', 'overdue']);

    const alreadyNotified = new Set((existing ?? []).map((n: any) => `${n.loan_id}:${n.type}`));

    const toInsert: any[] = [];
    for (const loan of loans as any[]) {
      const isOverdue = loan.due_date < todayDateStr;
      const type = isOverdue ? 'overdue' : 'upcoming_due';
      const key = `${loan.id}:${type}`;
      if (alreadyNotified.has(key)) continue;

      const customerName = loan.customers ? `${loan.customers.first_name} ${loan.customers.last_name}` : 'Unknown customer';
      const message = isOverdue
        ? `Loan ${loan.loan_number} (${customerName}) is overdue — was due ${loan.due_date}.`
        : `Loan ${loan.loan_number} (${customerName}) is due on ${loan.due_date}.`;

      toInsert.push({
        type,
        recipient_type: 'branch_manager',
        branch_id: loan.branch_id ?? null,
        message,
        channel: 'in_app',
        status: 'sent',
        sent_at: new Date().toISOString(),
        loan_id: loan.id,
      });
    }

    if (toInsert.length > 0) {
      // upsert + ignoreDuplicates, not a plain insert — the alreadyNotified
      // check above only protects against one caller running twice; it
      // does nothing when many sessions call this function back to back,
      // each reading "no alert yet" before any of the others' insert has
      // landed (see fix_duplicate_notifications.sql). The unique index
      // that migration adds is what actually closes that race; this just
      // makes hitting it a silent no-op instead of a console error.
      // Push only for the rows this call actually inserted. With
      // ignoreDuplicates the returned rows are the new ones; a duplicate
      // another session already inserted comes back absent, and a failed
      // upsert (e.g. the Nov 30 400: no index matching ON CONFLICT) returns
      // none, so it can't push the same alert on every page load.
      const { data: inserted, error } = await supabase
        .from('notifications')
        .upsert(toInsert, { onConflict: 'loan_id,type', ignoreDuplicates: true })
        .select('recipient_type, branch_id, type, message, loan_id');
      if (error) return;
      for (const n of inserted ?? []) {
        sendPushNotification({ recipientType: n.recipient_type, branchId: n.branch_id ?? undefined, title: n.type === 'overdue' ? 'Loan Overdue' : 'Loan Due Soon', body: n.message, url: `/loans/${n.loan_id}` });
      }
    }
  } catch {
    // Alerting must never block the page that triggered the check.
  }
}
