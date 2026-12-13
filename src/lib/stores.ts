import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import type { Db } from "@/db";
import { brands, locations, offers } from "@/db/schema";
import { brandTagFilter, fetchOverpass, parseOverpass, wikidataFilter, type OverpassOptions } from "./osm";
import { bboxKey, type Bbox, type FetchedStore } from "./store-grid";
import { createCache, createThrottle } from "./throttle";

const cache = createCache<FetchedStore[]>(24 * 60 * 60 * 1000, 100);
const throttle = createThrottle(1000);
// Concurrent requests for one cell share a single Overpass call, and a failure is remembered briefly so an outage isn't hammered.
const inflight = new Map<string, Promise<FetchedStore[]>>();
const failures = createCache<Error>(60_000, 100);

/**
 * Chain stores inside one (already snapped) grid cell, for every brand that has an active offer and an OSM match.
 * One Overpass query covers all brands; results are matched back to brands by brand:wikidata, then brand tag.
 */
export async function fetchStoresInBbox(db: Db, b: Bbox, opts: OverpassOptions = {}): Promise<FetchedStore[]> {
  const stores = await fetchCell(db, b, opts);
  // Checked on every request, not cached, so a moderator hiding a store takes effect at once (the importer also never revives hidden rows).
  if (!stores.length) return stores;
  const hidden = await db
    .select({ osmId: locations.osmId })
    .from(locations)
    .where(and(eq(locations.hidden, true), inArray(locations.osmId, stores.map((s) => s.osmId))));
  const hiddenIds = new Set(hidden.map((h) => h.osmId));
  return hiddenIds.size ? stores.filter((s) => !hiddenIds.has(s.osmId)) : stores;
}

function fetchCell(db: Db, b: Bbox, opts: OverpassOptions): Promise<FetchedStore[]> {
  const key = bboxKey(b);
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const failed = failures.get(key);
  if (failed) return Promise.reject(failed);
  let pending = inflight.get(key);
  if (!pending) {
    pending = loadCell(db, b, opts)
      .catch((err: Error) => {
        failures.set(key, err);
        throw err;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  return pending;
}

async function loadCell(db: Db, b: Bbox, opts: OverpassOptions): Promise<FetchedStore[]> {
  const key = bboxKey(b);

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
