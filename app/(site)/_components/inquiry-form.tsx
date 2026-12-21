'use client';

import { useRef, useState } from 'react';
import { CheckCircle2, Loader2, Phone, Send } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { SITE } from '@/lib/site-content';

// Inquiry form on the public website. Sends to submit_website_inquiry()
// (supabase/add_website_inquiries.sql), which saves it and notifies the
// Administrator and the chosen branch's Branch Manager. If sending fails for
// any reason the visitor is pointed to the phone number instead, so a lead
// is never lost silently.

const BUSINESS_TYPES = ['Sari-sari store', 'Karinderya / Food stall', 'Market stall', 'Online selling', 'Others'];

type Fields = {
  fullName: string;
  phone: string;
  businessType: string;
  location: string;
  branch: string;
  amount: string;
  message: string;
  consent: boolean;
  website: string; // honeypot: people never see it, bots fill it in
};

type Errors = Partial<Record<keyof Fields, string>>;

const EMPTY: Fields = { fullName: '', phone: '', businessType: '', location: '', branch: '', amount: '', message: '', consent: false, website: '' };

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.startsWith('639') ? `0${digits.slice(2)}` : digits;
}

function validate(f: Fields): Errors {
  const errors: Errors = {};
  if (f.fullName.trim().length < 2) errors.fullName = 'Pakilagay ang buong pangalan mo.';
  if (!/^09\d{9}$/.test(normalizePhone(f.phone))) errors.phone = 'Pakilagay ang 11-digit na mobile number, hal. 0917 123 4567.';
  if (!f.businessType) errors.businessType = 'Piliin ang uri ng negosyo mo.';
  if (f.location.trim().length < 2) errors.location = 'Pakilagay ang barangay at bayan ng negosyo mo.';
  if (!f.branch) errors.branch = 'Piliin ang pinakamalapit na branch.';
  if (f.amount.trim()) {
    const amount = Number(f.amount.replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount < 1000 || amount > 10000000) errors.amount = 'Maglagay ng halagang mula ₱1,000 pataas, o iwanang blangko.';
  }
  if (!f.consent) errors.consent = 'Kailangan namin ang pahintulot mo para makontak ka.';
  return errors;
}

const FIELD_ORDER: (keyof Fields)[] = ['fullName', 'phone', 'businessType', 'location', 'branch', 'amount', 'consent'];

export function InquiryForm() {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [sendError, setSendError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status === 'sending') return;
    setSendError(null);

    const found = validate(fields);
    setErrors(found);
    const firstInvalid = FIELD_ORDER.find((key) => found[key]);
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    // A filled honeypot means a bot: pretend it worked and send nothing.
    if (fields.website) {
      setStatus('sent');
      return;
    }

    setStatus('sending');
    const { error } = await supabase.rpc('submit_website_inquiry', {
      p_full_name: fields.fullName.trim(),
      p_phone: normalizePhone(fields.phone),
      p_business_type: fields.businessType,
      p_business_location: fields.location.trim(),
      p_preferred_branch: fields.branch === 'Hindi sigurado' ? null : fields.branch,
      p_amount_needed: fields.amount.trim() ? Number(fields.amount.replace(/,/g, '')) : null,
      p_message: fields.message.trim() || null,
    });

    if (error) {
      setStatus('idle');
      setSendError(
        error.message?.includes('RATE_LIMIT')
          ? `Natanggap na namin ang inquiry mo kanina. Kung apurahan, tumawag o mag-text sa ${SITE.phoneDisplay}.`
          : `Hindi naipadala ang inquiry mo. Pakisubukan ulit, o tumawag o mag-text sa ${SITE.phoneDisplay}.`
      );
      return;
    }
    setStatus('sent');
  };

  if (status === 'sent') {
    return (
      <div className="py-10 text-center" role="status" aria-live="polite">
        <CheckCircle2 className="mx-auto h-14 w-14 text-site-success" aria-hidden="true" />
        <h3 className="site-h3 mt-4 text-3xl text-site-ink">Salamat, natanggap na namin!</h3>
        <p className="mt-3 text-site-muted">
          Tatawagan o ite-text ka ng aming staff sa numerong ibinigay mo. Kung gusto mong mauna, tumawag sa{' '}
          <a href={SITE.phoneHref} className="font-semibold text-site-link underline underline-offset-4">{SITE.phoneDisplay}</a>.
        </p>
        <button type="button" className="site-btn site-btn-line mt-6" onClick={() => { setFields(EMPTY); setStatus('idle'); }}>
          Magpadala ng isa pang inquiry
        </button>
      </div>
    );
  }

  const describedBy = (key: keyof Fields, hint?: string) => [errors[key] ? `inq-${key}-error` : null, hint ?? null].filter(Boolean).join(' ') || undefined;
  const errorText = (key: keyof Fields) =>
    errors[key] ? <p id={`inq-${key}-error`} role="alert" className="mt-1.5 text-sm font-medium text-site-danger">{errors[key]}</p> : null;
  const labelClass = 'mb-1.5 block text-[0.95rem] font-semibold text-site-ink';
  const optional = <span className="font-normal text-site-muted"> (optional)</span>;

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="">
      <h3 className="site-h3 text-3xl text-site-ink sm:text-[2.75rem]">Inquire for free</h3>
      <p className="mt-1.5 text-site-muted">Wala itong obligasyon. Tatawagan ka ng aming staff para sagutin ang mga tanong mo.</p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="inq-fullName" className={labelClass}>Full name</label>
          <input id="inq-fullName" name="fullName" type="text" autoComplete="name" maxLength={80} required className="site-input"
            value={fields.fullName} onChange={(e) => set('fullName', e.target.value)}
            aria-invalid={!!errors.fullName} aria-describedby={describedBy('fullName')} />
          {errorText('fullName')}
        </div>

        <div>
          <label htmlFor="inq-phone" className={labelClass}>Mobile number</label>
          <input id="inq-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} required placeholder="09XX XXX XXXX" className="site-input"
            value={fields.phone} onChange={(e) => set('phone', e.target.value)}
            aria-invalid={!!errors.phone} aria-describedby={describedBy('phone')} />
          {errorText('phone')}
        </div>

        <div>
          <label htmlFor="inq-businessType" className={labelClass}>Type of business</label>
          <select id="inq-businessType" name="businessType" required className="site-input"
            value={fields.businessType} onChange={(e) => set('businessType', e.target.value)}
            aria-invalid={!!errors.businessType} aria-describedby={describedBy('businessType')}>
            <option value="">Select</option>
            {BUSINESS_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
          {errorText('businessType')}
        </div>

        <div>
          <label htmlFor="inq-location" className={labelClass}>Business location</label>
          <input id="inq-location" name="location" type="text" maxLength={120} required placeholder="Barangay, Town" className="site-input"
            value={fields.location} onChange={(e) => set('location', e.target.value)}
            aria-invalid={!!errors.location} aria-describedby={describedBy('location')} />
          {errorText('location')}
        </div>

        <div>
          <label htmlFor="inq-branch" className={labelClass}>Nearest branch</label>
          <select id="inq-branch" name="branch" required className="site-input"
            value={fields.branch} onChange={(e) => set('branch', e.target.value)}
            aria-invalid={!!errors.branch} aria-describedby={describedBy('branch')}>
            <option value="">Select</option>
            {SITE.branches.map((branch) => <option key={branch.key} value={branch.key}>{branch.key}</option>)}
            <option value="Hindi sigurado">I'm not sure</option>
          </select>
          {errorText('branch')}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="inq-amount" className={labelClass}>How much capital do you need?{optional}</label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-site-muted" aria-hidden="true">₱</span>
            <input id="inq-amount" name="amount" type="text" inputMode="numeric" maxLength={12} placeholder="e.g. 20,000" className="site-input !pl-8"
              value={fields.amount} onChange={(e) => set('amount', e.target.value.replace(/[^\d,]/g, ''))}
              aria-invalid={!!errors.amount} aria-describedby={describedBy('amount', 'inq-amount-hint')} />
          </div>
          {errorText('amount')}
          <p id="inq-amount-hint" className="mt-1.5 text-sm text-site-muted">Tantiya lang. Pag-uusapan pa ninyo ng staff ang halagang bagay sa negosyo mo.</p>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="inq-message" className={labelClass}>Message or question{optional}</label>
          <textarea id="inq-message" name="message" maxLength={500} className="site-input"
            value={fields.message} onChange={(e) => set('message', e.target.value)} />
        </div>

        {/* Honeypot: hidden from people and from screen readers. */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="inq-website">Website</label>
          <input id="inq-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={fields.website} onChange={(e) => set('website', e.target.value)} />
        </div>

        <div className="sm:col-span-2">
          <label className="flex cursor-pointer items-start gap-3 text-[0.95rem] text-site-muted">
            <input name="consent" type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[rgb(var(--site-color-primary))]"
              checked={fields.consent} onChange={(e) => set('consent', e.target.checked)}
              aria-invalid={!!errors.consent} aria-describedby={describedBy('consent')} />
            <span>
              Pumapayag akong gamitin ng {SITE.name} ang mga detalyeng ito para makontak ako tungkol sa aking inquiry.
            </span>
          </label>
          {errorText('consent')}
        </div>
      </div>

      {sendError && (
        <div role="alert" className="mt-5 rounded-xl border border-site-danger/30 bg-site-danger/5 p-4 text-[0.95rem] text-site-danger">
          <p className="font-medium">{sendError}</p>
          <a href={SITE.phoneHref} className="mt-2 inline-flex min-h-[44px] items-center gap-2 font-semibold underline underline-offset-4">
            <Phone className="h-4 w-4" aria-hidden="true" /> Tumawag sa {SITE.phoneDisplay}
          </a>
        </div>
      )}

      <button type="submit" disabled={status === 'sending'} className="site-btn site-btn-navy site-btn-center mt-8 w-full">
        {status === 'sending'
          ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Sending...</>
          : <>Send inquiry <Send className="h-5 w-5" aria-hidden="true" /></>}
      </button>
    </form>
  );
}
