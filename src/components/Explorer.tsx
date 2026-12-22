"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { CATEGORIES, CATEGORY_ICON, WINDOWS, type Category, type Window } from "@/lib/constants";
import { getDictionary, type Locale } from "@/i18n";
import type { OfferSummary } from "@/lib/data";
import { OfferCard } from "./OfferCard";

export function Explorer({
  lang, offers, myVotes, signedIn,
}: {
  lang: Locale;
  offers: OfferSummary[];
  myVotes: Record<number, "valid" | "expired">;
  signedIn: boolean;
}) {
  const t = getDictionary(lang);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // Filters live in the URL so a filtered view can be shared.
  const category = (CATEGORIES as readonly string[]).includes(params.get("category") ?? "") ? (params.get("category") as Category) : null;
  const timeWindow = (WINDOWS as readonly string[]).includes(params.get("window") ?? "") ? (params.get("window") as Window) : null;
  const noMembership = params.get("free") === "1";
  const [q, setQ] = useState(params.get("q") ?? "");

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return offers.filter(
      (o) =>
        (!category || o.category === category) &&
        (!timeWindow || o.window === timeWindow) &&
        (!noMembership || !o.membershipRequired) &&
        (!needle || [o.brandName, o.title, o.titleZh ?? ""].some((s) => s.toLowerCase().includes(needle))),
    );
  }, [offers, category, timeWindow, noMembership, q]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => setParam("q", q.trim() || null)}
            placeholder={t.home.search}
            className="input flex-1 rounded-full px-4"
            aria-label={t.home.search}
          />
        </div>
        <div className="hidden gap-2 sm:grid sm:grid-cols-8">
          {[null, ...CATEGORIES].map((c) => (
            <button
              key={c ?? "all"}
              type="button"
              className="tile"
              aria-pressed={category === c}
              onClick={() => setParam("category", c && category !== c ? c : null)}
            >
              <span className="text-2xl leading-none">{c ? CATEGORY_ICON[c] : "🎈"}</span>
              <span>{c ? t.category[c] : t.home.allCategories}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={category ?? ""}
            onChange={(e) => setParam("category", e.target.value || null)}
            className="chip appearance-none pr-6 sm:hidden"
            aria-label={t.home.allCategories}
          >
            <option value="">{t.home.allCategories}</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_ICON[c]} {t.category[c]}</option>)}
          </select>
          <select
            value={timeWindow ?? ""}
            onChange={(e) => setParam("window", e.target.value || null)}
            className="chip appearance-none pr-6"
            aria-label={t.submit.window}
          >
            <option value="">{t.home.anyWindow}</option>
            {WINDOWS.map((w) => <option key={w} value={w}>{t.window[w]}</option>)}
          </select>
          <button type="button" className="chip" aria-pressed={noMembership} onClick={() => setParam("free", noMembership ? null : "1")}>
            {t.home.membershipFilter}
          </button>
          <span className="ml-auto text-sm text-muted">{t.home.count(filtered.length)}</span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="card text-center text-muted">{t.home.empty}</p>
      ) : (
        <div className="grid items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((o) => (
            <OfferCard key={o.id} offer={o} lang={lang} myVote={myVotes[o.id]} signedIn={signedIn} />
          ))}
        </div>
      )}
    </div>
  );
}
