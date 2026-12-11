import React, { useState, useRef, useEffect } from 'react';
import { PrescriptionItem, ScannedPrescription } from '../types';
import { GeminiService } from '../services/geminiService';
import {
  checkGemmaHealth,
  scanPrescriptionWithGemma,
  type GemmaHealth,
  type GemmaScanResult,
} from '../services/gemmaService';
import {
  X,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Pill,
  Edit3,
  ShieldCheck,
  FileText,
  Search,
  Eye,
  BrainCircuit,
  Building2,
  Stethoscope,
  Calendar,
  Activity,
  Heart,
  User,
  Hash,
  Cpu,
  Cloud,
  Plus,
  Trash2,
  Sparkles,
  Lock,
} from 'lucide-react';

export interface InitialScanPatientContext {
  uhid?: string;
  name?: string;
  age?: string;
  gender?: string;
  hospital?: string;
}

interface PrescriptionScannerProps {
  onComplete: (prescription: ScannedPrescription) => void;
  onCancel: () => void;
  initialPatient?: InitialScanPatientContext;
}

const DEMO_IMAGE = '/demo/demo_prescription_blacked_out.jpg';
const DEMO_PATIENT = {
  uhid: 'DEMO/2026/001',
  name: 'Demo Patient (Judges)',
  age: '41',
  gender: 'Male',
  hospital: 'Central Hospital Psychiatry OPD',
};

const PrescriptionScanner: React.FC<PrescriptionScannerProps> = ({
  onComplete,
  onCancel,
  initialPatient,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'processing' | 'review'>('idle');
  const [step, setStep] = useState<'ocr' | 'parsing'>('ocr');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reader Engine: Gemini Cloud is the default on the web demo. Gemma 4 E4B runs on the clinic's own edge device,
  // so it can only be chosen when its local server is reachable.
  const [readerEngine, setReaderEngine] = useState<'gemma' | 'gemini'>('gemini');
  const [demoLoading, setDemoLoading] = useState(false);
  const [gemmaHealth, setGemmaHealth] = useState<GemmaHealth | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Patient Intake Popup Fields (Stored in hospital record, NEVER sent to AI)
  const [uhid, setUhid] = useState(initialPatient?.uhid || '');
  const [patientName, setPatientName] = useState(initialPatient?.name || '');
  const [patientGender, setPatientGender] = useState(initialPatient?.gender || 'Female');
  const [patientAge, setPatientAge] = useState(initialPatient?.age || '');
  const [intakeHospital, setIntakeHospital] = useState(initialPatient?.hospital || '');
  const [consentCare, setConsentCare] = useState(true);
  const [consentImprove, setConsentImprove] = useState(false);

  // Extracted Document & Clinical Metadata (Reviewable & Editable)
  const [rawText, setRawText] = useState('');
  const [readerLabel, setReaderLabel] = useState('gemma4-v2');
  const [inferenceSeconds, setInferenceSeconds] = useState<number | undefined>(undefined);
  const [rxDate, setRxDate] = useState('');
  const [hospital, setHospital] = useState('');
  const [doctor, setDoctor] = useState('');
  const [dept, setDept] = useState('');
  const [diag, setDiag] = useState('');
  const [scaleName, setScaleName] = useState('');
  const [scaleScore, setScaleScore] = useState('');
  const [examinationText, setExaminationText] = useState('');
  const [complaintsText, setComplaintsText] = useState('');
  const [adviceText, setAdviceText] = useState('');
  const [nextVisit, setNextVisit] = useState('');

  const [editedItems, setEditedItems] = useState<PrescriptionItem[]>([]);
  const [isVerified, setIsVerified] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check local Gemma server status when modal opens
  useEffect(() => {
    let mounted = true;
    const poll = () => {
      checkGemmaHealth().then(h => {
        if (mounted) setGemmaHealth(h);
      });
    };
    poll();
    const id = setInterval(poll, 6000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  // Elapsed timer while AI is reading
  useEffect(() => {
    if (status !== 'processing') {
      setElapsedSec(0);
      return;
    }
    const t0 = Date.now();
    const id = setInterval(() => {
      setElapsedSec(Math.round((Date.now() - t0) / 100) / 10);
    }, 200);
    return () => clearInterval(id);
  }, [status]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setErrorMsg(null);
      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result as string);
      reader.readAsDataURL(selectedFile);
    }
  };

  const fillDemoPriya = () => {
    setUhid('CR/65698030');
    setPatientName('Priya Menon');
    setPatientAge('43');
    setPatientGender('Female');
    setIntakeHospital('Central Hospital Psychiatry OPD');
    setConsentCare(true);
    setErrorMsg(null);
  };

  // Demo for judges: a synthetic prescription with identity already blacked out, plus a demo identity for the
  // hospital record. If the scanner was opened from a patient's page, that patient's details are kept.
  const useDemoPrescription = async () => {
    setDemoLoading(true);
    setErrorMsg(null);
    try {
      const blob = await fetch(DEMO_IMAGE).then(r => {
        if (!r.ok) throw new Error('Could not load the demo prescription.');
        return r.blob();
      });
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Could not read the demo prescription.'));
        reader.readAsDataURL(blob);
      });
      setFile(new File([blob], 'demo_prescription_blacked_out.jpg', { type: 'image/jpeg' }));
      setPreview(dataUrl);
      if (!initialPatient?.uhid && !initialPatient?.name) {
        setUhid(DEMO_PATIENT.uhid);
        setPatientName(DEMO_PATIENT.name);
        setPatientAge(DEMO_PATIENT.age);
        setPatientGender(DEMO_PATIENT.gender);
        setIntakeHospital(DEMO_PATIENT.hospital);
      }
      setConsentCare(true);
      if (!gemmaHealth?.ready) setReaderEngine('gemini');
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not load the demo prescription.');
    } finally {
      setDemoLoading(false);
    }
  };

  const processPrescription = async () => {
    if (!preview) return;
    if (!uhid.trim() || !patientName.trim()) {
      setErrorMsg('Please enter the patient UHID and Full Name before scanning.');
      return;
    }
    if (!consentCare) {
      setErrorMsg('Patient care consent is required before processing the record.');
      return;
    }

    setErrorMsg(null);
    setStatus('processing');
    setStep('ocr');

    try {
      const base64Data = preview.split(',')[1];

      if (readerEngine === 'gemma') {
        const result: GemmaScanResult = await scanPrescriptionWithGemma(base64Data);
        setRawText(result.rawText);
        setReaderLabel(result.reader || 'gemma4-v2');
        setInferenceSeconds(result.inferenceSeconds);
        setRxDate(result.prescriptionDate || new Date().toISOString().split('T')[0]);
        setHospital(intakeHospital.trim() || result.hospitalName || 'Central Hospital Psychiatry OPD');
        setDoctor(result.doctorName || '');
        setDept(result.department || 'Psychiatry OPD');
        setDiag(result.diagnosis || '');
        setScaleName(result.scale?.name || '');
        setScaleScore(result.scale?.score || '');
        setExaminationText((result.examination || []).join(' · '));
        setComplaintsText((result.complaints || []).join(' · '));
        setAdviceText((result.advice || []).join(' · '));
        setNextVisit(result.nextVisit || '');
        setEditedItems(result.items);
        setStatus('review');
      } else {
        const gemini = new GeminiService();
        const result = await gemini.scanPrescription(base64Data);
        setRawText(result.rawText);
        setReaderLabel('gemini-3-flash-preview');
        setInferenceSeconds(undefined);
        setRxDate(result.prescriptionDate || new Date().toISOString().split('T')[0]);
        setHospital(intakeHospital.trim() || result.hospitalName || '');
        setDoctor(result.doctorName || '');
        setDept(result.department || 'Psychiatry');
        setDiag(result.diagnosis || '');
        setScaleName('');
        setScaleScore('');
        setExaminationText('');
        setComplaintsText('');
        setAdviceText('');
        setNextVisit('');
        setEditedItems(result.items);
        setStatus('review');
      }
    } catch (error: any) {
      setErrorMsg(
        error?.message ||
          'Digitization failed. Please check that gemma_server.py is running (or switch to Gemini Cloud) and try again.'
      );
      setStatus('idle');
    }
  };

  const handleItemChange = (index: number, field: keyof PrescriptionItem, value: string) => {
    const updated = [...editedItems];
    updated[index] = { ...updated[index], [field]: value };
    setEditedItems(updated);
  };

  const handleAddEmptyItem = () => {
    setEditedItems(prev => [
      ...prev,
      {
        name: '',
        dosage: '',
        frequency: '',
        duration: '',
        confidence: 'high',
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setEditedItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleFinalize = () => {
    if (!preview) return;

    const cleanUhid = uhid.trim();
    const notesParts = ['Document type: prescription'];
    if (cleanUhid) notesParts.push(`UHID at this facility: ${cleanUhid}`);

    const finalized: ScannedPrescription = {
      id: `rx-${Date.now()}`,
      date: rxDate || new Date().toISOString().split('T')[0],
      hospitalName: hospital || intakeHospital || 'Central Hospital Psychiatry OPD',
      doctorName: doctor,
      department: dept,
      diagnosis: diag,
      imageUrl: preview,
      rawText,
      items: editedItems,
      verifiedBy: 'Dr. Aditi Rao',
      verifiedAt: new Date().toISOString(),
      notes: notesParts.join(' · '),
      uhid: cleanUhid || undefined,
      patientName: patientName.trim() || undefined,
      patientGender: patientGender || undefined,
      patientAge: patientAge ? Number(patientAge) : undefined,
      consentCare,
      consentImprove,
      reader: readerLabel,
      inferenceSeconds,
      scale: scaleName || scaleScore ? { name: scaleName, score: scaleScore } : undefined,
      examination: examinationText
        ? examinationText.split('·').map(s => s.trim()).filter(Boolean)
        : undefined,
      complaints: complaintsText
        ? complaintsText.split('·').map(s => s.trim()).filter(Boolean)
        : undefined,
      advice: adviceText
        ? adviceText.split('·').map(s => s.trim()).filter(Boolean)
        : undefined,
      nextVisit: nextVisit || undefined,
    };

    onComplete(finalized);
  };

  const formatPct = (p?: number) => (typeof p === 'number' ? `${(p * 100).toFixed(1)}%` : null);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className={`bg-white rounded-3xl shadow-2xl overflow-hidden transition-all duration-500 flex flex-col ${
          status === 'review' ? 'max-w-7xl w-full h-[calc(95vh/var(--app-zoom,1))]' : status === 'idle' ? 'max-w-6xl w-full max-h-[calc(94vh/var(--app-zoom,1))]' : 'max-w-2xl w-full max-h-[calc(94vh/var(--app-zoom,1))]'
        }`}
      >
        {/* Header */}
        <div className="px-8 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center">
              <ShieldCheck className="w-5 h-5 mr-3 text-indigo-600" />
              De-Identified Prescription Intake &amp; Gemma Digitization
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Identity stays in your hospital record. Only the de-identified prescription is sent to AI.
            </p>
          </div>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-slate-200 rounded-full transition text-slate-400"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          {status === 'idle' && (
            <div className="p-6 grid lg:grid-cols-2 gap-6 items-start">
             <div className="space-y-5 min-w-0">
              {errorMsg && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Step 1: Patient Identity & UHID Form (Never sent to AI) */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-emerald-600" />
                    <span className="text-[11px] font-black uppercase tracking-widest text-slate-700">
                      1. Patient Registration &amp; UHID (Never Sent to AI)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fillDemoPriya}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-600 hover:bg-indigo-100 text-[11px] font-bold transition border border-indigo-200/60"
                  >
                    <Sparkles className="w-3 h-3" />
                    Fill Demo: Priya Menon (CR/65698030)
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1 flex items-center">
                      <Hash className="w-3 h-3 mr-1 text-indigo-600" /> Hospital UHID *
                    </label>
                    <input
                      type="text"
                      required
                      value={uhid}
                      onChange={e => setUhid(e.target.value)}
                      placeholder="e.g. CR/65698030"
                      className="w-full px-3.5 py-2.5 bg-white rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1 flex items-center">
                      <User className="w-3 h-3 mr-1 text-indigo-600" /> Patient Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={e => setPatientName(e.target.value)}
                      placeholder="e.g. Priya Menon"
                      className="w-full px-3.5 py-2.5 bg-white rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1">
                        Gender *
                      </label>
                      <select
                        value={patientGender}
                        onChange={e => setPatientGender(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1">
                        Age (Years)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={patientAge}
                        onChange={e => setPatientAge(e.target.value)}
                        placeholder="e.g. 43"
                        className="w-full px-3 py-2.5 bg-white rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1 flex items-center">
                      <Building2 className="w-3 h-3 mr-1 text-indigo-600" /> Facility / Hospital Name
                    </label>
                    <input
                      type="text"
                      value={intakeHospital}
                      onChange={e => setIntakeHospital(e.target.value)}
                      placeholder="e.g. Central Hospital Psychiatry OPD"
                      className="w-full px-3.5 py-2.5 bg-white rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Consent Toggles */}
                <div className="pt-2 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={consentCare}
                      onChange={e => setConsentCare(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Patient consents to clinicians viewing this record for care *</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-500">
                    <input
                      type="checkbox"
                      checked={consentImprove}
                      onChange={e => setConsentImprove(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Allow de-identified training use</span>
                  </label>
                </div>
              </div>

              {/* Step 2: AI Reader Engine Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-widest text-slate-700">
                    2. Select AI Reader Engine
                  </span>
                  {gemmaHealth && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        gemmaHealth.ready
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          gemmaHealth.ready ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      {gemmaHealth.ready
                        ? `Gemma 4 E4B Ready (${(gemmaHealth.device || 'local').toUpperCase()})`
                        : 'Gemma Server Offline'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setReaderEngine('gemma')}
                    disabled={!gemmaHealth?.ready}
                    aria-disabled={!gemmaHealth?.ready}
                    className={`p-3.5 rounded-2xl border-2 text-left transition flex items-start gap-3 disabled:opacity-60 disabled:cursor-not-allowed ${
                      readerEngine === 'gemma'
                        ? 'border-indigo-600 bg-indigo-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-xl ${
                        readerEngine === 'gemma' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800">Gemma 4 E4B + LoRA v2 (Clinic)</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {gemmaHealth?.ready
                          ? 'Fine-tuned local reader with token-level confidence intervals'
                          : 'Runs on the clinic\'s own edge device, so the page never leaves the clinic. Not reachable from this web demo; please use Gemini.'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReaderEngine('gemini')}
                    className={`p-3.5 rounded-2xl border-2 text-left transition flex items-start gap-3 ${
                      readerEngine === 'gemini'
                        ? 'border-indigo-600 bg-indigo-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-xl ${
                        readerEngine === 'gemini' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Cloud className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800">Gemini Vision (Cloud) · Demo default</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Fast cloud transcription of de-identified pages
                      </p>
                    </div>
                  </button>
                </div>
              </div>

             </div>
             <div className="space-y-4 min-w-0">
              {/* Step 3: Upload Already De-Identified Prescription */}
              <div className="space-y-2">
                <span className="text-[11px] font-black uppercase tracking-widest text-slate-700 block">
                  3. Select Already De-Identified Prescription Image *
                </span>
                {!preview && (
                  <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-4 p-4 rounded-2xl border border-indigo-200 bg-indigo-50/60">
                    <button
                      type="button"
                      onClick={useDemoPrescription}
                      disabled={demoLoading}
                      className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      aria-label="Attach the demo prescription"
                    >
                      <img
                        src={DEMO_IMAGE}
                        alt="Demo prescription with patient identity blacked out"
                        className="w-40 h-56 object-cover object-top rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition"
                      />
                    </button>
                    <div className="min-w-0 flex-1 flex flex-col justify-center text-center sm:text-left">
                      <p className="text-sm font-bold text-slate-800">Try it with our demo prescription</p>
                      <p className="text-xs text-slate-600 mt-1">
                        A synthetic psychiatry OPD page with the patient&apos;s name, registration number and MRN label
                        already blacked out. Attaching it also fills in a demo UHID and patient details.
                      </p>
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3">
                        <button
                          type="button"
                          onClick={useDemoPrescription}
                          disabled={demoLoading}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-60 transition"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {demoLoading ? 'Attaching…' : 'Attach demo prescription'}
                        </button>
                        <a
                          href={DEMO_IMAGE}
                          download="demo_prescription_blacked_out.jpg"
                          className="text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          Download image
                        </a>
                      </div>
                    </div>
                  </div>
                )}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`w-full ${preview ? 'h-[22rem]' : 'h-32'} border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all group`}
                >
                  {preview ? (
                    <img
                      src={preview}
                      className="h-full w-full object-contain rounded-2xl p-3"
                      alt="De-identified prescription preview"
                    />
                  ) : (
                    <>
                      <div className="w-10 h-10 bg-slate-50 rounded-2xl flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                        <Upload className="w-5 h-5 text-slate-400 group-hover:text-indigo-600" />
                      </div>
                      <p className="font-bold text-sm text-slate-700 text-center px-4">
                        Or upload your own de-identified prescription
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Name, UHID &amp; phone blacked out · Supports JPG, PNG
                      </p>
                    </>
                  )}
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileChange}
                />
              </div>

              <button
                disabled={!preview || !uhid.trim() || !patientName.trim() || !consentCare}
                onClick={processPrescription}
                className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition shadow-xl shadow-indigo-100"
              >
                {readerEngine === 'gemma'
                  ? 'Process De-Identified Prescription with Gemma 4 E4B'
                  : 'Process De-Identified Prescription with Gemini'}
              </button>
             </div>
            </div>
          )}

          {status === 'processing' && (
            <div className="p-20 flex flex-col items-center justify-center text-center">
              <div className="relative mb-8">
                <div className="w-24 h-24 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                <BrainCircuit className="w-8 h-8 text-indigo-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">
                {readerEngine === 'gemma'
                  ? 'Gemma 4 E4B + LoRA v2 is Reading the De-Identified Page...'
                  : step === 'ocr'
                  ? 'Performing Neural OCR...'
                  : 'Structuring Medical Context...'}
              </h3>
              <p className="text-sm text-slate-500 max-w-md">
                Patient identity ({patientName}, UHID <span className="font-mono font-bold">{uhid}</span>) is
                kept local. Only the blacked-out image was sent to the model.
              </p>
              <div className="mt-6 px-4 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold tabular-nums">
                Elapsed time: {elapsedSec.toFixed(1)}s
              </div>
            </div>
          )}

          {status === 'review' && (
            <div className="flex flex-1 overflow-hidden">
              {/* Left: De-identified Scan */}
              <div className="w-1/2 bg-slate-900 flex flex-col border-r border-slate-800">
                <div className="p-4 bg-slate-800/50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">
                      De-Identified Prescription Source
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                      Identity Blacked Out
                    </span>
                  </div>
                  <div className="flex space-x-2">
                    <button className="p-1.5 hover:bg-slate-700 rounded text-slate-400">
                      <Search className="w-4 h-4" />
                    </button>
                    <button className="p-1.5 hover:bg-slate-700 rounded text-slate-400">
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
                  <img
                    src={preview!}
                    className="max-w-full shadow-2xl rounded-lg"
                    alt="De-identified Prescription Scan"
                  />
                </div>
              </div>

              {/* Right: Structured Data Review with Gemma Confidence Intervals */}
              <div className="w-1/2 bg-white overflow-y-auto p-8 space-y-6">
                <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-100 pb-4">
                  <h3 className="text-lg font-bold text-slate-800 flex items-center">
                    <FileText className="w-5 h-5 mr-2 text-indigo-600" />
                    Doctor Validation Workspace
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
                      Reader: {readerLabel}
                      {typeof inferenceSeconds === 'number' ? ` · ${inferenceSeconds}s` : ''}
                    </span>
                    <div className="flex items-center text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                      <CheckCircle2 className="w-3 h-3 mr-1" /> AI Draft Ready
                    </div>
                  </div>
                </div>

                {/* Patient Identity Banner (From Popup Intake, Never Sent to AI) */}
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center text-sm">
                      {patientName.trim()[0]?.toUpperCase() || 'P'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900">{patientName}</span>
                        <span className="px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800 font-mono text-xs font-bold">
                          UHID: {uhid}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {patientGender}
                        {patientAge ? ` · ${patientAge} yrs` : ''} · Linked via consent-locked hospital key
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-white px-2.5 py-1 rounded-full border border-emerald-200">
                    Identity Never Sent to AI
                  </span>
                </div>

                {/* Metadata Section */}
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                    <Edit3 className="w-3 h-3 mr-2" /> Extracted Visit &amp; Clinical Metadata
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1 flex items-center">
                        <Calendar className="w-3 h-3 mr-1" /> Visit Date
                      </label>
                      <input
                        type="date"
                        value={rxDate}
                        onChange={e => setRxDate(e.target.value)}
                        className="w-full p-2 bg-white rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1 flex items-center">
                        <Building2 className="w-3 h-3 mr-1" /> Hospital / Clinic
                      </label>
                      <input
                        value={hospital}
                        onChange={e => setHospital(e.target.value)}
                        className="w-full p-2 bg-white rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                        placeholder="Hospital Name, City"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1 flex items-center">
                        <Heart className="w-3 h-3 mr-1" /> Diagnosis on Slip
                      </label>
                      <input
                        value={diag}
                        onChange={e => setDiag(e.target.value)}
                        className="w-full p-2 bg-white rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                        placeholder="Provisional Diagnosis"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1 flex items-center">
                          <Activity className="w-3 h-3 mr-1" /> Scale
                        </label>
                        <input
                          value={scaleName}
                          onChange={e => setScaleName(e.target.value)}
                          className="w-full p-2 bg-white rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                          placeholder="e.g. PHQ-9"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                          Score
                        </label>
                        <input
                          value={scaleScore}
                          onChange={e => setScaleScore(e.target.value)}
                          className="w-full p-2 bg-white rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                          placeholder="e.g. 19/27"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Additional Gemma Clinical Fields: Vitals, Complaints, Advice */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                        Examination / Vitals (BP, PR, Weight)
                      </label>
                      <input
                        value={examinationText}
                        onChange={e => setExaminationText(e.target.value)}
                        className="w-full p-2 bg-white rounded-lg border border-slate-200 text-xs font-bold text-slate-700"
                        placeholder="e.g. BP - 118/71 mmHg · Wt - 51.0 kg"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                        Complaints
                      </label>
                      <input
                        value={complaintsText}
                        onChange={e => setComplaintsText(e.target.value)}
                        className="w-full p-2 bg-white rounded-lg border border-slate-200 text-xs font-bold text-slate-700"
                        placeholder="Chief complaints on prescription"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                        Advice / Instructions
                      </label>
                      <input
                        value={adviceText}
                        onChange={e => setAdviceText(e.target.value)}
                        className="w-full p-2 bg-white rounded-lg border border-slate-200 text-xs font-bold text-slate-700"
                        placeholder="Doctor's written advice"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1 flex items-center">
                        <Stethoscope className="w-3 h-3 mr-1" /> Follow-up
                      </label>
                      <input
                        value={nextVisit}
                        onChange={e => setNextVisit(e.target.value)}
                        className="w-full p-2 bg-white rounded-lg border border-slate-200 text-xs font-bold text-slate-700"
                        placeholder="e.g. F/U SOS / 2 wks"
                      />
                    </div>
                  </div>
                </div>

                {/* Medications List with Gemma Token Confidence Intervals */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                      <Pill className="w-3 h-3 mr-2" /> Extracted Medications &amp; Gemma Confidence Intervals
                    </h4>
                    <button
                      type="button"
                      onClick={handleAddEmptyItem}
                      className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Medicine Row
                    </button>
                  </div>

                  {editedItems.map((item, idx) => {
                    const meanPct = formatPct(item.meanProb);
                    const minPct = formatPct(item.minProb);
                    const isUnclear =
                      item.name.toLowerCase().includes('unclear') ||
                      item.dosage.toLowerCase().includes('unclear') ||
                      item.confidence === 'low';
                    const isHigh = item.confidence === 'high' && !isUnclear;

                    return (
                      <div
                        key={idx}
                        className={`p-5 bg-white rounded-2xl border transition shadow-sm ${
                          isUnclear
                            ? 'border-rose-300 bg-rose-50/20'
                            : isHigh
                            ? 'border-slate-200 hover:border-indigo-200'
                            : 'border-amber-200 bg-amber-50/10'
                        }`}
                      >
                        <div className="flex flex-wrap justify-between items-start gap-2 mb-3">
                          <div className="flex items-center flex-1 min-w-[180px]">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 shrink-0 ${
                                isUnclear
                                  ? 'bg-rose-600'
                                  : isHigh
                                  ? 'bg-emerald-600'
                                  : 'bg-amber-500'
                              }`}
                            >
                              <Pill className="w-4 h-4 text-white" />
                            </div>
                            <input
                              value={item.name}
                              onChange={e => handleItemChange(idx, 'name', e.target.value)}
                              placeholder="Medicine Name (or unclear)"
                              className="text-lg font-bold text-slate-800 bg-transparent border-b border-slate-200 focus:border-indigo-500 focus:outline-none w-full"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Gemma Token Probability Confidence Interval Badge */}
                            {(meanPct || minPct) && (
                              <div
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums border ${
                                  isUnclear
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : isHigh
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                                title="Gemma token probability interval: Mean across name tokens and Minimum (weakest letter token)"
                              >
                                Gemma CI: {minPct} – {meanPct}
                                {item.tokenCount ? ` (${item.tokenCount} tok)` : ''}
                              </div>
                            )}

                            {isUnclear ? (
                              <div className="flex items-center text-[10px] font-bold text-rose-700 bg-rose-100 px-2.5 py-1 rounded-lg">
                                <AlertTriangle className="w-3 h-3 mr-1" /> Unclear: Check Page
                              </div>
                            ) : !isHigh ? (
                              <div className="flex items-center text-[10px] font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-lg">
                                <AlertTriangle className="w-3 h-3 mr-1" /> Verify Spelling
                              </div>
                            ) : (
                              <div className="flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg">
                                <CheckCircle2 className="w-3 h-3 mr-1" /> High Confidence
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              className="p-1 text-slate-300 hover:text-rose-500 rounded"
                              title="Remove medicine"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Visual Confidence Bar when Gemma probabilities are present */}
                        {typeof item.minProb === 'number' && typeof item.meanProb === 'number' && (
                          <div className="mb-4 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                            <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1 tabular-nums">
                              <span>Weakest Token (Min): {(item.minProb * 100).toFixed(1)}%</span>
                              <span>Average Token (Mean): {(item.meanProb * 100).toFixed(1)}%</span>
                            </div>
                            <div className="relative h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`absolute inset-y-0 left-0 rounded-full ${
                                  isUnclear
                                    ? 'bg-rose-500'
                                    : isHigh
                                    ? 'bg-emerald-500'
                                    : 'bg-amber-500'
                                }`}
                                style={{ width: `${Math.max(4, Math.round(item.minProb * 100))}%` }}
                              />
                              <div
                                className="absolute inset-y-0 bg-indigo-500/40"
                                style={{
                                  left: `${Math.round(item.minProb * 100)}%`,
                                  width: `${Math.max(0, Math.round((item.meanProb - item.minProb) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-4">
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                              Dosage / Strength
                            </label>
                            <input
                              value={item.dosage}
                              onChange={e => handleItemChange(idx, 'dosage', e.target.value)}
                              className="w-full p-2 bg-slate-50 rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                              Frequency &amp; Food
                            </label>
                            <input
                              value={item.frequency}
                              onChange={e => handleItemChange(idx, 'frequency', e.target.value)}
                              className="w-full p-2 bg-slate-50 rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                              Duration
                            </label>
                            <input
                              value={item.duration}
                              onChange={e => handleItemChange(idx, 'duration', e.target.value)}
                              className="w-full p-2 bg-slate-50 rounded-lg border border-slate-200 text-sm font-bold text-slate-700"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-indigo-50 p-6 rounded-2xl border border-indigo-100">
                  <label className="flex items-start cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1 w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                      checked={isVerified}
                      onChange={e => setIsVerified(e.target.checked)}
                    />
                    <div className="ml-4">
                      <p className="text-sm font-bold text-indigo-900">Final Verification Affirmation</p>
                      <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                        I confirm that I have reviewed Gemma&apos;s digitised reading and confidence intervals against
                        the de-identified prescription scan and affirm its clinical accuracy for{' '}
                        <strong>{patientName}</strong> (UHID: <strong>{uhid}</strong>).
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {status === 'review' && (
          <div className="px-8 py-5 bg-slate-50 border-t border-slate-100 flex justify-between items-center shrink-0">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
              Reviewing {editedItems.length} Medications · UHID {uhid}
            </span>
            <div className="flex space-x-3">
              <button
                onClick={() => setStatus('idle')}
                className="px-6 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-100 transition text-sm"
              >
                Back / Re-Scan
              </button>
              <button
                disabled={!isVerified}
                onClick={handleFinalize}
                className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition disabled:bg-slate-300 shadow-xl shadow-indigo-100 flex items-center text-sm"
              >
                Commit to {patientName}&apos;s Record
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrescriptionScanner;
