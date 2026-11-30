
import React from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Settings, 
  LogOut, 
  BrainCircuit,
  MessageSquare,
  MapPin
} from 'lucide-react';

import { LanguageSwitcher, useI18n } from '../lib/i18n';

const arogyamanasLogo = new URL('../assets/ArogyaManas_logo.png', import.meta.url).href;

interface LayoutProps {
  children: React.ReactNode;
  activeView: 'dashboard' | 'patients' | 'settings';
  onNavigate: (view: 'dashboard' | 'patients' | 'settings') => void;
  onLogoClick?: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeView, onNavigate, onLogoClick }) => {
  const { t } = useI18n();
  const menuItems = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { id: 'patients', label: t('nav.patients'), icon: Users },
    { id: 'insights', label: t('nav.insights'), icon: BrainCircuit },
    { id: 'messages', label: t('nav.team'), icon: MessageSquare },
    { id: 'find-care', label: t('nav.findCare'), icon: MapPin },
  ];

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-72 bg-white border-r border-slate-100 flex flex-col shrink-0 relative z-20">
        <div className="p-8">
          <button
            type="button"
            onClick={onLogoClick}
            className="flex items-center space-x-3 mb-10 w-full text-left rounded-2xl hover:bg-slate-50 transition p-2 -mx-2"
            aria-label={t('nav.backHome')}
          >
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center p-1.5 shrink-0 shadow-sm">
              <img src={arogyamanasLogo} alt="Eklavya Bharat" className="w-full h-full object-contain rounded-lg" />
            </div>
            <span className="text-xl font-black text-slate-800 tracking-tight">Eklavya Bharat</span>
          </button>

          <nav className="space-y-1.5">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id as any)}
                className={`w-full flex items-center space-x-3 px-4 py-3.5 rounded-2xl transition-all duration-200 ${
                  activeView === item.id 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 font-bold translate-x-1' 
                    : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
                }`}
              >
                <item.icon className={`w-5 h-5 ${activeView === item.id ? 'text-white' : 'text-slate-400 group-hover:text-indigo-600'}`} />
                <span className="text-sm tracking-wide">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-8 border-t border-slate-50 bg-slate-50/30">
          <LanguageSwitcher className="mb-6" />
          <div className="flex items-center space-x-3 mb-8 p-3 bg-white rounded-2xl border border-slate-100 shadow-sm">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-xl flex items-center justify-center text-white shadow-md">
              <span className="font-black text-xs">AR</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-800 truncate">Dr. Aditi Rao</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{t('nav.role')}</p>
            </div>
          </div>
          <button className="flex items-center space-x-3 px-4 py-2 w-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors font-bold text-sm">
            <LogOut className="w-4 h-4" />
            <span>{t('nav.signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-[#FDFDFF] relative animate-in fade-in duration-500">
        {(activeView === 'dashboard' || activeView === 'patients' || activeView === 'insights' || activeView === 'messages') && (
          <div className="bg-rose-50 border-b border-rose-100 py-2 px-8 flex justify-center sticky top-0 z-30">
            <p className="text-[11px] font-black text-rose-600 uppercase tracking-[0.2em]">
              All Data shown in the shared prototype is synthetic due to patient privacy.
            </p>
          </div>
        )}
        {children}
      </main>
    </div>
  );
};

export default Layout;
