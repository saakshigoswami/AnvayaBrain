import React, { useState } from 'react';
import { Search, LocateFixed, Phone, Navigation, Globe, Loader2, Stethoscope, HeartHandshake, Siren, ShieldCheck, Map as MapIcon, AlertTriangle } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { CareCategory, CareProvider, GeoPoint, geocodeLocality, hasGoogleMaps, searchCare } from '../../services/careDirectory';
import GoogleMapView from '../GoogleMapView';
import { Card, PageTitle } from './ui';

type Filter = 'all' | CareCategory;

const CATEGORY: Record<CareCategory, { icon: React.ElementType; chip: string; bubble: string }> = {
  clinician: { icon: Stethoscope, chip: 'bg-indigo-50 text-indigo-700', bubble: 'bg-indigo-500' },
  ngo: { icon: HeartHandshake, chip: 'bg-emerald-50 text-emerald-700', bubble: 'bg-emerald-500' },
  ambulance: { icon: Siren, chip: 'bg-rose-50 text-rose-700', bubble: 'bg-rose-500' },
};

const PatientCare: React.FC = () => {
  const { t } = useI18n();
  const [place, setPlace] = useState('');
  const [radiusKm, setRadiusKm] = useState(5);
  const [filter, setFilter] = useState<Filter>('all');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const [center, setCenter] = useState<GeoPoint | null>(null);
  const [providers, setProviders] = useState<CareProvider[]>([]);
  const [showMap, setShowMap] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [selected, setSelected] = useState<CareProvider | null>(null);

  const run = async (point: GeoPoint, radius = radiusKm) => {
    setStatus('loading'); setError(''); setSelected(null);
    try {
      setCenter(point);
      const r = await searchCare({ lat: point.lat, lon: point.lon, radiusKm: radius });
      setProviders(r.providers);
      setStatus('done');
    } catch {
      setError(t('p.c.error'));
      setStatus('error');
    }
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!place.trim()) return;
    setStatus('loading'); setError('');
    try {
      const point = await geocodeLocality(place.trim());
      if (!point) { setError(t('p.c.notFound')); setStatus('error'); return; }
      await run(point);
    } catch {
      setError(t('p.c.error'));
      setStatus('error');
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { setError(t('p.c.locDenied')); setStatus('error'); return; }
    setStatus('loading');
    navigator.geolocation.getCurrentPosition(
      pos => run({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: '' }),
      () => { setError(t('p.c.locDenied')); setStatus('error'); },
      { timeout: 10000 }
    );
  };

  const visible = providers.filter(p => filter === 'all' || p.category === filter);
  const googleMap = showMap && center && hasGoogleMaps && !mapFailed && providers.some(p => p.source === 'google');
  const osmMap = showMap && center && !googleMap
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${center.lon - 0.03},${center.lat - 0.03},${center.lon + 0.03},${center.lat + 0.03}&layer=mapnik&marker=${center.lat},${center.lon}`
    : null;

  const filters: { id: Filter; label: string; icon: React.ElementType }[] = [
    { id: 'all', label: t('p.c.all'), icon: Search },
    { id: 'clinician', label: t('p.c.doctors'), icon: Stethoscope },
    { id: 'ngo', label: t('p.c.ngos'), icon: HeartHandshake },
    { id: 'ambulance', label: t('p.c.ambulance'), icon: Siren },
  ];
  const catLabel = (c: CareCategory) => (c === 'clinician' ? t('p.c.doctors') : c === 'ngo' ? t('p.c.ngos') : t('p.c.ambulance'));

  return (
    <div>
      <PageTitle title={t('p.c.title')} sub={t('p.c.sub')} />

      <div className="rounded-3xl bg-rose-50 border-2 border-rose-100 px-5 py-4 flex items-start gap-3 mb-5">
        <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
        <p className="text-lg font-bold text-rose-800 leading-snug">{t('p.c.emergency')}</p>
      </div>

      <Card className="p-5">
        <form onSubmit={search} className="space-y-3">
          <div className="relative">
            <Search className="w-6 h-6 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input value={place} onChange={e => setPlace(e.target.value)} placeholder={t('p.c.search')} aria-label={t('p.c.search')} className="w-full h-14 pl-12 pr-4 rounded-2xl border-2 border-slate-200 text-xl font-semibold text-slate-800 placeholder:text-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={useMyLocation} className="h-14 rounded-2xl border-2 border-slate-200 bg-white text-base font-bold text-slate-700 flex items-center justify-center gap-2 hover:bg-slate-50"><LocateFixed className="w-5 h-5" />{t('p.c.useLocation')}</button>
            <select value={radiusKm} onChange={e => { const r = Number(e.target.value); setRadiusKm(r); if (center) run(center, r); }} aria-label={t('p.c.radius', { n: radiusKm })} className="h-14 rounded-2xl border-2 border-slate-200 bg-white px-3 text-base font-bold text-slate-700">
              {[2, 5, 10, 25].map(r => <option key={r} value={r}>{t('p.c.radius', { n: r })}</option>)}
            </select>
          </div>
          <button type="submit" disabled={!place.trim() || status === 'loading'} className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xl font-black shadow-lg shadow-emerald-200 flex items-center justify-center gap-2">
            {status === 'loading' ? <><Loader2 className="w-5 h-5 animate-spin" />{t('p.c.searching')}</> : t('p.c.searchBtn')}
          </button>
        </form>
      </Card>

      {status === 'idle' && <p className="text-lg text-slate-500 text-center mt-8 px-4">{t('p.c.hint')}</p>}
      {status === 'error' && <p role="alert" className="mt-5 text-lg font-semibold text-amber-800 bg-amber-50 border border-amber-100 rounded-2xl px-5 py-4">{error}</p>}

      {status === 'done' && (
        <>
          <div className="flex gap-2 overflow-x-auto py-5 -mx-1 px-1">
            {filters.map(f => (
              <button key={f.id} onClick={() => setFilter(f.id)} className={`shrink-0 h-12 px-4 rounded-2xl text-base font-bold border-2 flex items-center gap-2 transition ${filter === f.id ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600'}`}><f.icon className="w-4 h-4" />{f.label}</button>
            ))}
          </div>

          <button onClick={() => setShowMap(s => !s)} className="mb-4 w-full h-12 rounded-2xl bg-slate-100 text-slate-700 font-bold flex items-center justify-center gap-2 hover:bg-slate-200"><MapIcon className="w-5 h-5" />{showMap ? t('p.c.hideMap') : t('p.c.showMap')}</button>
          {googleMap && center && (
            <div className="mb-4 rounded-3xl overflow-hidden border border-slate-200">
              <GoogleMapView center={{ lat: center.lat, lon: center.lon }} radiusKm={radiusKm} providers={visible} selectedId={selected?.id} onSelect={setSelected} onError={() => setMapFailed(true)} />
            </div>
          )}
          {osmMap && <iframe title="Map" src={osmMap} className="w-full h-[360px] rounded-3xl border border-slate-200 mb-4" loading="lazy" />}

          {visible.length === 0 ? (
            <Card className="p-8 text-center text-lg text-slate-500">{t('p.c.none')}</Card>
          ) : (
            <div className="space-y-4">
              {visible.map(p => {
                const c = CATEGORY[p.category];
                return (
                  <Card key={p.id} className={`p-5 ${selected?.id === p.id ? 'ring-4 ring-indigo-200' : ''}`}>
                    <div className="flex items-start gap-3">
                      <span className={`w-12 h-12 rounded-2xl ${c.bubble} flex items-center justify-center shrink-0 shadow-md`}><c.icon className="w-6 h-6 text-white" /></span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-xl font-black text-slate-800 leading-snug">{p.name}</h3>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <span className={`px-3 py-1 rounded-full text-sm font-bold ${c.chip}`}>{catLabel(p.category)}</span>
                          <span className="text-base font-bold text-slate-500">{t('p.c.away', { km: p.distanceKm.toFixed(1) })}</span>
                          {p.verified && <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-sm font-bold"><ShieldCheck className="w-4 h-4" />{t('p.c.checked')}</span>}
                          {p.rating !== undefined && <span className="text-base font-bold text-amber-600">★ {p.rating.toFixed(1)}</span>}
                        </div>
                        {p.address && <p className="text-base text-slate-500 mt-2 leading-snug">{p.address}</p>}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-4">
                      {p.phone ? (
                        <a href={`tel:${p.phone.replace(/\s/g, '')}`} className="h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-black flex items-center justify-center gap-2 shadow-md shadow-emerald-200"><Phone className="w-5 h-5" />{t('p.c.call')}</a>
                      ) : (
                        <span className="h-14 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200" />
                      )}
                      <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`} target="_blank" rel="noopener noreferrer" className="h-14 rounded-2xl border-2 border-slate-200 bg-white text-lg font-bold text-slate-700 flex items-center justify-center gap-2 hover:bg-slate-50"><Navigation className="w-5 h-5" />{t('p.c.directions')}</a>
                    </div>
                    {p.website && <a href={p.website} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-base font-bold text-indigo-600"><Globe className="w-4 h-4" />{t('p.c.website')}</a>}
                  </Card>
                );
              })}
            </div>
          )}
          <p className="text-sm text-slate-400 mt-5 leading-snug">{t('p.c.unverified')}</p>
        </>
      )}
    </div>
  );
};

export default PatientCare;
