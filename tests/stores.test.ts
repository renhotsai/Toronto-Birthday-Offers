import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import { brands, locations } from "@/db/schema";
import { seedOffers } from "@/lib/seed";
import { MAX_CELLS, bboxCells, dedupeStores, parseBbox, snapBbox } from "@/lib/store-grid";
import { fetchStoresInBbox } from "@/lib/stores";
import { SEED_OFFERS } from "../data/seed-offers";
import { freshDb, hasTestDb } from "./helpers";

describe("snapBbox", () => {
  it("snaps outward to the grid so nearby viewports share a key", () => {
    const a = snapBbox({ south: 43.61, west: -79.41, north: 43.7, east: -79.3 });
    const b = snapBbox({ south: 43.64, west: -79.45, north: 43.74, east: -79.26 });
    expect(a).toEqual({ south: 43.5, west: -79.5, north: 43.75, east: -79.25 });
    expect(b).toEqual(a);
  });
  it("is idempotent, clamps to the GTA, and rejects junk or areas outside it", () => {
    const a = snapBbox({ south: 40, west: -90, north: 50, east: -70 })!;
    expect(a).toEqual({ south: 43.25, west: -80.25, north: 44.25, east: -78.75 });
    expect(snapBbox(a)).toEqual(a);
    expect(snapBbox({ south: 10, west: 10, north: 11, east: 11 })).toBeNull();
    expect(snapBbox({ south: 44, west: -79, north: 43, east: -78 })).toBeNull();
    expect(parseBbox("1,2,3")).toBeNull();
    expect(parseBbox("1,2,x,4")?.north).toBeNaN();
    expect(snapBbox(parseBbox("1,2,x,4")!)).toBeNull();
  });
  it("counts cells so oversized viewports can be refused", () => {
    expect(bboxCells(snapBbox({ south: 43.6, west: -79.4, north: 43.7, east: -79.3 })!)).toBe(1);
    expect(bboxCells(snapBbox({ south: 40, west: -90, north: 50, east: -70 })!)).toBeGreaterThan(MAX_CELLS);
  });
});

it("dedupeStores drops stores already shown from the DB and repeats across cells", () => {
  const s = (osmId: string, lat: number, brandId = 1) => ({ osmId, brandId, lat, lng: -79.4, name: null, address: null });
  const out = dedupeStores([s("node/1", 43.6), s("node/2", 43.6004), s("node/3", 43.7), s("node/3", 43.7), s("node/4", 43.6004, 2)], [
    { brandId: 1, lat: 43.6, lng: -79.4 },
  ]);
  expect(out.map((x) => x.osmId)).toEqual(["node/3", "node/4"]);
});

describe.skipIf(!hasTestDb)("fetchStoresInBbox", () => {
  let db: Db;
  beforeAll(async () => {
    db = await freshDb();
    await seedOffers(db, SEED_OFFERS);
  });
  afterAll(async () => db?.$client.end());

  it("queries Overpass once per cell, matches stores to brands, and serves repeats from cache", async () => {
    const dennys = (await db.select().from(brands)).find((b) => b.name === "Denny's")!;
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ elements: [
        { type: "node", id: 1, lat: 43.65, lon: -79.38, tags: { brand: "Denny's", name: "Denny's" } },
        { type: "node", id: 2, lat: 43.66, lon: -79.39, tags: { brand: "Unknown Co" } },
      ] }), { status: 200 }),
    ) as unknown as typeof fetch;
    const cell = snapBbox({ south: 43.6, west: -79.4, north: 43.7, east: -79.3 })!;

    const first = await fetchStoresInBbox(db, cell, { fetchImpl });
    const second = await fetchStoresInBbox(db, cell, { fetchImpl });
    expect(first).toEqual([{ osmId: "node/1", brandId: dennys.id, lat: 43.65, lng: -79.38, name: "Denny's", address: null }]);
    expect(second).toEqual(first);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe.skipIf(!hasTestDb)("fetchStoresInBbox safeguards", () => {
  it("hides moderator-hidden stores even when cached, and shares one call between concurrent requests", async () => {
    const db = await freshDb();
    try {
      await seedOffers(db, SEED_OFFERS);
      const dennys = (await db.select().from(brands)).find((b) => b.name === "Denny's")!;
      const fetchImpl = vi.fn(async () =>
        new Response(JSON.stringify({ elements: [
          { type: "node", id: 11, lat: 43.9, lon: -79.0, tags: { brand: "Denny's" } },
          { type: "node", id: 12, lat: 43.91, lon: -79.01, tags: { brand: "Denny's" } },
        ] }), { status: 200 }),
      ) as unknown as typeof fetch;
      const cell = snapBbox({ south: 43.8, west: -79.1, north: 43.9, east: -79.0 })!;
      const [a, b] = await Promise.all([fetchStoresInBbox(db, cell, { fetchImpl }), fetchStoresInBbox(db, cell, { fetchImpl })]);
      expect(a).toHaveLength(2);
      expect(b).toHaveLength(2);
      expect(fetchImpl).toHaveBeenCalledTimes(1);

      await db.insert(locations).values({ osmId: "node/11", lat: 43.9, lng: -79.0, brandId: dennys.id, source: "osm", hidden: true });
      expect((await fetchStoresInBbox(db, cell, { fetchImpl })).map((s) => s.osmId)).toEqual(["node/12"]);
    } finally {
      await db.$client.end();
    }
  });
});
