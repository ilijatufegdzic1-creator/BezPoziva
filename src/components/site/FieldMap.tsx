"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { FieldVisit } from "@/app/teren/actions/visits";
import { marketingTheme } from "@/lib/marketing";
import "leaflet/dist/leaflet.css";

type Pin = { lat: number; lng: number };

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[char] ?? char;
  });

export function FieldMap({
  visits,
  pick,
  onPick,
}: {
  visits: FieldVisit[];
  pick: Pin | null;
  onPick?: (lat: number, lng: number) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layersRef = useRef<import("leaflet").LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const handlePick = useEffectEvent((lat: number, lng: number) => {
    onPick?.(lat, lng);
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;
    let cancelled = false;
    void import("leaflet").then((leaflet) => {
      if (cancelled || !hostRef.current) return;
      const L = leaflet.default;
      const map = L.map(hostRef.current, {
        zoomControl: true,
        attributionControl: true,
      }).setView([44.8176, 20.4569], 7);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);
      const layers = L.layerGroup().addTo(map);
      mapRef.current = map;
      layersRef.current = layers;
      map.on("click", (event: import("leaflet").LeafletMouseEvent) => {
        handlePick(event.latlng.lat, event.latlng.lng);
      });
      map.whenReady(() => map.invalidateSize());
      setReady(true);
    });
    return () => {
      cancelled = true;
      setReady(false);
      mapRef.current?.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;
    void import("leaflet").then((leaflet) => {
      const L = leaflet.default;
      layers.clearLayers();
      const bounds: import("leaflet").LatLngExpression[] = [];
      for (const visit of visits) {
        if (visit.lat == null || visit.lng == null) continue;
        const marker = L.circleMarker([visit.lat, visit.lng], {
          radius: 8,
          color: marketingTheme.foreground,
          weight: 2,
          fillColor: marketingTheme.accent,
          fillOpacity: 0.9,
        }).bindPopup(
          `<strong>${escapeHtml(visit.salonName)}</strong><br/>${escapeHtml(visit.locationLabel)}`,
        );
        marker.addTo(layers);
        bounds.push([visit.lat, visit.lng]);
      }
      if (pick) {
        L.circleMarker([pick.lat, pick.lng], {
          radius: 10,
          color: marketingTheme.foreground,
          weight: 2,
          fillColor: marketingTheme.accentHover,
          fillOpacity: 1,
        }).addTo(layers);
        bounds.push([pick.lat, pick.lng]);
      }
      if (bounds.length === 1) {
        map.setView(bounds[0] as import("leaflet").LatLngExpression, 14);
      } else if (bounds.length > 1) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [28, 28], maxZoom: 14 });
      }
    });
  }, [visits, pick, ready]);

  return (
    <div
      ref={hostRef}
      className="teren-map h-72 w-full overflow-hidden rounded-2xl border border-accent-muted/30 md:h-96"
    />
  );
}
