import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ContactForm } from "@/components/ContactForm";
import { getDictionary, hasLocale } from "@/i18n";

export const metadata: Metadata = { robots: { index: false } };

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  await connection(); // CONTACT_EMAIL is read per request, not frozen at build
  const { lang } = await params;
  if (!hasLocale(lang) || !process.env.CONTACT_EMAIL) notFound();
  const t = getDictionary(lang);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="rounded-[2rem] bg-accent-soft px-6 py-6">
        <h1 className="text-3xl font-extrabold tracking-tight">{t.contact.title}</h1>
        <p className="mt-2 text-sm text-muted">{t.contact.intro}</p>
      </div>
      <ContactForm lang={lang} />
    </div>
  );
}
