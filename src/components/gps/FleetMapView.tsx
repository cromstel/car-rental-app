'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

import type { Geofence } from '@/hooks/useGeofences';
import type { FleetVehicle, IncidentMarker } from '@/hooks/useFleetMap';

// Ghana-wide default view (roughly Kumasi, centred between the coastal and
// northern branches) so the map has a sane frame even with zero fixes yet.
const GHANA_CENTER: [number, number] = [7.9465, -1.0232];
const GHANA_DEFAULT_ZOOM = 7;

/**
 * Renders vehicle positions (as circle markers, not the default Leaflet
 * pin icon — the pin's image assets need bundler config Next.js doesn't
 * provide out of the box, and a plain SVG circle needs none of that) plus
 * every active geofence as an overlay.
 *
 * Imperative Leaflet rather than react-leaflet: Leaflet itself has no
 * React peer dependency, so this sidesteps any React-19 compatibility
 * question entirely. Only ever rendered client-side (see FleetMap.tsx's
 * `dynamic(..., { ssr: false })`) — Leaflet touches `window` at import
 * time and would break server rendering otherwise.
 */
export const FleetMapView = ({
  fleet,
  geofences,
  incidents,
}: {
  fleet: FleetVehicle[];
  geofences: Geofence[];
  incidents: IncidentMarker[];
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (containerRef.current && !mapRef.current) {
      const map = L.map(containerRef.current).setView(GHANA_CENTER, GHANA_DEFAULT_ZOOM);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();

    geofences.forEach((fence) => {
      const style = { color: fence.active ? '#2563eb' : '#94a3b8', weight: 2, fillOpacity: 0.08 };
      if (
        fence.kind === 'CIRCLE' &&
        fence.centreLat != null &&
        fence.centreLng != null &&
        fence.radiusKm
      ) {
        L.circle([fence.centreLat, fence.centreLng], { radius: fence.radiusKm * 1000, ...style })
          .bindTooltip(fence.name)
          .addTo(layer);
      } else if (fence.kind === 'POLYGON' && fence.vertices && fence.vertices.length >= 3) {
        L.polygon(
          fence.vertices.map((v) => [v.lat, v.lng] as [number, number]),
          style,
        )
          .bindTooltip(fence.name)
          .addTo(layer);
      }
    });

    const withFix = fleet.filter((vehicle) => vehicle.lastFix);
    withFix.forEach((vehicle) => {
      const fix = vehicle.lastFix;
      if (!fix) return;
      const color = fix.geofenceBreach ? '#dc2626' : '#16a34a';
      L.circleMarker([fix.lat, fix.lng], {
        radius: 8,
        color,
        fillColor: color,
        fillOpacity: 0.85,
        weight: 2,
      })
        .bindPopup(
          `<strong>${vehicle.plateNumber}</strong><br/>${vehicle.make} ${vehicle.model}<br/>` +
            `${new Date(fix.timestamp).toLocaleString()}${fix.geofenceBreach ? '<br/><span style="color:#dc2626">Outside a permitted area</span>' : ''}`,
        )
        .addTo(layer);
    });

    // Render open SOS/THEFT incidents as distinct markers
    incidents.forEach((incident) => {
      const color = incident.type === 'SOS' ? '#f97316' : '#a855f7'; // orange for SOS, purple for THEFT
      L.circleMarker([incident.lat, incident.lng], {
        radius: 10,
        color,
        fillColor: color,
        fillOpacity: 0.9,
        weight: 2,
      })
        .bindPopup(
          `<strong>${incident.type} Alert</strong><br/>` +
            `${new Date(incident.createdAt).toLocaleString()}`,
        )
        .addTo(layer);
    });

    if ((withFix.length > 0 || incidents.length > 0) && mapRef.current) {
      const positions = [
        ...withFix.map(
          (vehicle) => [vehicle.lastFix!.lat, vehicle.lastFix!.lng] as [number, number],
        ),
        ...incidents.map((incident) => [incident.lat, incident.lng] as [number, number]),
      ];
      if (positions.length > 0) {
        const bounds = L.latLngBounds(positions);
        mapRef.current.fitBounds(bounds.pad(0.2), { maxZoom: 13 });
      }
    }
  }, [fleet, geofences, incidents]);

  return <div ref={containerRef} className="h-[600px] w-full rounded-lg border border-border" />;
};
