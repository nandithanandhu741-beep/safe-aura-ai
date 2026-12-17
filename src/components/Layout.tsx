import React, { useEffect } from 'react';
import { Shield, MessageSquare, Users, Settings, LogOut, Bell, MapPin } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth, signOut } from '../firebase';
import CyberBackground from './CyberBackground';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Layout({ children, activeTab, setActiveTab }: LayoutProps) {
  const user = auth.currentUser;
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    let newTab = 'safety';
    if (path === '/') newTab = 'safety';
    else if (path === '/chat') newTab = 'chat';
    else if (path === '/tracking') newTab = 'tracking';
    else if (path === '/contacts') newTab = 'contacts';
    else if (path === '/settings') newTab = 'settings';
    
    if (activeTab !== newTab) {
      setActiveTab(newTab);
    }
  }, [location.pathname, activeTab, setActiveTab]);

  const handleLogout = async () => {
    localStorage.removeItem('safeaura_token');
    localStorage.removeItem('safeaura_user');
    await signOut(auth);
    window.location.href = '/login';
  };

  const handleTabClick = (tab: string, path: string) => {
    setActiveTab(tab);
    navigate(path);
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden font-sans selection:bg-brand-primary/20 selection:text-slate-900">
      <CyberBackground />
      {/* Header */}
      <header className="bg-white/40 backdrop-blur-[24px] border-b border-slate-200/80 px-6 py-4 flex items-center justify-between z-20">
        <div className="flex items-center gap-3 cursor-pointer group" onClick={() => handleTabClick('safety', '/')}>
          <div className="bg-brand-primary p-2 rounded-lg group-hover:scale-105 transition-transform shadow-[0_4px_15px_rgba(96,165,250,0.25)]">
            <Shield className="text-white w-5 h-5 animate-pulse" />
          </div>
          <h1 className="text-xl font-display font-black text-slate-800 uppercase tracking-tight">Safe<span className="text-brand-primary">Aura</span></h1>
        </div>
        
        <div className="flex items-center gap-6">
          <button className="p-2 hover:bg-slate-200/40 rounded-lg transition-colors relative group">
            <Bell className="w-5 h-5 text-slate-500 group-hover:text-slate-800" />
            <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-brand-primary rounded-full animate-ping"></span>
          </button>
          
          <div className="flex items-center gap-4 pl-6 border-l border-slate-200">
            <img 
              src={user?.photoURL || `https://ui-avatars.com/api/?name=${user?.displayName || 'User'}&background=60A5FA&color=ffffff`} 
              alt="Profile" 
              className="w-8 h-8 rounded-full border border-slate-200 cursor-pointer hover:border-brand-primary transition-colors"
              referrerPolicy="no-referrer"
              onClick={() => handleTabClick('settings', '/settings')}
            />
            <button 
              onClick={handleLogout}
              className="p-2 hover:bg-slate-200/40 rounded-lg text-slate-500 hover:text-slate-800 transition-all"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-24 md:pb-0 md:pl-20 relative bg-transparent">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.03)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none"></div>
        <div className="relative z-10">
          {children}
        </div>
      </main>

      {/* Navigation - Bottom for Mobile, Left for Desktop */}
      <nav className="fixed bottom-0 left-0 right-0 md:top-0 md:bottom-0 md:w-20 bg-white/60 backdrop-blur-[24px] border-t md:border-t-0 md:border-r border-slate-200/80 flex md:flex-col items-center justify-around md:justify-center gap-8 px-4 py-3 md:py-8 z-30 shadow-lg">
        <NavButton 
          icon={<Shield />} 
          label="Safety" 
          active={activeTab === 'safety'} 
          onClick={() => handleTabClick('safety', '/')} 
        />
        <NavButton 
          icon={<MessageSquare />} 
          label="AI Chat" 
          active={activeTab === 'chat'} 
          onClick={() => handleTabClick('chat', '/chat')} 
        />
        <NavButton 
          icon={<MapPin />} 
          label="Tracking" 
          active={activeTab === 'tracking'} 
          onClick={() => handleTabClick('tracking', '/tracking')} 
        />
        <NavButton 
          icon={<Users />} 
          label="Contacts" 
          active={activeTab === 'contacts'} 
          onClick={() => handleTabClick('contacts', '/contacts')} 
        />
        <NavButton 
          icon={<Settings />} 
          label="Settings" 
          active={activeTab === 'settings'} 
          onClick={() => handleTabClick('settings', '/settings')} 
        />
      </nav>
    </div>
  );
}

function NavButton({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-2 group transition-all ${active ? 'text-brand-primary' : 'text-slate-400 hover:text-slate-800'}`}
    >
      <div className={`p-3 rounded-xl border transition-all ${active ? 'border-brand-primary/20 bg-brand-primary/10 text-brand-primary shadow-[0_4px_12px_rgba(96,165,250,0.15)]' : 'border-transparent group-hover:border-slate-200 group-hover:bg-slate-100/50 text-slate-500'}`}>
        {React.isValidElement(icon) && React.cloneElement(icon as React.ReactElement<any>, { className: 'w-5 h-5' })}
      </div>
      <span className="text-[9px] font-bold uppercase tracking-widest md:hidden">{label}</span>
    </button>
  );
}
