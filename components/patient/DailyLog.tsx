import React, { useState, useMemo } from 'react';
import { Pill, CheckCircle2, Circle, Heart, Activity, MessageSquare, Save, Zap } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import type { Patient, MedicationLog, MoodEntry } from '../../types';
import { Card, PageTitle } from './ui';
import { currentMedicines } from '../../lib/patientView';

interface Props {
  patient: Patient;
  onUpdate: (updated: Patient) => void;
}

const DailyLog: React.FC<Props> = ({ patient, onUpdate }) => {
  const { t } = useI18n();
  const today = new Date().toISOString().split('T')[0];
  const meds = useMemo(() => currentMedicines(patient).meds, [patient]);
  
  // Local state for the mood form
  const [moodEmotion, setMoodEmotion] = useState<MoodEntry['emotion']>('Neutral');
  const [energyLevel, setEnergyLevel] = useState<number>(5);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const todayMedsLogs = (patient.medicationLogs || []).filter(l => l.date === today);
  const todayMood = (patient.moodEntries || []).find(m => m.date.startsWith(today));

  const toggleMed = (medName: string) => {
    const existing = todayMedsLogs.find(l => l.medicationName === medName);
    let newLogs = [...(patient.medicationLogs || [])];
    
    if (existing) {
      newLogs = newLogs.filter(l => !(l.date === today && l.medicationName === medName));
    } else {
      newLogs.push({ date: today, medicationName: medName, taken: true });
    }
    
    onUpdate({ ...patient, medicationLogs: newLogs });
  };

  const handleSaveMood = () => {
    setSaving(true);
    const newMood: MoodEntry = {
      id: todayMood?.id || Math.random().toString(36).substring(7),
      date: new Date().toISOString(),
      emotion: moodEmotion,
      energyLevel,
      notes,
    };

    let newMoods = [...(patient.moodEntries || [])];
    if (todayMood) {
      newMoods = newMoods.map(m => m.id === todayMood.id ? newMood : m);
    } else {
      newMoods.push(newMood);
    }

    onUpdate({ ...patient, moodEntries: newMoods });
    
    setTimeout(() => {
      setSaving(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    }, 600);
  };

  const emotions: { value: MoodEntry['emotion']; icon: string }[] = [
    { value: 'Very Happy', icon: '🤩' },
    { value: 'Happy', icon: '😊' },
    { value: 'Neutral', icon: '😐' },
    { value: 'Sad', icon: '😔' },
    { value: 'Very Sad', icon: '😭' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <PageTitle title={t('p.log.title')} sub={t('p.log.sub')} />

      {/* Medication Checklist */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Pill className="w-5 h-5 text-indigo-600" />
          <h2 className="text-xl font-bold text-slate-800">{t('p.log.meds.title')}</h2>
        </div>
        
        {meds.length === 0 ? (
          <Card className="p-6 text-center text-slate-500">
            {t('p.log.meds.empty')}
          </Card>
        ) : (
          <div className="grid gap-3">
            {meds.map((med, i) => {
              const isTaken = todayMedsLogs.some(l => l.medicationName === med.molecule);
              return (
                <button
                  key={i}
                  onClick={() => toggleMed(med.molecule)}
                  className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
                    isTaken 
                      ? 'bg-emerald-50 border-emerald-200 shadow-sm' 
                      : 'bg-white border-slate-100 hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center gap-4 text-left">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                      isTaken ? 'bg-emerald-500 text-white' : 'bg-slate-50 text-slate-400'
                    }`}>
                      {isTaken ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6" />}
                    </div>
                    <div>
                      <p className={`font-bold text-lg ${isTaken ? 'text-emerald-900' : 'text-slate-800'}`}>
                        {med.molecule}
                      </p>
                      <p className="text-sm text-slate-500">{med.dose} · {med.frequency}</p>
                    </div>
                  </div>
                  <span className={`px-4 py-1.5 rounded-lg text-sm font-black uppercase tracking-wider transition-colors ${
                    isTaken ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
                  }`}>
                    {isTaken ? t('p.log.meds.taken') : t('p.log.meds.mark')}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Mood Tracking */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Heart className="w-5 h-5 text-rose-500" />
          <h2 className="text-xl font-bold text-slate-800">{t('p.log.mood.title')}</h2>
        </div>

        <Card className="p-6">
          {/* Emotions */}
          <div className="mb-8">
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">{t('p.log.mood.emotion')}</p>
            <div className="grid grid-cols-5 gap-2">
              {emotions.map(e => (
                <button
                  key={e.value}
                  onClick={() => setMoodEmotion(e.value)}
                  className={`flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all ${
                    moodEmotion === e.value 
                      ? 'bg-indigo-50 border-indigo-500 shadow-md' 
                      : 'bg-slate-50 border-transparent hover:border-slate-200'
                  }`}
                >
                  <span className="text-3xl" role="img" aria-label={e.value}>{e.icon}</span>
                  <span className={`text-[10px] font-black uppercase text-center leading-tight ${
                    moodEmotion === e.value ? 'text-indigo-700' : 'text-slate-500'
                  }`}>
                    {t(`p.log.mood.emotion.${e.value.toLowerCase().replace(' ', '_')}` as any)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Energy */}
          <div className="mb-8">
            <div className="flex justify-between items-center mb-4">
              <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{t('p.log.mood.energy')}</p>
              <span className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 rounded-full font-black text-sm">
                <Zap className="w-4 h-4 fill-amber-500" /> {energyLevel}/10
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={energyLevel}
              onChange={(e) => setEnergyLevel(parseInt(e.target.value))}
              className="w-full h-3 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <div className="flex justify-between mt-2 text-[10px] font-bold text-slate-400 uppercase">
              <span>Low</span>
              <span>High</span>
            </div>
          </div>

          {/* Notes */}
          <div className="mb-6">
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">{t('p.log.mood.notes')}</p>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Record any details about your day..."
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all min-h-[120px] text-slate-800"
            />
          </div>

          <button
            onClick={handleSaveMood}
            disabled={saving}
            className={`w-full h-14 rounded-2xl font-black text-lg flex items-center justify-center gap-2 transition-all shadow-lg ${
              savedSuccess 
                ? 'bg-emerald-500 text-white shadow-emerald-200' 
                : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200'
            }`}
          >
            {saving ? (
              <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
            ) : savedSuccess ? (
              <><CheckCircle2 className="w-6 h-6" /> {t('p.log.mood.saved')}</>
            ) : (
              <><Save className="w-6 h-6" /> {t('p.log.mood.save')}</>
            )}
          </button>
        </Card>
      </section>
      
      {/* Activity Summary (Optional Mini-Stat) */}
      <section className="pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between text-slate-400 font-bold text-[10px] uppercase tracking-widest px-1">
          <div className="flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" /> Latest Activity</div>
          <span>Updated Today</span>
        </div>
      </section>
    </div>
  );
};

export default DailyLog;
