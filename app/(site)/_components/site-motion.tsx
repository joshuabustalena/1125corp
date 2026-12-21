'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

// All of the site's motion, driven by data attributes in page.tsx:
//
//   intro            loader slides away, the headline rises line by line and
//                    the hero photo is uncovered
//   data-split       a heading whose lines rise out of a mask when it arrives
//   data-words       a paragraph whose words light up as it is scrolled
//   data-fade        fades up on arrival (staggered when several arrive)
//   data-rule        a line that draws itself from the left
//   data-clip        an image uncovered from the bottom
//   data-parallax    an image that drifts inside its frame while scrolling
//   data-marquee     a row of text that slides sideways with the scroll
//   data-hscroll     a section pinned in place while its track moves sideways
//   data-stack-card  cards that pile up, each shrinking as the next covers it
// //
// Every hidden starting state is set here, by JavaScript, never in CSS. So
// without JavaScript, or for a visitor who asks for reduced motion, the page
// is simply still and complete.

// The intro runs once per page load. In development React mounts effects
// twice, so an intro that was cut short is allowed to start again.
let introPlayed = false;
let introDone = false;

export function SiteMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.site-1125');
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger, SplitText);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      root.classList.add('site-loaded');
      return;
    }

    // Smooth, weighted scrolling. Touch devices keep their native scroll.
    const lenis = new Lenis({ lerp: 0.1, anchors: { offset: -72 } });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const mm = gsap.matchMedia(root);
    mm.add({ desktop: '(min-width: 1024px)', phone: '(max-width: 1023.98px)' }, (context) => {
      const desktop = !!context.conditions?.desktop;
      const all = <T extends Element = HTMLElement>(selector: string) => gsap.utils.toArray<T>(selector, root);

      // ---- Intro ---------------------------------------------------------
      if (!introPlayed) {
        introPlayed = true;
        lenis.stop();
        window.scrollTo(0, 0);
        gsap.timeline({
          defaults: { ease: 'power4.out' },
          onComplete: () => { introDone = true; root.classList.add('site-loaded'); lenis.start(); ScrollTrigger.refresh(); },
        })
          .from('[data-loader-logo]', { autoAlpha: 0, y: 18, duration: 0.9 })
          .from('[data-loader-line]', { yPercent: 115, duration: 0.8 }, 0.25)
          .to('[data-loader-bar]', { scaleX: 1, duration: 1, ease: 'power2.inOut' }, 0.1)
          .to('[data-loader]', { yPercent: -100, duration: 1, ease: 'power4.inOut' }, '+=0.1')
          .from('[data-hero-line]', { yPercent: 115, duration: 1.2, stagger: 0.09 }, '-=0.5')
          .fromTo('[data-hero-photo]', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power4.inOut' }, '<')
          .from('[data-hero-photo] img', { scale: 1.35, duration: 2, ease: 'power3.out' }, '<')
          .from('[data-hero-fade]', { y: 24, autoAlpha: 0, duration: 0.9, stagger: 0.07 }, '-=1.3')
          .from('[data-hero-alpha]', { autoAlpha: 0, duration: 0.9 }, '<');
      } else {
        root.classList.add('site-loaded');
      }

      // ---- Hero drifts away as the page moves on ---------------------------
      gsap.to('[data-hero-photo] img', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('[data-hero-copy]', { yPercent: -12, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: true } });

      // ---- Page progress line ----------------------------------------------
      gsap.to('[data-progress]', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

      // ---- Headings: lines rise out of a mask ------------------------------
      all('[data-split]').forEach((el) => {
        SplitText.create(el, {
          type: 'lines', mask: 'lines', linesClass: 'site-split-line', autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, {
            yPercent: 115, duration: 1.1, ease: 'power4.out', stagger: 0.09,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          }),
        });
      });

      // ---- Statement: words light up with the scroll -----------------------
      all('[data-words]').forEach((el) => {
        SplitText.create(el, {
          type: 'words', autoSplit: true,
          onSplit: (self) => gsap.fromTo(self.words, { opacity: 0.13 }, {
            opacity: 1, ease: 'none', stagger: 0.1,
            scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 50%', scrub: true },
          }),
        });
      });

      // ---- Things that fade up on arrival ----------------------------------
      gsap.set('[data-fade]', { y: 44, autoAlpha: 0 });
      ScrollTrigger.batch('[data-fade]', {
        start: 'top 90%', once: true,
        // After a jump (a menu link, a reload halfway down) everything above
        // the screen arrives in one batch. Show that at once, so what the
        // visitor is looking at does not wait its turn behind it.
        onEnter: (batch) => {
          const passed = batch.filter((el) => el.getBoundingClientRect().bottom < 0);
          const arriving = batch.filter((el) => !passed.includes(el));
          if (passed.length) gsap.set(passed, { y: 0, autoAlpha: 1, overwrite: true });
          if (arriving.length) gsap.to(arriving, { y: 0, autoAlpha: 1, duration: 1, ease: 'power3.out', stagger: 0.09, overwrite: true });
        },
      });

      // ---- Rules that draw themselves --------------------------------------
      all('[data-rule]').forEach((el) => {
        gsap.from(el, { scaleX: 0, transformOrigin: 'left center', duration: 1.3, ease: 'power3.inOut', scrollTrigger: { trigger: el, start: 'top 94%', once: true } });
      });

      // ---- Images uncovered from the bottom --------------------------------
      all('[data-clip]').forEach((el) => {
        const image = el.querySelector('img');
        const timeline = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
        timeline.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power4.inOut' });
        if (image) timeline.from(image, { scale: 1.3, duration: 1.8, ease: 'power3.out' }, 0);
      });

      // ---- Images that drift inside their frame ----------------------------
      all('[data-parallax]').forEach((el) => {
        gsap.fromTo(el, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
      });

      // ---- Marquee rows slide with the scroll ------------------------------
      all('[data-marquee]').forEach((row) => {
        const reverse = row.dataset.marquee === 'reverse';
        gsap.fromTo(row, { xPercent: reverse ? -28 : 0 }, { xPercent: reverse ? 0 : -28, ease: 'none', scrollTrigger: { trigger: row.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
      });

      // ---- Horizontal section (desktop): pinned, track moves sideways ------
      const section = root.querySelector<HTMLElement>('[data-hscroll]');
      const track = section?.querySelector<HTMLElement>('[data-hscroll-track]');
      if (desktop && section && track) {
        const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
        const slide = gsap.to(track, {
          x: () => -distance(), ease: 'none',
          scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 },
        });
        gsap.to('[data-hscroll-bar]', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, scrub: true } });
        all('[data-hscroll-img]').forEach((image) => {
          gsap.fromTo(image, { xPercent: -9 }, { xPercent: 9, ease: 'none', scrollTrigger: { trigger: image.parentElement, containerAnimation: slide, start: 'left right', end: 'right left', scrub: true } });
        });
      }

      // ---- Stacking cards: each shrinks back as the next one covers it -----
      const cards = all('[data-stack-card]');
      cards.forEach((card, index) => {
        const next = cards[index + 1];
        const inner = card.querySelector('[data-stack-inner]');
        if (!next || !inner) return;
        gsap.to(inner, { scale: 0.92, ease: 'none', scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 20%', scrub: true } });
      });

      // ---- Footer: the big digits rise one by one --------------------------
      all('[data-giant]').forEach((el) => {
        gsap.from(el.querySelectorAll('span'), { yPercent: 100, duration: 1.4, ease: 'power4.out', stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 95%', once: true } });
      });
    });

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener('load', refresh);

    return () => {
      window.removeEventListener('load', refresh);
      mm.revert();
      if (!introDone) introPlayed = false;
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  return null;
}
