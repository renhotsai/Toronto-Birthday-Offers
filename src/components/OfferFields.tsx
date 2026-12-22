"use client";

import { getDictionary, type Locale } from "@/i18n";
import { WINDOWS, type Window } from "@/lib/constants";

export type OfferDraft = {
  title: string;
  titleZh: string;
  details: string;
  detailsZh: string;
  window: Window;
  windowNote: string;
  membershipRequired: boolean;
  officialUrl: string;
};

export const emptyOffer: OfferDraft = {
  title: "", titleZh: "", details: "", detailsZh: "", window: "day", windowNote: "", membershipRequired: true, officialUrl: "",
};

// Shared by the public submit form and the moderator edit form.
export function OfferFields({ lang, value, onChange, simple = false }: { lang: Locale; value: OfferDraft; onChange: (v: OfferDraft) => void; simple?: boolean }) {
  const t = getDictionary(lang);
  const set = <K extends keyof OfferDraft>(k: K, v: OfferDraft[K]) => onChange({ ...value, [k]: v });
  const title = (
    <label className="label">
      {t.submit.offerTitle} *
      <input className="input" required minLength={3} maxLength={120} value={value.title} placeholder={t.submit.offerTitlePh} onChange={(e) => set("title", e.target.value)} />
    </label>
  );
  const link = (
    <label className="label">
      {t.submit.officialUrl}
      <input className="input" type="url" maxLength={500} placeholder="https://" value={value.officialUrl} onChange={(e) => set("officialUrl", e.target.value)} />
    </label>
  );
  const titleZh = (
    <label className="label">
      {t.submit.offerTitleZh}
      <input className="input" maxLength={120} value={value.titleZh} onChange={(e) => set("titleZh", e.target.value)} />
    </label>
  );
  const detailsZh = (
    <label className="label">
      {t.submit.detailsZh}
      <textarea className="input" rows={2} maxLength={1000} value={value.detailsZh} onChange={(e) => set("detailsZh", e.target.value)} />
    </label>
  );
  const when = (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">
          {t.submit.window} *
          <select className="input" value={value.window} onChange={(e) => set("window", e.target.value as Window)}>
            {WINDOWS.map((w) => <option key={w} value={w}>{t.window[w]}</option>)}
          </select>
        </label>
        <label className="label">
          {t.submit.windowNote}
          <input className="input" maxLength={120} value={value.windowNote} placeholder={t.submit.windowNotePh} onChange={(e) => set("windowNote", e.target.value)} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={value.membershipRequired} onChange={(e) => set("membershipRequired", e.target.checked)} />
        {t.submit.membership}
      </label>
    </>
  );

  // Public form: three things up front (what you get, a note, a link); the rest is optional and folded away.
  if (simple) {
    return (
      <>
        {title}
        <label className="label">
          {t.submit.notes}
          <textarea className="input" rows={2} maxLength={1000} value={value.details} placeholder={t.submit.notesPh} onChange={(e) => set("details", e.target.value)} />
        </label>
        {link}
        <details className="group">
          <summary className="cursor-pointer text-sm font-semibold text-accent">{t.submit.more}</summary>
          <div className="mt-3 flex flex-col gap-3">
            {titleZh}
            {detailsZh}
            {when}
          </div>
        </details>
      </>
    );
  }

  // Moderator edit form: every field.
  return (
    <>
      {title}
      {titleZh}
      <label className="label">
        {t.submit.notes}
        <textarea className="input" rows={3} maxLength={1000} value={value.details} placeholder={t.submit.notesPh} onChange={(e) => set("details", e.target.value)} />
      </label>
      {detailsZh}
      {when}
      {link}
    </>
  );
}
