"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef } from "react";
import { SITE } from "@/lib/site";
import type { Bbox } from "@/lib/store-grid";
import type { MapPoint } from "./map-utils";

// OpenFreeMap Positron (light vector style): free, no API key. Fallback if it ever needs payment: Leaflet + CARTO raster (#26).
const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

export default function MapView({
  points, me, onPick, picked, draggable = false, fitAll = false, fit = true, onBounds, className = "h-[65vh]",
}: {
  points: MapPoint[];
  me?: [number, number] | null;
  onPick?: (lat: number, lng: number) => void;
  picked?: [number, number] | null;
  // The picked pin can be dragged (reported through onPick).
  draggable?: boolean;
  // Fit the view to every point, however many (e.g. all stores of one chain).
  fitAll?: boolean;
  // Fit the view to a small set of points (default). Off when the caller loads points by viewport instead.
  fit?: boolean;
  // Called with the visible area on load and after every pan/zoom.
  onBounds?: (b: Bbox) => void;
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const meMarker = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  const onBoundsRef = useRef(onBounds);
  useEffect(() => {
    onPickRef.current = onPick;
    onBoundsRef.current = onBounds;
  }, [onPick, onBounds]);

  useEffect(() => {
    const m = new maplibregl.Map({
      container: el.current!,
      style: MAP_STYLE,
      center: [SITE.center[1], SITE.center[0]],
      zoom: 11,
      maxZoom: 19,
    });
    m.on("click", (e) => {
      // Clicks on a marker or inside a popup are not clicks on the map.
      if ((e.originalEvent.target as Element).closest(".maplibregl-marker, .maplibregl-popup")) return;
      onPickRef.current?.(e.lngLat.lat, e.lngLat.lng);
    });
    const reportBounds = () => {
      const b = m.getBounds();
      onBoundsRef.current?.({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() });
    };
    m.on("moveend", reportBounds);
    reportBounds();
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current!;
    for (const mk of markers.current) mk.remove();
    markers.current = points.map((p) => {
      const dot = document.createElement("span");
      dot.style.cssText =
        "display:grid;place-items:center;width:32px;height:32px;font-size:17px;background:var(--surface);border:2px solid var(--accent);border-radius:50%;box-shadow:0 1px 4px rgb(0 0 0/.25);cursor:pointer";
      dot.textContent = p.icon;
      return new maplibregl.Marker({ element: dot })
        .setLngLat([p.lng, p.lat])
        .setPopup(new maplibregl.Popup({ maxWidth: "260px", offset: 18 }).setHTML(p.popupHtml))
        .addTo(m);
    });
    // Fit to markers only when the set of points is small and local (e.g. brand page), unless asked to.
    if (fit && points.length > 0 && (fitAll || points.length <= 30)) {
      const bounds = new maplibregl.LngLatBounds();
      for (const p of points) bounds.extend([p.lng, p.lat]);
      m.fitBounds(bounds, { maxZoom: 15, padding: 30, animate: false });
    }
  }, [points, fitAll, fit]);

  useEffect(() => {
    const m = map.current!;
    meMarker.current?.remove();
    meMarker.current = null;
    const spot = picked ?? me;
    if (!spot) return;
    const dot = document.createElement("span");
    const size = picked && draggable ? 22 : 18;
    dot.style.cssText = `display:block;width:${size}px;height:${size}px;background:#3b82f6;border:3px solid #2563eb;border-radius:50%;box-shadow:0 1px 4px rgb(0 0 0/.35)`;
    const mk = new maplibregl.Marker({ element: dot, draggable: !!(picked && draggable) }).setLngLat([spot[1], spot[0]]).addTo(m);
    mk.on("dragend", () => {
      const { lat, lng } = mk.getLngLat();
      onPickRef.current?.(lat, lng);
    });
    meMarker.current = mk;
    // Don't jump around while someone fine-tunes the pin: only move when it's off screen or zoomed far out.
    if (m.getZoom() < 14 || !m.getBounds().contains([spot[1], spot[0]])) m.jumpTo({ center: [spot[1], spot[0]], zoom: Math.max(m.getZoom(), 14) });
  }, [me, picked, draggable]);

  return <div ref={el} className={`w-full overflow-hidden rounded-2xl border border-border ${onPick ? "cursor-crosshair" : ""} ${className}`} />;
}
