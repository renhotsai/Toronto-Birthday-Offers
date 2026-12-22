import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Explorer } from "@/components/Explorer";
import { db } from "@/db";
import { getDictionary, hasLocale } from "@/i18n";
import { getUserVotes, listOffers } from "@/lib/data";
import { getCurrentUser } from "@/lib/session";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await connection();
  const t = getDictionary(lang);
  const me = await getCurrentUser();
  const [offers, myVotes] = await Promise.all([
    listOffers(db),
    me ? getUserVotes(db, me.id) : Promise.resolve({}),
  ]);

  return (
    <>
      <section className="relative mb-6 overflow-hidden rounded-[2rem] bg-accent-soft px-6 py-8 sm:px-10 sm:py-12">
        <span aria-hidden className="absolute -top-8 -right-8 size-40 rounded-full bg-butter" />
        <span aria-hidden className="absolute right-24 -bottom-10 size-24 rounded-full bg-accent/20" />
        <h1 className="relative max-w-2xl text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">{t.home.title}</h1>
        <p className="relative mt-3 max-w-xl text-base text-muted sm:text-lg">{t.home.subtitle}</p>
      </section>
      <Suspense>
        <Explorer lang={lang} offers={offers} myVotes={myVotes} signedIn={!!me} />
      </Suspense>
    </>
  );
}
