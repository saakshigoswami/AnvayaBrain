import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import PatientList from './components/PatientList';
import PatientDetail from './components/PatientDetail';
import NewPatientForm from './components/NewPatientForm';
import Collaborations from './components/Collaborations';
import ClinicalInsights from './components/ClinicalInsights';
import ResearchCorner from './components/ResearchCorner';
import LandingPage from './components/LandingPage';
import { Patient } from './types';
import { MOCK_PATIENTS } from './constants';
import { fetchPatients, seedDemoDataIfEmpty, insertPatient, updatePatientInSupabase, getLastLoadError, mergeScanIntoPatient, saveScannedPrescriptionToSupabase } from './services/patientService';
import FindCare from './components/FindCare';
import { useI18n } from './lib/i18n';
import PatientLogin from './components/patient/PatientLogin';
import PatientApp from './components/patient/PatientApp';
import { clearSession, loadSession, patientLogin } from './lib/patientSession';
import PrescriptionScanner from './components/PrescriptionScanner';
import { AskClinicLauncher } from './components/AskClinic';
import type { ScannedPrescription } from './types';
import { Users, Plus, ScanLine, Building2, FileText, Route } from 'lucide-react';
import { recordRichness, THIN_RECORD_VISITS } from './lib/recordRichness';

const DashboardOverview: React.FC<{
  patients: Patient[];
  onSeeAll: () => void;
  onAddPatient: () => void;
  onScanForNewPatient: () => void;
  onSelectPatient: (p: Patient) => void;
}> = ({ patients, onSeeAll, onAddPatient, onScanForNewPatient, onSelectPatient }) => {
  const { t, locale } = useI18n();
  // Every number below is counted from the loaded patient records.
  const facilityNames = new Set<string>();
  let multiFacility = 0;
  let scannedPages = 0;
  const visits: { record: Patient; patient: string; facility: string; date: string }[] = [];
  for (const p of patients) {
    const own = new Set<string>((p.clinicalJourney ?? []).map(j => j.facility));
    own.forEach(f => facilityNames.add(f));
    if (own.size >= 2) multiFacility += 1;
    scannedPages += p.prescriptions?.length ?? 0;
    for (const j of p.clinicalJourney ?? []) visits.push({ record: p, patient: p.name, facility: j.facility, date: j.date });
  }
  // Latest visit per patient, newest first, with thin records (fewer than 3 visit dates, e.g. a single test scan)
  // after the patients who have a full history.
  const seen = new Set<string>();
  const recent = visits
    .sort((a, b) => {
      const thinA = recordRichness(a.record) < THIN_RECORD_VISITS ? 1 : 0;
      const thinB = recordRichness(b.record) < THIN_RECORD_VISITS ? 1 : 0;
      return thinA - thinB || b.date.localeCompare(a.date);
    })
    .filter(v => (seen.has(v.record.id) ? false : (seen.add(v.record.id), true)))
    .slice(0, 4);
  const stats = [
    { label: t('dash.stat.patients'), value: String(patients.length), icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: t('dash.stat.facilities'), value: String(facilityNames.size), icon: Building2, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: t('dash.stat.multi'), value: String(multiFacility), icon: Route, color: 'text-rose-600', bg: 'bg-rose-50' },
    { label: t('dash.stat.pages'), value: String(scannedPages), icon: FileText, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  ];
  const today = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
  <div className="p-8">
    <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-800">{t('dash.welcome')}</h1>
        <p className="text-slate-500 mt-1">{t('dash.subtitle')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={onScanForNewPatient}
          className="flex items-center h-10 px-4 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition text-sm font-bold border border-indigo-100 shadow-sm"
        >
          <ScanLine className="w-4 h-4 mr-2" />
          {t('dash.scanExternal')}
        </button>
        <button 
          onClick={onAddPatient}
          className="flex items-center h-10 px-4 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition text-sm font-bold shadow-sm"
        >
          <Plus className="w-4 h-4 mr-2" />
          {t('dash.addPatient')}
        </button>
        <div className="hidden lg:flex items-center h-10 px-4 bg-white border border-slate-200 rounded-xl text-slate-600 text-sm font-medium whitespace-nowrap">
          {t('dash.today', { date: today })}
        </div>
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-white p-5 rounded-2xl border border-slate-100 clinical-shadow">
          <div className={`${stat.bg} w-9 h-9 rounded-lg flex items-center justify-center mb-3`}>
            <stat.icon className={`w-5 h-5 ${stat.color}`} />
          </div>
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{stat.label}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{stat.value}</p>
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <div className="bg-white p-5 rounded-2xl border border-slate-100 clinical-shadow">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-lg font-bold text-slate-800">{t('dash.recent')}</h3>
          <button onClick={onSeeAll} className="text-indigo-600 text-sm font-semibold hover:underline">{t('dash.viewAll')}</button>
        </div>
        <div className="-mx-2 space-y-1">
          {recent.length === 0 && <p className="text-sm text-slate-400 p-4">{t('dash.noVisits')}</p>}
          {recent.map((item) => ({
            record: item.record,
            patient: item.patient,
            type: t('dash.visitAt', { facility: item.facility }),
            time: new Date(item.date).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
          })).map((item, i) => (
            <button
              type="button"
              key={i}
              onClick={() => onSelectPatient(item.record)}
              className="w-full text-left flex items-center px-2 py-2.5 hover:bg-slate-50 rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <div className="w-9 h-9 shrink-0 bg-slate-100 rounded-full flex items-center justify-center font-bold text-slate-500 mr-3">
                {item.patient[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800 truncate">{item.patient}</p>
                <p className="text-xs text-slate-500 truncate">{item.type}</p>
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap ml-3">{item.time}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-slate-900 p-6 rounded-2xl text-white relative overflow-hidden">
        <div className="relative z-10">
          <h3 className="text-lg font-bold mb-2">{t('dash.intel.title')}</h3>
          <p className="text-slate-400 text-sm leading-relaxed mb-5">
            {t('dash.intel.body')}
          </p>
          <button onClick={onSeeAll} className="h-10 px-5 bg-indigo-600 rounded-xl text-sm font-bold hover:bg-indigo-700 transition">
            {t('dash.intel.cta')}
          </button>
        </div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-600/10 rounded-full -mr-20 -mt-20 blur-3xl"></div>
      </div>
    </div>
  </div>
  );
};

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<'landing' | 'dashboard' | 'patients' | 'settings' | 'new-patient' | 'messages' | 'insights' | 'research' | 'find-care' | 'patient-login' | 'patient-app'>('landing');
  const { t } = useI18n();
  const [patientRecord, setPatientRecord] = useState<Patient | null>(null);
  // If this tab already has a patient session, restore it (fresh data from the server) instead of asking again.
  const [patientLoading, setPatientLoading] = useState<boolean>(() => !!loadSession());
  const [patients, setPatients] = useState<Patient[]>(MOCK_PATIENTS);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(false);
  const [dataSource, setDataSource] = useState<'supabase' | 'mock' | null>(null); // so you can see on Vercel if Supabase is used
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showDashboardScanner, setShowDashboardScanner] = useState(false);
  const [pendingScanForNewPatient, setPendingScanForNewPatient] = useState<ScannedPrescription | null>(null);

  useEffect(() => {
    const saved = loadSession();
    if (!saved) return;
    patientLogin(saved.patientId, saved.dob).then(r => {
      if (r.ok) {
        setPatientRecord(r.patient);
        setActiveView('patient-app');
      } else {
        clearSession();
      }
      setPatientLoading(false);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const fromDb = await fetchPatients();
        if (cancelled) return;
        if (fromDb.length > 0) {
          setPatients(fromDb);
          setDataSource('supabase');
        } else {
          const afterSeed = await seedDemoDataIfEmpty();
          if (cancelled) return;
          if (afterSeed.length > 0) {
            setPatients(afterSeed);
            setDataSource('supabase');
          } else {
            setLoadError(getLastLoadError() ?? 'The database returned no patients.');
            setDataSource('mock');
          }
        }
      } catch (e: any) {
        console.warn('[App] Patient data load failed:', e);
        if (!cancelled) {
          setLoadError(e?.message ?? String(e));
          setDataSource('mock');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleNavigate = (view: string) => {
    setActiveView(view as any);
    setSelectedPatient(null);
  };

  const handleAddPatient = (newPatient: Patient) => {
    setPatients(prev => [...prev, newPatient]); // new patients go to the end of the lists
    setActiveView('patients');
    insertPatient(newPatient);
  };

  const updatePatient = (updatedPatient: Patient) => {
    const previous = patients.find(p => p.id === updatedPatient.id) ?? (selectedPatient?.id === updatedPatient.id ? selectedPatient : undefined);
    setPatients(prev => prev.map(p => p.id === updatedPatient.id ? updatedPatient : p));
    setSelectedPatient(updatedPatient);
    // Adds only what changed compared with the previous copy; never deletes stored history.
    updatePatientInSupabase(updatedPatient, previous ?? undefined);
  };

  const renderContent = () => {
    if (selectedPatient) {
      return (
        <PatientDetail 
          patient={selectedPatient} 
          onBack={() => setSelectedPatient(null)} 
          onUpdatePatient={updatePatient}
        />
      );
    }

    switch (activeView) {
      case 'dashboard':
        return (
          <DashboardOverview
            patients={patients}
            onSeeAll={() => setActiveView('patients')} 
            onAddPatient={() => { setPendingScanForNewPatient(null); setActiveView('new-patient'); }}
            onScanForNewPatient={() => setShowDashboardScanner(true)}
            onSelectPatient={setSelectedPatient}
          />
        );
      case 'patients':
        return (
          <PatientList 
            patients={patients}
            onSelectPatient={setSelectedPatient} 
            onAddNew={() => setActiveView('new-patient')}
            dataSource={dataSource}
            loadError={loadError}
          />
        );
      case 'new-patient':
        return (
          <NewPatientForm 
            onSave={(patient) => { setPendingScanForNewPatient(null); handleAddPatient(patient); }}
            onCancel={() => { setPendingScanForNewPatient(null); setActiveView('dashboard'); }}
            initialFromScan={pendingScanForNewPatient ? {
              diagnosis: pendingScanForNewPatient.diagnosis,
              chiefComplaint: pendingScanForNewPatient.diagnosis || 'From scanned record',
              receptionNotes: [pendingScanForNewPatient.hospitalName, pendingScanForNewPatient.doctorName].filter(Boolean).length
                ? `Scanned: ${pendingScanForNewPatient.hospitalName || 'External'} – ${pendingScanForNewPatient.doctorName || 'Doctor'}`
                : 'Registered from scanned prescription.',
              scannedPrescription: pendingScanForNewPatient,
            } : undefined}
          />
        );
      case 'messages':
        return <Collaborations />;
      case 'insights':
        return <ClinicalInsights patients={patients} />;
      case 'research':
        return <ResearchCorner patients={patients} />;
      case 'find-care':
        return <FindCare />;
      default:
        return <div className="p-8 text-slate-500 italic">Module under development...</div>;
    }
  };

  if (loading) {
    return (
      <Layout activeView="dashboard" onNavigate={() => {}}>
        <div className="flex items-center justify-center min-h-[60vh]">
          <p className="text-slate-500 font-medium">Loading patient data…</p>
        </div>
      </Layout>
    );
  }

  if (patientLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-emerald-50 via-white to-indigo-50">
        <div className="w-14 h-14 border-4 border-emerald-100 border-t-emerald-500 rounded-full animate-spin" />
        <p className="text-lg font-semibold text-slate-500">{t('p.loading')}</p>
      </div>
    );
  }

  if (activeView === 'patient-login') {
    return (
      <PatientLogin
        onSuccess={p => { setPatientRecord(p); setActiveView('patient-app'); }}
        onBackToDoctor={() => setActiveView('landing')}
        onSwitchToDoctor={() => { setSelectedPatient(null); setActiveView('dashboard'); }}
      />
    );
  }

  // The patient app holds a reduced copy of the record (no diagnosis, scores or notes), so it must never write that copy
  // back over the full record. Daily Log entries stay on this device for now; they have no table yet.
  const updatePatientRecord = (updated: Patient) => {
    setPatientRecord(updated);
  };

  if (activeView === 'patient-app' && patientRecord) {
    return (
      <PatientApp
        patient={patientRecord}
        onHome={() => setActiveView('landing')}
        onSwitchToDoctor={() => { setSelectedPatient(null); setActiveView('dashboard'); }}
        onSignOut={() => { clearSession(); setPatientRecord(null); setActiveView('landing'); }}
        onUpdate={updatePatientRecord}
      />
    );
  }

  if (activeView === 'landing') {
    return <LandingPage onExplore={() => setActiveView('dashboard')} onPatient={() => setActiveView('patient-login')} />;
  }

  return (
    <Layout
      activeView={activeView === 'new-patient' ? 'patients' : activeView as any}
      onNavigate={handleNavigate}
      onLogoClick={() => setActiveView('landing')}
      onSwitchToPatient={() => setActiveView(patientRecord ? 'patient-app' : 'patient-login')}
    >
      {renderContent()}
      <AskClinicLauncher patients={patients} />
      {showDashboardScanner && (
        <PrescriptionScanner
          onCancel={() => setShowDashboardScanner(false)}
          onComplete={(rx) => {
            setShowDashboardScanner(false);
            const cleanUhid = (rx.uhid || '').trim().toLowerCase();
            const cleanName = (rx.patientName || '').trim().toLowerCase();
            const existing = patients.find(p => {
              if (cleanUhid) {
                const hasUhid =
                  (p.clinicalJourney || []).some(j => (j.facilityUhid || '').trim().toLowerCase() === cleanUhid) ||
                  (p.prescriptions || []).some(pr => (pr.notes || '').toLowerCase().includes(cleanUhid));
                if (hasUhid) return true;
              }
              return cleanName ? p.name.trim().toLowerCase() === cleanName : false;
            }) ?? null;

            const merged = mergeScanIntoPatient(existing, rx);
            if (existing) {
              setPatients(prev => prev.map(p => (p.id === merged.id ? merged : p)));
              updatePatientInSupabase(merged, existing); // adds only what the scan added
            } else {
              setPatients(prev => [...prev, merged]);
              insertPatient(merged);
            }
            saveScannedPrescriptionToSupabase(merged.id, rx);
            setSelectedPatient(merged);
          }}
        />
      )}
    </Layout>
  );
};

export default App;
