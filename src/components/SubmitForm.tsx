"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { submitOffer } from "@/app/actions";
import { getDictionary, type Locale } from "@/i18n";
import { BRAND_KINDS, CATEGORIES, CATEGORY_ICON, type BrandKind, type Category } from "@/lib/constants";
import type { Submission } from "@/lib/validation";
import { actionError } from "./action-error";
import { OfferFields, emptyOffer, type OfferDraft } from "./OfferFields";

// The selects are `required`, so "" never reaches the server; the zod schema rejects it anyway.
type NewBrandInput = NonNullable<Submission["newBrand"]>;
type BrandOption = { id: number; name: string; kind: BrandKind; category: Category };

/** Sharing an offer: type the brand (an existing one is matched by name, otherwise it's created), describe the offer. */
export function SubmitForm({ lang, brands }: { lang: Locale; brands: BrandOption[] }) {
  const t = getDictionary(lang);
  const router = useRouter();
  const [brandName, setBrandName] = useState("");
  const [brand, setBrand] = useState({ kind: "" as BrandKind | "", category: "" as Category | "", website: "" });
  const [offer, setOffer] = useState<OfferDraft>(emptyOffer);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const name = brandName.trim();
  const existing = brands.find((b) => b.name.toLowerCase() === name.toLowerCase());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const payload = { ...(existing ? { brandId: existing.id } : { newBrand: { name, ...brand } as NewBrandInput }), offer };
    start(async () => {
      const res = await submitOffer(payload);
      if (res.ok) router.push(`/${lang}/brands/${res.data.brandSlug}`);
      else if (res.error === "unauthorized") router.push(`/${lang}/sign-in?next=/${lang}/submit`);
      else setError(actionError(t, res));
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <fieldset className="card flex flex-col gap-3">
        <label className="label">
          {t.submit.brand} *
          <input
            className="input"
            required
            maxLength={80}
            list="brand-options"
            placeholder={t.submit.brandPh}
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
          />
          <datalist id="brand-options">
            {brands.map((b) => <option key={b.id} value={b.name} />)}
          </datalist>
        </label>

        {existing && <p className="text-sm text-ok">{t.submit.existingBrand(existing.name)}</p>}

        {name && !existing && (
          <>
            <p className="text-sm text-muted">{t.submit.newBrandHint}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="label">
                {t.submit.brandKind} *
                <select className="input" required value={brand.kind} onChange={(e) => setBrand({ ...brand, kind: e.target.value as BrandKind })}>
                  <option value="" disabled>{t.submit.choose}</option>
                  {BRAND_KINDS.map((k) => <option key={k} value={k}>{t.kind[k]}</option>)}
                </select>
              </label>
              <label className="label">
                {t.submit.category} *
                <select className="input" required value={brand.category} onChange={(e) => setBrand({ ...brand, category: e.target.value as Category })}>
                  <option value="" disabled>{t.submit.choose}</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_ICON[c]} {t.category[c]}</option>)}
                </select>
              </label>
            </div>
            <label className="label">
              {t.submit.website}
              <input className="input" type="url" maxLength={500} placeholder="https://" value={brand.website} onChange={(e) => setBrand({ ...brand, website: e.target.value })} />
            </label>
          </>
        )}
      </fieldset>

      <fieldset className="card flex flex-col gap-3">
        <OfferFields lang={lang} value={offer} onChange={setOffer} simple />
      </fieldset>

      {error && <p className="text-sm text-accent" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary self-end px-6 py-2.5" disabled={pending}>
        {pending ? t.submit.submitting : t.submit.submit}
      </button>
    </form>
  );
}
