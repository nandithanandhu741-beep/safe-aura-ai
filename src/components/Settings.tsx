import { useState } from 'react';
import { User, Mail, Shield, Bell, Lock, LogOut, Save, Camera, Smartphone, Database, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { auth, signOut, updateDoc, doc, db, getDatabaseStats, clearAllDatabaseData } from '../firebase';

export default function Settings() {
  const user = auth.currentUser;
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const [dbStats, setDbStats] = useState(getDatabaseStats());
  const [showConfirmPurge, setShowConfirmPurge] = useState(false);
  const [purgeComplete, setPurgeComplete] = useState(false);

  const handlePurgeDatabase = async () => {
    await clearAllDatabaseData();
    setDbStats(getDatabaseStats());
    setPurgeComplete(true);
    setShowConfirmPurge(false);
    setTimeout(() => {
      setPurgeComplete(false);
      window.location.href = '/login';
    }, 2500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsSaving(true);
    setSuccess(false);

    try {
      const updatedUser = { ...user, displayName, email };
      localStorage.setItem('safeaura_user', JSON.stringify(updatedUser));
      
      await updateDoc(doc(db, 'users', user.uid), {
        name: displayName,
        email: email
      });

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem('safeaura_token');
    localStorage.removeItem('safeaura_user');
    await signOut(auth);
    window.location.href = '/login';
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-12 pb-24 font-sans">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <h2 className="text-3xl font-display text-slate-800 font-extrabold tracking-tight">Account Settings</h2>
          <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold">Configure your personal profile & safety preferences</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-8 flex flex-col items-center text-center relative overflow-hidden shadow-sm group">
            <div className="absolute top-0 right-0 w-16 h-1 bg-brand-primary opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="relative group/avatar">
              <img 
                src={user?.photoURL || `https://ui-avatars.com/api/?name=${displayName || 'User'}&background=60A5FA&color=ffffff`} 
                alt="Profile" 
                className="w-24 h-24 rounded-full border-2 border-slate-200 p-1 group-hover/avatar:border-brand-primary transition-colors"
                referrerPolicy="no-referrer"
              />
              <button className="absolute bottom-0 right-0 bg-brand-primary text-white p-2.5 rounded-full border border-white hover:scale-110 transition-transform cursor-pointer">
                <Camera className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
            <div className="mt-6">
              <h3 className="text-lg font-bold text-slate-800 tracking-tight">{displayName || 'User'}</h3>
              <p className="text-xs text-slate-500 mt-1 truncate max-w-[150px] font-semibold">{email}</p>
            </div>
            <div className="mt-8 w-full pt-6 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs mb-3 font-semibold">
                <span className="text-slate-500">Safety Readiness</span>
                <span className="font-bold text-brand-primary">96% Status</span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-100">
                <div className="bg-brand-primary h-full w-[96%] rounded-full"></div>
              </div>
            </div>
          </div>

          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-3 p-4 bg-slate-50 hover:bg-rose-50/50 border border-slate-200 rounded-2xl text-slate-600 hover:text-rose-600 font-bold hover:border-rose-200 transition-all uppercase text-xs tracking-wider cursor-pointer shadow-sm"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>

        {/* Settings Form */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSave} className="bg-white border border-slate-200 p-8 rounded-3xl shadow-sm space-y-8">
            <h3 className="font-bold text-lg text-slate-800 uppercase tracking-tight flex items-center gap-3 border-b border-slate-200 pb-4">
              <User className="w-5 h-5 text-brand-primary" /> Profile Identity
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider ml-1">Full Name</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-slate-200 pl-12 pr-4 py-3.5 text-slate-800 font-sans rounded-xl text-sm focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="Jane Doe"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider ml-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="email" 
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-slate-200 pl-12 pr-4 py-3.5 text-slate-800 font-sans rounded-xl text-sm focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="email@example.com"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <h3 className="font-bold text-lg text-slate-800 uppercase tracking-tight flex items-center gap-3 mb-6">
                <Shield className="w-5 h-5 text-brand-primary" /> Safety Preferences
              </h3>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-slate-50/50 rounded-2xl border border-slate-200 group hover:border-brand-primary transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="bg-white p-2 rounded-lg border border-slate-200">
                      <Smartphone className="w-4 h-4 text-brand-primary" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">Auto-Trigger SOS</p>
                      <p className="text-[10px] text-slate-500 mt-1 uppercase font-semibold">Generate automatic warning call on anomaly alert</p>
                    </div>
                  </div>
                  <div className="w-10 h-5 bg-brand-primary rounded-full relative cursor-pointer">
                    <div className="absolute right-0.5 top-0.5 bottom-0.5 w-4 bg-white rounded-full"></div>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-slate-50/50 rounded-2xl border border-slate-200 group hover:border-brand-primary transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="bg-white p-2 rounded-lg border border-slate-200">
                      <Bell className="w-4 h-4 text-brand-primary" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">Live Safeguard Alerts</p>
                      <p className="text-[10px] text-slate-500 mt-1 uppercase font-semibold">Enable smart push alerts for nearby threat warnings</p>
                    </div>
                  </div>
                  <div className="w-10 h-5 bg-brand-primary rounded-full relative cursor-pointer">
                    <div className="absolute right-0.5 top-0.5 bottom-0.5 w-4 bg-white rounded-full"></div>
                  </div>
                </div>

              </div>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-6 pt-6">
              <button 
                type="submit"
                disabled={isSaving}
                className="w-full md:w-auto min-w-[200px] bg-brand-primary hover:bg-brand-primary/95 text-white py-4 px-8 rounded-xl font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-3 cursor-pointer shadow-sm"
              >
                {isSaving ? <span className="animate-pulse text-white">Saving changes...</span> : <><Save className="w-5 h-5 text-white" /> Save Settings</>}
              </button>
              {success && (
                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-brand-primary font-sans text-xs font-bold uppercase bg-[#F0FDF4] px-4 py-2 border-l-2 border-brand-primary rounded-r-lg"
                >
                  Preferences updated beautifully.
                </motion.div>
              )}
            </div>
          </form>

          {/* Database Control Center / Purge panel */}
          <div className="bg-white border border-slate-200 p-8 rounded-3xl shadow-sm space-y-6">
            <h3 className="font-bold text-lg text-slate-800 uppercase tracking-tight flex items-center gap-3 border-b border-slate-200 pb-4">
              <Database className="w-5 h-5 text-brand-primary" /> Database State & Administration
            </h3>
            
            <p className="text-xs text-slate-600 leading-relaxed font-semibold uppercase tracking-wider">
              Wipe out your active datasets across all files. This action immediately deletes your local offline sandbox, cookies, tracking logs, simulated activity data, and signs out.
            </p>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-center">
                <span className="block text-2xl font-bold font-mono text-slate-800">{dbStats.contacts || 0}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Trusted Contacts</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center">
                <span className="block text-2xl font-bold font-mono text-slate-800">{dbStats.logs || 0}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Registered Logs</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center">
                <span className="block text-2xl font-bold font-mono text-slate-800">{dbStats.chats || 0}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Chat Messages</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center">
                <span className="block text-2xl font-bold font-mono text-slate-800">{dbStats.calls || 0}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Simulated Calls</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center">
                <span className="block text-2xl font-bold font-mono text-slate-800">{dbStats.sms_logs || 0}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">SMS Trace logs</span>
              </div>
              <div className="bg-slate-50 border border-slate-250 p-4 rounded-xl text-center">
                <span className="block text-2xl font-bold font-mono text-slate-800">{dbStats.locations || 0}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Location Trace</span>
              </div>
            </div>

            {!showConfirmPurge && !purgeComplete && (
              <button
                type="button"
                onClick={() => setShowConfirmPurge(true)}
                className="w-full flex items-center justify-center gap-2 p-4 bg-rose-50 hover:bg-rose-100/70 border border-rose-200 rounded-2xl text-rose-600 font-bold cursor-pointer transition-all text-xs uppercase tracking-wider shadow-sm"
              >
                <Trash2 className="w-4 h-4 text-rose-500" /> Remove All Database Data
              </button>
            )}

            {showConfirmPurge && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-4">
                <h4 className="text-amber-800 font-bold uppercase tracking-tight text-sm">Permanently Purge All Data?</h4>
                <p className="text-[11px] text-amber-700 leading-normal font-bold uppercase">
                  This deletes contacts, geographical logs, system messages, fake calls, and active logins permanently.
                </p>
                <div className="flex gap-4 justify-center">
                  <button
                    type="button"
                    onClick={handlePurgeDatabase}
                    className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider px-6 py-2.5 rounded-lg cursor-pointer transition-all"
                  >
                    Confirm Wipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmPurge(false)}
                    className="bg-slate-250 hover:bg-slate-300 text-slate-700 text-xs font-bold uppercase tracking-wider px-6 py-2.5 rounded-lg cursor-pointer transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {purgeComplete && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl p-6 text-center">
                <span className="font-bold text-sm block">Database fully purged and deconstructed!</span>
                <span className="text-xs mt-1 block">Redirecting to setup...</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
