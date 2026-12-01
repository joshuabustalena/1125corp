'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { StatCard } from '@/components/dashboard/stat-card';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth-context';
import { seesAllBranches } from '@/lib/permissions';
import { supabase } from '@/lib/supabase/client';
import { formatCurrency, formatDate, exportToCSV, formatCustomerName, todayStr } from '@/lib/format';
import { selectAllRows } from '@/lib/db-chunk';
import { FileDown, Download, Loader2, TrendingUp, Receipt } from 'lucide-react';

export default function PaymentReportsPage() {
  const { toast } = useToast();
  const { profile } = useAuth();
  // Branch scope only (Admin Staff sees both branches, like Administrator).
  const allBranches = seesAllBranches(profile?.role_name);
  const [branches, setBranches] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [dateFilter, setDateFilter] = useState(todayStr());
  const [branchFilter, setBranchFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [branchResolved, setBranchResolved] = useState(false);
  const [optionsLoaded, setOptionsLoaded] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadFilterOptions();
  }, []);

  // Non-admin employees (Branch Manager, Cashier, Branch Field Collector) are
  // locked to their own assigned branch — no company-wide visibility.
  // Administrators keep the free Branch filter dropdown.
  useEffect(() => {
    if (!profile) return;
    if (!allBranches && profile.branch_id) {
      setBranchFilter(profile.branch_id);
    }
    setBranchResolved(true);
  }, [profile, allBranches]);

  // Wait for both the branch lock AND the customers list (needed to resolve
  // which customer IDs belong to that branch) before running the report —
  // otherwise it filters against an empty customers array and returns nothing.
  useEffect(() => {
    if (!branchResolved || !optionsLoaded) return;
    generateReport();
  }, [branchResolved, optionsLoaded]);

  async function loadFilterOptions() {
    const [b, a, c] = await Promise.all([
      supabase.from('branches').select('id, name').eq('status', 'active').order('name'),
      supabase.from('areas').select('id, name, branch_id').eq('status', 'active').order('name'),
      supabase.from('customers').select('id, first_name, last_name, branch_id, area_id').eq('status', 'active').order('last_name').order('first_name'),
    ]);
    setBranches(b.data ?? []);
    setAreas(a.data ?? []);
    setCustomers(c.data ?? []);
    setOptionsLoaded(true);
  }

  async function generateReport() {
    setLoading(true);

    // Scoped through an inner join on customers rather than an .in() over a
    // fetched id list — Balanga alone has 413 customers, and passing them
    // all as query parameters builds a ~15,000 character URL that fails
    // outright ('fetch failed'), leaving this whole report blank.

    // Paginated: with no date/customer/area/branch filter this is "every
    // payment ever", and PostgREST silently truncates a plain query at 1000
    // rows. `payments` passed that (1,077), so an unfiltered report was
    // quietly leaving rows out of both the table and its totals with nothing
    // on screen to say so.
    function buildQuery() {
      let query = supabase
        .from('payments')
        .select('*, customers!inner(first_name, last_name, branch_id, area_id, branches(name), areas(name)), loans(loan_number)')
        .order('payment_date', { ascending: false });

      if (dateFilter) {
        query = query.eq('payment_date', dateFilter);
      }
      if (customerFilter !== 'all') {
        query = query.eq('customer_id', customerFilter);
      } else if (areaFilter !== 'all') {
        query = query.eq('customers.area_id', areaFilter);
      } else if (branchFilter !== 'all') {
        query = query.eq('customers.branch_id', branchFilter);
      }
      return query;
    }

    try {
      // Same order as the Collection List (Kat, Dec 2026): within each day,
      // by area, then by customer "Last, First" alphabetically, so a day's
      // report reads down the collector's own sheet. Newest day first.
      const rows = await selectAllRows<any>(buildQuery);
      const nameOf = (p: any) => formatCustomerName(p.customers?.first_name, p.customers?.last_name);
      rows.sort((a, b) =>
        String(b.payment_date).localeCompare(String(a.payment_date))
        || (a.customers?.branches?.name ?? '').localeCompare(b.customers?.branches?.name ?? '')
        || (a.customers?.areas?.name ?? '').localeCompare(b.customers?.areas?.name ?? '', undefined, { numeric: true })
        || nameOf(a).localeCompare(nameOf(b)));
      setPayments(rows);
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message ?? 'Could not load the report', variant: 'destructive' });
      setPayments([]);
    }
    setLoading(false);
  }

  const total = payments.reduce((s, p) => s + Number(p.amount_paid), 0);
  const count = payments.length;

  const breakdown = (() => {
    const grouped: Record<string, { total: number; count: number }> = {};
    let categoryLabel = 'Branch';

    // Per-customer breakdown removed — only Branch/Area groupings remain.
    if (customerFilter !== 'all' || areaFilter !== 'all') {
      return null;
    } else if (branchFilter !== 'all') {
      categoryLabel = 'Area';
      payments.forEach(p => {
        const name = p.customers?.areas?.name ?? 'Unassigned';
        if (!grouped[name]) grouped[name] = { total: 0, count: 0 };
        grouped[name].total += Number(p.amount_paid);
        grouped[name].count++;
      });
    } else {
      categoryLabel = 'Branch';
      payments.forEach(p => {
        const name = p.customers?.branches?.name ?? 'Unassigned';
        if (!grouped[name]) grouped[name] = { total: 0, count: 0 };
        grouped[name].total += Number(p.amount_paid);
        grouped[name].count++;
      });
    }

    return {
      categoryLabel,
      rows: Object.entries(grouped)
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.total - a.total),
    };
  })();

  const branchLabel = branchFilter === 'all' ? 'All Branches' : branches.find(b => b.id === branchFilter)?.name ?? 'All Branches';
  const areaLabel = areaFilter === 'all' ? 'All Areas' : areas.find(a => a.id === areaFilter)?.name ?? 'All Areas';
  const customerLabel = customerFilter === 'all'
    ? 'All Customers'
    : (() => {
        const c = customers.find(c => c.id === customerFilter);
        return c ? `${c.first_name} ${c.last_name}` : 'All Customers';
      })();

  async function handleGeneratePdf() {
    if (!reportRef.current) return;
    setGeneratingPdf(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');
      const scale = 2;
      const canvas = await html2canvas(reportRef.current, {
        backgroundColor: '#ffffff',
        scale,
        width: 820,
        windowWidth: 820,
      });
      const imgData = canvas.toDataURL('image/png');
      // Convert from the canvas's raw pixel buffer (CSS px * scale) to PDF points
      // (96 CSS px = 72pt) ourselves, rather than trusting jsPDF's own 'px' unit
      // conversion, which produced a mismatched/cropped page in testing.
      const pxToPt = 0.75;
      const contentWidthPt = (canvas.width / scale) * pxToPt;
      const contentHeightPt = (canvas.height / scale) * pxToPt;

      // 8.5" x 13" (Philippine "folio"/long bond paper), in points (72pt/in).
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: [612, 936] });
      const margin = 24;
      const usableWidth = pdf.internal.pageSize.getWidth() - margin * 2;
      const usableHeight = pdf.internal.pageSize.getHeight() - margin * 2;

      // Scale the wide report down to the portrait page's width, then slice
      // the remaining height across as many pages as needed.
      const imgWidth = usableWidth;
      const imgHeight = (contentHeightPt / contentWidthPt) * imgWidth;

      let heightLeft = imgHeight;
      let position = margin;
      pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
      heightLeft -= usableHeight;

      while (heightLeft > 0) {
        pdf.addPage();
        position = margin - (imgHeight - heightLeft);
        pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
        heightLeft -= usableHeight;
      }

      pdf.save(`payment-report-${todayStr()}.pdf`);
    } catch (err: any) {
      toast({ title: 'PDF generation failed', description: err?.message ?? 'Could not generate report PDF', variant: 'destructive' });
    }
    setGeneratingPdf(false);
  }

  function handleExport() {
    if (payments.length === 0) return;
    exportToCSV(
      payments.map(p => ({
        Date: p.payment_date,
        Customer: p.customers ? `${p.customers.first_name} ${p.customers.last_name}` : '',
        Branch: p.customers?.branches?.name ?? '',
        Area: p.customers?.areas?.name ?? '',
        LoanNumber: p.loans?.loan_number ?? '',
        AmountPaid: p.amount_paid,
      })),
      'payment-report.csv'
    );
  }

  const filteredAreas = branchFilter !== 'all' ? areas.filter(a => a.branch_id === branchFilter) : areas;
  const filteredCustomers = areaFilter !== 'all'
    ? customers.filter(c => c.area_id === areaFilter)
    : branchFilter !== 'all'
      ? customers.filter(c => c.branch_id === branchFilter)
      : customers;

  return (
    <div className="space-y-6">
      <PageHeader title="Payment Reports" description="Payments collected, broken down by branch, area, and customer">
        <Button variant="outline" size="sm" onClick={handleExport} disabled={payments.length === 0}>
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
        <Button size="sm" onClick={handleGeneratePdf} disabled={generatingPdf || payments.length === 0}>
          {generatingPdf ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileDown className="w-4 h-4 mr-2" />}
          Generate PDF Report
        </Button>
      </PageHeader>

      {/* Filters */}
      <Card className="glass-card border-border">
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Branch</Label>
              {allBranches ? (
                <Select value={branchFilter} onValueChange={(v) => { setBranchFilter(v); setAreaFilter('all'); setCustomerFilter('all'); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex h-10 w-full items-center rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm text-muted-foreground">
                  {branches.find(b => b.id === branchFilter)?.name ?? '—'}
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Area</Label>
              <Select value={areaFilter} onValueChange={(v) => { setAreaFilter(v); setCustomerFilter('all'); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Areas</SelectItem>
                  {filteredAreas.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Customer</Label>
              <Select value={customerFilter} onValueChange={setCustomerFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Customers</SelectItem>
                  {filteredCustomers.map(c => <SelectItem key={c.id} value={c.id}>{formatCustomerName(c.first_name, c.last_name)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={generateReport} className="w-full sm:w-auto">Apply Filters</Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard title="Total Collected" value={formatCurrency(total)} icon={<TrendingUp className="w-5 h-5" />} variant="success" />
        <StatCard title="Payments" value={count.toString()} icon={<Receipt className="w-5 h-5" />} />
      </div>

      {/* Breakdown */}
      {breakdown && breakdown.rows.length > 0 && (
        <Card className="glass-card border-border">
          <CardHeader>
            <CardTitle>By {breakdown.categoryLabel}</CardTitle>
            <CardDescription>Totals collected per {breakdown.categoryLabel.toLowerCase()}</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{breakdown.categoryLabel}</TableHead>
                  <TableHead>Payments</TableHead>
                  <TableHead>Total Collected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {breakdown.rows.map(row => (
                  <TableRow key={row.name}>
                    <TableCell className="text-sm font-medium">{row.name}</TableCell>
                    <TableCell className="text-sm">{row.count}</TableCell>
                    <TableCell className="text-sm font-medium text-success">{formatCurrency(row.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Detail table */}
      <Card className="glass-card border-border">
        <CardHeader>
          <CardTitle>Payment Detail</CardTitle>
          <CardDescription>{payments.length} payments{dateFilter ? ` for ${formatDate(dateFilter)}` : ''}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
          ) : payments.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No payments found for this filter</p>
          ) : (
            <>
            {/* Mobile card list */}
            <div className="md:hidden divide-y divide-border">
              {payments.map(p => (
                <div key={p.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{p.customers ? formatCustomerName(p.customers.first_name, p.customers.last_name) : '—'}</p>
                      <p className="text-xs text-muted-foreground">{p.loans?.loan_number ?? '—'} · {formatDate(p.payment_date)}</p>
                    </div>
                    <p className="text-sm font-medium text-success shrink-0">{formatCurrency(p.amount_paid)}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{p.customers?.branches?.name ?? '—'} · {p.customers?.areas?.name ?? '—'}</p>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>Loan #</TableHead>
                    <TableHead>Amount Paid</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map(p => (
                    <TableRow key={p.id}>
                      <TableCell className="text-sm">{formatDate(p.payment_date)}</TableCell>
                      <TableCell className="text-sm">{p.customers ? formatCustomerName(p.customers.first_name, p.customers.last_name) : '—'}</TableCell>
                      <TableCell className="text-sm">{p.customers?.branches?.name ?? '—'}</TableCell>
                      <TableCell className="text-sm">{p.customers?.areas?.name ?? '—'}</TableCell>
                      <TableCell className="text-sm">{p.loans?.loan_number ?? '—'}</TableCell>
                      <TableCell className="text-sm font-medium text-success">{formatCurrency(p.amount_paid)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Hidden professional report template, captured to PDF on "Generate PDF Report".
          Portaled directly onto <body> so no transformed/overflow-hidden ancestor
          in the app layout can clip this fixed-position element during capture. */}
      {typeof document !== 'undefined' && createPortal(
      <div style={{ position: 'fixed', top: 0, left: 0, opacity: 0, pointerEvents: 'none', zIndex: -1 }}>
        <div ref={reportRef} style={{ width: 820, background: '#ffffff', color: '#1a1a1a', padding: 32, fontFamily: 'Arial, sans-serif' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, borderBottom: '3px solid #0B1F3A', paddingBottom: 16, marginBottom: 20 }}>
            <img src="/image/1125_Corp_Logo.png" alt="1125Corp" style={{ width: 52, height: 52, objectFit: 'contain' }} />
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#0B1F3A' }}>1125Corp</div>
              <div style={{ fontSize: 11, color: '#666' }}>1125corp.org</div>
            </div>
            <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#0B1F3A' }}>Payment Report</div>
              <div style={{ fontSize: 11, color: '#666' }}>Generated {formatDate(new Date().toISOString())}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 28, marginBottom: 20, fontSize: 12 }}>
            <div><span style={{ color: '#666' }}>Date: </span><strong>{dateFilter ? formatDate(dateFilter) : 'All dates'}</strong></div>
            <div><span style={{ color: '#666' }}>Branch: </span><strong>{branchLabel}</strong></div>
            <div><span style={{ color: '#666' }}>Area: </span><strong>{areaLabel}</strong></div>
            <div><span style={{ color: '#666' }}>Customer: </span><strong>{customerLabel}</strong></div>
          </div>

          <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
            <div style={{ flex: 1, padding: 16, background: '#f4f6f9', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: '#666' }}>Total Collected</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#0B7A3D' }}>{formatCurrency(total)}</div>
            </div>
            <div style={{ flex: 1, padding: 16, background: '#f4f6f9', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: '#666' }}>Payments</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#0B1F3A' }}>{count}</div>
            </div>
          </div>

          {breakdown && breakdown.rows.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0B1F3A', marginBottom: 8 }}>By {breakdown.categoryLabel}</div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ background: '#0B1F3A', color: '#fff' }}>
                    <th style={{ textAlign: 'left', padding: '6px 10px' }}>{breakdown.categoryLabel}</th>
                    <th style={{ textAlign: 'left', padding: '6px 10px' }}>Payments</th>
                    <th style={{ textAlign: 'right', padding: '6px 10px' }}>Total Collected</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.rows.map((row, i) => (
                    <tr key={row.name} style={{ background: i % 2 === 0 ? '#ffffff' : '#f4f6f9' }}>
                      <td style={{ padding: '6px 10px' }}>{row.name}</td>
                      <td style={{ padding: '6px 10px' }}>{row.count}</td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', color: '#0B7A3D', fontWeight: 600 }}>{formatCurrency(row.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ fontSize: 14, fontWeight: 700, color: '#0B1F3A', marginBottom: 8 }}>Payment Detail</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <thead>
              <tr style={{ background: '#0B1F3A', color: '#fff' }}>
                <th style={{ textAlign: 'left', padding: '6px 10px' }}>Date</th>
                <th style={{ textAlign: 'left', padding: '6px 10px' }}>Customer</th>
                <th style={{ textAlign: 'left', padding: '6px 10px' }}>Branch</th>
                <th style={{ textAlign: 'left', padding: '6px 10px' }}>Area</th>
                <th style={{ textAlign: 'left', padding: '6px 10px' }}>Loan #</th>
                <th style={{ textAlign: 'right', padding: '6px 10px' }}>Amount Paid</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p, i) => (
                <tr key={p.id} style={{ background: i % 2 === 0 ? '#ffffff' : '#f4f6f9' }}>
                  <td style={{ padding: '6px 10px' }}>{formatDate(p.payment_date)}</td>
                  <td style={{ padding: '6px 10px' }}>{p.customers ? formatCustomerName(p.customers.first_name, p.customers.last_name) : '—'}</td>
                  <td style={{ padding: '6px 10px' }}>{p.customers?.branches?.name ?? '—'}</td>
                  <td style={{ padding: '6px 10px' }}>{p.customers?.areas?.name ?? '—'}</td>
                  <td style={{ padding: '6px 10px' }}>{p.loans?.loan_number ?? '—'}</td>
                  <td style={{ padding: '6px 10px', textAlign: 'right', color: '#0B7A3D', fontWeight: 600 }}>{formatCurrency(p.amount_paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 20, paddingTop: 12, borderTop: '1px solid #ddd', fontSize: 10, color: '#999', textAlign: 'center' }}>
            Generated by 1125Corp system
          </div>
        </div>
      </div>,
      document.body
      )}
    </div>
  );
}
