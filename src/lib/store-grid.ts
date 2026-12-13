import { SITE } from "./site";
import { distanceKm } from "./status";

// Pure helpers shared by /api/stores and the Explorer, so neither pulls the DB or Overpass client into the other's bundle.

// A DB location this close to a fetched OSM store of the same brand is taken to be that store (see importBrandLocations).
export const MATCH_RADIUS_KM = 0.05;

/** Size of a cache cell in degrees (~28 km N-S): a few cells cover the viewport at city zoom. */
export const GRID_DEG = 0.25;

export type Bbox = { south: number; west: number; north: number; east: number };

const cells = (deg: number) => Math.round(deg / GRID_DEG);
const round = (n: number) => Number(n.toFixed(6));

/**
 * Snaps a viewport outward to the fixed grid and clamps it to the GTA, so nearby viewports share one URL (and one
 * CDN / Overpass cache entry). Returns null when the box lies wholly outside the GTA or is malformed.
 */
export function snapBbox(b: Bbox): Bbox | null {
  if (![b.south, b.west, b.north, b.east].every(Number.isFinite) || b.south >= b.north || b.west >= b.east) return null;
  const g = SITE.gtaBounds;
  const snapped = {
    south: Math.floor(b.south / GRID_DEG + 1e-9) * GRID_DEG,
    west: Math.floor(b.west / GRID_DEG + 1e-9) * GRID_DEG,
    north: Math.ceil(b.north / GRID_DEG - 1e-9) * GRID_DEG,
    east: Math.ceil(b.east / GRID_DEG - 1e-9) * GRID_DEG,
  };
  const out = {
    south: round(Math.max(snapped.south, Math.floor(g.south / GRID_DEG) * GRID_DEG)),
    west: round(Math.max(snapped.west, Math.floor(g.west / GRID_DEG) * GRID_DEG)),
    north: round(Math.min(snapped.north, Math.ceil(g.north / GRID_DEG) * GRID_DEG)),
    east: round(Math.min(snapped.east, Math.ceil(g.east / GRID_DEG) * GRID_DEG)),
  };
  return out.south < out.north && out.west < out.east ? out : null;
}

// A viewport spanning more than this many cells is refused: zoomed that far out, markers are useless anyway.
export const MAX_CELLS = 16;
export const bboxCells = (b: Bbox) => cells(b.north - b.south) * cells(b.east - b.west);

export const bboxKey = (b: Bbox) => `${b.south},${b.west},${b.north},${b.east}`;

export function parseBbox(s: string | null): Bbox | null {
  const [south, west, north, east, ...rest] = (s ?? "").split(",").map(Number);
  if (south === undefined || west === undefined || north === undefined || east === undefined || rest.length) return null;
  return { south, west, north, east };
}

export type FetchedStore = { osmId: string; brandId: number; lat: number; lng: number; name: string | null; address: string | null };

/** Fetched stores minus those already shown from the DB (same brand, within MATCH_RADIUS_KM). Also drops repeats across cells. */
export function dedupeStores<T extends { osmId?: string | null; brandId: number; lat: number; lng: number }>(fetched: FetchedStore[], existing: T[]) {
  const seen = new Set(existing.flatMap((e) => (e.osmId ? [e.osmId] : [])));
  return fetched.filter((s) => {
    if (seen.has(s.osmId)) return false;
    seen.add(s.osmId);
    return !existing.some((e) => e.brandId === s.brandId && distanceKm([e.lat, e.lng], [s.lat, s.lng]) <= MATCH_RADIUS_KM);
  });
}
