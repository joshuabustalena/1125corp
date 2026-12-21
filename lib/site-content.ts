import { COMPANY_NAME_DISPLAY, getDocumentBranding } from '@/lib/document-branding';

// Facts shown on the public company website (app/(site), served at /). Everything
// here is either already in the system or still to be confirmed by the
// client. A value left null is simply not shown, so nothing unconfirmed
// (an SEC number, office hours, an email) is ever made up on the page.
// Fill these in as the client sends them.

const balanga = getDocumentBranding('Balanga');
const dinalupihan = getDocumentBranding('Dinalupihan');

export const SITE = {
  name: COMPANY_NAME_DISPLAY,
  shortName: '1125',
  tagline: 'Dagdag-puhunan para sa maliliit na negosyo sa Bataan',
  // The company's own Mission and Vision, word for word.
  mission:
    'To empower micro businesses by providing accessible and flexible loan solutions that serve as an alternative source of capital, fostering growth and creating job opportunities that contribute to the economic well-being of our communities.',
  vision:
    'To be the leading lending partner for micro businesses, driving economic development through innovative financial solutions, and ensuring that every entrepreneur has the opportunity to thrive, thus enriching the lives of individuals and strengthening communities.',
  phoneDisplay: balanga.contact,
  phoneHref: `tel:+63${balanga.contact.replace(/\D/g, '').replace(/^0/, '')}`,
  smsHref: `sms:+63${balanga.contact.replace(/\D/g, '').replace(/^0/, '')}`,

  // From the company's Facebook page (given by the client, Dec 21 2026).
  email: '1125creditcollectionservices@gmail.com' as string | null,
  facebookUrl: 'https://www.facebook.com/eleven.twentyfiveCCS' as string | null,
  // Opens a Messenger chat with the same page.
  messengerUrl: 'https://m.me/eleven.twentyfiveCCS' as string | null,

  // To be confirmed by the client (null = hidden on the page).
  officeHours: null as string | null,
  secRegistrationNo: null as string | null,
  certificateOfAuthorityNo: null as string | null,

  // Each branch has a street map saved as a picture (900x600, from
  // OpenStreetMap, tinted to the site's navy) instead of a live Google map:
  // it loads fast on mobile data, does not trap scrolling, and looks the same
  // on every phone. Tapping it opens Google Maps.
  //   pin 'exact': the centre is where Google places the street address.
  //   pin 'area':  Google does not find the exact address, so the map is
  //                centred on the barangay along the national road and only
  //                marks the area. Replace with the real spot once the branch
  //                gives its Google Maps pin.
  branches: [
    { name: 'Balanga Branch', key: 'Balanga', address: balanga.fullAddress, phone: balanga.contact,
      map: '/image/site/map-balanga.webp', mapLabel: 'Cupang West, Balanga', pin: 'exact' as const },
    { name: 'Dinalupihan Branch', key: 'Dinalupihan', address: dinalupihan.fullAddress, phone: dinalupihan.contact,
      map: '/image/site/map-dinalupihan.webp', mapLabel: 'Layac, Dinalupihan', pin: 'area' as const },
  ],

  // Same four documents the Customers page requires for a new customer.
  requirements: [
    { title: 'Valid Government ID', note: 'Kahit isang ID na may litrato at pirma mo.' },
    { title: 'Barangay Business Permit', note: 'Patunay na may negosyo ka sa inyong barangay.' },
    { title: '2x2 Picture', note: 'Bagong kuha.' },
    { title: 'Application Form', note: 'Tutulungan ka ng aming staff na sagutan ito.' },
  ],
};

// The emblem (arc + 1125) cut from public/image/1125_Corp_Logo.png, with a
// transparent background. The white one is for navy sections. The lower part
// of the full logo is left out because it carries a different company name
// ("Lending and Finance Corporation") than the documents use.
export const SITE_LOGO = { color: '/image/site/logo-mark.webp', white: '/image/site/logo-mark-white.webp', width: 720, height: 531 };

export function mapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

// Free stock photos from Unsplash (Unsplash License), saved in
// public/image/site. Chosen so that no person is identifiable: a real face
// beside a loan offer would read as that person endorsing it. Replace with
// the client's own photos when they have some.
export const SITE_IMAGES = {
  hero: { src: '/image/site/hero-tindahan.webp', width: 1200, height: 1300, alt: 'Maliit na tindahan sa probinsya na may bakod na kawayan, sa ilalim ng mga puno ng niyog' },
  sariSari: { src: '/image/site/sari-sari.webp', width: 1200, height: 900, alt: 'Loob ng sari-sari store na puno ng paninda ang mga estante' },
  palengke: { src: '/image/site/hero-palengke.webp', width: 1000, height: 1200, alt: 'Masiglang palengke na may mga tindera sa ilalim ng makukulay na payong' },
  peso: { src: '/image/site/peso.webp', width: 1000, height: 800, alt: 'Mga perang papel na limandaang piso' },
  ihaw: { src: '/image/site/ihaw.webp', width: 1200, height: 900, alt: 'Mga inihaw na tinuhog na paninda ng isang food stall' },
  prutas: { src: '/image/site/prutas.webp', width: 1200, height: 900, alt: 'Makukulay na prutas na paninda sa palengke' },
  band: { src: '/image/site/tindahan-palengke.webp', width: 1600, height: 900, alt: 'Puwesto sa palengke na puno ng prutas at iba pang paninda' },
};
