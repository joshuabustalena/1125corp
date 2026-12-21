import type { CSSProperties } from 'react';
import { ArrowRight, ArrowUpRight, Check, MapPin, MessageSquare, Phone, Plus, X } from 'lucide-react';
import { SITE, SITE_IMAGES, SITE_LOGO, mapsUrl } from '@/lib/site-content';
import { InquiryForm } from './_components/inquiry-form';
import { SiteHeader } from './_components/site-header';

// Public company website, served at the root address (/): one page that
// shows who the company is and why a
// business loan can be the right move, and ends in an inquiry form.
//
// Every claim here is something the system already does (daily payments
// through a collector, a receipt per payment, renewal, the four
// requirements, the two branches). Nothing is invented: no statistics, no
// testimonials, no rates.
//
// Language: headlines and explanations are in Tagalog, the way the
// customers talk; labels, menu items, buttons and form fields are in English.
//
// The data-* attributes are hooks for the scroll animations in
// site-motion.tsx; the page reads fine without them.

const wrap = 'mx-auto w-full max-w-[100rem] px-5 sm:px-10';
const stackOrder = (n: number) => ({ '--n': n } as CSSProperties);

const QUICK = [
  { title: 'Daily payments', link: 'How it works', href: '#paano' },
  { title: 'Only 4 requirements', link: 'See the list', href: '#requirements' },
  { title: '2 branches in Bataan', link: 'Find a branch', href: '#branches' },
  { title: 'Free to inquire', link: 'Inquire now', href: '#inquire' },
];

const REASONS = [
  { title: 'Mas punong estante, mas maraming benta', text: 'Ang customer na walang nabili sa iyo ay bibili sa iba. Sa dagdag na paninda, hindi mo na kailangang sabihing "ubos na po."' },
  { title: 'Handa ka sa malakas na panahon', text: 'Pasko, pasukan, pista, tag-ani. Ang kumikita sa mga panahong ito ay ang may sapat na stock bago pa dumagsa ang mamimili.' },
  { title: 'Bultuhan ang bili, mas malaki ang tubo', text: 'Mas mura ang paninda kapag maramihan ang kuha. Ang natipid mo sa bawat piraso ay dagdag sa kita mo.' },
];

const MARQUEE = ['Sari-sari store', 'Karinderya', 'Puwesto sa palengke', 'Food cart', 'Bigasan', 'Ukay-ukay', 'Online selling', 'Ihawan'];

const BUSINESSES = [
  {
    image: SITE_IMAGES.sariSari, title: 'Sari-sari store',
    headline: 'Walang "ubos na po" sa tindahang may sapat na paninda.',
    points: ['Dagdag na paninda na mabilis maubos', 'Bigas, softdrinks at load na dagdag-kita', 'Bultuhang bili para mas mura ang puhunan'],
  },
  {
    image: SITE_IMAGES.ihaw, title: 'Karinderya at food stall',
    headline: 'Ang dagdag na putahe ngayon ay dagdag na suki bukas.',
    points: ['Mas maraming putahe at paninda araw-araw', 'Bagong kalan, kaldero o lalagyan', 'Sangkap na maramihan ang bili'],
  },
  {
    image: SITE_IMAGES.prutas, title: 'Puwesto sa palengke',
    headline: 'Ang puwestong puno ng paninda ang unang nilalapitan.',
    points: ['Mas maraming paninda sa araw ng palengke', 'Direktang kuha sa supplier', 'Dagdag na mesa o mas malaking puwesto'],
  },
];

const STEPS = [
  { title: 'Mag-inquire', text: 'Sagutan ang form, tumawag, o dumaan sa pinakamalapit na branch. Libre ito at walang obligasyon.', tone: 'bg-site-tint text-site-ink', muted: 'text-site-muted', number: 'text-site-primary' },
  { title: 'Kilalanin namin ang negosyo mo', text: 'Kakausapin ka ng aming staff tungkol sa negosyo mo at tutulungan kang kumpletuhin ang requirements.', tone: 'bg-site-accent-soft text-site-ink', muted: 'text-site-muted', number: 'text-site-brand' },
  { title: 'Alamin ang buong kwenta', text: 'Bago ka pumirma, ipapakita namin ang matatanggap mo, ang mga bayarin, at ang hulog mo kada araw.', tone: 'site-on-dark bg-site-brand text-site-white', muted: 'text-site-white/80', number: 'text-site-accent' },
  { title: 'Tanggapin ang puhunan', text: 'Kapag naaprubahan, ire-release ang loan sa branch. Ang collector namin ang dadaan para sa hulog mo araw-araw.', tone: 'site-on-dark bg-site-deep text-site-white', muted: 'text-site-white/75', number: 'text-site-accent' },
];

const TIPS = [
  { title: 'Hiramin lang ang kayang ibalik ng benta mo', text: 'Tantiyahin muna ang kita mo sa isang araw. Dapat kaya nitong sagutin ang hulog nang may natitira pa sa iyo.' },
  { title: 'Gamitin sa negosyo, hindi sa luho', text: 'Ang puhunang napunta sa paninda at kagamitan ay bumabalik bilang benta. Ang napunta sa ibang gastos ay hindi.' },
  { title: 'Itanong ang lahat bago pumirma', text: 'Karapatan mong malaman ang bawat bayarin at ang kabuuang babayaran mo. Ipapaliwanag namin ito nang buo.' },
];

const FAQS = [
  { q: 'Magkano ang puwede kong hiramin?', a: 'Depende ito sa laki at takbo ng negosyo mo. Pag-uusapan ninyo ng aming staff ang halagang kaya ng benta mo, para hindi ka mahirapan sa hulog.' },
  { q: 'Magkano ang interes at iba pang bayarin?', a: 'Ipapaliwanag namin ito nang buo bago ka pumirma: ang halagang matatanggap mo, ang service fee, ang interes, at ang kabuuang babayaran mo. Itanong mo ang lahat ng gusto mong malaman.' },
  { q: 'Paano ang pagbabayad?', a: 'Hulog araw-araw. Ang collector namin ang dadaan sa negosyo mo, kaya hindi mo kailangang iwan ang tindahan. May resibo ka sa bawat bayad.' },
  { q: 'Puwede ba akong mag-renew?', a: 'Oo. Kapag maayos ang hulog mo, puwede kang mag-apply ng renewal para tuloy-tuloy ang puhunan ng negosyo mo.' },
  { q: 'Kailangan ko bang pumunta agad sa branch?', a: 'Hindi. Puwede kang mag-inquire muna rito o sa tawag. Sasabihin ng aming staff kung kailan ka kailangang dumaan sa branch.' },
  { q: 'Saan gagamitin ang detalyeng ibibigay ko sa form?', a: 'Para lang makontak ka ng aming staff tungkol sa inquiry mo.' },
];

export default function HomePage() {
  const registration = [
    SITE.secRegistrationNo ? `SEC Registration No. ${SITE.secRegistrationNo}` : null,
    SITE.certificateOfAuthorityNo ? `Certificate of Authority No. ${SITE.certificateOfAuthorityNo}` : null,
  ].filter(Boolean) as string[];

  return (
    <>
      {/* Loader: slides away once the first animation is ready */}
      <div className="site-loader px-5" data-loader aria-hidden="true">
        <img src={SITE_LOGO.color} alt="" width={SITE_LOGO.width} height={SITE_LOGO.height} className="w-44 sm:w-56" data-loader-logo />
        <span className="site-line mt-6 text-[0.7rem] font-semibold uppercase tracking-[0.2em]"><span data-loader-line>Credit Collection Services</span></span>
        <span className="mt-6 block h-px w-44 bg-site-line sm:w-56"><span className="site-loader-bar block h-full bg-site-primary" data-loader-bar /></span>
      </div>

      <div className="site-progress fixed inset-x-0 top-0 z-[60] h-[3px] bg-site-brand" data-progress aria-hidden="true" />

      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-site-bg focus:px-5 focus:py-3 focus:font-semibold focus:text-site-ink">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main">
        {/* ================= Hero: a flat navy block beside a photo and the Mission / Vision ================= */}
        <section id="top" className="site-on-dark relative grid overflow-hidden bg-site-brand pt-[4.5rem] text-site-white lg:min-h-[100svh] lg:grid-cols-[1.08fr_0.92fr]">
          <div className="flex flex-col justify-between gap-12 px-5 pb-10 pt-10 sm:px-10 lg:pb-12 lg:pt-14" data-hero-copy>
            <div className="flex items-center justify-between gap-6" data-hero-fade>
              <p className="site-label text-site-white/85">Business loans in Bataan</p>
              <p className="hidden text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-site-white/60 sm:block">Balanga · Dinalupihan</p>
            </div>
            <div>
              <h1 className="site-display site-display-hero">
                <span className="site-line"><span data-hero-line>Palaguin ang</span></span>
                <span className="site-line"><span data-hero-line>negosyo mo.</span></span>
                <span className="site-line italic text-site-accent"><span data-hero-line>Kami ang bahala</span></span>
                <span className="site-line italic text-site-accent"><span data-hero-line>sa puhunan.</span></span>
              </h1>
              <div className="mt-9 grid gap-7 border-t border-site-white/25 pt-7 xl:grid-cols-[1fr_auto] xl:items-end xl:gap-10" data-hero-fade>
                <p className="max-w-lg text-lg leading-relaxed text-site-white/85">
                  May suki ka na, pero kulang ang paninda? Dagdag-puhunan para sa sari-sari store, karinderya at tindahan mo,
                  sa hulog araw-araw na kasabay ng benta.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row xl:flex-col">
                  <a href="#inquire" className="site-btn site-btn-white">Inquire for free <ArrowUpRight className="site-btn-arrow h-5 w-5" aria-hidden="true" /></a>
                  <a href={SITE.phoneHref} className="site-btn site-btn-line-light">{SITE.phoneDisplay} <Phone className="h-5 w-5" aria-hidden="true" /></a>
                </div>
              </div>
            </div>
          </div>
          {/* The photo, with the company's Mission and Vision written over it. A navy
              shade, heavier toward the bottom where the words are, keeps them readable. */}
          <div className="relative flex min-h-[60svh] flex-col justify-end overflow-hidden lg:min-h-0" data-hero-photo>
            <img src={SITE_IMAGES.hero.src} alt={SITE_IMAGES.hero.alt} width={SITE_IMAGES.hero.width} height={SITE_IMAGES.hero.height} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-site-deep via-site-deep/80 via-65% to-site-deep/25 min-[1500px]:via-45%" aria-hidden="true" />
            <div className="relative grid gap-x-12 gap-y-9 px-5 pb-10 pt-40 text-site-white sm:px-10 lg:pb-12 lg:pt-24 min-[1500px]:grid-cols-2">
              {[{ label: 'Mission', text: SITE.mission }, { label: 'Vision', text: SITE.vision }].map((item) => (
                <div key={item.label} className="border-t border-site-white/35 pt-6" data-hero-fade>
                  <h2 className="site-h3 text-3xl italic text-site-white sm:text-4xl">{item.label}</h2>
                  <p className="mt-4 max-w-xl leading-relaxed text-site-white/90">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Four quick answers, separated by rules */}
        <section aria-label="At a glance" className="border-b border-site-line bg-site-tint">
          <ul className="grid sm:grid-cols-2 lg:grid-cols-4">
            {QUICK.map((item) => (
              <li key={item.title} className="border-b border-site-line px-5 py-7 last:border-b-0 sm:px-10 sm:[&:nth-child(odd)]:border-r lg:border-b-0 lg:border-r lg:last:border-r-0" data-fade>
                <span className="site-h3 block text-xl text-site-ink sm:text-2xl">{item.title}</span>
                <a href={item.href} className="site-link mt-1 text-site-brand">{item.link} <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
              </li>
            ))}
          </ul>
        </section>

        {/* ================= 01 Why capital: words light up with the scroll ================= */}
        <section id="bakit" className="bg-site-bg py-28 sm:py-40">
          <div className={wrap}>
            <p className="site-label text-site-brand" data-fade>01 — Why capital</p>
            <p className="site-statement mt-10 text-site-ink" data-words>
              Hindi lahat ng utang ay pabigat. Ang perang hiniram para gastusin ay nauubos. Ang perang hiniram para sa negosyo
              ay nagiging paninda, ang paninda ay nagiging benta, at ang benta ay nagiging tubo.
            </p>

            <div className="mt-24 grid gap-x-10 gap-y-12 sm:mt-32 md:grid-cols-3">
              {REASONS.map((reason, index) => (
                <article key={reason.title}>
                  <span className="block h-px bg-site-primary" data-rule />
                  <div data-fade>
                    <span className="mt-5 block text-sm font-semibold text-site-brand">0{index + 1}</span>
                    <h3 className="site-h3 mt-8 text-2xl text-site-ink sm:text-[2rem]">{reason.title}</h3>
                    <p className="mt-5 max-w-sm text-site-muted">{reason.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Spending versus investing, as two flat blocks */}
        <section className="grid md:grid-cols-2">
          <div className="bg-site-surface px-5 py-16 sm:px-10 sm:py-24">
            <p className="site-label text-site-muted" data-fade>Utang na pang-gastos</p>
            <ul className="mt-10">
              {['Nauubos agad ang pera', 'Walang bumabalik na kita', 'Sa sariling bulsa mo lang kukunin ang bayad'].map((item) => (
                <li key={item} className="site-h3 flex items-center justify-between gap-6 border-t border-site-line py-6 text-2xl text-site-muted last:border-b sm:text-[2.25rem]" data-fade>
                  {item} <X className="h-7 w-7 shrink-0" aria-hidden="true" />
                </li>
              ))}
            </ul>
          </div>
          <div className="site-on-dark bg-site-primary px-5 py-16 text-site-white sm:px-10 sm:py-24">
            <p className="site-label text-site-accent" data-fade>Utang na pang-negosyo</p>
            <ul className="mt-10">
              {['Nagiging paninda at kagamitan', 'Ang bawat benta ay tumutulong sa hulog', 'Tapos na ang loan, mas malaki na ang negosyo'].map((item) => (
                <li key={item} className="site-h3 flex items-center justify-between gap-6 border-t border-site-white/20 py-6 text-2xl last:border-b sm:text-[2.25rem]" data-fade>
                  {item} <Check className="h-7 w-7 shrink-0 text-site-accent" aria-hidden="true" />
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Two rows of very large text that slide in opposite directions with the scroll */}
        <section aria-hidden="true" className="overflow-hidden border-y border-site-line bg-site-tint py-10 text-site-primary sm:py-14">
          <div className="site-marquee-row site-h3 gap-10 text-[13vw] leading-none sm:text-[8.5vw]" data-marquee>
            {[...MARQUEE, ...MARQUEE].map((item, index) => <span key={index} className="flex items-center gap-10">{item} <span className="h-[0.18em] w-[0.18em] rounded-full bg-site-accent" /></span>)}
          </div>
          <div className="site-marquee-row site-h3 site-outline-text mt-2 gap-10 text-[13vw] leading-none sm:text-[8.5vw]" data-marquee="reverse">
            {[...MARQUEE.slice().reverse(), ...MARQUEE.slice().reverse()].map((item, index) => <span key={index} className="flex items-center gap-10">{item} <span className="h-[0.18em] w-[0.18em] rounded-full border border-site-primary/45" /></span>)}
          </div>
        </section>

        {/* ================= 02 For your business: pinned, moves sideways (desktop, and phones
            and tablets tall enough to hold a panel; site-motion.tsx switches it on) ================= */}
        <section id="negosyo" className="relative overflow-hidden bg-site-bg lg:h-[100svh]" data-hscroll>
          <div className="site-hscroll-track lg:h-full" data-hscroll-track>
            <div className="site-hs-intro flex flex-col justify-between px-5 pb-12 pt-24 sm:px-10 lg:w-[40vw] lg:py-28" data-hs-group>
              <p className="site-label text-site-brand" data-hs-fade>02 — For your business</p>
              <div>
                <h2 className="site-h2 mt-10 text-site-ink" data-hs-split>Saan napupunta ang dagdag-puhunan?</h2>
                <p className="site-hs-hint mt-8 hidden items-center gap-3 text-lg font-semibold text-site-muted lg:flex">Keep scrolling <ArrowRight className="h-5 w-5" aria-hidden="true" /></p>
              </div>
            </div>

            {BUSINESSES.map((business, index) => (
              <article key={business.title} className="site-hs-panel grid border-t border-site-line lg:w-[78vw] lg:grid-cols-[1.15fr_0.85fr] lg:border-l lg:border-t-0">
                <div className="site-hs-photo relative h-[68vw] overflow-hidden sm:h-[52vw] lg:h-full" data-hs-clip>
                  <img src={business.image.src} alt={business.image.alt} width={business.image.width} height={business.image.height} loading="lazy" decoding="async"
                    className="absolute -left-[12%] top-0 h-full w-[124%] max-w-none object-cover" data-hscroll-img />
                </div>
                <div className="site-hs-copy flex flex-col justify-between px-5 py-10 sm:px-10 lg:py-28" data-hs-group>
                  <span className="site-hs-num site-h3 text-6xl text-site-brand sm:text-8xl" data-hs-fade>0{index + 1}</span>
                  <div className="site-hs-body mt-10">
                    <p className="site-label text-site-muted" data-hs-fade>{business.title}</p>
                    <h3 className="site-hs-head site-h3 mt-6 text-3xl text-site-ink sm:text-[2.75rem]" data-hs-fade>{business.headline}</h3>
                    <ul className="site-hs-list mt-8">
                      {business.points.map((point) => (
                        <li key={point} className="flex items-center gap-4 border-t border-site-line py-4 text-site-muted last:border-b" data-hs-fade>
                          <Check className="h-5 w-5 shrink-0 text-site-brand" aria-hidden="true" /> {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            ))}

            <div className="site-hs-cta site-on-dark flex flex-col justify-between bg-site-primary px-5 py-16 text-site-white sm:px-10 lg:w-[44vw] lg:py-28" data-hs-group>
              <p className="site-label text-site-accent" data-hs-fade>Iba ang negosyo mo?</p>
              <div>
                <h3 className="site-h2 mt-10" data-hs-fade>Ikuwento mo sa amin.</h3>
                <a href="#inquire" data-hs-fade className="site-btn site-btn-white mt-10 w-full sm:w-auto">Inquire now <ArrowUpRight className="site-btn-arrow h-5 w-5" aria-hidden="true" /></a>
              </div>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 hidden h-1 bg-site-line lg:block" aria-hidden="true">
            <span className="block h-full origin-left scale-x-0 bg-site-brand" data-hscroll-bar />
          </div>
        </section>

        {/* ================= 03 How it works: cards that stack ================= */}
        <section id="paano" className="border-t border-site-line bg-site-bg pb-28 pt-28 sm:pb-40 sm:pt-40">
          <div className={wrap}>
            <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="site-label text-site-brand" data-fade>03 — How to apply</p>
                <h2 className="site-h2 mt-10 max-w-[14ch] text-site-ink" data-split>Apat na hakbang mula tanong hanggang puhunan.</h2>
              </div>
              <a href="#inquire" className="site-btn site-btn-navy self-start lg:self-auto" data-fade>Get started <ArrowUpRight className="site-btn-arrow h-5 w-5" aria-hidden="true" /></a>
            </div>

            <ol className="mt-16 sm:mt-24">
              {STEPS.map((step, index) => (
                <li key={step.title} className="site-stack-card pb-5" style={stackOrder(index)} data-stack-card>
                  <div className={`site-stack-inner grid min-h-[22rem] gap-8 rounded-[var(--site-radius-card)] p-7 sm:min-h-[26rem] sm:p-12 lg:grid-cols-[0.9fr_1.1fr] ${step.tone}`} data-stack-inner>
                    <span className={`site-h3 text-[7rem] leading-[0.8] sm:text-[13rem] ${step.number}`} aria-hidden="true">0{index + 1}</span>
                    <div className="flex flex-col justify-end">
                      <h3 className="site-h3 text-3xl sm:text-[3.25rem]">{step.title}</h3>
                      <p className={`mt-6 max-w-lg text-lg sm:text-xl ${step.muted}`}>{step.text}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ================= 04 Requirements: big rows ================= */}
        <section id="requirements" className="bg-site-surface py-28 sm:py-40">
          <div className={`${wrap} grid gap-16 lg:grid-cols-[0.85fr_1.15fr] lg:gap-24`}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="site-label text-site-brand" data-fade>04 — Requirements</p>
              <h2 className="site-h2 mt-10 text-site-ink" data-split>Apat lang ang kailangan mong ihanda.</h2>
              <p className="mt-10 text-lg font-semibold text-site-ink" data-fade>Para sa iyo ito kung:</p>
              <ul className="mt-4 space-y-3 text-site-muted" data-fade>
                {[
                  'May sarili kang negosyo: tindahan, karinderya, puwesto sa palengke, o iba pa.',
                  'Malapit ka sa Balanga o Dinalupihan, Bataan.',
                  'Kailangan mo ng dagdag-puhunan para sa paninda o kagamitan.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-site-brand" aria-hidden="true" /> {item}</li>
                ))}
              </ul>
              <a href="#inquire" className="site-btn site-btn-navy mt-10" data-fade>Check if you qualify <ArrowUpRight className="site-btn-arrow h-5 w-5" aria-hidden="true" /></a>
            </div>

            <ol>
              {SITE.requirements.map((item, index) => (
                <li key={item.title}>
                  <span className="block h-px bg-site-primary" data-rule />
                  <div className="site-row grid grid-cols-[3rem_1fr_auto] items-center gap-4 py-8 sm:grid-cols-[5rem_1fr_auto] sm:py-10" data-fade>
                    <span className="site-row-muted text-sm font-semibold text-site-brand">0{index + 1}</span>
                    <span>
                      <span className="site-h3 block text-2xl sm:text-[2.5rem]">{item.title}</span>
                      <span className="site-row-muted mt-2 block text-site-muted">{item.note}</span>
                    </span>
                    <Check className="h-7 w-7" aria-hidden="true" />
                  </div>
                </li>
              ))}
              <li aria-hidden="true"><span className="block h-px bg-site-primary" data-rule /></li>
            </ol>
          </div>
        </section>

        {/* ================= Advice: full-width photo that drifts as you scroll ================= */}
        <section className="site-on-dark relative overflow-hidden bg-site-primary text-site-white">
          <div className="relative h-[70svh] min-h-[28rem] overflow-hidden" data-clip>
            <img src={SITE_IMAGES.band.src} alt={SITE_IMAGES.band.alt} width={SITE_IMAGES.band.width} height={SITE_IMAGES.band.height} loading="lazy" decoding="async" className="site-parallax-img" data-parallax />
            <div className="absolute inset-0 bg-site-primary/60" aria-hidden="true" />
            <div className={`${wrap} absolute inset-0 flex flex-col justify-end pb-12 sm:pb-16`}>
              <p className="site-label text-site-white/85">Our advice</p>
              <h2 className="site-display mt-6" data-split>Umutang nang may plano.</h2>
            </div>
          </div>
          <div className={`${wrap} grid gap-x-10 gap-y-12 py-20 sm:py-28 md:grid-cols-3`}>
            {TIPS.map((tip, index) => (
              <article key={tip.title}>
                <span className="block h-px bg-site-white/40" data-rule />
                <div data-fade>
                  <span className="mt-5 block text-sm font-semibold text-site-accent">Tip 0{index + 1}</span>
                  <h3 className="site-h3 mt-8 text-2xl sm:text-[2rem]">{tip.title}</h3>
                  <p className="mt-5 max-w-sm text-site-white/75">{tip.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ================= 05 FAQ ================= */}
        <section className="bg-site-bg py-28 sm:py-40">
          <div className={`${wrap} grid gap-16 lg:grid-cols-[0.85fr_1.15fr] lg:gap-24`}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="site-label text-site-brand" data-fade>05 — FAQs</p>
              <h2 className="site-h2 mt-10 text-site-ink" data-split>May tanong ka pa?</h2>
              <p className="mt-8 max-w-sm text-lg text-site-muted" data-fade>Kung wala rito ang sagot, isang tawag o text lang kami.</p>
              <a href={SITE.phoneHref} className="site-btn site-btn-line mt-8" data-fade>{SITE.phoneDisplay} <Phone className="h-5 w-5" aria-hidden="true" /></a>
            </div>
            <div>
              {FAQS.map((faq) => (
                <details key={faq.q} className="border-t border-site-primary last:border-b" data-fade>
                  <summary className="site-h3 flex min-h-[5.5rem] items-center justify-between gap-6 py-6 text-xl text-site-ink sm:text-[1.75rem]">
                    {faq.q} <Plus className="site-faq-icon h-7 w-7 shrink-0 text-site-brand" aria-hidden="true" />
                  </summary>
                  <p className="max-w-2xl pb-8 text-lg text-site-muted">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ================= 06 Branches ================= */}
        <section id="branches" className="border-t border-site-line bg-site-tint py-28 sm:py-40">
          <div className={wrap}>
            <p className="site-label text-site-brand" data-fade>06 — Our branches</p>
            <h2 className="site-h2 mt-10 max-w-[16ch] text-site-ink" data-split>Dalawang branch sa Bataan, malapit sa iyo.</h2>
            {SITE.officeHours && <p className="mt-6 text-lg text-site-muted" data-fade>Open: {SITE.officeHours}</p>}
            <div className="mt-16 grid gap-6 md:grid-cols-2 sm:mt-24">
              {SITE.branches.map((branch, index) => (
                <article key={branch.key} className="overflow-hidden rounded-[var(--site-radius-card)] bg-site-bg" data-fade>
                  {/* A saved street map; the whole picture opens Google Maps */}
                  <div className="relative h-72 overflow-hidden bg-site-tint sm:h-96">
                    <a href={mapsUrl(branch.address)} target="_blank" rel="noopener noreferrer" className="group absolute inset-0 block"
                      aria-label={`Open ${branch.name} in Google Maps (opens in a new tab)`}>
                      <img src={branch.map} alt="" width={900} height={600} loading="lazy" decoding="async"
                        className="absolute left-1/2 top-1/2 h-[600px] w-[900px] max-w-none -translate-x-1/2 -translate-y-1/2 transition-transform duration-700 ease-out group-hover:scale-105" />
                      {branch.pin === 'exact' ? (
                        <>
                          <span className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-site-brand/35 bg-site-brand/10" aria-hidden="true" />
                          <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-site-brand text-site-white" aria-hidden="true">
                            <MapPin className="h-5 w-5" />
                          </span>
                        </>
                      ) : (
                        <span className="absolute left-1/2 top-1/2 flex h-44 w-44 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-dashed border-site-brand/60 bg-site-brand/10 text-site-brand" aria-hidden="true">
                          <MapPin className="h-6 w-6" />
                        </span>
                      )}
                      <span className="absolute left-0 top-0 bg-site-bg px-4 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-site-ink">{branch.mapLabel}</span>
                    </a>
                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer"
                      className="absolute bottom-0 right-0 bg-site-bg/90 px-2 py-1 text-[0.68rem] text-site-muted">© OpenStreetMap</a>
                  </div>
                  <div className="p-7 sm:p-10">
                    <span className="text-sm font-semibold text-site-brand">0{index + 1}</span>
                    <h3 className="site-h3 mt-4 text-3xl text-site-ink sm:text-[2.75rem]">{branch.name}</h3>
                    <address className="mt-4 text-lg not-italic text-site-muted">{branch.address}</address>
                    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                      <a href={SITE.phoneHref} className="site-btn site-btn-navy">{branch.phone} <Phone className="h-5 w-5" aria-hidden="true" /></a>
                      <a href={mapsUrl(branch.address)} target="_blank" rel="noopener noreferrer" className="site-btn site-btn-line">
                        Open in Maps <ArrowUpRight className="site-btn-arrow h-5 w-5" aria-hidden="true" /> <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================= 07 Inquiry ================= */}
        <section id="inquire" className="grid lg:grid-cols-2">
          <div className="site-on-dark flex flex-col justify-between gap-16 bg-site-brand px-5 py-20 text-site-white sm:px-10 sm:py-28">
            <div>
              <p className="site-label text-site-white/85" data-fade>07 — Inquire</p>
              <h2 className="site-display mt-10" data-split>Handa ka na bang <span className="italic text-site-accent">palaguin ang negosyo mo?</span></h2>
            </div>
            <div data-fade>
              <p className="max-w-md text-lg text-site-white/90 sm:text-xl">
                Iwan ang detalye mo at tatawagan ka ng aming staff. Kung mas gusto mong makipag-usap agad, isang tawag o text lang kami.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a href={SITE.phoneHref} className="site-btn site-btn-white">Call: {SITE.phoneDisplay} <Phone className="h-5 w-5" aria-hidden="true" /></a>
                <a href={SITE.smsHref} className="site-btn site-btn-line-light">Text us <MessageSquare className="h-5 w-5" aria-hidden="true" /></a>
                {SITE.messengerUrl && (
                  <a href={SITE.messengerUrl} target="_blank" rel="noopener noreferrer" className="site-btn site-btn-line-light">
                    Messenger <ArrowUpRight className="site-btn-arrow h-5 w-5" aria-hidden="true" /> <span className="sr-only">(opens in a new tab)</span>
                  </a>
                )}
              </div>
            </div>
          </div>
          <div className="bg-site-bg px-5 py-20 sm:px-10 sm:py-28" data-fade>
            <div className="mx-auto max-w-2xl"><InquiryForm /></div>
          </div>
        </section>
      </main>

      {/* ================= Footer ================= */}
      <footer className="site-on-dark overflow-hidden bg-site-primary pb-24 pt-20 text-site-white/75 md:pb-8">
        <div className={`${wrap} grid gap-12 md:grid-cols-2 lg:grid-cols-[1.15fr_1fr_1.15fr]`}>
          <div className="md:col-span-2 lg:col-span-1">
            <p className="site-h3 max-w-md text-3xl text-site-white sm:text-[2.5rem]">{SITE.tagline}.</p>
            {registration.length > 0 && (
              <ul className="mt-6 space-y-1 text-sm">
                {registration.map((line) => <li key={line}>{line}</li>)}
              </ul>
            )}
          </div>
          <div>
            <h2 className="site-label text-site-accent">Branches</h2>
            <ul className="mt-6 space-y-5">
              {SITE.branches.map((branch) => (
                <li key={branch.key}>
                  <span className="block font-semibold text-site-white">{branch.name}</span>
                  {branch.address}
                </li>
              ))}
            </ul>
          </div>
          <div className="site-contact-col">
            <h2 className="site-label text-site-accent">Contact us</h2>
            <ul className="mt-5">
              <li><a href={SITE.phoneHref} className="site-link text-site-white">{SITE.phoneDisplay}</a></li>
              {SITE.email && <li><a href={`mailto:${SITE.email}`} className="site-email inline-block py-2.5 font-semibold text-site-white underline decoration-[1.5px] underline-offset-[6px] [overflow-wrap:anywhere]">{SITE.email}</a></li>}
              {SITE.facebookUrl && <li><a href={SITE.facebookUrl} target="_blank" rel="noopener noreferrer" className="site-link text-site-white">Facebook <ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a></li>}
              {SITE.messengerUrl && <li><a href={SITE.messengerUrl} target="_blank" rel="noopener noreferrer" className="site-link text-site-white">Messenger <ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a></li>}
              {SITE.officeHours && <li className="pt-2">{SITE.officeHours}</li>}
            </ul>
          </div>
        </div>
        {/* The logo with the company name set large beside it */}
        <div className={`${wrap} mt-20`}>
          <div className="grid items-center gap-8 border-t border-site-white/20 pt-14 lg:grid-cols-[auto_1fr] lg:gap-16">
            <div className="w-[min(62vw,23rem)] overflow-hidden" data-clip>
              <img src={SITE_LOGO.white} alt="1125" width={SITE_LOGO.width} height={SITE_LOGO.height} loading="lazy" decoding="async" className="w-full" />
            </div>
            <div className="site-footer-name-box min-w-0">
              <p className="site-display site-footer-name text-site-white" data-split>
                Credit Collection <span className="italic text-site-accent">Services</span>
              </p>
            </div>
          </div>
        </div>
        <div className={`${wrap} mt-14 border-t border-site-white/20 pt-6 text-sm`}>
          <p>© {new Date().getFullYear()} {SITE.name}</p>
        </div>
      </footer>

      {/* ================= Phone action bar ================= */}
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-site-line bg-site-bg p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">
        <a href={SITE.phoneHref} className="site-btn site-btn-line !min-h-[3rem] !px-4">Call us <Phone className="h-5 w-5" aria-hidden="true" /></a>
        <a href="#inquire" className="site-btn site-btn-navy !min-h-[3rem] !px-4">Inquire <ArrowUpRight className="h-5 w-5" aria-hidden="true" /></a>
      </div>
    </>
  );
}
