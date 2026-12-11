
import React, { useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Settings, 
  LogOut, 
  BrainCircuit,
  MessageSquare,
  MapPin,
  FlaskConical,
  ArrowRightLeft,
  Smartphone
} from 'lucide-react';

import { LanguageSwitcher, useI18n } from '../lib/i18n';

const arogyamanasLogo = new URL('../assets/ArogyaManas_logo.png', import.meta.url).href;

interface LayoutProps {
  children: React.ReactNode;
  activeView: 'dashboard' | 'patients' | 'settings';
  onNavigate: (view: 'dashboard' | 'patients' | 'settings') => void;
  onLogoClick?: () => void;
  onSwitchToPatient?: () => void;
}

/** Scale of the doctor app (1 = normal; +10% over 0.825). */
const DOCTOR_APP_ZOOM = 0.9075;

const Layout: React.FC<LayoutProps> = ({ children, activeView, onNavigate, onLogoClick, onSwitchToPatient }) => {
  const { t } = useI18n();
  const menuItems = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { id: 'patients', label: t('nav.patients'), icon: Users },
    { id: 'insights', label: t('nav.insights'), icon: BrainCircuit },
    { id: 'research', label: t('nav.research' as any), icon: FlaskConical },
    { id: 'messages', label: t('nav.team'), icon: MessageSquare },
    { id: 'find-care', label: t('nav.findCare'), icon: MapPin },
  ];

  // The doctor app is shown at 75% scale (the size Saakshi preferred with browser zoom at 75%), so more fits on a
  // laptop screen. CSS zoom scales everything, including px sizes and charts. 100vh is scaled too, so the shell's
  // height is divided by the zoom to keep filling the window. Browsers without CSS zoom keep the normal size.
  // Restored when leaving the doctor app (landing page and patient app keep their own sizes).
  const zoomSupported = typeof CSS !== 'undefined' && CSS.supports?.('zoom', '1');
  useEffect(() => {
    const root = document.documentElement;
    const previousSize = root.style.fontSize;
    const previousZoom = root.style.getPropertyValue('zoom');
    root.style.fontSize = '14px'; // about 7% under the 15px base in index.html
    if (zoomSupported) {
      root.style.setProperty('zoom', String(DOCTOR_APP_ZOOM));
      root.style.setProperty('--app-zoom', String(DOCTOR_APP_ZOOM)); // lets vh-based heights inside the app compensate
    }
    return () => {
      root.style.fontSize = previousSize;
      if (previousZoom) root.style.setProperty('zoom', previousZoom); else root.style.removeProperty('zoom');
      root.style.removeProperty('--app-zoom');
    };
  }, [zoomSupported]);

  return (
    <div className="flex h-screen overflow-hidden" style={zoomSupported ? { height: `calc(100vh / ${DOCTOR_APP_ZOOM})` } : undefined}>
      {/* Sidebar */}
      <aside className="w-60 bg-white border-r border-slate-100 flex flex-col shrink-0 relative z-20">
        <div className="p-4">
          <button
            type="button"
            onClick={onLogoClick}
            className="flex items-center space-x-2.5 mb-6 w-full text-left rounded-xl hover:bg-slate-50 transition p-1.5"
            aria-label={t('nav.backHome')}
          >
            <div className="w-9 h-9 bg-indigo-50 rounded-lg flex items-center justify-center p-1 shrink-0 shadow-sm">
              <img src={arogyamanasLogo} alt="Anvaya Brain" className="w-full h-full object-contain rounded-lg" />
            </div>
            <span className="text-base font-black text-slate-800 tracking-tight truncate">Anvaya Brain</span>
          </button>

          <nav className="space-y-1">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id as any)}
                className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                  activeView === item.id 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100 font-bold' 
                    : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
                }`}
              >
                <item.icon className={`w-[18px] h-[18px] shrink-0 ${activeView === item.id ? 'text-white' : 'text-slate-400 group-hover:text-indigo-600'}`} />
                <span className="text-sm text-left leading-tight">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-4 border-t border-slate-50 bg-slate-50/30">
          <LanguageSwitcher className="mb-4" />
          <div className="flex items-center space-x-2.5 mb-3 p-2.5 bg-white rounded-xl border border-slate-100 shadow-sm">
            <div className="w-9 h-9 shrink-0 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-xl flex items-center justify-center text-white shadow-md">
              <span className="font-black text-xs">AR</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-800 truncate">Dr. Aditi Rao</p>
              <p className="text-[11px] font-semibold text-slate-500 truncate">{t('nav.role')}</p>
            </div>
          </div>
          <button className="flex items-center space-x-2.5 px-3 py-2 w-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors font-bold text-sm">
            <LogOut className="w-4 h-4" />
            <span>{t('nav.signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-[#FDFDFF] relative animate-in fade-in duration-500">
        <div className="bg-white/95 backdrop-blur border-b border-slate-100 py-2 px-4 sm:px-8 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2 sticky top-0 z-30">
          <div className="justify-self-center md:justify-self-start">
            {(activeView === 'dashboard' || activeView === 'patients' || activeView === 'insights' || activeView === 'messages' || (activeView as string) === 'research') && (
              <p className="text-[11px] font-black text-rose-600 bg-rose-50 border border-rose-100 rounded-full px-3 py-1 uppercase tracking-[0.16em]">
                All Data shown in the shared prototype is synthetic due to patient privacy.
              </p>
            )}
          </div>
          {onSwitchToPatient && (
            <button
              type="button"
              onClick={onSwitchToPatient}
              className="justify-self-center group relative overflow-hidden inline-flex items-center gap-2 h-9 px-4 rounded-full bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 text-white text-xs font-extrabold shadow-md shadow-emerald-200/60 hover:shadow-lg hover:scale-[1.03] active:scale-[0.98] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <span aria-hidden className="w-2 h-2 rounded-full bg-emerald-200 animate-ping" />
              <Smartphone className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-rotate-12" aria-hidden />
              <span>Switch to Patient App Demo</span>
              <ArrowRightLeft className="w-3.5 h-3.5 transition-transform duration-500 group-hover:rotate-180" aria-hidden />
            </button>
          )}
          <div className="hidden md:block" aria-hidden />
        </div>
        {children}
      </main>
    </div>
  );
};

export default Layout;
