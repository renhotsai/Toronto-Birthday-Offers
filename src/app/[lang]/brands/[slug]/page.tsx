import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { OfferCard } from "@/components/OfferCard";
import { CATEGORY_ICON } from "@/lib/constants";
import { db } from "@/db";
import { getDictionary, hasLocale } from "@/i18n";
import { getBrandPage, getUserVotes, listOffers } from "@/lib/data";
import { getCurrentUser } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[lang]/brands/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const page = await getBrandPage(db, slug);
  if (!page) return {};
  const first = page.offers[0];
  const title = lang === "zh" ? `${page.brand.name} 生日優惠` : `${page.brand.name} birthday freebie`;
  const description = first ? ((lang === "zh" && first.titleZh) || first.title) : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/${lang}/brands/${slug}`, languages: { en: `/en/brands/${slug}`, "zh-Hant": `/zh/brands/${slug}` } },
    openGraph: { title, description },
  };
}

export default async function BrandPage({ params }: PageProps<"/[lang]/brands/[slug]">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  await connection();
  const page = await getBrandPage(db, slug);
  if (!page) notFound();
  const t = getDictionary(lang);
  const me = await getCurrentUser();
  const myVotes = me ? await getUserVotes(db, me.id) : {};
  const { brand } = page;
  // Other brands in the same category fill the page and help people keep browsing.
  const seen = new Set<string>([brand.slug]);
  const related = (await listOffers(db, { category: brand.category })).filter((o) => !seen.has(o.brandSlug) && seen.add(o.brandSlug)).slice(0, 6);

  return (
    <div className="flex flex-col gap-6">
      <div className="relative overflow-hidden rounded-[2rem] bg-accent-soft px-6 py-7 sm:px-10 sm:py-9">
        <span aria-hidden className="absolute -top-10 -right-10 size-36 rounded-full bg-butter" />
        <Link href={`/${lang}`} className="relative text-sm font-semibold text-muted hover:underline">{t.brand.back}</Link>
        <h1 className="relative mt-3 flex items-center gap-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-butter text-2xl" role="img" aria-label={t.category[brand.category]}>{CATEGORY_ICON[brand.category]}</span>
          {brand.name}
        </h1>
        <div className="relative mt-4 flex flex-wrap gap-1.5 text-sm">
          <span className="tag bg-surface">{t.category[brand.category]}</span>
          <span className="tag bg-surface">{t.kind[brand.kind]}</span>
          {brand.website && (
            <a href={brand.website} target="_blank" rel="noopener noreferrer nofollow" className="tag bg-surface underline">{new URL(brand.website).hostname.replace(/^www\./, "")} ↗</a>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
      <section className="flex flex-col gap-3 lg:col-span-2">
        <h2 className="text-xl font-extrabold">{t.brand.offers}</h2>
        <div className="grid items-stretch gap-4">
        {page.offers.map((o) => (
          <OfferCard key={o.id} offer={o} lang={lang} myVote={myVotes[o.id]} signedIn={!!me} linkBrand={false} />
        ))}
        </div>
      </section>
      {related.length > 0 && (
        <aside className="flex flex-col gap-3">
          <h2 className="text-xl font-extrabold">{t.brand.more(t.category[brand.category])}</h2>
          <ul className="flex flex-col gap-2">
            {related.map((o) => (
              <li key={o.brandSlug}>
                <Link href={`/${lang}/brands/${o.brandSlug}`} className="card flex items-center gap-3 p-3 hover:border-accent">
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-2xl bg-butter text-xl">{CATEGORY_ICON[o.category]}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{o.brandName}</span>
                    <span className="block truncate text-sm text-muted">{(lang === "zh" && o.titleZh) || o.title}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
      </div>
    </div>
  );
}
