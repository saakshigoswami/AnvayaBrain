import { supabase, isSupabaseConfigured } from '../lib/supabase';

export type CareCategory = 'clinician' | 'ngo' | 'ambulance';

export interface CareProvider {
  id: string;
  name: string;
  category: CareCategory;
  lat: number;
  lon: number;
  distanceKm: number;
  address?: string;
  phone?: string;
  website?: string;
  source: 'curated' | 'osm' | 'google';
  /** Google Places only. */
  rating?: number;
  ratingCount?: number;
  placeId?: string;
  mapsUri?: string;
  /** true only for rows our team has checked (curated table). OSM results are never verified. */
  verified: boolean;
  notes?: string;
}

export interface GeoPoint {
  lat: number;
  lon: number;
  label: string;
}

export interface CareQuery {
  lat: number;
  lon: number;
  radiusKm: number;
}

/** Browser key that only draws the map (Maps JavaScript API). It is public by design: restrict it by HTTP referrer in Google Cloud. */
export const googleMapsKey: string = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';
export const hasGoogleMaps = googleMapsKey.length > 0;

/**
 * A directory source. To switch to another provider (e.g. Google Places), add another
 * implementation here and list it in `SOURCES`; the UI does not change.
 */
interface CareDirectorySource {
  name: string;
  search(q: CareQuery): Promise<CareProvider[]>;
}

/**
 * Numbers shown in the emergency banner. A number is displayed only if it is verified against an official
 * source (112.gov.in, PIB release PRID 1866498 for Tele-MANAS); otherwise it is not displayed.
 * 102 is intentionally absent: it is not in the official 112 documentation.
 */
export const NATIONAL_NUMBERS = [
  { label: 'Emergency number', number: '112' },
  { label: 'Ambulance (state service, varies by state)', number: '108' },
  { label: 'Tele-MANAS mental health helpline', number: '14416' },
];

const distanceKm = (aLat: number, aLon: number, bLat: number, bLon: number) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

export async function geocodeLocality(query: string): Promise<GeoPoint | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Location lookup failed');
  const rows = await res.json();
  if (!rows.length) return null;
  return { lat: parseFloat(rows[0].lat), lon: parseFloat(rows[0].lon), label: rows[0].display_name };
}

// ---- OpenStreetMap (Overpass) ----

const overpassQuery = (q: CareQuery) => {
  const around = `(around:${Math.round(q.radiusKm * 1000)},${q.lat},${q.lon})`;
  const nameHit = '"name"~"psychiatr|psycholog|mental|counsel|de-?addiction|rehab|suicide|manas|nimhans",i';
  return `[out:json][timeout:25];
(
  nwr${around}["healthcare"~"psychotherapist|psychiatrist"];
  nwr${around}["healthcare:speciality"~"psychiatry|psychology|psychotherapy"];
  nwr${around}["amenity"~"clinic|doctors|hospital"][${nameHit}];
  nwr${around}["amenity"="social_facility"][${nameHit}];
  nwr${around}["office"="ngo"][${nameHit}];
  nwr${around}["emergency"="ambulance_station"];
  nwr${around}["amenity"="hospital"]["emergency"="yes"];
);
out center tags 120;`;
};

const categorise = (tags: Record<string, string>): CareCategory => {
  if (tags.emergency === 'ambulance_station' || (tags.amenity === 'hospital' && tags.emergency === 'yes' && !/psych|mental/i.test(tags.name || ''))) return 'ambulance';
  if (tags.amenity === 'social_facility' || tags.office === 'ngo') return 'ngo';
  return 'clinician';
};

const osmSource: CareDirectorySource = {
  name: 'OpenStreetMap',
  async search(q) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: new URLSearchParams({ data: overpassQuery(q) }),
    });
    if (!res.ok) throw new Error('Nearby search is busy. Please try again in a moment.');
    const json = await res.json();
    const out: CareProvider[] = [];
    for (const el of json.elements || []) {
      const tags: Record<string, string> = el.tags || {};
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (!tags.name || lat == null || lon == null) continue;
      const address = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean).join(', ');
      out.push({
        id: `osm-${el.type}-${el.id}`,
        name: tags.name,
        category: categorise(tags),
        lat,
        lon,
        distanceKm: distanceKm(q.lat, q.lon, lat, lon),
        address: address || undefined,
        phone: tags.phone || tags['contact:phone'],
        website: tags.website || tags['contact:website'],
        source: 'osm',
        verified: false,
      });
    }
    return out;
  },
};

// ---- Curated list (Supabase table `care_providers`, filled by our team) ----

const curatedSource: CareDirectorySource = {
  name: 'Curated',
  async search(q) {
    if (!isSupabaseConfigured()) return [];
    const { data, error } = await supabase.from('care_providers').select('*').limit(1000);
    if (error || !data) return [];
    return data
      .map((r: any): CareProvider => ({
        id: `curated-${r.id}`,
        name: r.name,
        category: r.category,
        lat: r.lat,
        lon: r.lon,
        distanceKm: distanceKm(q.lat, q.lon, r.lat, r.lon),
        address: r.address || undefined,
        phone: r.phone || undefined,
        website: r.website || undefined,
        source: 'curated',
        verified: !!r.verified,
        notes: r.notes || undefined,
      }))
      .filter(p => p.distanceKm <= q.radiusKm);
  },
};

// ---- Google Places, searched through our own /api/places (the Places key stays on the server) ----
// Used when the browser has a Maps key for drawing the map (VITE_GOOGLE_MAPS_API_KEY). Google's terms want Places
// results shown on a Google map, so without that key we use the free source instead.

const GOOGLE_CATEGORIES: CareCategory[] = ['clinician', 'ngo', 'ambulance'];

const googleSource: CareDirectorySource = {
  name: 'Google Maps',
  async search(q) {
    // Same area and radius within one browser session: reuse the answer instead of paying for it again.
    const cacheKey = `eb-places:${q.lat.toFixed(3)},${q.lon.toFixed(3)},${q.radiusKm}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) return JSON.parse(cached) as CareProvider[];
    } catch { /* storage blocked; just search */ }

    const results = await Promise.all(
      GOOGLE_CATEGORIES.map(async category => {
        const res = await fetch('/api/places', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category, lat: q.lat, lon: q.lon, radiusKm: q.radiusKm }),
        });
        if (!res.ok) throw new Error(`Places ${res.status}`);
        const json = await res.json();
        return ((json.places ?? []) as any[])
          .filter(p => p.businessStatus !== 'CLOSED_PERMANENTLY' && p.location)
          .map((p): CareProvider => ({
            id: `google-${p.id}`,
            name: p.displayName?.text ?? 'Unnamed place',
            category,
            lat: p.location.latitude,
            lon: p.location.longitude,
            distanceKm: distanceKm(q.lat, q.lon, p.location.latitude, p.location.longitude),
            address: p.formattedAddress,
            phone: p.nationalPhoneNumber,
            website: p.websiteUri,
            source: 'google',
            verified: false,
            rating: p.rating,
            ratingCount: p.userRatingCount,
            placeId: p.id,
            mapsUri: p.googleMapsUri,
          }));
      })
    );
    // A place can match two queries; keep it once, under the first category that found it.
    const seen = new Set<string>();
    const providers = results.flat().filter(p => (seen.has(p.id) ? false : (seen.add(p.id), true))).filter(p => p.distanceKm <= q.radiusKm);
    try { sessionStorage.setItem(cacheKey, JSON.stringify(providers)); } catch { /* not cached */ }
    return providers;
  },
};

const SOURCES: CareDirectorySource[] = hasGoogleMaps ? [curatedSource, googleSource] : [curatedSource, osmSource];

export async function searchCare(q: CareQuery): Promise<{ providers: CareProvider[]; failedSources: string[] }> {
  const settled = await Promise.allSettled(SOURCES.map(s => s.search(q)));
  const failedSources: string[] = [];
  const all: CareProvider[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') all.push(...r.value);
    else failedSources.push(SOURCES[i].name);
  });
  // If Google could not answer (key not yet active, quota, network), fall back to the free source so the screen still works.
  if (hasGoogleMaps && !all.some(p => p.source === 'google')) {
    try { all.push(...(await osmSource.search(q))); } catch { failedSources.push(osmSource.name); }
  }
  // Drop OSM/Google duplicates of curated entries (same name within ~150 m).
  const curated = all.filter(p => p.source === 'curated');
  const deduped = all.filter(p =>
    p.source === 'curated' ||
    !curated.some(c => c.name.toLowerCase() === p.name.toLowerCase() && distanceKm(c.lat, c.lon, p.lat, p.lon) < 0.15)
  );
  deduped.sort((a, b) => Number(b.verified) - Number(a.verified) || a.distanceKm - b.distanceKm);
  return { providers: deduped, failedSources };
}
