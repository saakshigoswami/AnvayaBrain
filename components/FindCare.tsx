import React, { useState } from 'react';
import { Search, MapPin, Phone, Globe, Navigation, Loader2, AlertTriangle, ShieldCheck, Siren, HeartHandshake, Stethoscope, LocateFixed } from 'lucide-react';
import { CareCategory, CareProvider, GeoPoint, NATIONAL_NUMBERS, geocodeLocality, hasGoogleMaps, searchCare } from '../services/careDirectory';
import GoogleMapView from './GoogleMapView';

type Filter = 'all' | CareCategory;

const FILTERS: { id: Filter; label: string; icon: React.ElementType }[] = [
  { id: 'all', label: 'All options', icon: MapPin },
  { id: 'clinician', label: 'Therapists & psychiatrists', icon: Stethoscope },
  { id: 'ngo', label: 'NGOs & support', icon: HeartHandshake },
  { id: 'ambulance', label: 'Ambulance', icon: Siren },
];

const CATEGORY_LABEL: Record<CareCategory, string> = {
  clinician: 'Therapist / Psychiatrist',
  ngo: 'NGO / Support',
  ambulance: 'Ambulance / Emergency',
};

const FindCare: React.FC = () => {
  const [locality, setLocality] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [filter, setFilter] = useState<Filter>('all');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const [center, setCenter] = useState<GeoPoint | null>(null);
  const [providers, setProviders] = useState<CareProvider[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, setSelected] = useState<CareProvider | null>(null);
  const [googleMapFailed, setGoogleMapFailed] = useState(false);

  const runSearch = async (point: GeoPoint, radius = radiusKm) => {
    setStatus('loading');
    setError('');
    setSelected(null);
    try {
      setCenter(point);
      const result = await searchCare({ lat: point.lat, lon: point.lon, radiusKm: radius });
      setProviders(result.providers);
      setFailed(result.failedSources);
      setStatus('done');
    } catch (e: any) {
      setError(e?.message || 'Something went wrong. Please try again.');
      setStatus('error');
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locality.trim()) return;
    setStatus('loading');
    setError('');
    try {
      const point = await geocodeLocality(locality.trim());
      if (!point) {
        setError('We could not find that place. Try a nearby area name or a pincode.');
        setStatus('error');
        return;
      }
      await runSearch(point);
    } catch (e: any) {
      setError(e?.message || 'Location lookup failed. Please try again.');
      setStatus('error');
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Location is not available in this browser. Please type your area instead.');
      setStatus('error');
      return;
    }
    setStatus('loading');
    navigator.geolocation.getCurrentPosition(
      pos => runSearch({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your current location' }),
      () => {
        setError('Location permission was denied. Please type your area instead.');
        setStatus('error');
      },
      { timeout: 10000 }
    );
  };

  const visible = providers.filter(p => filter === 'all' || p.category === filter);
  const mapPoint = selected ? { lat: selected.lat, lon: selected.lon } : center;
  const delta = selected ? 0.01 : Math.max(0.02, radiusKm / 111);
  const usesGoogleMap = hasGoogleMaps && !googleMapFailed && providers.some(p => p.source === 'google');
  const usesGoogleListings = providers.some(p => p.source === 'google');
  const mapSrc = mapPoint && !usesGoogleMap
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${mapPoint.lon - delta},${mapPoint.lat - delta},${mapPoint.lon + delta},${mapPoint.lat + delta}&layer=mapnik&marker=${mapPoint.lat},${mapPoint.lon}`
    : null;

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-800">Find Care Nearby</h1>
        <p className="text-slate-500 mt-1">Search any locality to see mental health professionals, NGOs and ambulance options around it.</p>
      </div>

      {/* Emergency banner: always visible */}
      <div className="bg-rose-50 border border-rose-100 rounded-2xl p-5 flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex items-center text-rose-700 font-bold text-sm shrink-0">
          <AlertTriangle className="w-5 h-5 mr-2" />
          In an emergency, call now
        </div>
        <div className="flex flex-wrap gap-3">
          {NATIONAL_NUMBERS.map(n => (
            <a key={n.number} href={`tel:${n.number}`} className="px-4 py-2 bg-white rounded-xl border border-rose-100 hover:border-rose-300 transition">
              <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">{n.label}</span>
              <span className="text-lg font-black text-rose-600">{n.number}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="bg-white p-4 rounded-2xl border border-slate-100 clinical-shadow flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={locality}
            onChange={e => setLocality(e.target.value)}
            placeholder="Your locality or pincode, e.g. Koramangala, Bengaluru"
            aria-label="Locality or pincode"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 focus:outline-none focus:border-indigo-400"
          />
        </div>
        <select
          value={radiusKm}
          onChange={e => {
            const r = Number(e.target.value);
            setRadiusKm(r);
            if (center) runSearch(center, r);
          }}
          aria-label="Search radius"
          className="px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 bg-white"
        >
          {[2, 5, 10, 25].map(r => <option key={r} value={r}>Within {r} km</option>)}
        </select>
        <button type="button" onClick={handleUseMyLocation} className="px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition flex items-center justify-center">
          <LocateFixed className="w-4 h-4 mr-2" /> Use my location
        </button>
        <button type="submit" disabled={!locality.trim() || status === 'loading'} className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition disabled:bg-slate-300 disabled:cursor-not-allowed">
          Search
        </button>
      </form>

      {/* Category filters */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Care type">
        {FILTERS.map(f => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`flex items-center px-4 py-2 rounded-full text-xs font-bold border transition ${
              filter === f.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            <f.icon className="w-3.5 h-3.5 mr-2" /> {f.label}
          </button>
        ))}
      </div>

      {(filter === 'ambulance' || filter === 'all') && (
        <p className="text-xs text-slate-500">
          We cannot book or dispatch an ambulance. Call <strong>108</strong> or <strong>112</strong> for emergencies; the list below shows nearby providers you can contact.
        </p>
      )}

      {/* States */}
      {status === 'idle' && (
        <div className="bg-white p-12 rounded-3xl border border-dashed border-slate-200 text-center text-slate-400">
          <MapPin className="w-10 h-10 mx-auto mb-4" />
          <p className="font-bold text-slate-600">Enter a locality to see what is available near you.</p>
        </div>
      )}
      {status === 'loading' && (
        <div className="bg-white p-12 rounded-3xl border border-slate-100 text-center text-slate-500">
          <Loader2 className="w-8 h-8 mx-auto mb-4 animate-spin text-indigo-600" />
          <p className="font-bold">Searching nearby options…</p>
        </div>
      )}
      {status === 'error' && (
        <div className="bg-amber-50 p-6 rounded-2xl border border-amber-100 text-amber-800 text-sm font-medium flex items-start">
          <AlertTriangle className="w-4 h-4 mr-3 mt-0.5 shrink-0" /> {error}
        </div>
      )}

      {status === 'done' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-3">
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">
              {visible.length} result{visible.length === 1 ? '' : 's'} near {center?.label.split(',').slice(0, 2).join(',')}
            </p>
            {failed.length > 0 && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl p-3">
                Results from {failed.join(' and ')} could not be loaded, so this list may be incomplete.
              </p>
            )}
            {visible.length === 0 && (
              <div className="bg-white p-8 rounded-2xl border border-slate-100 text-slate-500 text-sm">
                Nothing found in this category within {radiusKm} km. Try a larger radius or a different area. Public map data is incomplete in some places, so absence here does not mean no help exists.
              </div>
            )}
            {visible.map(p => (
              <div
                key={p.id}
                onClick={() => setSelected(p)}
                className={`bg-white p-5 rounded-2xl border transition cursor-pointer ${selected?.id === p.id ? 'border-indigo-400 shadow-md' : 'border-slate-100 hover:border-indigo-200'}`}
              >
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <p className="font-bold text-slate-800">{p.name}</p>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">{CATEGORY_LABEL[p.category]}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-700">{p.distanceKm.toFixed(1)} km</p>
                    {p.verified ? (
                      <span className="inline-flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded mt-1"><ShieldCheck className="w-3 h-3 mr-1" />Checked by our team</span>
                    ) : (
                      <span className="inline-block text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-0.5 rounded mt-1">{p.source === 'google' ? 'Google listing, unverified' : 'Unverified listing'}</span>
                    )}
                  </div>
                </div>
                {p.rating !== undefined && (
                  <p className="text-xs text-slate-600 mt-2 font-bold">★ {p.rating.toFixed(1)}<span className="font-medium text-slate-400"> ({p.ratingCount ?? 0} Google reviews)</span></p>
                )}
                {p.address && <p className="text-xs text-slate-500 mt-2">{p.address}</p>}
                {p.notes && <p className="text-xs text-slate-500 mt-1">{p.notes}</p>}
                <div className="flex flex-wrap gap-2 mt-3">
                  {p.phone && (
                    <a onClick={e => e.stopPropagation()} href={`tel:${p.phone.replace(/\s/g, '')}`} className="flex items-center px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition">
                      <Phone className="w-3 h-3 mr-1.5" /> {p.phone}
                    </a>
                  )}
                  {p.website && (
                    <a onClick={e => e.stopPropagation()} href={p.website} target="_blank" rel="noopener noreferrer" className="flex items-center px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition">
                      <Globe className="w-3 h-3 mr-1.5" /> Website
                    </a>
                  )}
                  <a onClick={e => e.stopPropagation()} href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`} target="_blank" rel="noopener noreferrer" className="flex items-center px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition">
                    <Navigation className="w-3 h-3 mr-1.5" /> Directions
                  </a>
                </div>
              </div>
            ))}
            <p className="text-[11px] text-slate-400 leading-relaxed pt-2">
              {usesGoogleListings ? 'Listings come from Google Maps and a list maintained by our team.' : 'Listings come from OpenStreetMap contributors and a list maintained by our team.'} This is a directory, not a recommendation or an endorsement. Ratings are Google users’ opinions, not a clinical assessment. Please call ahead to confirm availability, fees and hours.
            </p>
          </div>

          <div className="lg:col-span-2">
            {usesGoogleMap && center && (
              <div className="bg-white p-2 rounded-2xl border border-slate-100 clinical-shadow lg:sticky lg:top-6">
                <GoogleMapView
                  center={{ lat: center.lat, lon: center.lon }}
                  radiusKm={radiusKm}
                  providers={visible}
                  selectedId={selected?.id}
                  onSelect={setSelected}
                  onError={() => setGoogleMapFailed(true)}
                />
                <p className="text-[10px] text-slate-400 p-2">Map data © Google. Pins: purple therapists, green NGOs, red ambulance.</p>
              </div>
            )}
            {mapSrc && (
              <div className="bg-white p-2 rounded-2xl border border-slate-100 clinical-shadow lg:sticky lg:top-6">
                <iframe title="Map" src={mapSrc} className="w-full h-[420px] rounded-xl border-0" loading="lazy" />
                <p className="text-[10px] text-slate-400 p-2">Map © OpenStreetMap contributors</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default FindCare;
