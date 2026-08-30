'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

import type { TripPoint } from '@/hooks/useTrips';

/**
 * Renders one rental's route as a polyline with start/end markers. Same
 * imperative-Leaflet approach as FleetMapView.tsx — see its header
 * comment for why (no React peer dep, no default-icon asset problem).
 */
export const TripMapView = ({ points }: { points: TripPoint[] }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (containerRef.current && !mapRef.current) {
      const map = L.map(containerRef.current).setView([7.9465, -1.0232], 7);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      mapRef.current = map;
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map && points.length > 0) {
      const latLngs = points.map((point) => [point.lat, point.lng] as [number, number]);
      const line = L.polyline(latLngs, { color: '#2563eb', weight: 3 }).addTo(map);
      const start = L.circleMarker(latLngs[0], {
        radius: 7,
        color: '#16a34a',
        fillColor: '#16a34a',
        fillOpacity: 0.9,
      })
        .bindTooltip('Start')
        .addTo(map);
      const end = L.circleMarker(latLngs[latLngs.length - 1], {
        radius: 7,
        color: '#dc2626',
        fillColor: '#dc2626',
        fillOpacity: 0.9,
      })
        .bindTooltip('End')
        .addTo(map);

      map.fitBounds(line.getBounds().pad(0.2), { maxZoom: 14 });

      return () => {
        line.remove();
        start.remove();
        end.remove();
      };
    }

    return () => undefined;
  }, [points]);

  return <div ref={containerRef} className="h-[500px] w-full rounded-lg border border-border" />;
};
