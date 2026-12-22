import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SignInForm } from "@/components/SignInForm";
import { getDictionary, hasLocale } from "@/i18n";
import { emailEnabled, googleEnabled } from "@/lib/auth";

export const metadata: Metadata = { robots: { index: false } };

export default async function SignInPage({ params, searchParams }: PageProps<"/[lang]/sign-in">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { next } = await searchParams;
  // Only allow same-site relative redirects.
  const target = typeof next === "string" && /^\/(en|zh)(\/|$)/.test(next) ? next : `/${lang}`;
  const t = getDictionary(lang).signIn;
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="card flex w-full max-w-sm flex-col gap-4 p-7 text-center">
        <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-butter text-2xl">🎂</span>
        <h1 className="text-2xl font-extrabold tracking-tight">{t.title}</h1>
        <p className="text-sm text-muted">{t.intro}</p>
        <div className="text-left">
          <SignInForm lang={lang} googleEnabled={googleEnabled} emailEnabled={emailEnabled} next={target} />
        </div>
      </div>
    </div>
  );
}
