import './site.css';
import type { Metadata } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import { SITE } from '@/lib/site-content';
import { SiteMotion } from './_components/site-motion';

// Public company website, at the root address (/). Lives in its own route
// group so it shares nothing with the staff system except the root layout:
// its own fonts, its own tokens (site.css), and no login needed. The staff
// system's sign-in page is /admin.

// Fraunces is a serif with an optical-size axis: large headlines get the
// fine, high-contrast cut, which sits well beside the serif numerals of the logo.
const heading = Fraunces({ subsets: ['latin'], axes: ['opsz'], style: ['normal', 'italic'], variable: '--font-site-heading', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-site-body', display: 'swap' });

const description =
  'Pautang pang-negosyo para sa mga sari-sari store, karinderya at tindahan sa Bataan. Hulog araw-araw, malinaw ang kwenta bago pumirma. Mag-inquire sa Balanga o Dinalupihan branch.';

export const metadata: Metadata = {
  title: `${SITE.name} | Pautang pang-negosyo sa Bataan`,
  description,
  openGraph: {
    title: `${SITE.name} | Pautang pang-negosyo sa Bataan`,
    description,
    siteName: SITE.name,
    type: 'website',
    locale: 'fil_PH',
    images: [{ url: '/image/site/hero-tindahan.webp', width: 1200, height: 1300 }],
  },
};

// globals.css shrinks the root font to 70% for the staff system, which
// would shrink every rem on this site too. This tag undoes that only while
// a site page is mounted, so the staff system is unaffected.
// The staff system is also an installed app whose start address used to be
// "/". The manifest now starts it at /admin, but an install made before that
// can still open "/"; this sends an installed app straight to the system
// instead of showing staff the public website.
const INSTALLED_APP_REDIRECT =
  "try{if(window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true){window.location.replace('/admin')}}catch(e){}";

const ROOT_RESET = [
  'html:root{font-size:100%;scroll-padding-top:5rem}',
  'html:root body{background:rgb(255 255 255)}',
].join('');

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`site-1125 ${heading.variable} ${body.variable} font-site-body min-h-screen`}>
      <script dangerouslySetInnerHTML={{ __html: INSTALLED_APP_REDIRECT }} />
      <style dangerouslySetInnerHTML={{ __html: ROOT_RESET }} />
      {children}
      <SiteMotion />
    </div>
  );
}
