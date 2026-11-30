import React, { useEffect, useState } from 'react';
import { BrainCircuit, ShieldCheck, ArrowRight, Heart, Users, Fingerprint, ShieldEllipsis, Star, Activity, Sparkles, CheckCircle2, Pill, FileText, Plus, Database, Zap, Globe, Shield, Microscope, Stethoscope, Clock, Building2 } from 'lucide-react';

import { LanguageSwitcher, useI18n } from '../lib/i18n';
import RoleToggle from './patient/RoleToggle';

import abhaIcon from '../assets/abha_icon.png';
import arogyamanasLogo from '../assets/ArogyaManas_logo.png';

const videoModel = '/assets/aistudio/gemini_generated_video_e4d8e5df_0c51ec12.mp4';
const videoKiosk = '/assets/aistudio/gemini_generated_video_493b1963_d50586ad.mp4';
const videoDoctor = '/assets/aistudio/gemini_generated_video_eca578e5_6074b8ae.mp4';
const videoPatient = '/assets/aistudio/gemini_generated_video_c41788b4_a66c42a9.mp4';

interface LandingPageProps {
  onExplore: () => void;
  /** Called when the visitor flips the Doctor / Patient switch to Patient. */
  onPatient?: () => void;
}

/** Splits a heading into words that rise into place one after another (CSS only; see .lp-word). */
const Words: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(' ').map((w, i) => (
      <span key={i} className="lp-word" style={{ animationDelay: `${i * 70}ms` }}>{w}{' '}</span>
    ))}
  </>
);

function LandingPage({ onExplore, onPatient }: LandingPageProps) {
  const { t } = useI18n();
  const [isVisible, setIsVisible] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    setIsVisible(true);
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    
    const handleScroll = () => {
      const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (totalScroll > 0) {
        setScrollProgress(window.scrollY / totalScroll);
      }
    };

    // Set video playback speed
    const videos = document.querySelectorAll('video');
    videos.forEach(v => {
      v.playbackRate = 0.5;
    });

    window.addEventListener('scroll', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#FDFDFF] overflow-x-hidden font-sans selection:bg-indigo-100 selection:text-indigo-900 text-slate-900">
      <style>{`
        @keyframes float-slow {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(5deg); }
        }
        @keyframes pulse-subtle {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.02); }
        }
        @keyframes lp-rise {
          from { opacity: 0; transform: translateY(0.45em); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes lp-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes lp-flow {
          0% { opacity: 0; transform: translateY(-100%); }
          50% { opacity: 1; }
          100% { opacity: 0; transform: translateY(100%); }
        }
        @keyframes lp-scan {
          0% { width: 0; }
          70%, 100% { width: 94%; }
        }
        .lp-word { display: inline-block; opacity: 0; animation: lp-rise 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) forwards; }
        .lp-bob { animation: lp-bob 5s ease-in-out infinite; }
        .lp-flow { animation: lp-flow 5s linear infinite; }
        .lp-scan { animation: lp-scan 3.5s ease-in-out infinite; }
        /* Progress bars fill when their card scrolls into view. */
        .reveal .lp-fill { width: 0; transition: width 1.4s cubic-bezier(0.2, 0.7, 0.2, 1) 0.5s; }
        .reveal.active .lp-fill { width: var(--w, 80%); }
        @media (prefers-reduced-motion: reduce) {
          .lp-word { opacity: 1; animation: none; }
          .lp-bob, .lp-flow, .lp-scan, .animate-float-slow { animation: none; }
          .reveal .lp-fill { transition: none; width: var(--w, 80%); }
        }
        .animate-float-slow { animation: float-slow 8s ease-in-out infinite; }
        .animate-pulse-subtle { animation: pulse-subtle 4s ease-in-out infinite; }
      `}</style>

      {/* Precision Grid Background */}
      <div className="fixed inset-0 pointer-events-none z-0 opacity-[0.03]" 
           style={{ backgroundImage: 'radial-gradient(#4F46E5 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
      
      {/* Dynamic Background Blurs & Mesh Gradient */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-10%] -left-[10%] w-[50%] h-[50%] bg-indigo-100/40 rounded-full blur-[120px] transition-transform duration-1000"
             style={{ transform: `translate(${scrollProgress * 50}px, ${scrollProgress * 30}px)` }}></div>
        <div className="absolute bottom-[10%] -right-[5%] w-[40%] h-[40%] bg-emerald-50/40 rounded-full blur-[100px]"
             style={{ transform: `translate(-${scrollProgress * 40}px, -${scrollProgress * 20}px)` }}></div>
        <div className="absolute top-[20%] right-[15%] w-64 h-64 bg-indigo-100/30 rounded-full blur-[100px]"></div>
      </div>

      {/* Floating Background Icons */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-[0.1]">
        <Pill className="absolute top-1/4 left-10 w-24 h-24 rotate-12 animate-float-slow" style={{ transform: `translateY(${scrollProgress * -100}px) rotate(12deg)` }} />
        <Activity className="absolute bottom-1/4 right-20 w-32 h-32 -rotate-12 animate-float-slow" style={{ animationDelay: '1s', transform: `translateY(${scrollProgress * 150}px) rotate(-12deg)` }} />
        <Heart className="absolute top-1/3 right-1/4 w-16 h-16 animate-float-slow" style={{ animationDelay: '2s', transform: `translateY(${scrollProgress * -50}px)` }} />
        <ShieldCheck className="absolute bottom-20 left-1/4 w-20 h-20 rotate-6 animate-float-slow" style={{ animationDelay: '3s', transform: `translateY(${scrollProgress * 80}px) rotate(6deg)` }} />
        <Microscope className="absolute top-10 right-10 w-12 h-12 opacity-40 animate-float-slow" style={{ animationDelay: '4s', transform: `translateY(${scrollProgress * -200}px)` }} />
        <Stethoscope className="absolute bottom-1/3 left-20 w-16 h-16 opacity-30 animate-float-slow" style={{ animationDelay: '5s', transform: `translateY(${scrollProgress * 120}px)` }} />
        <Database className="absolute top-1/2 right-10 w-10 h-10 opacity-20 animate-float-slow" style={{ animationDelay: '6s' }} />
        <Globe className="absolute bottom-10 right-1/3 w-14 h-14 opacity-20 animate-float-slow" style={{ animationDelay: '7s' }} />
        <BrainCircuit className="absolute top-20 left-1/3 w-12 h-12 opacity-30 animate-float-slow" style={{ animationDelay: '1.5s' }} />
        <FileText className="absolute bottom-10 left-1/2 w-10 h-10 opacity-20 animate-float-slow" style={{ animationDelay: '2.5s' }} />
        <Plus className="absolute top-1/2 left-10 w-8 h-8 opacity-20 animate-float-slow" style={{ animationDelay: '3.5s' }} />
      </div>

      {/* Progress Bar */}
      <div className="fixed top-0 left-0 h-1 bg-indigo-600 z-[100] transition-all duration-300 shadow-[0_0_10px_rgba(79,70,229,0.5)]" style={{ width: `${scrollProgress * 100}%` }}></div>

      {/* Navigation */}
      <nav className={`absolute top-0 inset-x-0 z-50 px-6 sm:px-12 py-4 flex flex-wrap gap-y-3 justify-between items-center border-b border-slate-100 transition-all duration-700 transform ${isVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'}`}>
        <div className="flex items-center space-x-4">
          <div className="relative group cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <img src={arogyamanasLogo} alt="Eklavya Bharat" className="w-10 h-10 object-contain rounded-xl shadow-sm transition-transform group-hover:scale-110" />
            <div className="absolute -inset-2 bg-indigo-500/10 rounded-2xl blur opacity-0 group-hover:opacity-100 transition-opacity"></div>
          </div>
          <span className="text-xl font-black text-slate-800 tracking-tight">Eklavya Bharat</span>
        </div>
        
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="hidden lg:flex items-center space-x-8 mr-8 text-sm font-bold text-slate-500 uppercase tracking-widest">
            <a href="#products" className="hover:text-indigo-600 transition-colors">Products</a>
            <a href="#vision" className="hover:text-indigo-600 transition-colors">Vision</a>
            <a href="#abdm" className="hover:text-indigo-600 transition-colors">Compliance</a>
            <a href="#patients" className="hover:text-indigo-600 transition-colors">Patients</a>
          </div>
          <RoleToggle value="doctor" notifyOnActive onChange={r => (r === 'patient' ? onPatient?.() : onExplore())} />
          <LanguageSwitcher className="w-32 sm:w-40" />
        </div>
      </nav>

      {/* Hero Section */}
      <header className="relative z-10 container mx-auto px-6 sm:px-12 pt-24 pb-8 lg:min-h-screen lg:flex lg:items-center">
        <div className="flex flex-col lg:flex-row items-center gap-12 xl:gap-20">
          <div className="lg:w-3/5 text-left animate-in fade-in slide-in-from-left duration-1000">
            <div className="inline-flex items-center space-x-3 mb-4 p-1 pr-4 bg-white rounded-full border border-slate-200 shadow-lg shadow-slate-100/50">
              <div className="px-3 py-1 bg-indigo-600 rounded-full text-white font-black text-[9px] uppercase tracking-wider animate-pulse-subtle">
                v3.2 Live
              </div>
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">{t('landing.platform')}</span>
            </div>
            
            <h1 className="text-2xl md:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15] mb-5 text-pretty max-w-4xl">
              <Words text={t('landing.h1a')} />
              <span className="lp-word block text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-500 mt-4" style={{ animationDelay: `${t('landing.h1a').split(' ').length * 70 + 120}ms` }}>
                {t('landing.h1b')}
              </span>
            </h1>
            
            <p className="max-w-xl text-slate-500 text-base md:text-lg font-medium leading-relaxed mb-6 animate-in fade-in slide-in-from-bottom delay-200 text-pretty">
              {t('landing.tagline')}
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-6 animate-in fade-in slide-in-from-bottom delay-500">
              <button 
                onClick={onExplore}
                className="group relative h-14 pl-8 pr-3 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-500 text-white rounded-2xl font-black text-base ring-4 ring-indigo-500/20 hover:ring-indigo-500/40 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_rgba(79,70,229,0.45)] focus-visible:outline-none focus-visible:ring-indigo-500/60 transition-all shadow-[0_12px_28px_rgba(79,70,229,0.35)] active:translate-y-0 overflow-hidden cursor-pointer"
              >
                <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/25 blur-sm animate-[shine_3s_ease-in-out_infinite]"></span>
                <div className="relative z-10 flex items-center gap-4">
                  {t('landing.explore')}
                  <span className="w-9 h-9 rounded-xl bg-white text-indigo-600 flex items-center justify-center shadow-md">
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </button>
              
              <div className="flex flex-col items-start text-left gap-1 bg-white/50 backdrop-blur-sm p-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2 text-emerald-600 font-black text-xs uppercase tracking-widest">
                  <CheckCircle2 className="w-4 h-4" />
                  {t('landing.builtAbdm')}
                </div>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest opacity-80 underline decoration-indigo-200 decoration-2 underline-offset-4">ABHA Integration in Progress</div>
              </div>
            </div>
          </div>

          <div className="lg:w-2/5 relative reveal w-full" style={{ transitionDelay: '0.4s' }}>
             <div className="absolute -inset-10 bg-indigo-500/10 blur-[120px] rounded-full -z-10 animate-pulse-slow"></div>
             <div className="relative bg-white/40 backdrop-blur-3xl rounded-[3rem] border border-white/40 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.1)] p-4 group">
                <div className="relative rounded-[2.5rem] overflow-hidden aspect-video shadow-2xl bg-slate-900 border-4 border-white/50">
                  <video 
                    src={videoDoctor} 
                    autoPlay 
                    muted 
                    loop 
                    playsInline 
                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                  />
                </div>

                {/* Floating product cards (decorative; they describe what the app does, no figures) */}
                <div aria-hidden className="lp-bob hidden sm:block absolute -left-6 top-12 w-52 p-3 bg-white rounded-2xl shadow-xl border border-slate-100">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-indigo-600 mb-2">
                    <FileText className="w-3.5 h-3.5" /> {t('landing.fx.read')}
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="lp-scan h-full bg-indigo-500 rounded-full"></div></div>
                </div>
                <div aria-hidden className="lp-bob hidden sm:flex absolute -right-4 bottom-36 items-center gap-2 px-3 py-2 bg-white rounded-2xl shadow-xl border border-slate-100" style={{ animationDelay: '1.2s' }}>
                  <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><CheckCircle2 className="w-4 h-4" /></span>
                  <span className="text-[11px] font-bold text-slate-700 max-w-[10rem] leading-tight">{t('landing.fx.unclear')}</span>
                </div>

              <div className="mt-4 px-3 pb-2">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center border border-indigo-100 shadow-sm">
                    <Zap className="w-5 h-5 text-indigo-600 fill-indigo-600" />
                  </div>
                  <div>
                    <h4 className="text-slate-900 font-black uppercase tracking-[0.2em] text-[10px]">Edge AI Digitization</h4>
                    <div className="h-0.5 w-16 bg-emerald-500 rounded-full mt-1"></div>
                  </div>
                </div>
                <p className="text-slate-500 text-sm font-medium max-w-sm leading-relaxed">
                  Transforming messy handwritten prescriptions into clinical intelligence at the point of care.
                </p>
              </div>
             </div>
          </div>
        </div>
      </header>

      {/* Our Products Section */}
      <section id="products" className="relative z-10 py-12 lg:min-h-screen lg:flex lg:flex-col lg:justify-center bg-slate-50 reveal">
        <div className="container mx-auto px-6 sm:px-12">
          <div className="text-center mb-8">
            <h2 className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em] mb-4 reveal">Product Suite</h2>
            <h3 className="text-2xl md:text-4xl font-black text-slate-900 tracking-tighter reveal" style={{ transitionDelay: '0.2s' }}>
              Solutions for the entire ecosystem.
            </h3>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Doctor Centric App */}
            <div className="bg-white rounded-[3rem] border border-slate-100 p-2 flex flex-col h-full reveal group shadow-sm hover:shadow-xl transition-all hover:-translate-y-2" style={{ transitionDelay: '0.3s' }}>
              <div className="relative rounded-[2.5rem] overflow-hidden aspect-video lg:aspect-auto lg:h-[26vh] bg-slate-900 border border-slate-100">
                <video 
                  src={videoDoctor} 
                  autoPlay 
                  muted 
                  loop 
                  playsInline 
                  className="w-full h-full object-cover opacity-80 group-hover:scale-110 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent"></div>
                <div className="absolute bottom-6 left-6 flex items-center gap-2">
                  <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <span className="text-white font-black text-[10px] uppercase tracking-widest">Clinician Portal</span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h4 className="text-xl font-black text-slate-800 mb-2">Doctor Centric App</h4>
                <p className="text-slate-500 font-medium text-sm leading-relaxed mb-4 flex-1">
                  A high-precision clinical intelligence platform for psychiatrists to digitize handwritten prescriptions, build longitudinal patient records, and analyze treatment efficacy with Edge AI.
                </p>
                <button 
                  onClick={onExplore}
                  className="w-full py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-indigo-600 transition-colors flex items-center justify-center gap-2"
                >
                  Try Now <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Patient Centric App */}
            <div className="bg-white rounded-[3rem] border border-slate-100 p-2 flex flex-col h-full reveal group shadow-sm hover:shadow-xl transition-all hover:-translate-y-2" style={{ transitionDelay: '0.5s' }}>
              <div className="relative rounded-[2.5rem] overflow-hidden aspect-video lg:aspect-auto lg:h-[26vh] bg-slate-900 border border-slate-100 flex items-center justify-center">
                <video 
                  src={videoPatient} 
                  autoPlay 
                  muted 
                  loop 
                  playsInline 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent"></div>
                <div className="absolute bottom-6 left-6 flex items-center gap-2">
                  <div className="w-8 h-8 bg-rose-500 rounded-lg flex items-center justify-center text-white">
                    <Users className="w-4 h-4" />
                  </div>
                  <span className="text-white font-black text-[10px] uppercase tracking-widest">Patient Portal</span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h4 className="text-xl font-black text-slate-800 mb-2">Patient Centric App</h4>
                <p className="text-slate-500 font-medium text-sm leading-relaxed mb-4 flex-1">
                  Empowering patients with secure access to their health journey. Features include medication reminders, mood tracking, and original document access, all designed to enhance therapeutic adherence.
                </p>
                <button 
                  onClick={onPatient}
                  className="w-full py-3 bg-rose-600 text-white rounded-2xl font-bold text-sm hover:bg-rose-700 transition-colors flex items-center justify-center gap-2"
                >
                  Try Now <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Kiosk */}
            <div className="bg-white rounded-[3rem] border border-slate-100 p-2 flex flex-col h-full reveal group shadow-sm hover:shadow-xl transition-all hover:-translate-y-2" style={{ transitionDelay: '0.7s' }}>
              <div className="relative rounded-[2.5rem] overflow-hidden aspect-video lg:aspect-auto lg:h-[26vh] bg-slate-900 border border-slate-100">
                <video 
                  src={videoKiosk} 
                  autoPlay 
                  muted 
                  loop 
                  playsInline 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-indigo-900/20 mix-blend-overlay"></div>
                <div className="absolute top-6 right-6">
                  <div className="px-3 py-1 bg-amber-500 rounded-full text-white font-black text-[9px] uppercase tracking-widest">
                    Coming Soon
                  </div>
                </div>
                <div className="absolute bottom-6 left-6 flex items-center gap-2">
                  <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center text-white">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <span className="text-white font-black text-[10px] uppercase tracking-widest">Clinic Kiosk</span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="text-xl font-black text-slate-800">Kiosk Digitization</h4>
                  <span className="mt-1 px-2 py-0.5 bg-amber-50 text-amber-700 rounded text-[9px] font-black uppercase tracking-widest border border-amber-100">Under Development</span>
                </div>
                <p className="text-slate-500 font-medium text-sm leading-relaxed mb-4 flex-1">
                  Self-service kiosk for instant patient registration, biometric check-ins, and automated document digitization at the hospital doorstep
                </p>
                <div className="w-full py-3 bg-slate-100 text-slate-400 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-not-allowed">
                  Coming Soon
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & Technology Section */}
      <section id="vision" className="relative z-10 py-12 lg:min-h-screen lg:flex lg:flex-col lg:justify-center bg-slate-900 text-white overflow-hidden reveal">
        <div className="absolute inset-0 opacity-20">
           <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/20 via-transparent to-transparent"></div>
           <Globe className="absolute -top-1/4 -right-1/4 w-[100%] h-[100%] text-indigo-500 animate-pulse-slow opacity-20" />
        </div>
        {/* Slow vertical light lines */}
        <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none">
          {[12, 31, 52, 74, 90].map((left, i) => (
            <div key={left} className="absolute top-0 h-full w-px bg-white/5" style={{ left: `${left}%` }}>
              <div className="lp-flow absolute top-0 w-px h-1/3 bg-gradient-to-b from-transparent via-indigo-400 to-transparent" style={{ animationDelay: `${i * 1.1}s`, animationDuration: `${4 + i}s` }}></div>
            </div>
          ))}
        </div>
        
        <div className="container mx-auto px-6 sm:px-12 relative z-10">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-10">
            <div className="lg:w-1/2 reveal" style={{ transitionDelay: '0.2s' }}>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-500/20 text-indigo-300 rounded-xl font-black text-[10px] uppercase tracking-widest mb-4 border border-indigo-500/30">
                <Globe className="w-4 h-4" /> Global Model Aggregation
              </div>
              <h2 className="text-2xl md:text-4xl font-black tracking-tighter leading-[1.1] mb-4">
                Distributed Learning. <br /> 
                <span className="text-indigo-400">Ironclad Security.</span>
              </h2>
              <p className="text-slate-400 text-base font-medium leading-relaxed mb-6">
                State-of-the-art privacy. Clinical models are trained locally at the hospital, sharing only encrypted mathematical parameters with the central cloud. <span className="text-white">No patient data ever leaves your servers.</span>
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 group hover:bg-white/10 transition-colors">
                  <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <Shield className="w-5 h-5 text-indigo-400" />
                  </div>
                  <p className="text-2xl font-black text-white mb-1">Privacy First</p>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-snug">Local Parameter Exchange</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 group hover:bg-white/10 transition-colors">
                  <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  </div>
                  <p className="text-2xl font-black text-white mb-1">ABDM</p>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-snug">National Health Standards</p>
                </div>
              </div>
            </div>
            
            <div className="lg:w-1/2 w-full reveal" style={{ transitionDelay: '0.4s' }}>
              <div className="relative group">
                <div className="absolute -inset-4 bg-indigo-500/20 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="relative rounded-[3rem] overflow-hidden shadow-[0_0_100px_rgba(79,70,229,0.2)] border-4 border-white/10 aspect-video lg:aspect-[4/3] lg:max-h-[60vh] mx-auto">
                  <video 
                    src={videoModel} 
                    autoPlay 
                    muted 
                    loop 
                    playsInline 
                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-indigo-900/20 mix-blend-overlay"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Section */}
      <section id="features" className="relative z-10 py-12 lg:min-h-screen lg:flex lg:flex-col lg:justify-center bg-white reveal">
        <div className="container mx-auto px-6 sm:px-12">
          <div className="flex flex-col md:flex-row justify-between items-end mb-8 gap-6">
            <div className="max-w-xl reveal" style={{ transitionDelay: '0.2s' }}>
              <h2 className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.3em] mb-4">Core Capabilities</h2>
              <h3 className="text-2xl md:text-4xl font-black text-slate-900 tracking-tighter leading-[1]">
                Intelligence built <br /> for the workflow.
              </h3>
            </div>
            <p className="max-w-md text-slate-500 font-medium text-base leading-relaxed reveal" style={{ transitionDelay: '0.4s' }}>
              Bridging the gap between paper records and data-driven psychiatry with precision AI tools.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { 
                icon: BrainCircuit, 
                title: t('landing.card1.title'), 
                body: t('landing.card1.body'), 
                color: 'indigo',
                delay: '0.2s'
              },
              { 
                icon: Fingerprint, 
                title: t('landing.card2.title'), 
                body: t('landing.card2.body'), 
                color: 'amber',
                delay: '0.4s'
              },
              { 
                icon: ShieldCheck, 
                title: t('landing.card3.title'), 
                body: t('landing.card3.body'), 
                color: 'emerald',
                delay: '0.6s'
              }
            ].map((card, i) => (
              <div key={i} className="reveal" style={{ transitionDelay: card.delay }}>
                <div className="group p-6 rounded-[2rem] border border-slate-100 bg-[#FDFDFF] transition-all hover:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.1)] hover:-translate-y-2 h-full relative overflow-hidden">
                  <div className="absolute -right-10 -top-10 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110 group-hover:rotate-6 shadow-md ${
                    card.color === 'indigo' ? 'bg-indigo-50 text-indigo-600' : 
                    card.color === 'amber' ? 'bg-amber-50 text-amber-600' : 
                    'bg-emerald-50 text-emerald-600'
                  }`}>
                    <card.icon className="w-7 h-7" />
                  </div>
                  <h4 className="text-xl font-black text-slate-800 mb-2">{card.title}</h4>
                  <p className="text-slate-500 font-medium text-sm leading-relaxed">
                    {card.body}
                  </p>
                  <div aria-hidden className="mt-4 h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div className="lp-fill h-full bg-indigo-500 rounded-full" style={{ ['--w' as string]: `${100}%`, transitionDelay: `${0.5 + i * 0.25}s` }}></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ABDM Branding Section */}
      <section id="abdm" className="relative z-10 py-12 lg:min-h-screen lg:flex lg:flex-col lg:justify-center bg-slate-50 overflow-hidden reveal">
        <div className="container mx-auto px-6 sm:px-12">
          <div className="bg-white rounded-[3rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-6 md:p-10 flex flex-col lg:flex-row items-center justify-between gap-8 relative">
            <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/5 rounded-full -mr-40 -mt-40 blur-3xl animate-pulse-slow"></div>
            
            <div className="lg:w-1/2 relative z-10 reveal" style={{ transitionDelay: '0.2s' }}>
               <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-xl font-black text-[9px] uppercase tracking-widest mb-4 border border-emerald-100">
                 <ShieldEllipsis className="w-4 h-4" /> ABHA Integration in Progress
               </div>
               <h2 className="text-2xl md:text-4xl font-black text-slate-900 tracking-tighter leading-tight mb-4">
                 {t('landing.abdm.title')}
               </h2>
               <p className="text-slate-500 font-medium text-base leading-relaxed mb-6">
                  {t('landing.abdm.body')}
               </p>
               <div className="flex items-center gap-10">
                  <div className="flex flex-col">
                    <span className="text-3xl font-black text-slate-900">14-Digit</span>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">ABHA Linking</span>
                  </div>
                  <div className="w-px h-12 bg-slate-100"></div>
                  <div className="flex flex-col">
                    <span className="text-3xl font-black text-slate-900">UHI</span>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Interoperable</span>
                  </div>
               </div>
            </div>

            <div className="lg:w-1/3 w-full relative z-10 reveal" style={{ transitionDelay: '0.4s' }}>
               <div className="bg-slate-50 rounded-[2rem] p-6 border border-slate-100 text-center relative group shadow-inner">
                  <div className="absolute -inset-4 bg-indigo-500/5 rounded-[3.5rem] blur opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="relative w-20 h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl border border-slate-100 transition-transform group-hover:rotate-12 group-hover:scale-110 duration-500">
                     <img src={abhaIcon} alt="ABHA" className="w-14 h-14 object-contain" />
                  </div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-3">Integration in Progress</p>
                  <p className="text-xl font-black text-slate-800 leading-tight">{t('landing.abdm.box')}</p>
               </div>
            </div>
          </div>
        </div>
      </section>

      {/* Patient Section Spotlight */}
      <section id="patients" className="relative z-10 py-12 lg:min-h-screen lg:flex lg:flex-col lg:justify-center bg-white reveal">
        <div className="container mx-auto px-6 sm:px-12 text-center">
           <h2 className="text-[10px] font-black text-rose-600 uppercase tracking-[0.4em] mb-4 reveal">Patient Centric</h2>
           <h3 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tighter leading-tight mb-5 reveal" style={{ transitionDelay: '0.2s' }}>
             Your Wellness <br /> <span className="text-rose-500">Companion.</span>
           </h3>
           <p className="max-w-2xl mx-auto text-slate-500 text-base font-medium leading-relaxed mb-8 reveal" style={{ transitionDelay: '0.4s' }}>
             Empowering patients with seamless access to their longitudinal records, daily adherence tracking, and personalized wellness insights.
           </p>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
              <div className="p-6 bg-indigo-50/50 rounded-[2rem] text-left border border-indigo-100/50 reveal group hover:bg-indigo-100/30 transition-all hover:-translate-y-2" style={{ transitionDelay: '0.6s' }}>
                 <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mb-4 shadow-md shadow-indigo-100 group-hover:scale-110 group-hover:rotate-6 transition-transform">
                    <Activity className="w-6 h-6 text-indigo-600" />
                 </div>
                 <h4 className="text-xl font-black text-indigo-950 mb-3">Daily Adherence</h4>
                 <p className="text-indigo-700/70 font-medium text-sm">Simple daily checklists to ensure medication consistency, directly linked to your clinician's dashboard.</p>
              </div>
              <div className="p-6 bg-rose-50/50 rounded-[2rem] text-left border border-rose-100/50 reveal group hover:bg-rose-100/30 transition-all hover:-translate-y-2" style={{ transitionDelay: '0.8s' }}>
                 <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mb-4 shadow-md shadow-rose-100 group-hover:scale-110 group-hover:rotate-6 transition-transform">
                    <Heart className="w-6 h-6 text-rose-600" />
                 </div>
                 <h4 className="text-xl font-black text-rose-950 mb-3">Mood Insights</h4>
                 <p className="text-rose-700/70 font-medium text-sm">Record emotion and energy levels daily. Help your psychiatrist see the patterns between visits.</p>
              </div>
           </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 pt-10 pb-8 bg-slate-900 text-white overflow-hidden reveal">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
        <div className="container mx-auto px-6 sm:px-12">
          <div className="flex flex-col lg:flex-row justify-between items-center gap-8 mb-8">
            <div className="flex items-center space-x-5">
              <img src={arogyamanasLogo} alt="" className="w-12 h-12 brightness-0 invert" />
              <div className="text-left">
                <span className="text-2xl font-black tracking-tighter block leading-none">Eklavya Bharat</span>
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-[0.4em] mt-2 block">Clinical Intelligence</span>
              </div>
            </div>
            <div className="flex items-center gap-12">
               <div className="flex items-center space-x-3 group cursor-default">
                  <Users className="w-5 h-5 text-indigo-400 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-black uppercase tracking-widest text-slate-400">{t('landing.footer1')}</span>
               </div>
               <div className="flex items-center space-x-3 group cursor-default">
                  <Heart className="w-5 h-5 text-rose-400 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-black uppercase tracking-widest text-slate-400">{t('landing.footer2')}</span>
               </div>
            </div>
          </div>
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] pt-6 border-t border-white/5">
            <span>© 2026 Eklavya Bharat · National Mental Health Digitization Project</span>
            <div className="flex gap-10">
              <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-white transition-colors">Terms of Service</a>
              <a href="#" className="hover:text-white transition-colors">Contact Engineering</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
