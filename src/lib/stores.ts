import { and, eq, isNotNull, or } from "drizzle-orm";
import type { Db } from "@/db";
import { brands, offers } from "@/db/schema";
import { brandTagFilter, fetchOverpass, parseOverpass, wikidataFilter, type OverpassOptions } from "./osm";
import { bboxKey, type Bbox, type FetchedStore } from "./store-grid";
import { createCache, createThrottle } from "./throttle";

const cache = createCache<FetchedStore[]>(24 * 60 * 60 * 1000, 100);
const throttle = createThrottle(1000);

/**
 * Chain stores inside one (already snapped) grid cell, for every brand that has an active offer and an OSM match.
 * One Overpass query covers all brands; results are matched back to brands by brand:wikidata, then brand tag.
 */
export async function fetchStoresInBbox(db: Db, b: Bbox, opts: OverpassOptions = {}): Promise<FetchedStore[]> {
  const key = bboxKey(b);
  const hit = cache.get(key);
  if (hit) return hit;

  const rows = await db
    .selectDistinct({ id: brands.id, osmName: brands.osmName, osmWikidata: brands.osmWikidata })
    .from(brands)
    .innerJoin(offers, eq(offers.brandId, brands.id))
    .where(and(eq(offers.state, "active"), or(isNotNull(brands.osmName), isNotNull(brands.osmWikidata))));
  if (!rows.length) return [];

  const filters = rows.flatMap((r) => [r.osmWikidata && wikidataFilter(r.osmWikidata), r.osmName && brandTagFilter(r.osmName)]).filter(Boolean);
  const bbox = `(${b.south},${b.west},${b.north},${b.east})`;
  const query = `[out:json][timeout:60];(${filters.map((f) => `nwr${f}${bbox};`).join("")});out center tags;`;
  const elements = await throttle(() => fetchOverpass(query, { timeoutMs: 60_000, retries: 0, ...opts }));

  const byWikidata = new Map(rows.flatMap((r) => (r.osmWikidata ? [[r.osmWikidata, r.id] as const] : [])));
  const byName = new Map(rows.flatMap((r) => (r.osmName ? [[r.osmName.toLowerCase(), r.id] as const] : [])));
  const wikidataOf = new Map(elements.map((e) => [`${e.type}/${e.id}`, e.tags?.["brand:wikidata"]]));
  const stores = parseOverpass(elements).flatMap((s) => {
    const qid = wikidataOf.get(s.osmId);
    const brandId = (qid && byWikidata.get(qid)) || (s.brand && byName.get(s.brand.toLowerCase()));
    return brandId ? [{ osmId: s.osmId, brandId, lat: s.lat, lng: s.lng, name: s.name, address: s.address }] : [];
  });
  cache.set(key, stores);
  return stores;
}
