import React, { useEffect, useRef } from 'react';
import { googleMapsKey, type CareCategory, type CareProvider } from '../services/careDirectory';

// The Google Maps JavaScript API has no bundled types here, so it is used through `any`.
let loader: Promise<void> | null = null;

function loadGoogleMaps(onAuthFailure: () => void): Promise<void> {
  (window as any).gm_authFailure = onAuthFailure; // called by Google when the key is rejected
  if ((window as any).google?.maps) return Promise.resolve();
  if (loader) return loader;
  loader = new Promise<void>((resolve, reject) => {
    (window as any).__ebMapsReady = () => resolve();
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsKey)}&callback=__ebMapsReady&loading=async`;
    script.async = true;
    script.onerror = () => {
      loader = null;
      reject(new Error('Google Maps could not be loaded'));
    };
    document.head.appendChild(script);
  });
  return loader;
}

const COLORS: Record<CareCategory, string> = { clinician: '#6366f1', ngo: '#10b981', ambulance: '#e11d48' };

interface Props {
  center: { lat: number; lon: number };
  radiusKm: number;
  providers: CareProvider[];
  selectedId?: string;
  onSelect: (p: CareProvider) => void;
  /** Called if the key is rejected or the script cannot load, so the caller can show the free map instead. */
  onError: () => void;
}

const GoogleMapView: React.FC<Props> = ({ center, radiusKm, providers, selectedId, onSelect, onError }) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const markers = useRef<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps(onError)
      .then(() => {
        if (cancelled || !box.current || map.current) return;
        const g = (window as any).google;
        map.current = new g.maps.Map(box.current, {
          center: { lat: center.lat, lng: center.lon },
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
      })
      .catch(onError);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redraw the pins whenever the results or the selection change.
  useEffect(() => {
    const g = (window as any).google;
    if (!map.current || !g?.maps) return;
    markers.current.forEach(m => m.setMap(null));
    markers.current = [];
    const bounds = new g.maps.LatLngBounds();
    bounds.extend({ lat: center.lat, lng: center.lon });

    const searchCentre = new g.maps.Marker({
      map: map.current,
      position: { lat: center.lat, lng: center.lon },
      title: 'Search area',
      icon: { path: g.maps.SymbolPath.CIRCLE, scale: 6, fillColor: '#0f172a', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 },
      zIndex: 1,
    });
    markers.current.push(searchCentre);

    providers.forEach(p => {
      const isSelected = p.id === selectedId;
      const marker = new g.maps.Marker({
        map: map.current,
        position: { lat: p.lat, lng: p.lon },
        title: p.name,
        icon: {
          path: g.maps.SymbolPath.CIRCLE,
          scale: isSelected ? 11 : 8,
          fillColor: COLORS[p.category],
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: isSelected ? 3 : 2,
        },
        zIndex: isSelected ? 1000 : 10,
      });
      marker.addListener('click', () => onSelect(p));
      markers.current.push(marker);
      bounds.extend({ lat: p.lat, lng: p.lon });
    });

    const selected = providers.find(p => p.id === selectedId);
    if (selected) {
      map.current.panTo({ lat: selected.lat, lng: selected.lon });
      if ((map.current.getZoom() ?? 0) < 14) map.current.setZoom(15);
    } else if (providers.length) {
      map.current.fitBounds(bounds, 48);
    } else {
      map.current.setCenter({ lat: center.lat, lng: center.lon });
      map.current.setZoom(radiusKm <= 2 ? 15 : radiusKm <= 5 ? 14 : radiusKm <= 10 ? 13 : 11);
    }
  }, [providers, selectedId, center.lat, center.lon, radiusKm, onSelect]);

  return <div ref={box} className="w-full h-[420px] rounded-xl bg-slate-100" role="application" aria-label="Map of care options" />;
};

export default GoogleMapView;
