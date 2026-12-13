import { db } from "@/db";
import { OverpassError } from "@/lib/osm";
import { MAX_CELLS, bboxCells, parseBbox, snapBbox } from "@/lib/store-grid";
import { fetchStoresInBbox } from "@/lib/stores";

// GET /api/stores?bbox=south,west,north,east — chain stores from OSM, cached at the CDN for a day (see #16).
export async function GET(request: Request) {
  const raw = parseBbox(new URL(request.url).searchParams.get("bbox"));
  const bbox = raw && snapBbox(raw);
  if (!bbox || bboxCells(bbox) > MAX_CELLS) return Response.json({ error: "bad bbox" }, { status: 400 });
  try {
    const stores = await fetchStoresInBbox(db, bbox);
    return Response.json({ stores }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (err) {
    console.error("stores lookup failed", err instanceof OverpassError ? err.message : err);
    return Response.json({ error: "unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
