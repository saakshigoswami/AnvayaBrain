import { asObject, guard, type ApiRequest, type ApiResponse } from './_lib/http.js';

// Searches Google Places (New) from the server, so the key never reaches the browser.
// Env: GOOGLE_PLACES_API_KEY (restrict it to "Places API (New)" in Google Cloud).
// For local development it falls back to VITE_GOOGLE_MAPS_API_KEY.

const QUERIES: Record<string, string> = {
  clinician: 'psychiatrist psychologist therapist counselling centre',
  ngo: 'mental health NGO support organisation',
  ambulance: 'ambulance service',
};

const BASE_FIELDS = ['places.id', 'places.displayName', 'places.formattedAddress', 'places.location', 'places.nationalPhoneNumber', 'places.websiteUri', 'places.googleMapsUri', 'places.businessStatus'];
// Ratings come from user reviews; some keys (the free demo key) are not allowed to return them.
const FULL_FIELDS = [...BASE_FIELDS, 'places.rating', 'places.userRatingCount'].join(',');

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!guard(req, res, 20)) return;

  const key = process.env.GOOGLE_PLACES_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key) {
    res.status(503).json({ error: 'places_not_configured' });
    return;
  }

  const b = asObject(req.body);
  const lat = Number(b.lat);
  const lon = Number(b.lon);
  const radiusKm = Number(b.radiusKm);
  const query = QUERIES[String(b.category)];
  if (!query || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(radiusKm) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || radiusKm <= 0) {
    res.status(400).json({ error: 'Invalid search.' });
    return;
  }

  const call = (fieldMask: string) =>
    fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fieldMask },
      body: JSON.stringify({
        textQuery: query,
        regionCode: 'IN',
        maxResultCount: 20,
        locationBias: { circle: { center: { latitude: lat, longitude: lon }, radius: Math.min(Math.round(radiusKm * 1000), 50000) } },
      }),
    });

  try {
    let upstream = await call(FULL_FIELDS);
    if (upstream.status === 400 || upstream.status === 403) upstream = await call(BASE_FIELDS.join(','));
    if (!upstream.ok) {
      res.status(502).json({ error: 'places_upstream_error', upstreamStatus: upstream.status });
      return;
    }
    const json = (await upstream.json()) as { places?: unknown[] };
    res.status(200).json({ places: json.places ?? [] });
  } catch {
    res.status(502).json({ error: 'places_unreachable' });
  }
}
