"use client";

import { useState, useTransition } from "react";
import { reportExpired } from "@/app/actions";
import { getDictionary, type Locale } from "@/i18n";

/** Anonymous "this expired" flag; the offer stays listed but is marked for a moderator to re-check. */
export function ReportButton({ offerId, lang, reported }: { offerId: number; lang: Locale; reported: boolean }) {
  const t = getDictionary(lang).offer;
  const [done, setDone] = useState(reported);
  const [pending, start] = useTransition();
  if (done) return null;
  return (
    <button
      type="button"
      disabled={pending}
      className="chip text-xs"
      onClick={() => start(async () => { if ((await reportExpired({ offerId })).ok) setDone(true); })}
    >
      {t.report}
    </button>
  );
}
