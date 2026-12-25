/**
 * Central site configuration — social links, channel URLs, contact info.
 *
 * Override any value via Next.js NEXT_PUBLIC_* environment variables.
 * If a variable is not set, the hardcoded default is used so the site
 * always works without requiring every env var to be defined.
 *
 * To change the YouTube channel in the future, update only one place:
 *   Railway → web service → Variables → NEXT_PUBLIC_YOUTUBE_CHANNEL_URL
 */

/** Public address. The bare domain 404s on every path except "/", so use www. */
export const SITE_URL = "https://www.tmsolutionsindia.com";

export const SITE_CONFIG = {
  /** Official YouTube channel URL shown in the Shorts page, footer, and empty states. */
  youtubeChannelUrl:
    process.env.NEXT_PUBLIC_YOUTUBE_CHANNEL_URL ??
    "https://www.youtube.com/@Taramaaindia",

  /** Full profile addresses. While one is empty, its icon is hidden everywhere on the site. */
  instagramUrl: process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "https://www.instagram.com/taramaasolutions/",
  facebookUrl: process.env.NEXT_PUBLIC_FACEBOOK_URL ?? "https://www.facebook.com/people/Tara-Maa/61592993606834/",

  /** Contact email — overrides the value pulled from WebsiteSettings for static components. */
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL ??
    "support.tmsindia@gmail.com",

  /** Primary contact phone — used in footer and header fallbacks. */
  contactPhone:
    process.env.NEXT_PUBLIC_CONTACT_PHONE ??
    "+91 75950 56476",
} as const;

/** New Delhi office. Position and PIN code are from the TMS Google Maps listing. */
export const DELHI_OFFICE = {
  street: "Plot 81, Block P, Opp. Hindi Park, Ansari Road, Daryaganj",
  city: "New Delhi",
  pinCode: "110002",
  phone: "+91 98110 38586",
  mapUrl: "https://maps.app.goo.gl/Uu77p3DhfNVHenjv7",
  latitude: 28.6440428,
  longitude: 77.242243,
} as const;

export const DELHI_ADDRESS = `${DELHI_OFFICE.street}, ${DELHI_OFFICE.city} ${DELHI_OFFICE.pinCode}`;

export type SocialName = "YouTube" | "Instagram" | "Facebook";

const ALL_SOCIAL_LINKS: Array<{ name: SocialName; url: string }> = [
  { name: "YouTube", url: SITE_CONFIG.youtubeChannelUrl },
  { name: "Instagram", url: SITE_CONFIG.instagramUrl },
  { name: "Facebook", url: SITE_CONFIG.facebookUrl },
];

export const SOCIAL_LINKS = ALL_SOCIAL_LINKS.filter((s) => s.url);
