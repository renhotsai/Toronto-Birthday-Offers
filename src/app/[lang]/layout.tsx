import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../globals.css";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { SignOutButton } from "@/components/SignOutButton";
import { LOCALES, getDictionary, hasLocale, htmlLang } from "@/i18n";
import { getCurrentUser, hasRole } from "@/lib/session";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    metadataBase: new URL(SITE.url),
    title: { default: `${SITE.name[lang]} – ${t.home.title}`, template: `%s · ${SITE.name[lang]}` },
    description: t.home.subtitle,
    alternates: { languages: { en: "/en", "zh-Hant": "/zh" } },
    openGraph: { siteName: SITE.name[lang], locale: lang === "zh" ? "zh_TW" : "en_CA", type: "website" },
    icons: { icon: `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${SITE.emoji}</text></svg>` },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff6ea" },
    { media: "(prefers-color-scheme: dark)", color: "#1d1613" },
  ],
};

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const me = await getCurrentUser();

  return (
    <html lang={htmlLang(lang)}>
      <body className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-[1000] bg-bg/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-4 py-2.5 sm:gap-2 [&_.btn]:px-3 [&_.btn]:text-[13px] sm:[&_.btn]:px-4 sm:[&_.btn]:text-sm">
            <Link href={`/${lang}`} className="mr-auto flex shrink-0 items-center gap-2 text-base font-extrabold tracking-tight sm:text-lg" aria-label={SITE.name[lang]}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-butter text-lg">{SITE.emoji}</span>
              <span className="hidden truncate sm:inline">{SITE.name[lang]}</span>
            </Link>
            {hasRole(me, "moderator") && (
              <Link href={`/${lang}/admin`} className="btn" aria-label={t.nav.admin}>⚙<span className="hidden sm:inline">{t.nav.admin}</span></Link>
            )}
            <LanguageSwitch lang={lang} label={t.nav.language} />
            <Link href={`/${lang}/submit`} className="btn btn-primary">{t.nav.submit}</Link>
            {me && <SignOutButton label={t.nav.signOut} />}
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5">{children}</main>
        {process.env.CONTACT_EMAIL && (
          <Link
            href={`/${lang}/contact`}
            aria-label={t.nav.contact}
            title={t.nav.contact}
            className="btn btn-primary fixed right-4 bottom-4 z-[1000] size-12 !p-0 text-xl shadow-lg"
          >
            ✉
          </Link>
        )}
        <footer className="mt-8 bg-accent-soft px-4 pt-8 pb-24 text-center text-xs text-muted">
          <p>{t.footer.disclaimer}</p>
          {SITE.donateUrl && (
            <p className="mt-3 flex flex-col items-center gap-1.5">
              <a href={SITE.donateUrl} target="_blank" rel="noopener noreferrer" className="btn">☕ {t.footer.donate}</a>
              <span>{t.footer.donateNote}</span>
            </p>
          )}
        </footer>
      </body>
    </html>
  );
}
