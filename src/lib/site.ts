/** Public, non-secret site constants. Safe to import from client components. */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
  /\/$/,
  "",
);

export const SITE_NAME = "Jetis";

export const CONTACTS = {
  phone: "+77057157765",
  phoneDisplay: "+7 705 715 77 65",
  email: "ayanamuratbek10@gmail.com",
  instagram: "_jetis_",
  instagramUrl: "https://www.instagram.com/_jetis_/",
} as const;

/**
 * Version of the privacy policy shown next to the consent checkbox. Bump it whenever the
 * policy text in src/app/privacy/page.tsx changes; every lead stores the version it agreed to.
 */
export const PRIVACY_POLICY_VERSION = "2026-12-05-draft";
