"use client";

import { useState, useTransition } from "react";
import { sendContact } from "@/app/actions";
import { getDictionary, type Locale } from "@/i18n";
import { actionError } from "./action-error";

export function ContactForm({ lang }: { lang: Locale }) {
  const t = getDictionary(lang);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    start(async () => {
      const res = await sendContact({ email: f.get("email"), message: f.get("message"), website: f.get("website") });
      if (res.ok) setSent(true);
      else setError(actionError(t, res));
    });
  };

  if (sent) return <p className="card text-ok" role="status">{t.contact.sent}</p>;

  return (
    <form onSubmit={submit} className="card flex flex-col gap-3">
      <label className="label">
        {t.contact.email} *
        <input className="input" name="email" type="email" required maxLength={254} autoComplete="email" />
      </label>
      <label className="label">
        {t.contact.message} *
        <textarea className="input min-h-32" name="message" required minLength={5} maxLength={2000} />
      </label>
      {/* Honeypot: invisible and unreachable for people. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {error && <p className="text-sm text-accent" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary self-end px-6 py-2.5" disabled={pending}>
        {pending ? t.contact.sending : t.contact.send}
      </button>
    </form>
  );
}
