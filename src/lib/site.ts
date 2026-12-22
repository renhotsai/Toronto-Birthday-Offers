// Product name lives here so a rename only touches one file.
export const SITE = {
  name: { en: "Toronto Birthday Offers", zh: "多倫多生日優惠" },
  emoji: "🎂",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  // Stripe Payment Link for the "buy me a coffee" button; the button is hidden while this is unset.
  donateUrl: process.env.NEXT_PUBLIC_DONATE_URL,
  // A verified offer falls back to "needs check" after this many days without re-verification.
  staleAfterDays: 183,
} as const;
