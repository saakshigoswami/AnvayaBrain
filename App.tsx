import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import PatientList from './components/PatientList';
import PatientDetail from './components/PatientDetail';
import NewPatientForm from './components/NewPatientForm';
import Collaborations from './components/Collaborations';
import ClinicalInsights from './components/ClinicalInsights';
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
import type { ScannedPrescription } from './types';
import { Users, Plus, ScanLine, Building2, FileText, Route } from 'lucide-react';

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
  const recent = visits.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const stats = [
    { label: t('dash.stat.patients'), value: String(patients.length), icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: t('dash.stat.facilities'), value: String(facilityNames.size), icon: Building2, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: t('dash.stat.multi'), value: String(multiFacility), icon: Route, color: 'text-rose-600', bg: 'bg-rose-50' },
    { label: t('dash.stat.pages'), value: String(scannedPages), icon: FileText, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  ];
  const today = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
  <div className="p-8">
    <div className="flex justify-between items-center mb-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-800">{t('dash.welcome')}</h1>
        <p className="text-slate-500 mt-1">{t('dash.subtitle')}</p>
      </div>
      <div className="flex items-center space-x-4">
        <button
          onClick={onScanForNewPatient}
          className="flex items-center px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition font-bold border border-indigo-100 shadow-sm"
        >
          <ScanLine className="w-4 h-4 mr-2" />
          {t('dash.scanExternal')}
        </button>
        <button 
          onClick={onAddPatient}
          className="flex items-center px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition font-bold shadow-lg shadow-indigo-200"
        >
          <Plus className="w-5 h-5 mr-2" />
          {t('dash.addPatient')}
        </button>
        <div className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-600 text-sm font-medium">
          {t('dash.today', { date: today })}
        </div>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-white p-6 rounded-2xl border border-slate-100 clinical-shadow">
          <div className={`${stat.bg} w-10 h-10 rounded-lg flex items-center justify-center mb-4`}>
            <stat.icon className={`w-5 h-5 ${stat.color}`} />
          </div>
          <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">{stat.label}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{stat.value}</p>
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="bg-white p-6 rounded-2xl border border-slate-100 clinical-shadow">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-bold text-slate-800">{t('dash.recent')}</h3>
          <button onClick={onSeeAll} className="text-indigo-600 text-sm font-semibold hover:underline">{t('dash.viewAll')}</button>
        </div>
        <div className="space-y-4">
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
              className="w-full text-left flex items-center p-4 hover:bg-slate-50 rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center font-bold text-slate-500 mr-4">
                {item.patient[0]}
              </div>
              <div className="flex-1">
                <p className="font-bold text-slate-800">{item.patient}</p>
                <p className="text-xs text-slate-500">{item.type}</p>
              </div>
              <span className="text-xs text-slate-400">{item.time}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-slate-900 p-8 rounded-2xl text-white relative overflow-hidden">
        <div className="relative z-10">
          <h3 className="text-xl font-bold mb-4">{t('dash.intel.title')}</h3>
          <p className="text-slate-400 text-sm leading-relaxed mb-8">
            {t('dash.intel.body')}
          </p>
          <button onClick={onSeeAll} className="px-6 py-3 bg-indigo-600 rounded-xl font-bold hover:bg-indigo-700 transition">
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
  const [activeView, setActiveView] = useState<'landing' | 'dashboard' | 'patients' | 'settings' | 'new-patient' | 'messages' | 'insights' | 'find-care' | 'patient-login' | 'patient-app'>('landing');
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
    setPatients(prev => [newPatient, ...prev]);
    setActiveView('patients');
    insertPatient(newPatient);
  };

  const updatePatient = (updatedPatient: Patient) => {
    setPatients(prev => prev.map(p => p.id === updatedPatient.id ? updatedPatient : p));
    setSelectedPatient(updatedPatient);
    updatePatientInSupabase(updatedPatient);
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
      />
    );
  }

  const updatePatientRecord = (updated: Patient) => {
    setPatientRecord(updated);
    updatePatientInSupabase(updated);
  };

  if (activeView === 'patient-app' && patientRecord) {
    return <PatientApp patient={patientRecord} onSignOut={() => { clearSession(); setPatientRecord(null); setActiveView('landing'); }} onUpdate={updatePatientRecord} />;
  }

  if (activeView === 'landing') {
    return <LandingPage onExplore={() => setActiveView('dashboard')} onPatient={() => setActiveView('patient-login')} />;
  }

  return (
    <Layout
      activeView={activeView === 'new-patient' ? 'patients' : activeView as any}
      onNavigate={handleNavigate}
      onLogoClick={() => setActiveView('landing')}
    >
      {renderContent()}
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
              updatePatientInSupabase(merged);
            } else {
              setPatients(prev => [merged, ...prev]);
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
