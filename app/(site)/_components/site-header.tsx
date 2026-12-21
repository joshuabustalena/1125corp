'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, Phone, X } from 'lucide-react';
import { SITE, SITE_LOGO } from '@/lib/site-content';

const NAV = [
  { href: '#bakit', label: 'Why capital' },
  { href: '#negosyo', label: 'For your business' },
  { href: '#paano', label: 'How to apply' },
  { href: '#requirements', label: 'Requirements' },
  { href: '#branches', label: 'Branches' },
];

// A white bar with the company logo. It slides away while the visitor
// scrolls down and comes back the moment they scroll up, so it never sits on
// top of what they are reading. On phones the links are a full-screen menu.
//
// The menu is rendered beside the header, not inside it: the header is moved
// with a CSS transform, and a transformed parent would trap a fixed child
// inside its own 72px height.
export function SiteHeader() {
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > lastY.current && y > window.innerHeight * 0.6);
      lastY.current = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    const onResize = () => { if (window.innerWidth >= 1280) setOpen(false); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <>
      <header data-hero-alpha
        className={`fixed inset-x-0 top-0 z-50 border-b border-site-line bg-site-bg text-site-ink transition-transform duration-500 ease-out ${hidden && !open ? '-translate-y-full' : 'translate-y-0'}`}>
        <div className="flex h-[4.5rem] items-center justify-between gap-4 px-5 sm:px-10">
          <a href="#top" onClick={() => setOpen(false)} className="flex items-center gap-3" aria-label={`${SITE.name}, back to top`}>
            <img src={SITE_LOGO.color} alt="" width={SITE_LOGO.width} height={SITE_LOGO.height} className="h-11 w-auto" />
            <span className="border-l border-site-line pl-3 text-[0.68rem] font-semibold uppercase leading-[1.35] tracking-[0.16em] text-site-ink">
              Credit Collection<br />Services
            </span>
          </a>

          <nav aria-label="Main menu" className="hidden items-center gap-7 xl:flex">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="site-link whitespace-nowrap !bg-[length:0%_1.5px] text-[0.95rem] hover:!bg-[length:100%_1.5px]">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <a href={SITE.phoneHref} className="hidden min-h-[44px] items-center gap-2 whitespace-nowrap text-[0.95rem] font-semibold md:inline-flex xl:hidden min-[1500px]:inline-flex">
              <Phone className="h-4 w-4" aria-hidden="true" /> {SITE.phoneDisplay}
            </a>
            <a href="#inquire" className="site-btn site-btn-navy !hidden !min-h-[2.75rem] !gap-3 !px-4 !text-[0.95rem] md:!inline-flex">
              Inquire now <ArrowUpRight className="site-btn-arrow h-4 w-4" aria-hidden="true" />
            </a>
            <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="site-mobile-menu"
              className="flex h-11 w-11 items-center justify-center rounded-md bg-site-primary text-site-white xl:hidden">
              {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
              <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div id="site-mobile-menu" className="site-on-dark fixed inset-x-0 bottom-0 top-[4.5rem] z-[45] flex flex-col justify-between overflow-y-auto bg-site-primary px-5 pb-8 pt-4 text-site-white xl:hidden">
          <nav aria-label="Menu" className="flex flex-col">
            {NAV.map((item, index) => (
              <a key={item.href} href={item.href} onClick={() => setOpen(false)}
                className="site-h3 flex min-h-[4.5rem] items-center justify-between gap-4 border-b border-site-white/15 text-[1.6rem]">
                <span className="flex items-baseline gap-4"><span className="text-sm font-medium text-site-accent">0{index + 1}</span>{item.label}</span>
                <ArrowUpRight className="h-6 w-6 shrink-0 text-site-accent" aria-hidden="true" />
              </a>
            ))}
          </nav>
          <div className="mt-8 grid gap-3">
            <a href="#inquire" onClick={() => setOpen(false)} className="site-btn site-btn-white">Inquire for free <ArrowUpRight className="h-5 w-5" aria-hidden="true" /></a>
            <a href={SITE.phoneHref} className="site-btn site-btn-line-light">{SITE.phoneDisplay} <Phone className="h-5 w-5" aria-hidden="true" /></a>
          </div>
        </div>
      )}
    </>
  );
}
