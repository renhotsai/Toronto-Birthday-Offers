"use client";

import Link from "next/link";
import { getDictionary, type Locale } from "@/i18n";
import { CATEGORY_ICON } from "@/lib/constants";
import type { OfferSummary } from "@/lib/data";
import { likelyExpired, verificationStatus, type VerificationStatus } from "@/lib/status";
import { VoteButtons } from "./VoteButtons";

const STATUS_STYLE: Record<VerificationStatus, string> = {
  verified: "bg-ok-soft text-ok",
  unverified: "bg-neutral-soft text-muted",
  needs_check: "bg-warn-soft text-warn",
};
const STATUS_ICON: Record<VerificationStatus, string> = { verified: "✓", unverified: "?", needs_check: "!" };

export function StatusBadge({ verifiedAt, lang }: { verifiedAt: string | null; lang: Locale }) {
  const t = getDictionary(lang).status;
  const status = verificationStatus(verifiedAt);
  const date = verifiedAt ? new Date(verifiedAt).toLocaleDateString(lang === "zh" ? "zh-TW" : "en-CA") : null;
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`} title={t.explain[status]}>
      {STATUS_ICON[status]} {status === "verified" && date ? t.verifiedOn(date) : t[status]}
    </span>
  );
}

export function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function OfferCard({
  offer, lang, myVote, signedIn, linkBrand = true,
}: {
  offer: OfferSummary;
  lang: Locale;
  myVote?: "valid" | "expired";
  signedIn: boolean;
  linkBrand?: boolean;
}) {
  const t = getDictionary(lang);
  const zh = lang === "zh";
  const title = (zh && offer.titleZh) || offer.title;
  const details = (zh && offer.detailsZh) || offer.details;

  return (
    <article className="card flex flex-col gap-3 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-butter text-xl" role="img" aria-label={t.category[offer.category]} title={t.category[offer.category]}>{CATEGORY_ICON[offer.category]}</span>
        <div className="min-w-0 flex-1">
          {linkBrand ? <Link href={`/${lang}/brands/${offer.brandSlug}`} className="font-bold hover:underline">{offer.brandName}</Link> : <span className="font-bold">{offer.brandName}</span>}
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <StatusBadge verifiedAt={offer.verifiedAt} lang={lang} />
            {likelyExpired(offer.validVotes, offer.expiredVotes) && (
              <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-semibold text-warn">⚠ {t.offer.likelyExpired}</span>
            )}
          </div>
        </div>
      </div>
      <h3 className="text-lg leading-snug font-bold">{title}</h3>
      <div className="flex flex-wrap gap-1.5">
        <span className="tag">{t.window[offer.window]}{offer.windowNote ? ` · ${offer.windowNote}` : ""}</span>
        <span className="tag">{offer.membershipRequired ? t.offer.membership : t.offer.noMembership}</span>
        {offer.brandKind === "online" && <span className="tag">{t.home.online}</span>}
      </div>
      {details && <p className="text-sm">{details}</p>}
      {offer.conditions && (
        <p className="text-sm text-muted"><b>{t.offer.conditions}:</b> {offer.conditions}</p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <a href={offer.officialUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-sm font-semibold text-accent underline">
          {t.offer.official}: {hostname(offer.officialUrl)} ↗
        </a>
        <span className="ml-auto" />
        <VoteButtons offerId={offer.id} lang={lang} valid={offer.validVotes} expired={offer.expiredVotes} myVote={myVote} signedIn={signedIn} />
      </div>
      {offer.sharedBy && <p className="text-xs text-muted">{t.offer.sharedBy(offer.sharedBy)}</p>}
    </article>
  );
}
