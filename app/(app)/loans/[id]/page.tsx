'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { ADMIN_STAFF_ROLE, isReadOnly } from '@/lib/permissions';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/lib/supabase/client';
import { formatCurrency, formatDate, generateLoanNumber, generateEntryNumber, computeLoanDetails, todayStr } from '@/lib/format';
import { getNextVoucherNumber } from '@/lib/voucher-numbers';
import { postJournalEntry } from '@/lib/ledger';
import { resolveBranchAccountCode } from '@/lib/branch-accounts';
import { notifyRoles } from '@/lib/notify';
import { logAudit } from '@/lib/audit-log';
import { DocumentPreviewDialog, type PreviewableDocument } from '@/components/document-preview-dialog';
import { PaymentReceiptDialog, type PaymentReceiptData } from '@/components/payment-receipt-dialog';
import { COMPANY_NAME_DISPLAY, getDocumentBranding } from '@/lib/document-branding';
import {
  ArrowLeft, ArrowRight, Landmark, Wallet, Calendar, User, MapPin, Check,
  Loader2, RefreshCw, Plus, Receipt, ChevronLeft, ChevronRight, CalendarDays,
  CheckCircle2, FileText, Banknote, Download, ShieldCheck, AlertTriangle, ChevronDown, Trash2, Ban, Printer, History,
} from 'lucide-react';
import Link from 'next/link';

export default function LoanDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { profile } = useAuth();
  const isAdmin = profile?.role_name === 'Administrator';
  const canApprove = profile?.role_name === 'Administrator' || profile?.role_name === 'Branch Manager';
  const canDisburse = profile?.role_name === 'Administrator' || profile?.role_name === 'Cashier';
  const canManageCollateral = profile?.role_name === 'Administrator' || profile?.role_name === 'Cashier';
  const isCashier = profile?.role_name === 'Cashier';
  const isCollector = profile?.role_name === 'Branch Field Collector';
  // loans_read (Admin Staff): can view the loan and post a payment against
  // it, but not renew or re-apply.
  const loansReadOnly = isReadOnly(profile?.permissions, 'loans');
  // Admin Staff runs Write-Off alongside the Administrator (Kat, Oct 2026).
  const canWriteOff = isAdmin || profile?.role_name === ADMIN_STAFF_ROLE;
  const [loan, setLoan] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [chainLoans, setChainLoans] = useState<any[]>([]);
  const [chainPayments, setChainPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [renewing, setRenewing] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [renewForm, setRenewForm] = useState({ amount: '', interest_rate: '8', term_days: '60', release_date: '', daily_payment: '' });
  const [reapplying, setReapplying] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleMonth, setScheduleMonth] = useState(new Date());
  const [approveOpen, setApproveOpen] = useState(false);
  const [approving, setApproving] = useState(false);
  const [bumpingLimit, setBumpingLimit] = useState(false);
  const [approveAmount, setApproveAmount] = useState('');
  const [approveDailyPayment, setApproveDailyPayment] = useState('');
  const [pendingLimitRequest, setPendingLimitRequest] = useState<any>(null);
  const [requestingLimit, setRequestingLimit] = useState(false);
  const [previewScheduleOpen, setPreviewScheduleOpen] = useState(false);
  const [previewScheduleMonth, setPreviewScheduleMonth] = useState(new Date());
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [declining, setDeclining] = useState(false);
  const [successorLoan, setSuccessorLoan] = useState<any>(null);
  const [openPredecessor, setOpenPredecessor] = useState<{ id: string; loan_number: string; status: string; remaining_balance: number } | null>(null);
  const [closingPredecessor, setClosingPredecessor] = useState(false);
  const [disbursing, setDisbursing] = useState(false);
  const [collateral, setCollateral] = useState<any[]>([]);
  const [collateralDialogOpen, setCollateralDialogOpen] = useState(false);
  const [savingCollateral, setSavingCollateral] = useState(false);
  const [collateralForm, setCollateralForm] = useState({ collateral_type: 'orcr', reference_number: '', description: '', notes: '' });
  const [releaseTarget, setReleaseTarget] = useState<any>(null);
  const [releasedTo, setReleasedTo] = useState('');
  const [releasingCollateral, setReleasingCollateral] = useState(false);
  const [customerDocuments, setCustomerDocuments] = useState<any[]>([]);
  const [previewDoc, setPreviewDoc] = useState<PreviewableDocument | null>(null);
  const [receiptData, setReceiptData] = useState<PaymentReceiptData | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<any>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [writeOffOpen, setWriteOffOpen] = useState(false);
  const [writeOffReason, setWriteOffReason] = useState('deceased');
  const [writeOffNotes, setWriteOffNotes] = useState('');
  const [writingOff, setWritingOff] = useState(false);
  const [printingHistory, setPrintingHistory] = useState(false);
  const historyPrintRef = useRef<HTMLDivElement>(null);
  // Kat's Sep 2026 request: whoever's reviewing a new loan Request needs a
  // quick way to see this customer's OTHER loans (paid off cleanly vs.
  // declined/written-off, still owing a balance, etc.) to judge whether
  // they're a good repayment risk — without having to search Customers
  // separately and lose their place on this loan.
  const [pastLoansOpen, setPastLoansOpen] = useState(false);
  const [pastLoans, setPastLoans] = useState<any[]>([]);
  const [loadingPastLoans, setLoadingPastLoans] = useState(false);
  // Whether this disbursed loan has its journal entry — checked separately
  // from the loan record itself, since a connection failure during
  // handleDisburse can leave a loan fully disbursed (cash voucher and all)
  // with no matching ledger entry. null = not checked yet / not disbursed.
  const [hasJournalEntry, setHasJournalEntry] = useState<boolean | null>(null);
  const [postingLedger, setPostingLedger] = useState(false);

  async function loadLoan() {
    const id = params.id as string;
    const [l, p] = await Promise.all([
      supabase.from('loans').select('*, customers(first_name, last_name, phone, address, barangay, city, province, government_id, max_loan_limit), collectors(profiles(full_name)), branches(name), areas(name), loan_types(name), created_by_profile:profiles!created_by(full_name), approved_by_profile:profiles!approved_by(full_name), disbursed_by_profile:profiles!disbursed_by(full_name)').eq('id', id).maybeSingle(),
      supabase.from('payments').select('*, receipts(or_number)').eq('loan_id', id).order('payment_date', { ascending: false }),
    ]);
    setLoan(l.data);
    setPayments(p.data ?? []);

    if (l.data?.disbursed_at) {
      const { data: je } = await supabase.from('journal_entries').select('id').eq('source', 'disbursement').eq('source_id', id).maybeSingle();
      setHasJournalEntry(!!je);
    } else {
      setHasJournalEntry(null);
    }

    const { data: collateralData } = await supabase.from('collateral').select('*').eq('loan_id', id).order('created_at', { ascending: false });
    setCollateral(collateralData ?? []);

    if (l.data?.customer_id) {
      const { data: docs } = await supabase.from('customer_documents').select('*').eq('customer_id', l.data.customer_id).order('uploaded_at', { ascending: false });
      setCustomerDocuments(docs ?? []);
    } else {
      setCustomerDocuments([]);
    }

    // Walk backward through renewed_from_loan_id to build the full chain of
    // renewals for this customer, oldest first, so the calendar can show one
    // continuous history even though each renewal is its own table row.
    const chain: any[] = [];
    let cursor = l.data;
    while (cursor) {
      chain.unshift(cursor);
      if (cursor.renewed_from_loan_id) {
        const { data: prev } = await supabase.from('loans').select('*').eq('id', cursor.renewed_from_loan_id).maybeSingle();
        cursor = prev;
      } else {
        cursor = null;
      }
    }
    setChainLoans(chain);

    const chainIds = chain.map(c => c.id);
    const { data: chainPaymentsData } = await supabase.from('payments').select('*').in('loan_id', chainIds.length > 0 ? chainIds : ['00000000-0000-0000-0000-000000000000']);
    setChainPayments(chainPaymentsData ?? []);

    // If this loan was renewed, find the newer loan that replaced it so we
    // can point the user there instead of letting them post payments here.
    if (l.data?.status === 'renewed') {
      const { data: successor } = await supabase.from('loans').select('id, loan_number, status').eq('renewed_from_loan_id', id).maybeSingle();
      setSuccessorLoan(successor);
    } else {
      setSuccessorLoan(null);
    }

    // A disbursed renewal whose previous loan is still open: the close-out
    // in handleDisburse failed (Custorio Joenalyn, Nov 30 2026, the day the
    // database was timing out), so the old balance counted twice on the
    // Dashboard and Collection List. Surfaced here so it can be closed.
    if (l.data?.renewed_from_loan_id && l.data?.disbursed_at) {
      // Only a predecessor still carrying a balance on the books: one already
      // 'paid' (settled in full before the renewal, e.g. Alban, Lingad) has
      // nothing counted twice and is left alone.
      const { data: prev } = await supabase.from('loans').select('id, loan_number, status, remaining_balance').eq('id', l.data.renewed_from_loan_id).maybeSingle();
      setOpenPredecessor(prev && (prev.status === 'active' || prev.status === 'overdue') && Number(prev.remaining_balance) > 0 ? prev : null);
    } else {
      setOpenPredecessor(null);
    }

    setLoading(false);
  }

  // Marks the loan a renewal replaced as renewed with a zero balance, its
  // offset having moved into the new loan. Retried, since a lost close-out
  // leaves the old balance counted twice and nothing else would notice.
  async function closePreviousLoan(prevId: string): Promise<boolean> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabase.from('loans').update({ status: 'renewed', remaining_balance: 0 }).eq('id', prevId).select('id');
      if (!error && data && data.length > 0) return true;
      await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
    }
    return false;
  }

  async function handleClosePreviousLoan() {
    if (!openPredecessor) return;
    setClosingPredecessor(true);
    const ok = await closePreviousLoan(openPredecessor.id);
    if (ok) {
      toast({ title: 'Previous loan closed', description: `${openPredecessor.loan_number} is now marked renewed with a zero balance.` });
      setOpenPredecessor(null);
    } else {
      toast({ title: 'Could not close previous loan', description: 'Please retry in a moment.', variant: 'destructive' });
    }
    setClosingPredecessor(false);
  }

  useEffect(() => {
    loadLoan();
  }, [params.id]);

  // Row-locked, atomic — same RPC used by the Payments page's own
  // edit/delete, so a payment removed from here can't corrupt the loan's
  // balance under concurrency any more than doing it from Payments can.
  async function handleDeletePayment() {
    if (!deletePaymentTarget) return;
    setDeletingPayment(true);
    const { data, error } = await supabase.rpc('delete_loan_payment', { p_payment_id: deletePaymentTarget.id }).single();
    if (error || !data) {
      toast({ title: 'Error', description: error?.message ?? 'Could not delete the payment', variant: 'destructive' });
      setDeletingPayment(false);
      return;
    }
    toast({ title: 'Payment deleted' });
    setDeletePaymentTarget(null);
    setDeletingPayment(false);
    loadLoan();
  }

  // Payment History is scoped to this one loan, so its own customer/branch/
  // area/collector fields already carry everything a receipt needs — no
  // extra joined query required per row like the Payments page needs.
  function buildReceiptDataForThisLoan(p: any): PaymentReceiptData {
    return {
      orNumber: p.receipts?.or_number ?? '—',
      loanNumber: loan.loan_number,
      releaseDate: loan.release_date ?? null,
      dueDate: loan.due_date ?? null,
      customerName: `${loan.customers?.first_name ?? ''} ${loan.customers?.last_name ?? ''}`.trim(),
      customerPhone: loan.customers?.phone ?? null,
      currentAddress: p.location_address ?? null,
      branchName: loan.branches?.name ?? null,
      areaName: loan.areas?.name ?? null,
      collectorName: loan.collectors?.profiles?.full_name ?? null,
      amount: Number(p.amount_paid),
      remainingBalance: Number(p.remaining_balance),
      date: p.payment_date,
      time: p.payment_time ?? null,
    };
  }

  if (loading) {
    return <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>;
  }
  if (!loan) {
    return <p className="text-center text-muted-foreground py-16">Loan not found</p>;
  }

  const offsetRequired = loan.total_payable * 0.40;
  // A fully paid loan (status flips to 'paid' once remaining_balance hits 0
  // — see apply_loan_payment/edit_loan_payment RPCs) is renewable exactly
  // like an active one whose balance is already within the 40% offset
  // threshold: 'paid' must stay eligible here, or Renew silently disables
  // itself the moment the last payment clears.
  const canRenew = loan.remaining_balance <= offsetRequired && (loan.status === 'active' || loan.status === 'paid');
  const dailyAmount = loan.daily_payment != null && Number(loan.daily_payment) > 0
    ? Number(loan.daily_payment)
    : (loan.term_days > 0 ? loan.total_payable / loan.term_days : 0);

  const chainPaidAmountByDate = new Map<string, number>();
  for (const p of chainPayments) {
    const key = p.payment_date;
    chainPaidAmountByDate.set(key, (chainPaidAmountByDate.get(key) ?? 0) + Number(p.amount_paid));
  }
  const dayStatuses = computeDayStatuses();
  const chainStart = chainLoans[0]?.release_date ?? loan.release_date;
  const chainEnd = chainLoans[chainLoans.length - 1]?.due_date ?? loan.due_date;

  function openSchedule() {
    setScheduleMonth(loan.release_date ? new Date(loan.release_date) : new Date());
    setScheduleOpen(true);
  }

  async function openPastLoans() {
    setPastLoansOpen(true);
    setLoadingPastLoans(true);
    const { data } = await supabase
      .from('loans')
      .select('id, loan_number, status, amount, total_payable, remaining_balance, release_date, due_date')
      .eq('customer_id', loan.customer_id)
      .neq('id', loan.id)
      .order('release_date', { ascending: false });
    setPastLoans(data ?? []);
    setLoadingPastLoans(false);
  }

  // Display label only, same reasoning as app/(app)/loans/page.tsx's
  // statusLabel — the stored value stays 'pending' everywhere it's
  // queried/filtered, this only changes what text renders for it.
  const statusLabel = (status: string) => status === 'pending' ? 'Request Loan' : status;

  function getMonthGrid(monthDate: Date) {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { date: Date; inCurrentMonth: boolean }[] = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ date: new Date(year, month, i - startOffset + 1), inCurrentMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), inCurrentMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date;
      cells.push({ date: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1), inCurrentMonth: false });
    }
    return cells;
  }

  function isWithinLoanTerm(date: Date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    return chainLoans.some(seg => {
      if (!seg.release_date || !seg.due_date) return false;
      const start = new Date(seg.release_date).setHours(0, 0, 0, 0);
      const end = new Date(seg.due_date).setHours(0, 0, 0, 0);
      return d >= start && d <= end;
    });
  }

  function dateKey(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  // Walks every loan in the renewal chain (oldest first) day-by-day.
  //
  // Each collection day is scheduled at the flat daily payment amount; the
  // LAST collection day of a segment absorbs whatever balance is left, so if
  // the daily amount doesn't divide the total evenly the final day settles
  // the remainder (however large). Sundays are not collection days (shown as
  // "No collection") but still count toward the term.
  //
  // Stacking ("patong") only happens for genuinely MISSED past days: an
  // unpaid past day rolls its shortfall onto the next day. Future days always
  // show the flat scheduled amount — they don't pre-stack. Any accumulated
  // past debt lands on today (the first day that isn't already in the past).
  function computeDayStatuses() {
    const map = new Map<string, { status: 'paid' | 'unpaid' | 'due' | 'nocollect'; amount: number }>();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let carry = 0; // positive = missed debt rolling forward; negative = credit rolling forward
    for (const segment of chainLoans) {
      if (!segment.release_date || !segment.due_date) continue;
      const segDaily = segment.daily_payment != null && Number(segment.daily_payment) > 0
        ? Number(segment.daily_payment)
        : (segment.term_days > 0 ? segment.total_payable / segment.term_days : 0);
      const total = Number(segment.total_payable) || 0;
      const end = new Date(segment.due_date);
      end.setHours(0, 0, 0, 0);

      // Collection days = every day in [release, due] except Sundays.
      const collectionDays: Date[] = [];
      for (let d = new Date(segment.release_date); d <= end; d.setDate(d.getDate() + 1)) {
        const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        if (day.getDay() === 0) {
          map.set(dateKey(day), { status: 'nocollect', amount: 0 });
        } else {
          collectionDays.push(day);
        }
      }

      let scheduledRemaining = total;
      collectionDays.forEach((day, i) => {
        const isFirstDay = i === 0;
        const isLast = i === collectionDays.length - 1;
        const scheduled = isLast ? Math.max(0, scheduledRemaining) : Math.min(segDaily, scheduledRemaining);
        scheduledRemaining = Math.max(0, scheduledRemaining - scheduled);

        const key = dateKey(day);

        if (isFirstDay) {
          // Auto-settled out of the release proceeds — never shown as due.
          // Any real payment recorded on release day is a pure advance
          // credit that should roll forward onto the following days.
          const paidOnRelease = chainPaidAmountByDate.get(key) ?? 0;
          map.set(key, { status: 'paid', amount: scheduled });
          carry = -paidOnRelease;
          return;
        }

        const paid = chainPaidAmountByDate.get(key) ?? 0;

        if (day > today) {
          // Future day: an existing advance credit still applies (the
          // customer already paid ahead), but unpaid past debt never
          // projects forward speculatively onto future days.
          if (carry < 0) {
            const expected = scheduled + carry;
            if (expected <= 0) {
              map.set(key, { status: 'paid', amount: scheduled });
              carry = expected;
            } else {
              map.set(key, { status: 'due', amount: expected });
              carry = 0;
            }
          } else {
            map.set(key, { status: 'due', amount: scheduled });
          }
          return;
        }

        // Today or past: apply carry so missed days (or remaining credit) stack forward.
        const expected = scheduled + carry;
        if (paid >= expected) {
          map.set(key, { status: 'paid', amount: scheduled });
          carry = expected - paid; // negative = credit rolling forward
        } else {
          const remainingDue = expected - paid;
          map.set(key, { status: day < today ? 'unpaid' : 'due', amount: remainingDue });
          carry = remainingDue;
        }
      });
    }
    return map;
  }

  function openRenew() {
    setRenewForm({
      amount: String(loan.amount),
      interest_rate: String(loan.interest_rate),
      term_days: String(loan.term_days),
      release_date: todayStr(),
      daily_payment: String(Number(loan.daily_payment) || 0),
    });
    setRenewOpen(true);
  }

  async function handleSubmitRenew(e: React.FormEvent) {
    e.preventDefault();
    const offsetRequired = loan.total_payable * 0.40;
    if (loan.remaining_balance > offsetRequired) {
      toast({
        title: 'Cannot renew',
        description: `Remaining balance must be at most 40% of the total payable (₱${offsetRequired.toFixed(2)}). Current balance: ₱${loan.remaining_balance.toFixed(2)}`,
        variant: 'destructive',
      });
      return;
    }

    setRenewing(true);
    const newLoanNumber = generateLoanNumber();
    const details = computeLoanDetails(Number(renewForm.amount), Number(renewForm.interest_rate), Number(renewForm.term_days));
    const dueDate = new Date(new Date(renewForm.release_date).getTime() + Number(renewForm.term_days) * 86400000).toISOString().split('T')[0];
    const autoDaily = Number(renewForm.term_days) > 0 ? details.totalPayable / Number(renewForm.term_days) : 0;
    const regularDaily = Number(renewForm.daily_payment) > 0 ? Number(renewForm.daily_payment) : autoDaily;
    // The old loan's full remaining balance carries into this renewal rather
    // than being paid out in cash — it comes straight out of what's actually
    // released to the customer. Daily Payment is a separate, independent
    // figure (the new loan's own payment schedule) and does not reduce it.
    const offsetBalance = Number(loan.remaining_balance);
    // Same first-payment deduction as a fresh application — the day-one
    // collection is pre-settled out of what's actually handed over, same
    // as any other loan; it's a separate deduction from the offset balance
    // above, not folded into it.
    const renewFirstPayment = regularDaily > 0 ? regularDaily : autoDaily;
    const adjustedReleaseAmount = Math.max(0, details.releaseAmount - offsetBalance - renewFirstPayment);

    const { error } = await supabase.from('loans').insert({
      loan_number: newLoanNumber,
      customer_id: loan.customer_id,
      loan_type_id: loan.loan_type_id,
      amount: Number(renewForm.amount),
      interest_rate: Number(renewForm.interest_rate),
      interest_amount: details.interestAmount,
      service_fee: details.serviceFee,
      release_amount: adjustedReleaseAmount,
      total_payable: details.totalPayable,
      remaining_balance: Math.max(0, details.totalPayable - renewFirstPayment),
      term_days: Number(renewForm.term_days),
      daily_payment: regularDaily,
      collector_id: loan.collector_id,
      branch_id: loan.branch_id,
      area_id: loan.area_id,
      created_by: profile?.id ?? null,
      status: 'pending',
      release_date: renewForm.release_date,
      due_date: dueDate,
      renewed_from_loan_id: loan.id,
      offset_balance: offsetBalance,
    });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Submitted for approval', description: `Renewal ${newLoanNumber} is pending — a Branch Manager must approve it before it becomes active.` });
      setRenewOpen(false);
      router.push('/loans');
    }
    setRenewing(false);
  }

  async function handleReapply() {
    setReapplying(true);
    const newLoanNumber = `LN-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const releaseDate = todayStr();
    // Same first-payment deduction as a fresh application.
    const reapplyFirstPayment = Number(loan.daily_payment) > 0
      ? Number(loan.daily_payment)
      : (loan.term_days > 0 ? loan.total_payable / loan.term_days : 0);
    const { data, error } = await supabase.from('loans').insert({
      loan_number: newLoanNumber,
      customer_id: loan.customer_id,
      loan_type_id: loan.loan_type_id,
      amount: loan.amount,
      interest_rate: loan.interest_rate,
      interest_amount: loan.interest_amount,
      service_fee: loan.service_fee,
      release_amount: loan.release_amount,
      total_payable: loan.total_payable,
      remaining_balance: Math.max(0, loan.total_payable - reapplyFirstPayment),
      term_days: loan.term_days,
      daily_payment: loan.daily_payment ?? null,
      collector_id: loan.collector_id,
      branch_id: loan.branch_id,
      area_id: loan.area_id,
      created_by: profile?.id ?? null,
      status: 'pending',
      release_date: releaseDate,
      due_date: new Date(new Date(releaseDate).getTime() + loan.term_days * 86400000).toISOString().split('T')[0],
    }).select('id').single();

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      await supabase.from('loans').update({ reapplied: true }).eq('id', loan.id);
      toast({ title: 'Re-submitted for approval', description: `New application ${newLoanNumber} is pending review.` });
      router.push(`/loans/${data.id}`);
    }
    setReapplying(false);
  }

  async function loadPendingLimitRequest() {
    if (!loan.customer_id) return;
    const { data } = await supabase
      .from('credit_limit_requests')
      .select('*')
      .eq('customer_id', loan.customer_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setPendingLimitRequest(data);
  }

  async function openApprove() {
    setApproveAmount(String(loan.amount));
    setApproveDailyPayment(String(Number(loan.daily_payment) || 0));
    setApproveOpen(true);
    // Re-fetch the customer's current max limit (an Admin may have just
    // approved a pending credit-limit-increase request) and the latest
    // request status, so the dialog reflects reality every time it opens.
    await loadLoan();
    await loadPendingLimitRequest();
  }

  const approveAmountNum = Number(approveAmount) || 0;
  const exceedsLimit = loan.customers?.max_loan_limit != null && approveAmountNum > Number(loan.customers.max_loan_limit);
  // An Administrator can approve any custom amount directly; a Branch
  // Manager is blocked until the customer's limit actually covers it
  // (either they lower the approved amount, or a requested increase gets
  // approved by an Administrator).
  const overLimit = !isAdmin && exceedsLimit;

  // The daily payment must be enough to actually pay off the approved
  // amount within the loan's term — e.g. ₱10,000 over 30 days needs at
  // least ₱333.33/day. Anything less would never fully collect the loan.
  const minDailyPayment = Number(loan.term_days) > 0 ? approveAmountNum / Number(loan.term_days) : 0;
  const dailyPaymentTooLow = Number(approveDailyPayment) < Math.round(minDailyPayment * 100) / 100 - 0.001;

  // Preview of the collection calendar the loan WOULD get if approved right
  // now with the amount/daily payment currently typed in the dialog — lets
  // the Branch Manager see the schedule before committing. Same "last day
  // absorbs the remainder, Sundays are not collection days, first day is
  // auto-settled out of the release proceeds" rules as the real post-
  // approval schedule (computeDayStatuses), just without any payment
  // history overlay since nothing's been paid yet.
  function computeApprovePreviewSchedule() {
    const map = new Map<string, { amount: number; isFirst: boolean }>();
    if (!loan.release_date || !loan.due_date || approveAmountNum <= 0) return map;
    const amountChanged = approveAmountNum !== Number(loan.amount);
    const totalPayable = amountChanged
      ? computeLoanDetails(approveAmountNum, Number(loan.interest_rate), Number(loan.term_days)).totalPayable
      : Number(loan.total_payable);
    const dailyAmt = Number(approveDailyPayment) || 0;
    const end = new Date(loan.due_date);
    end.setHours(0, 0, 0, 0);

    const collectionDays: Date[] = [];
    for (let d = new Date(loan.release_date); d <= end; d.setDate(d.getDate() + 1)) {
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      if (day.getDay() !== 0) collectionDays.push(day);
    }

    let remaining = totalPayable;
    collectionDays.forEach((day, i) => {
      const isFirst = i === 0;
      const isLast = i === collectionDays.length - 1;
      const scheduled = isLast ? Math.max(0, remaining) : Math.min(dailyAmt, remaining);
      remaining = Math.max(0, remaining - scheduled);
      map.set(dateKey(day), { amount: scheduled, isFirst });
    });
    return map;
  }

  function openPreviewSchedule() {
    setPreviewScheduleMonth(loan.release_date ? new Date(loan.release_date) : new Date());
    setPreviewScheduleOpen(true);
  }

  const approvePreviewSchedule = computeApprovePreviewSchedule();

  async function handleBumpLimit() {
    setBumpingLimit(true);
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch('/api/customers/bump-loan-limit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ customer_id: loan.customer_id, new_limit: approveAmountNum }),
    });
    const result = await res.json();
    if (!res.ok) {
      toast({ title: 'Error', description: result.error ?? 'Failed to update max loan limit', variant: 'destructive' });
    } else {
      toast({ title: 'Max loan limit updated', description: `${loan.customers?.first_name}'s max loan limit is now ${formatCurrency(approveAmountNum)}.` });
      await loadLoan();
    }
    setBumpingLimit(false);
  }

  // Branch Manager can't raise a customer's limit directly — they request
  // it and an Administrator has to approve it on /credit-limit-requests
  // before this loan can be approved at that higher amount.
  async function handleRequestLimitIncrease() {
    if (!loan.customers?.max_loan_limit) return;
    setRequestingLimit(true);
    const { error } = await supabase.from('credit_limit_requests').insert({
      customer_id: loan.customer_id,
      requested_by: profile?.id ?? null,
      current_limit: loan.customers.max_loan_limit,
      requested_limit: approveAmountNum,
      reason: `Needed to approve loan ${loan.loan_number} (${formatCurrency(approveAmountNum)})`,
      status: 'pending',
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      setRequestingLimit(false);
      return;
    }
    notifyRoles(['administrator'], {
      type: 'credit_limit_request',
      title: 'Credit Limit Request',
      message: `${profile?.full_name ?? 'A Branch Manager'} requested a credit limit increase for ${loan.customers.first_name} ${loan.customers.last_name} to approve loan ${loan.loan_number} (${formatCurrency(loan.customers.max_loan_limit)} → ${formatCurrency(approveAmountNum)}).`,
      url: '/credit-limit-requests',
    });
    toast({ title: 'Request sent', description: 'Waiting for Administrator approval before you can approve this loan at that amount.' });
    await loadPendingLimitRequest();
    setRequestingLimit(false);
  }

  async function handleConfirmApprove() {
    if (overLimit || approveAmountNum <= 0 || dailyPaymentTooLow) return;
    setApproving(true);
    const now = new Date().toISOString();
    const amountChanged = approveAmountNum !== Number(loan.amount);
    const payload: any = {
      status: 'approved',
      approved_by: profile?.id ?? null,
      approved_at: now,
      daily_payment: Number(approveDailyPayment) || 0,
    };
    if (amountChanged) {
      const details = computeLoanDetails(approveAmountNum, Number(loan.interest_rate), Number(loan.term_days));
      // computeLoanDetails().releaseAmount is only the GROSS figure (amount
      // less the service fee). Writing it straight through here used to wipe
      // out the two other deductions the loan was created with — the offset
      // balance carried over from a renewal, and the pre-settled day-one
      // payment — so approving a renewal at a changed amount would hand the
      // borrower more cash than they were entitled to and leave
      // remaining_balance a full day's payment too high. Both are re-applied
      // below; offset_balance is 0 on a fresh loan, so this reduces to the
      // same formula the new-loan screen uses.
      const autoDaily = Number(loan.term_days) > 0 ? details.totalPayable / Number(loan.term_days) : 0;
      const firstPayment = Number(approveDailyPayment) > 0 ? Number(approveDailyPayment) : autoDaily;
      const offsetBalance = Number(loan.offset_balance) || 0;
      payload.amount = approveAmountNum;
      payload.interest_amount = details.interestAmount;
      payload.service_fee = details.serviceFee;
      payload.total_payable = details.totalPayable;
      payload.release_amount = Math.max(0, details.releaseAmount - offsetBalance - firstPayment);
      payload.remaining_balance = Math.max(0, details.totalPayable - firstPayment);
    } else if ((Number(approveDailyPayment) || 0) !== (Number(loan.daily_payment) || 0)) {
      // Same amount, different daily payment: the first payment withheld at
      // release changes, so cash released and the balance left change with
      // it. Skipping this left the collector's original figure on the cash
      // voucher (LN-2026-909451, Oct 19: daily 450 → 500, voucher ₱50 over).
      const totalPayable = Number(loan.total_payable) || 0;
      const autoDaily = Number(loan.term_days) > 0 ? totalPayable / Number(loan.term_days) : 0;
      const firstPayment = Number(approveDailyPayment) > 0 ? Number(approveDailyPayment) : autoDaily;
      payload.release_amount = Math.max(0, Number(loan.amount) - (Number(loan.service_fee) || 0) - (Number(loan.offset_balance) || 0) - firstPayment);
      payload.remaining_balance = Math.max(0, totalPayable - firstPayment);
    }
    const { error } = await supabase.from('loans').update(payload).eq('id', loan.id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      const customerName = `${loan.customers?.first_name ?? ''} ${loan.customers?.last_name ?? ''}`.trim();
      notifyRoles(['cashier'], {
        type: 'loan_approved',
        title: 'Loan Approved',
        message: `Loan ${loan.loan_number} for ${customerName} was approved and is awaiting disbursement.`,
        url: `/loans/${loan.id}`,
      }, loan.branch_id);
      toast({ title: 'Loan approved', description: `${loan.loan_number} is awaiting disbursement by a Cashier.` });
      logAudit({ action: 'approve', entityType: 'loans', entityId: loan.id, details: { loan_number: loan.loan_number }, userId: profile?.id ?? null });
      setApproveOpen(false);
      router.push(`/loans/${loan.id}/agreement`);
    }
    setApproving(false);
  }

  // Auto-post to the general ledger, per the client's exact formula: Debit
  // Loans Receivable = Loan + Interest - First Payment (the day-one
  // collection never actually stays outstanding, so it's netted straight out
  // of what's booked as receivable, rather than booked gross then credited
  // back). Any carried-over offset balance from a renewal is a separate
  // credit to Loans Receivable — it's paying down the OLD loan, not reducing
  // what's owed on this new one. What's left after also netting out the
  // service fee is the real cash handed to the borrower.
  //
  // Shared by handleDisburse (the normal flow) and the "Post Journal Entry"
  // retry button (for a loan that disbursed successfully but never got its
  // ledger entry) so the two can't compute the figures differently.
  //
  // Root-cause fix (Sep 30 2026, after LN-2026-255256 and LN-2026-550326
  // both landed with a disbursed loan + cash voucher but no ledger entry):
  // this used to be ~9 separate network round trips — 4 reads to resolve
  // account codes, then postJournalEntry's own insert-entry-then-insert-
  // lines sequence — any one of which could drop mid-way, worse during a
  // high-traffic stretch like month-end. supabase/make_disbursement_ledger_atomic.sql's
  // post_disbursement_ledger_entry RPC does everything from "codes resolved"
  // onward in ONE round trip inside ONE transaction: it either all lands or
  // none of it does. It's also idempotent on (source='disbursement',
  // source_id=loan), so calling it again after a client-side timeout is
  // always safe — never a duplicate entry.
  //
  // Account CODE resolution by branch name stays client-side (a few quick
  // reads with nothing written yet if one fails, not the risky part) —
  // still wrapped in try/catch since resolveBranchAccountCode has no error
  // handling of its own, unlike the RPC call below.
  async function postDisbursementLedgerEntry(loanData: any, entryDate: string, reference: string): Promise<{ ok: boolean; missingCodes: string[] } | null> {
    const principal = Number(loanData.amount) || 0;
    const interestAmount = Number(loanData.interest_amount) || 0;
    const totalPayable = Number(loanData.total_payable) || (principal + interestAmount);
    const serviceFee = Number(loanData.service_fee) || 0;
    const offsetBalance = Number(loanData.offset_balance) || 0;
    const firstPayment = loanData.daily_payment != null && Number(loanData.daily_payment) > 0
      ? Number(loanData.daily_payment)
      : (loanData.term_days > 0 ? totalPayable / loanData.term_days : 0);
    const loansReceivableDebit = principal + interestAmount - firstPayment;
    const cashReleased = Math.max(0, principal - serviceFee - offsetBalance - firstPayment);
    const disbursedCustomerName = `${loanData.customers?.first_name ?? ''} ${loanData.customers?.last_name ?? ''}`.trim();

    try {
      // The live Chart of Accounts now splits Loans Receivable and Cash in
      // Vault per branch (e.g. code 1100 is Balanga's receivable
      // specifically, Dinalupihan's is 1200) — resolve the branch-correct
      // code instead of assuming the Balanga one always applies. Interest
      // and Service Fee are per branch too — they used to post to the flat
      // '4000'/'4010', which are Balanga's accounts, so every Dinalupihan
      // release credited Balanga's revenue.
      const [loansReceivableCode, cashVaultCode, interestCode, serviceFeeCode] = await Promise.all([
        resolveBranchAccountCode('Loans Receivable', loanData.branch_id, loanData.branches?.name),
        resolveBranchAccountCode('Cash in Vault', loanData.branch_id, loanData.branches?.name),
        resolveBranchAccountCode('Interest Revenue', loanData.branch_id, loanData.branches?.name),
        resolveBranchAccountCode('Service Fee', loanData.branch_id, loanData.branches?.name),
      ]);

      const { data, error } = await supabase.rpc('post_disbursement_ledger_entry', {
        p_loan_id: loanData.id,
        p_entry_number: generateEntryNumber(),
        p_entry_date: entryDate,
        p_description: `Loan disbursement — ${loanData.loan_number}${disbursedCustomerName ? ` — ${disbursedCustomerName}` : ''}`,
        p_reference: reference,
        p_created_by: profile?.id ?? null,
        p_branch_id: loanData.branch_id ?? null,
        p_receivable_code: loansReceivableCode ?? '',
        p_cash_code: cashVaultCode ?? '',
        p_interest_code: interestCode ?? '',
        p_servicefee_code: serviceFeeCode ?? '',
        p_receivable_debit: loansReceivableDebit,
        p_offset_credit: offsetBalance,
        p_cash_credit: cashReleased,
        p_servicefee_credit: serviceFee,
        p_interest_credit: interestAmount,
      }).single();

      if (error || !data) return null;
      const row = data as { ok: boolean; missing_codes: string[]; journal_entry_id: string | null };
      return { ok: row.ok, missingCodes: row.missing_codes ?? [] };
    } catch {
      return null;
    }
  }

  // Self-service fix for exactly the gap postDisbursementLedgerEntry's
  // comment describes — a disbursed loan (cash voucher and all) whose ledger
  // entry never posted, most often a connection drop during a high-traffic
  // stretch (month-end, everyone closing out at once). Previously this
  // needed a manual SQL backfill each time; this lets an Admin/Cashier
  // re-attempt it straight from the loan itself.
  async function handlePostMissingJournalEntry() {
    if (!loan?.disbursed_at) return;
    setPostingLedger(true);
    const { data: existingVoucher } = await supabase.from('cash_vouchers').select('voucher_number').eq('loan_id', loan.id).maybeSingle();
    const result = await postDisbursementLedgerEntry(loan, loan.disbursed_at.split('T')[0], existingVoucher?.voucher_number ?? loan.loan_number);
    if (!result) {
      toast({ title: 'Still could not post', description: 'A connection issue stopped this from posting again — please retry in a moment.', variant: 'destructive' });
    } else if (result.missingCodes.length > 0) {
      toast({ title: 'Ledger entry incomplete', description: `Could not find account(s) ${result.missingCodes.join(', ')} in the Chart of Accounts.`, variant: 'destructive' });
    } else {
      toast({ title: 'Journal entry posted', description: `${loan.loan_number}'s disbursement is now recorded in the ledger.` });
      setHasJournalEntry(true);
    }
    setPostingLedger(false);
  }

  async function handleDisburse() {
    setDisbursing(true);
    const voucherNumber = await getNextVoucherNumber();
    const now = new Date().toISOString();

    const { error: loanError } = await supabase.from('loans').update({
      status: 'active',
      disbursed_by: profile?.id ?? null,
      disbursed_at: now,
    }).eq('id', loan.id);

    if (loanError) {
      toast({ title: 'Error', description: loanError.message, variant: 'destructive' });
      setDisbursing(false);
      return;
    }

    if (loan.renewed_from_loan_id) {
      // The old loan's remaining balance was rolled into this new loan as
      // its offset_balance — it isn't a separate outstanding debt anymore,
      // so it must not keep showing (or counting toward Total Receivable)
      // as if it were still owed on its own. This used to be fire-and-forget;
      // when it failed the old balance silently counted twice.
      const closed = await closePreviousLoan(loan.renewed_from_loan_id);
      if (!closed) {
        toast({ title: 'Previous loan still open', description: 'The renewal was released, but the old loan could not be closed. Use "Close Previous Loan" on this page.', variant: 'destructive' });
      }
    }

    const { error: voucherError } = await supabase.from('cash_vouchers').insert({
      voucher_number: voucherNumber,
      loan_id: loan.id,
      customer_id: loan.customer_id,
      amount: loan.release_amount,
      prepared_by: profile?.id ?? null,
      voucher_date: now.split('T')[0],
    });

    if (voucherError) {
      toast({ title: 'Loan disbursed, but voucher failed', description: voucherError.message, variant: 'destructive' });
    }

    const disbursedCustomerName = `${loan.customers?.first_name ?? ''} ${loan.customers?.last_name ?? ''}`.trim();
    const ledgerResult = await postDisbursementLedgerEntry(loan, now.split('T')[0], voucherNumber);
    setHasJournalEntry(!!ledgerResult?.ok);

    toast({ title: 'Loan disbursed', description: `${loan.loan_number} is now active.` });
    logAudit({ action: 'approve', entityType: 'loans', entityId: loan.id, details: { loan_number: loan.loan_number, stage: 'disbursed' }, userId: profile?.id ?? null });
    // Disbursement had no notification at all before this — Approve/Decline
    // both already announce themselves, this was the missing third leg.
    notifyRoles(['branch_manager', 'administrator'], {
      type: 'loan_disbursed',
      title: 'Loan Disbursed',
      message: `Loan ${loan.loan_number} for ${disbursedCustomerName} was disbursed and is now active.`,
      url: `/loans/${loan.id}`,
    }, loan.branch_id);
    // A missing account code, or the connection failure caught above, both
    // mean a real peso amount silently never made it into the ledger —
    // surface that immediately instead of leaving an incomplete-looking (or
    // entirely missing) journal entry for someone to notice later.
    if (!ledgerResult) {
      toast({
        title: 'Ledger entry not posted',
        description: `${loan.loan_number} was disbursed successfully, but a connection issue stopped the journal entry from being created. Open this loan again and use "Post Journal Entry" to retry.`,
        variant: 'destructive',
      });
    } else if (ledgerResult.missingCodes.length > 0) {
      toast({
        title: 'Ledger entry incomplete',
        description: `Could not find account(s) ${ledgerResult.missingCodes.join(', ')} in the Chart of Accounts — those amounts were not posted. Check Chart of Accounts and re-post manually if needed.`,
        variant: 'destructive',
      });
    }
    setDisbursing(false);
    router.push(`/loans/${loan.id}/voucher`);
  }

  async function handleDecline() {
    if (!declineReason.trim()) return;
    setDeclining(true);
    const { error } = await supabase
      .from('loans')
      .update({ status: 'declined', decline_reason: declineReason.trim() })
      .eq('id', loan.id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      const customerName = `${loan.customers?.first_name ?? ''} ${loan.customers?.last_name ?? ''}`.trim();
      notifyRoles(['branch_manager', 'administrator'], {
        type: 'loan_declined',
        title: 'Loan Declined',
        message: `Loan ${loan.loan_number} for ${customerName} was declined. Reason: ${declineReason.trim()}`,
        url: `/loans/${loan.id}`,
      }, loan.branch_id);
      toast({ title: 'Loan declined', description: `${loan.loan_number} has been declined.` });
      logAudit({ action: 'reject', entityType: 'loans', entityId: loan.id, details: { loan_number: loan.loan_number, reason: declineReason.trim() }, userId: profile?.id ?? null });
      setDeclineOpen(false);
      setDeclineReason('');
      loadLoan();
    }
    setDeclining(false);
  }

  const writeOffReasonLabels: Record<string, string> = {
    deceased: 'Customer deceased',
    missing: 'Customer missing',
    sued: 'Sent to legal / sued',
    other: 'Other',
  };

  // Sets status to 'written_off' — that alone drops this loan out of every
  // "active loans" query across the app (Dashboard, Overdue by Area, the
  // Payments loan picker, Reports all filter on status). Its home from here
  // on is /write-off/[id] — full details, payment history, and its own
  // Record Payment flow (postJournalEntry there Debits cash and Credits
  // Miscellaneous Income, not Loans Receivable, since it's no longer
  // counted as a receivable). See supabase/add_loan_write_off.sql.
  async function handleWriteOff() {
    setWritingOff(true);
    const reasonText = writeOffReason === 'other'
      ? (writeOffNotes.trim() || 'Other')
      : `${writeOffReasonLabels[writeOffReason]}${writeOffNotes.trim() ? ` — ${writeOffNotes.trim()}` : ''}`;
    const { error } = await supabase
      .from('loans')
      .update({
        status: 'written_off',
        written_off_at: new Date().toISOString(),
        written_off_by: profile?.id ?? null,
        written_off_reason: reasonText,
      })
      .eq('id', loan.id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      // No explicit logAudit() call here — this UPDATE is already captured
      // automatically by the log_audit_trail() DB trigger (full before/after
      // diff, including the status/reason change), same as every other plain
      // table mutation. logAudit() is reserved for the handful of things a
      // trigger can't see (login/logout, approve/reject labels) — see its
      // own comment in lib/audit-log.ts.

      // Standard bad-debt write-off entry, posted immediately (not
      // deferred to a recovery payment like write-off/[id]/page.tsx's
      // Miscellaneous Income entries) — Kat's Sep 11 follow-up, confirmed
      // against Filomina Valdoz's write-off (₱19,650.00 remaining balance,
      // same amount both sides):
      //   Debit  Doubtful Accounts Expense
      //   Credit Loans Receivable
      // for whatever the loan's remaining balance is at this exact moment
      // — not the original principal, just what's actually still
      // outstanding. Resolved by NAME (see supabase/add_doubtful_accounts_expense.sql)
      // never a hardcoded code — the same '5040' collision lesson as
      // Incentives Expense elsewhere this session.
      // Wrapped in try/catch — resolveBranchAccountCode has no error
      // handling of its own (unlike postJournalEntry, which never throws),
      // so a hard connection failure during these lookups used to
      // propagate straight out of this function uncaught, skipping not
      // just the ledger entry but the cleanup below it too (closing this
      // dialog, resetting state, navigating away, clearing the loading
      // spinner) — leaving the dialog looking stuck open with no
      // explanation, even though the write-off itself had already saved
      // for real a few lines up. Same class of gap as the loan
      // disbursement flow above (see LN-2026-255256, Sep 22 2026).
      let branchName: string | null = null;
      let receivableCode: string | null = null;
      let doubtfulCode: string | null = null;
      let ledgerResult: { ok: boolean; missingCodes: string[] } | null = null;
      let ledgerConnectionFailed = false;
      try {
        branchName = loan.branches?.name ?? null;
        [receivableCode, doubtfulCode] = await Promise.all([
          resolveBranchAccountCode('Loans Receivable', loan.branch_id, branchName),
          resolveBranchAccountCode('Doubtful Accounts Expense', loan.branch_id, branchName),
        ]);
        if (receivableCode && doubtfulCode) {
          ledgerResult = await postJournalEntry({
            entryDate: todayStr(),
            description: `Loan write-off — ${loan.loan_number}`,
            source: 'write_off',
            sourceId: loan.id,
            createdBy: profile?.id ?? null,
            branchId: loan.branch_id ?? null,
            lines: [
              { accountCode: doubtfulCode, debit: Number(loan.remaining_balance), memo: reasonText },
              { accountCode: receivableCode, credit: Number(loan.remaining_balance), memo: `Write-off — ${loan.loan_number}` },
            ],
          });
        }
      } catch {
        ledgerConnectionFailed = true;
      }
      if (ledgerConnectionFailed) {
        toast({
          title: 'Loan written off, but ledger entry not posted',
          description: `A connection issue stopped the journal entry from being created. Check Journal Entries for ${loan.loan_number} and post it manually if it's missing.`,
          variant: 'destructive',
        });
      } else if (!receivableCode || !doubtfulCode) {
        toast({
          title: 'Loan written off, but ledger entry not posted',
          description: `Could not find ${!doubtfulCode ? 'a Doubtful Accounts Expense' : 'the Loans Receivable'} account in the Chart of Accounts${branchName ? ` for ${branchName}` : ''}. Post the entry manually in Journal Entries.`,
          variant: 'destructive',
        });
      } else if (!ledgerResult?.ok) {
        toast({
          title: 'Loan written off, but ledger entry not posted',
          description: `Missing account: ${ledgerResult?.missingCodes.join(', ') || 'unknown'}. Post the entry manually in Journal Entries.`,
          variant: 'destructive',
        });
      } else {
        toast({ title: 'Loan written off', description: `${loan.loan_number} has been moved to Write-Off.` });
      }

      setWriteOffOpen(false);
      setWriteOffNotes('');
      router.push(`/write-off/${loan.id}`);
    }
    setWritingOff(false);
  }

  // Print the Payment History list, Interest(16%)/Principal(84%) breakdown
  // included — Kat's Sep 11 request. Same popup-window-plus-image approach
  // already used by the Payment Receipt's own print button.
  async function handlePrintHistory() {
    if (!historyPrintRef.current) return;
    setPrintingHistory(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(historyPrintRef.current, { backgroundColor: '#ffffff', scale: 2 });
      const dataUrl = canvas.toDataURL('image/png');
      const printWindow = window.open('', '_blank', 'width=900,height=1000');
      if (!printWindow) {
        toast({ title: 'Print blocked', description: 'Please allow pop-ups for this site to print', variant: 'destructive' });
        return;
      }
      printWindow.document.write(`
        <html>
          <head><title>Payment History ${loan.loan_number}</title><style>@page { size: auto; margin: 0; }</style></head>
          <body style="margin:0;display:flex;justify-content:center;padding:24px;background:#fff;">
            <img src="${dataUrl}" style="max-width:100%;" onload="window.print()" />
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.onafterprint = () => printWindow.close();
    } catch (err: any) {
      toast({ title: 'Print failed', description: err?.message ?? 'Could not generate the payment history for printing', variant: 'destructive' });
    }
    setPrintingHistory(false);
  }

  async function handleAddCollateral(e: React.FormEvent) {
    e.preventDefault();
    setSavingCollateral(true);
    const { error } = await supabase.from('collateral').insert({
      loan_id: loan.id,
      customer_id: loan.customer_id,
      collateral_type: collateralForm.collateral_type,
      reference_number: collateralForm.reference_number || null,
      description: collateralForm.description || null,
      notes: collateralForm.notes || null,
      created_by: profile?.id ?? null,
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Collateral item recorded' });
      setCollateralDialogOpen(false);
      setCollateralForm({ collateral_type: 'orcr', reference_number: '', description: '', notes: '' });
      loadLoan();
    }
    setSavingCollateral(false);
  }

  function openRelease(item: any) {
    setReleaseTarget(item);
    setReleasedTo('');
  }

  async function handleConfirmRelease() {
    if (!releaseTarget || !releasedTo.trim()) return;
    setReleasingCollateral(true);
    const { error } = await supabase.from('collateral').update({
      status: 'released',
      released_date: todayStr(),
      released_to: releasedTo.trim(),
    }).eq('id', releaseTarget.id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Collateral marked as released' });
      setReleaseTarget(null);
      loadLoan();
    }
    setReleasingCollateral(false);
  }

  const collateralTypeLabel = (t: string) => t === 'orcr' ? 'ORCR' : t === 'bank_check' ? 'Bank Check' : 'Other';

  return (
    <div className="space-y-6">
      <PageHeader title={loan.loan_number} description="Loan details and payment history">
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        {successorLoan && (
          <Link prefetch={false} href={`/loans/${successorLoan.id}`}>
            <Button size="sm">
              <ArrowRight className="w-4 h-4 mr-2" />
              View Renewed Loan ({successorLoan.loan_number})
            </Button>
          </Link>
        )}
        {!isCashier && (loan.status === 'active' || loan.status === 'overdue') && (
          <Link prefetch={false} href={`/payments?loan=${loan.id}`}>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Post Payment
            </Button>
          </Link>
        )}
        {!isCashier && !loansReadOnly && loan.status !== 'renewed' && loan.status !== 'written_off' && (
          <Button size="sm" variant="outline" onClick={openRenew} disabled={!canRenew}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Renew Loan
          </Button>
        )}
        {loan.status === 'pending' && canApprove && (
          <>
            <Button size="sm" onClick={openApprove}>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Approve
            </Button>
            <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => { setDeclineOpen(true); setDeclineReason(''); }}>
              Decline
            </Button>
          </>
        )}
        {loan.status === 'approved' && canDisburse && (
          <Button size="sm" onClick={handleDisburse} disabled={disbursing}>
            {disbursing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Banknote className="w-4 h-4 mr-2" />}
            Disburse
          </Button>
        )}
        {/* A disbursed loan whose ledger entry never posted (connection
            drop mid-disbursement, worse during high-traffic stretches like
            month-end) — self-service retry instead of a manual SQL
            backfill each time. See postDisbursementLedgerEntry. */}
        {openPredecessor && canDisburse && (
          <Button size="sm" variant="outline" className="text-destructive hover:text-destructive border-destructive/40" onClick={handleClosePreviousLoan} disabled={closingPredecessor}>
            {closingPredecessor ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <AlertTriangle className="w-4 h-4 mr-2" />}
            Close Previous Loan ({openPredecessor.loan_number})
          </Button>
        )}
        {hasJournalEntry === false && canDisburse && (
          <Button size="sm" variant="outline" className="text-destructive hover:text-destructive border-destructive/40" onClick={handlePostMissingJournalEntry} disabled={postingLedger}>
            {postingLedger ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <AlertTriangle className="w-4 h-4 mr-2" />}
            Post Journal Entry
          </Button>
        )}
        {(loan.disbursed_at || loan.approved_at) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                <FileText className="w-4 h-4 mr-2" />
                Documents
                <ChevronDown className="w-4 h-4 ml-2" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {loan.disbursed_at && (
                <DropdownMenuItem asChild>
                  <Link prefetch={false} href={`/loans/${loan.id}/voucher`}>
                    <Banknote className="w-4 h-4 mr-2" />
                    View Voucher
                  </Link>
                </DropdownMenuItem>
              )}
              {loan.approved_at && (
                <DropdownMenuItem asChild>
                  <Link prefetch={false} href={`/loans/${loan.id}/agreement`}>
                    <FileText className="w-4 h-4 mr-2" />
                    View Agreement
                  </Link>
                </DropdownMenuItem>
              )}
              {loan.approved_at && (
                <DropdownMenuItem asChild>
                  <Link prefetch={false} href={`/loans/${loan.id}/undertaking`}>
                    <FileText className="w-4 h-4 mr-2" />
                    View Undertaking
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {loan.status === 'declined' && !loan.reapplied && !isCashier && !loansReadOnly && (
          <Button size="sm" onClick={handleReapply} disabled={reapplying}>
            {reapplying ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
            Re-apply
          </Button>
        )}
        {loan.status !== 'declined' && (
          <Button size="sm" variant="outline" onClick={openSchedule}>
            <CalendarDays className="w-4 h-4 mr-2" />
            Calendar
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={openPastLoans}>
          <History className="w-4 h-4 mr-2" />
          Past Loans
        </Button>
        {canWriteOff && (loan.status === 'active' || loan.status === 'overdue') && (
          <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => { setWriteOffOpen(true); setWriteOffReason('deceased'); setWriteOffNotes(''); }}>
            <Ban className="w-4 h-4 mr-2" />
            Write Off
          </Button>
        )}
        {loan.status === 'written_off' && (
          <Link prefetch={false} href={`/write-off/${loan.id}`}>
            <Button size="sm" variant="outline">
              <Ban className="w-4 h-4 mr-2" />
              View in Write-Off
            </Button>
          </Link>
        )}
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Loan info */}
        <Card className="glass-card border-border lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Landmark className="w-5 h-5" />
              Loan Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Status:</span>
              <Badge variant={loan.status === 'active' ? 'default' : loan.status === 'overdue' || loan.status === 'declined' ? 'destructive' : 'secondary'}>{statusLabel(loan.status)}</Badge>
            </div>
            {loan.status === 'declined' && loan.decline_reason && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                <p className="text-xs font-medium text-destructive mb-1">Reason for decline</p>
                <p className="text-sm">{loan.decline_reason}</p>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Loan Type:</span>
              <span className="font-medium">{loan.loan_types?.name ?? 'Custom'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Principal:</span>
              <span className="font-medium">{formatCurrency(loan.amount)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Interest ({loan.interest_rate}%):</span>
              <span className="font-medium">{formatCurrency(loan.interest_amount)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Service Fee:</span>
              <span className="font-medium text-warning">{formatCurrency(loan.service_fee)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">First Payment (deducted):</span>
              <span className="font-medium text-warning">{formatCurrency(dailyAmount)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Release Amount:</span>
              <span className="font-medium text-success">{formatCurrency(loan.release_amount)}</span>
            </div>
            <div className="flex justify-between text-sm pt-2 border-t border-border">
              <span className="text-muted-foreground">Total Payable:</span>
              <span className="font-bold text-primary">{formatCurrency(loan.total_payable)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Remaining Balance:</span>
              <span className="font-bold text-destructive">{formatCurrency(loan.remaining_balance)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Release Date:</span>
              <span>{formatDate(loan.release_date)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Due Date:</span>
              <span>{formatDate(loan.due_date)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Term:</span>
              <span>{loan.term_days} days</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Daily Payment:</span>
              <span className="font-medium">{formatCurrency(dailyAmount)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Customer & Collector */}
        <Card className="glass-card border-border lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Customer & Assignment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm">
              <p className="text-muted-foreground">Customer</p>
              <p className="font-medium">{loan.customers?.first_name} {loan.customers?.last_name}</p>
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground">Phone</p>
              <p>{loan.customers?.phone ?? '—'}</p>
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground">Address</p>
              <p>{loan.customers?.address ?? '—'}{loan.customers?.barangay ? `, Brgy. ${loan.customers.barangay}` : ''}</p>
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground">Collector</p>
              <p className="font-medium">{loan.collectors?.profiles?.full_name ?? '—'}</p>
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground">Branch</p>
              <p>{loan.branches?.name ?? '—'}</p>
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground">Area</p>
              <p>{loan.areas?.name ?? '—'}</p>
            </div>
          </CardContent>
        </Card>

        {/* Payment history */}
        <Card className="glass-card border-border lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="w-5 h-5" />
                Payment History
              </CardTitle>
              <CardDescription>{payments.length} payments</CardDescription>
            </div>
            {payments.length > 0 && (
              <Button variant="outline" size="sm" onClick={handlePrintHistory} disabled={printingHistory}>
                {printingHistory ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Printer className="w-4 h-4 mr-2" />}
                Print
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No payments yet</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {payments.map(p => (
                  <div key={p.id} className="flex items-center justify-between gap-2 p-3 rounded-lg bg-secondary/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{formatCurrency(p.amount_paid)}</p>
                      <p className="text-xs text-muted-foreground truncate">{formatDate(p.payment_date)} {p.receipts?.or_number ? `• ${p.receipts.or_number}` : ''}</p>
                      {/* Flat 16% interest / 84% principal split of THIS
                          payment — informational, Kat's Sep 11 request.
                          Deliberately not tied to the loan's own
                          interest_rate/total_payable, just a fixed
                          percentage of whatever this one payment was. */}
                      <p className="text-xs text-muted-foreground truncate">
                        Interest: {formatCurrency(Number(p.amount_paid) * 0.16)} · Principal: {formatCurrency(Number(p.amount_paid) * 0.84)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Badge variant="secondary" className="text-success">{formatCurrency(p.remaining_balance)}</Badge>
                      <Button variant="ghost" size="icon" title="View receipt" onClick={() => setReceiptData(buildReceiptDataForThisLoan(p))}>
                        <Receipt className="w-4 h-4" />
                      </Button>
                      {isAdmin && (
                        <Button variant="ghost" size="icon" title="Delete payment" onClick={() => setDeletePaymentTarget(p)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Collateral */}
      <Card className="glass-card border-border">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              Collateral
            </CardTitle>
            <CardDescription>{collateral.length} item{collateral.length !== 1 ? 's' : ''} on file (ORCR / Bank Checks)</CardDescription>
          </div>
          {canManageCollateral && (
            <Button size="sm" variant="outline" onClick={() => setCollateralDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Collateral
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {collateral.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No collateral recorded for this loan</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Reference #</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Held Date</TableHead>
                  {canManageCollateral && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {collateral.map(c => (
                  <TableRow key={c.id}>
                    <TableCell className="text-sm font-medium">{collateralTypeLabel(c.collateral_type)}</TableCell>
                    <TableCell className="text-sm">{c.reference_number ?? '—'}</TableCell>
                    <TableCell className="text-sm">{c.description ?? '—'}</TableCell>
                    <TableCell><Badge variant={c.status === 'released' ? 'secondary' : 'default'} className="capitalize">{c.status}</Badge></TableCell>
                    <TableCell className="text-sm">{formatDate(c.held_date)}</TableCell>
                    {canManageCollateral && (
                      <TableCell className="text-right">
                        {c.status === 'held' && (
                          <Button variant="outline" size="sm" onClick={() => openRelease(c)}>Release</Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Renewal info */}
      {loan.status === 'active' && !isCollector && (
        <Card className="glass-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center">
                <RefreshCw className="w-5 h-5 text-warning" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">Loan Renewal</p>
                <p className="text-xs text-muted-foreground">
                  Remaining balance must be at most 40% of total payable ({formatCurrency(offsetRequired)}) before renewal. Current balance: {formatCurrency(loan.remaining_balance)}
                </p>
              </div>
              <Badge variant={canRenew ? 'default' : 'secondary'}>
                {canRenew ? 'Eligible' : 'Not eligible'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment calendar */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">Payment Calendar</DialogTitle>
            <DialogDescription className="text-base">
              {formatCurrency(dailyAmount)} due per day (current loan), covering {formatDate(chainStart)} to {formatDate(chainEnd)}
              {chainLoans.length > 1 && ` across ${chainLoans.length} renewals`}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-success/20 border border-success" /> Paid</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-primary/10 border border-primary/30" /> Due</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-destructive/20 border border-destructive" /> Unpaid</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-muted" /> Outside term</span>
          </div>

          <div className="flex items-center justify-between mb-2">
            <Button type="button" variant="outline" size="icon" className="h-10 w-10"
              onClick={() => setScheduleMonth(new Date(scheduleMonth.getFullYear(), scheduleMonth.getMonth() - 1, 1))}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <p className="text-lg font-semibold">
              {scheduleMonth.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}
            </p>
            <Button type="button" variant="outline" size="icon" className="h-10 w-10"
              onClick={() => setScheduleMonth(new Date(scheduleMonth.getFullYear(), scheduleMonth.getMonth() + 1, 1))}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="text-sm font-medium text-muted-foreground py-1.5">{d}</div>
            ))}
            {getMonthGrid(scheduleMonth).map(({ date, inCurrentMonth }, i) => {
              const inTerm = inCurrentMonth && isWithinLoanTerm(date);
              const info = inTerm ? dayStatuses.get(dateKey(date)) : undefined;
              return (
                <div
                  key={i}
                  className={`relative rounded-lg py-3 text-sm ${
                    !inCurrentMonth ? 'text-muted-foreground/30' :
                    info?.status === 'paid' ? 'bg-success/10 text-success font-medium' :
                    info?.status === 'unpaid' ? 'bg-destructive/10 text-destructive font-medium' :
                    info?.status === 'due' ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground'
                  }`}
                >
                  {info?.status === 'paid' && <Check className="w-3 h-3 absolute top-1 right-1" />}
                  <p className="text-base">{date.getDate()}</p>
                  {info?.status === 'nocollect' ? (
                    <p className="text-[10px] leading-tight mt-0.5">No collection</p>
                  ) : info && (
                    <p className="text-xs leading-tight mt-0.5">{formatCurrency(info.amount)}</p>
                  )}
                </div>
              );
            })}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setScheduleOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Renew loan — same pending/approve workflow as a new loan */}
      <Dialog open={renewOpen} onOpenChange={setRenewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Renew {loan.loan_number}</DialogTitle>
            <DialogDescription>Submit a renewal for {loan.customers?.first_name} {loan.customers?.last_name} — a Branch Manager must approve it before it becomes active</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitRenew} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Computation on the left */}
              <div className="rounded-xl border border-border p-4">
                {renewForm.amount ? (() => {
                  const details = computeLoanDetails(Number(renewForm.amount), Number(renewForm.interest_rate), Number(renewForm.term_days));
                  const autoDaily = Number(renewForm.term_days) > 0 ? details.totalPayable / Number(renewForm.term_days) : 0;
                  const regularDaily = Number(renewForm.daily_payment) > 0 ? Number(renewForm.daily_payment) : autoDaily;
                  const offsetBalance = Number(loan.remaining_balance);
                  const adjustedReleaseAmount = Math.max(0, details.releaseAmount - offsetBalance);
                  const totalDeduction = details.serviceFee + offsetBalance;
                  return (
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-muted-foreground">Loan Amount:</span><span className="font-medium">{formatCurrency(Number(renewForm.amount))}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Interest:</span><span className="font-medium">{formatCurrency(details.interestAmount)}</span></div>
                      <div className="flex justify-between pt-2 border-t border-border"><span className="text-muted-foreground">Total Payable:</span><span className="font-bold text-primary">{formatCurrency(details.totalPayable)}</span></div>
                      <div className="flex justify-between pt-2 border-t border-border"><span className="text-muted-foreground">Daily Payment:</span><span className="font-medium">{formatCurrency(regularDaily)}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Service Fee:</span><span className="font-medium text-warning">-{formatCurrency(details.serviceFee)}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Offset Balance:</span><span className="font-medium text-warning">-{formatCurrency(offsetBalance)}</span></div>
                      <div className="flex justify-between pt-2 border-t border-border"><span className="text-muted-foreground">Total Deduction:</span><span className="font-medium">-{formatCurrency(totalDeduction)}</span></div>
                      <div className="flex justify-between pt-2 border-t border-border"><span className="text-muted-foreground">Release Amount:</span><span className="font-bold text-success">{formatCurrency(adjustedReleaseAmount)}</span></div>
                    </div>
                  );
                })() : (
                  <p className="text-sm text-muted-foreground text-center py-8">Enter a loan amount to see the computation</p>
                )}
              </div>

              {/* Form fields on the right */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Customer</Label>
                  <div className="flex h-10 w-full items-center rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm text-muted-foreground">
                    {loan.customers?.first_name} {loan.customers?.last_name}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Loan Amount (₱) *</Label>
                    <Input type="number" required value={renewForm.amount} onChange={(e) => setRenewForm({ ...renewForm, amount: e.target.value })} />
                    {loan.customers?.max_loan_limit != null && (() => {
                      const overLimit = renewForm.amount && Number(renewForm.amount) > loan.customers.max_loan_limit;
                      return (
                        <p className={`text-xs ${overLimit ? 'text-destructive' : 'text-muted-foreground'}`}>
                          Customer's max loan limit: {formatCurrency(loan.customers.max_loan_limit)}
                        </p>
                      );
                    })()}
                  </div>
                  <div className="space-y-2">
                    <Label>Interest Rate (%)</Label>
                    <Input type="number" value={renewForm.interest_rate} onChange={(e) => setRenewForm({ ...renewForm, interest_rate: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Term (Days)</Label>
                    <Input type="number" value={renewForm.term_days} onChange={(e) => setRenewForm({ ...renewForm, term_days: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Release Date</Label>
                    <Input type="date" value={renewForm.release_date} onChange={(e) => setRenewForm({ ...renewForm, release_date: e.target.value })} />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label>Daily Payment (₱)</Label>
                    {(() => {
                      const details = renewForm.amount ? computeLoanDetails(Number(renewForm.amount), Number(renewForm.interest_rate), Number(renewForm.term_days)) : null;
                      const autoDaily = details && Number(renewForm.term_days) > 0 ? details.totalPayable / Number(renewForm.term_days) : 0;
                      return (
                        <>
                          <Input
                            type="number"
                            value={renewForm.daily_payment}
                            onChange={(e) => setRenewForm({ ...renewForm, daily_payment: e.target.value })}
                            placeholder={autoDaily ? `Auto: ${formatCurrency(autoDaily)}` : '0.00'}
                          />
                          <p className="text-xs text-muted-foreground">
                            How much the customer will pay per collection day on this renewed loan. The Offset Balance ({formatCurrency(loan.remaining_balance)} — the previous loan's full remaining balance) is carried in separately and is automatically deducted from the Release Amount.
                          </p>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenewOpen(false)}>Cancel</Button>
              <Button
                type="submit"
                disabled={renewing || !renewForm.amount}
              >
                {renewing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Submit for Approval
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approve loan — simple confirmation, with a max-loan-limit check */}
      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Approve {loan.loan_number}</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve this loan for {loan.customers?.first_name} {loan.customers?.last_name}?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label className="text-sm">Submitted Documents</Label>
            {customerDocuments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No documents uploaded for this customer yet.</p>
            ) : (
              <div className="space-y-1.5">
                {customerDocuments.map(d => (
                  <div key={d.id} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-secondary/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{d.file_name ?? d.document_type}</p>
                      <p className="text-xs text-muted-foreground capitalize">{d.document_type.replace(/_/g, ' ')}</p>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewDoc(d)}>View</Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm">Approved Amount (₱)</Label>
              <Input
                type="number"
                value={approveAmount}
                onChange={(e) => setApproveAmount(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Requested: {formatCurrency(loan.amount)} · Customer's max limit: {formatCurrency(loan.customers?.max_loan_limit ?? 0)}
              </p>
            </div>
            <div className="space-y-2">
              <Label className="text-sm">Daily Payment (₱)</Label>
              <Input
                type="number"
                value={approveDailyPayment}
                onChange={(e) => setApproveDailyPayment(e.target.value)}
                className={dailyPaymentTooLow ? 'border-destructive focus-visible:ring-destructive' : undefined}
              />
              {dailyPaymentTooLow ? (
                <p className="text-xs text-destructive">
                  Must be at least {formatCurrency(minDailyPayment)} ({formatCurrency(approveAmountNum)} ÷ {loan.term_days} days) to fully collect the loan within its term.{' '}
                  <button type="button" className="underline" onClick={() => setApproveDailyPayment(String(Math.round(minDailyPayment * 100) / 100))}>
                    Use minimum
                  </button>
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Minimum {formatCurrency(minDailyPayment)} for this amount/term — you can set it higher.</p>
              )}
            </div>
          </div>

          <Button
            type="button" variant="outline" size="sm" className="w-fit"
            disabled={!loan.release_date || !loan.due_date || approveAmountNum <= 0}
            onClick={openPreviewSchedule}
          >
            <CalendarDays className="w-4 h-4 mr-2" />
            Preview Payment Calendar
          </Button>

          {exceedsLimit && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
              <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 space-y-2">
                <p className="text-sm text-destructive">
                  {formatCurrency(approveAmountNum)} exceeds {loan.customers?.first_name}'s max loan limit of {formatCurrency(loan.customers?.max_loan_limit ?? 0)}.
                  {isAdmin
                    ? " Either raise the customer's limit to match, or approve at their current limit instead."
                    : " You can request a limit increase from an Administrator, or lower the approved amount to their current limit instead."}
                </p>
                {pendingLimitRequest && pendingLimitRequest.status === 'pending' ? (
                  <p className="text-xs font-medium text-warning">
                    A request to raise the limit to {formatCurrency(pendingLimitRequest.requested_limit)} is pending Administrator approval.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {isAdmin ? (
                      <Button type="button" size="sm" variant="outline" disabled={bumpingLimit || approving} onClick={handleBumpLimit}>
                        {bumpingLimit && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Set max loan limit to {formatCurrency(approveAmountNum)}
                      </Button>
                    ) : (
                      <Button type="button" size="sm" variant="outline" disabled={requestingLimit || approving} onClick={handleRequestLimitIncrease}>
                        {requestingLimit && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Request limit increase to {formatCurrency(approveAmountNum)}
                      </Button>
                    )}
                    <Button
                      type="button" size="sm" variant="outline" disabled={approving}
                      onClick={() => setApproveAmount(String(loan.customers?.max_loan_limit ?? 0))}
                    >
                      Approve at max limit ({formatCurrency(loan.customers?.max_loan_limit ?? 0)})
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setApproveOpen(false)}>Cancel</Button>
            <Button type="button" disabled={overLimit || approving || approveAmountNum <= 0 || dailyPaymentTooLow} onClick={handleConfirmApprove}>
              {approving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Approve Loan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview of the collection calendar for the amount/daily payment
          currently typed in the Approve dialog — not yet saved. */}
      <Dialog open={previewScheduleOpen} onOpenChange={setPreviewScheduleOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">Payment Calendar Preview</DialogTitle>
            <DialogDescription className="text-base">
              {formatCurrency(Number(approveDailyPayment) || 0)} due per day for {formatCurrency(approveAmountNum)}, covering {formatDate(loan.release_date)} to {formatDate(loan.due_date)}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-muted-foreground/20 border border-muted-foreground/40" /> Auto-settled (release day)</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-primary/10 border border-primary/30" /> Scheduled collection</span>
          </div>

          <div className="flex items-center justify-between mb-2">
            <Button type="button" variant="outline" size="icon" className="h-10 w-10"
              onClick={() => setPreviewScheduleMonth(new Date(previewScheduleMonth.getFullYear(), previewScheduleMonth.getMonth() - 1, 1))}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <p className="text-lg font-semibold">
              {previewScheduleMonth.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}
            </p>
            <Button type="button" variant="outline" size="icon" className="h-10 w-10"
              onClick={() => setPreviewScheduleMonth(new Date(previewScheduleMonth.getFullYear(), previewScheduleMonth.getMonth() + 1, 1))}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="text-sm font-medium text-muted-foreground py-1.5">{d}</div>
            ))}
            {getMonthGrid(previewScheduleMonth).map(({ date, inCurrentMonth }, i) => {
              const info = inCurrentMonth ? approvePreviewSchedule.get(dateKey(date)) : undefined;
              return (
                <div
                  key={i}
                  className={`relative rounded-lg py-3 text-sm ${
                    !inCurrentMonth ? 'text-muted-foreground/30' :
                    info?.isFirst ? 'bg-muted-foreground/10 text-muted-foreground font-medium' :
                    info ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground'
                  }`}
                >
                  <p className="text-base">{date.getDate()}</p>
                  {info && (
                    <p className="text-[10px] leading-tight mt-0.5">
                      {info.isFirst ? 'Auto-settled' : formatCurrency(info.amount)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPreviewScheduleOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Decline loan confirmation */}
      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline {loan.loan_number}</DialogTitle>
            <DialogDescription>
              Declining this loan application for {loan.customers?.first_name} {loan.customers?.last_name}. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Reason for declining *</Label>
            <Textarea
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="Explain why this loan is being declined — the Branch Manager will see this"
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclineOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={!declineReason.trim() || declining} onClick={handleDecline}>
              {declining && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Decline Loan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Write off confirmation */}
      <Dialog open={writeOffOpen} onOpenChange={setWriteOffOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Write Off {loan.loan_number}</DialogTitle>
            <DialogDescription>
              This moves {loan.customers?.first_name} {loan.customers?.last_name}&apos;s loan out of the normal
              receivable/overdue totals into its own Write-Off record — it stays fully visible and payable there,
              just no longer counted here. This cannot be undone from this page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Reason *</Label>
              <Select value={writeOffReason} onValueChange={setWriteOffReason}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="deceased">Customer deceased</SelectItem>
                  <SelectItem value="missing">Customer missing</SelectItem>
                  <SelectItem value="sued">Sent to legal / sued</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes {writeOffReason === 'other' ? '*' : '(optional)'}</Label>
              <Textarea
                value={writeOffNotes}
                onChange={(e) => setWriteOffNotes(e.target.value)}
                placeholder="Any extra detail worth keeping on record"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWriteOffOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={writingOff || (writeOffReason === 'other' && !writeOffNotes.trim())}
              onClick={handleWriteOff}
            >
              {writingOff && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Write Off Loan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Past Loans — every OTHER loan this same customer has had, so
          whoever's deciding on a new Request (or just checking on an
          existing one) can see their repayment track record at a glance. */}
      <Dialog open={pastLoansOpen} onOpenChange={setPastLoansOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Past Loans — {loan.customers?.first_name} {loan.customers?.last_name}</DialogTitle>
            <DialogDescription>Every other loan on record for this customer, most recent first.</DialogDescription>
          </DialogHeader>
          {loadingPastLoans ? (
            <div className="flex items-center justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : pastLoans.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-10">No other loans on record for this customer — this is their first.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto -mx-1 px-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loan #</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Release</TableHead>
                    <TableHead>Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pastLoans.map((l) => (
                    <TableRow key={l.id} className="cursor-pointer hover:bg-secondary/50" onClick={() => { setPastLoansOpen(false); router.push(`/loans/${l.id}`); }}>
                      <TableCell className="font-medium text-sm">{l.loan_number}</TableCell>
                      <TableCell>
                        <Badge variant={l.status === 'active' ? 'default' : l.status === 'overdue' || l.status === 'declined' ? 'destructive' : 'secondary'}>{statusLabel(l.status)}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{formatCurrency(l.amount)}</TableCell>
                      <TableCell className="text-sm">{formatCurrency(l.remaining_balance)}</TableCell>
                      <TableCell className="text-sm">{formatDate(l.release_date)}</TableCell>
                      <TableCell className="text-sm">{formatDate(l.due_date)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPastLoansOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add collateral */}
      <Dialog open={collateralDialogOpen} onOpenChange={setCollateralDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Collateral</DialogTitle>
            <DialogDescription>Record an item held against {loan.customers?.first_name} {loan.customers?.last_name}'s loan</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCollateral} className="space-y-4">
            <div className="space-y-2">
              <Label>Type *</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={collateralForm.collateral_type}
                onChange={(e) => setCollateralForm({ ...collateralForm, collateral_type: e.target.value })}
                required
              >
                <option value="orcr">ORCR</option>
                <option value="bank_check">Bank Check</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Reference Number</Label>
              <Input value={collateralForm.reference_number} onChange={(e) => setCollateralForm({ ...collateralForm, reference_number: e.target.value })} placeholder="e.g. plate/chassis number or check number" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={collateralForm.description} onChange={(e) => setCollateralForm({ ...collateralForm, description: e.target.value })} placeholder="e.g. 2019 Honda Click 125i, red" />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={collateralForm.notes} onChange={(e) => setCollateralForm({ ...collateralForm, notes: e.target.value })} rows={3} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCollateralDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={savingCollateral}>
                {savingCollateral && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Release collateral */}
      <Dialog open={!!releaseTarget} onOpenChange={(open) => !open && setReleaseTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Release Collateral</DialogTitle>
            <DialogDescription>
              Confirm release of {releaseTarget ? collateralTypeLabel(releaseTarget.collateral_type) : ''} {releaseTarget?.reference_number ? `(${releaseTarget.reference_number})` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Released To *</Label>
            <Input value={releasedTo} onChange={(e) => setReleasedTo(e.target.value)} placeholder="Name of person receiving the item" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseTarget(null)}>Cancel</Button>
            <Button disabled={!releasedTo.trim() || releasingCollateral} onClick={handleConfirmRelease}>
              {releasingCollateral && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Confirm Release
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DocumentPreviewDialog doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      <PaymentReceiptDialog receiptData={receiptData} onClose={() => setReceiptData(null)} />

      <Dialog open={!!deletePaymentTarget} onOpenChange={(open) => !open && setDeletePaymentTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Payment</DialogTitle>
            <DialogDescription>
              This will remove the payment of {deletePaymentTarget && formatCurrency(deletePaymentTarget.amount_paid)} and restore it to the loan's remaining balance. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletePaymentTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeletePayment} disabled={deletingPayment}>
              {deletingPayment && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hidden printable Payment History, Interest(16%)/Principal(84%)
          breakdown included — see handlePrintHistory. Portaled onto <body>
          so no ancestor layout affects the capture. Oldest first, like a
          running ledger — the on-screen list above is newest-first. */}
      {typeof document !== 'undefined' && loan && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, opacity: 0, pointerEvents: 'none', zIndex: -1 }}>
          <div ref={historyPrintRef} style={{ width: 850, background: '#fff', color: '#111', padding: 36, fontFamily: '"Times New Roman", Calibri, serif' }}>
            <div style={{ textAlign: 'center', borderBottom: '3px solid #000', paddingBottom: 10, marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 20, color: '#1F4E79' }}>{COMPANY_NAME_DISPLAY}</div>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#1F4E79' }}>{getDocumentBranding(loan.branches?.name).headerAddress.toUpperCase()}</div>
              <div style={{ fontWeight: 700, fontSize: 22, marginTop: 12 }}>Payment History</div>
            </div>
            <table style={{ width: '100%', fontSize: 13, marginBottom: 16 }}>
              <tbody>
                <tr>
                  <td style={{ padding: '2px 0' }}><strong>Loan #:</strong> {loan.loan_number}</td>
                  <td style={{ padding: '2px 0', textAlign: 'right' }}><strong>Customer:</strong> {loan.customers?.first_name} {loan.customers?.last_name}</td>
                </tr>
                <tr>
                  <td style={{ padding: '2px 0' }}><strong>Branch:</strong> {loan.branches?.name ?? '—'}</td>
                  <td style={{ padding: '2px 0', textAlign: 'right' }}><strong>Printed:</strong> {formatDate(todayStr())}</td>
                </tr>
              </tbody>
            </table>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr>
                  {['Date', 'OR #', 'Amount Paid', 'Interest (16%)', 'Principal (84%)', 'Balance'].map(h => (
                    <th key={h} style={{ border: '1px solid #000', padding: '6px 8px', background: '#F3F4F6', textAlign: h === 'Date' || h === 'OR #' ? 'left' : 'right' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payments.slice().sort((a, b) => (a.payment_date ?? '').localeCompare(b.payment_date ?? '') || (a.created_at ?? '').localeCompare(b.created_at ?? '')).map(p => (
                  <tr key={p.id}>
                    <td style={{ border: '1px solid #000', padding: '5px 8px' }}>{formatDate(p.payment_date)}</td>
                    <td style={{ border: '1px solid #000', padding: '5px 8px', fontFamily: 'monospace' }}>{p.receipts?.or_number ?? '—'}</td>
                    <td style={{ border: '1px solid #000', padding: '5px 8px', textAlign: 'right' }}>{formatCurrency(Number(p.amount_paid))}</td>
                    <td style={{ border: '1px solid #000', padding: '5px 8px', textAlign: 'right' }}>{formatCurrency(Number(p.amount_paid) * 0.16)}</td>
                    <td style={{ border: '1px solid #000', padding: '5px 8px', textAlign: 'right' }}>{formatCurrency(Number(p.amount_paid) * 0.84)}</td>
                    <td style={{ border: '1px solid #000', padding: '5px 8px', textAlign: 'right' }}>{formatCurrency(Number(p.remaining_balance))}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={2} style={{ border: '1px solid #000', padding: '6px 8px', fontWeight: 700 }}>Total</td>
                  <td style={{ border: '1px solid #000', padding: '6px 8px', textAlign: 'right', fontWeight: 700 }}>{formatCurrency(payments.reduce((s, p) => s + Number(p.amount_paid), 0))}</td>
                  <td style={{ border: '1px solid #000', padding: '6px 8px', textAlign: 'right', fontWeight: 700 }}>{formatCurrency(payments.reduce((s, p) => s + Number(p.amount_paid), 0) * 0.16)}</td>
                  <td style={{ border: '1px solid #000', padding: '6px 8px', textAlign: 'right', fontWeight: 700 }}>{formatCurrency(payments.reduce((s, p) => s + Number(p.amount_paid), 0) * 0.84)}</td>
                  <td style={{ border: '1px solid #000', padding: '6px 8px' }}></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
